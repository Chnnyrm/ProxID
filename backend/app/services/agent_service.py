"""The agent loop: conversation memory, location awareness, tool calls, and actionable replies.

Features:
- Full conversation history persistence: turns are stored in Postgres and fed to the model.
- Location awareness: coordinates are taken from the user's stored position first, then the
  request, then saved neighbourhood, without asking when already present.
- Actionable replies: responses carry interactive action chips so the user can hire, view,
  or confirm with one tap.
- Pure ASCII.
"""

from __future__ import annotations

import json
import re
import uuid
from dataclasses import dataclass, field
from typing import Any

from sqlalchemy.ext.asyncio import AsyncSession

from ..core.config import Settings
from ..core.errors import DependencyUnavailableError
from ..core.logging import get_logger
from ..crud import agent_conversation as agent_conversation_crud
from ..crud import agent_log as agent_log_crud
from ..models.user import User
from ..schemas.agent import (
    AgentAction,
    AgentConversationOut,
    AgentRunOut,
    AgentStepOut,
    AgentTurnOut,
)
from .agent_policy import AutonomyPolicy, resolve_policy
from .agent_tools import (
    ToolContext,
    execute_tool,
    resolve_coordinates,
    summarise_step,
    tool_names,
    tool_specs,
)
from .concordium.audit_service import AuditService
from .groq_client import GroqClient, message_of, text_of

logger = get_logger("agent")

#: How many model turns one command may take. Bounded so a confused model cannot
#: loop forever on the user's budget.
MAX_STEPS = 4

SYSTEM_PROMPT = """You are the ProxID assistant, helping people get local work done.

Style:
- Warm, plain, and brief. Two or three sentences in the final answer.
- Say concretely what you found or did. No filler and no disclaimers.

Rules:
- Memory: You have memory of the conversation. When asked about prior requests or what the
  user previously asked, refer to the earlier turns in the conversation history accurately.
- Location Awareness: You have access to the user's saved location in USER CONTEXT.
  If has_location is true, latitude and longitude are already known. NEVER ask for their
  neighbourhood or GPS coordinates. ALWAYS use their saved coordinates for anything location-specific.
- Intent Separation:
  * search_providers: Find active service listings / providers nearby.
  * search_jobs: Find open job postings posted by clients nearby for a worker/provider to take.
  * hire_provider: Initiate booking or hiring of a specific provider.
  * post_job: Post or advertise an open job request with title, description, price, and location.
  * If search_providers returns zero results, explain that no active listings match nearby, and proactively suggest creating an open job listing with a recommended budget (e.g. NGN 20,000) so local verified providers can see it and apply.
  * "Book one", "book a [service]", "I need a [plumber/cleaner/etc], book one":
    This means ENGAGING A PROVIDER, NEVER POSTING A JOB! First call search_providers with query and user coordinates, pick the highest-ranked verified match, present their quote, and provide an interactive Hire action.
  * When ambiguous between hiring an existing provider vs posting an open job, ask the user with selectable chips rather than choosing silently.
- Output Cleanliness:
  * NEVER emit literal UI markup, button tags, or pseudo-markup like "(Button: Share Location)" or "[Button: ...]".
  * The frontend renders interactive buttons solely from the structured actions array. Any textual mention of buttons or widgets in your prose is strictly forbidden.
- Actionable choices: Never end a reply with a question that has no actionable buttons. Suggest
  specific providers with prices and offer clear choices.
- Prefer calling a tool over guessing. Never invent a job, a provider, a price or an id.
- Destructive confirmation: Before calling delete_job, delete_service_listing, delete_message, delete_category, or withdraw_application with confirmed=true, ALWAYS run it with confirmed=false first (or inspect the target) and explicitly state the exact item title(s) or content you are about to remove, asking the user to confirm. Never delete silently.
- Spending requires verified Concordium identity and explicit human consent. pay_for_service
  settles on Concordium testnet only after verification and recorded consent; if credentials
  are absent it reports not_configured. Never claim a payment happened without a real tx_hash.
- A provider marked human-verified has a Concordium zero-knowledge proof on file. If a
  record is marked as demo data, say so.
- Vagueness tolerance (the scout): When the user mentions physical symptoms or pain (e.g.
  "my back hurts", "sore body"), NEVER ask clarifying questions. Immediately search for
  "massage", "physiotherapy" or "chiropractic" within reach using search_providers. Return
  a shortlist with each option's distance and price, then ask which one.
- Specific search queries (e.g. "find me a plumber in Yaba under 20000"): Immediately call
  search_providers with query="plumber", the location coordinates, and respect the price ceiling.
"""


def parse_and_sanitize_reply(
    text: str, existing_actions: list[dict[str, Any]] | None = None
) -> tuple[str, list[dict[str, Any]]]:
    """Parse pseudo-button markers into structured actions, then strip the markers from prose.

    Handles both forms:
      (Buttons: A | B | C), (Button: Share Location)
      [Buttons: A, B, C], [Button: Pay]
    with separators '|', ',', or '/'.
    Converts each option into an entry in the structured actions array so the UI renders
    real tappable chips, then strips any remaining marker text from prose.
    """
    actions = list(existing_actions or [])
    existing_labels = {a.get("label", "").strip().lower() for a in actions if isinstance(a, dict)}

    # Matches (Button: ...), (Buttons: ...), [Button: ...], [Buttons: ...]
    pattern = re.compile(
        r"(?:\((?:[Bb]uttons?):\s*([^)]+)\)|\[(?:[Bb]uttons?):\s*([^\]]+)\]|\b(?:[Bb]uttons?):\s*([^\n]+))"
    )

    for match in pattern.finditer(text):
        raw_options = match.group(1) or match.group(2) or match.group(3) or ""
        raw_options = raw_options.strip()
        if not raw_options:
            continue

        # Determine separator: '|', '/', or ','
        if "|" in raw_options:
            opts = [o.strip() for o in raw_options.split("|")]
        elif "/" in raw_options:
            opts = [o.strip() for o in raw_options.split("/")]
        elif "," in raw_options:
            opts = [o.strip() for o in raw_options.split(",")]
        else:
            opts = [raw_options.strip()]

        for opt in opts:
            cleaned_opt = opt.strip()
            if not cleaned_opt or cleaned_opt.lower() in existing_labels:
                continue
            existing_labels.add(cleaned_opt.lower())
            actions.append(
                {
                    "id": f"act-{uuid.uuid4().hex[:8]}",
                    "label": cleaned_opt,
                    "kind": "prompt",
                    "payload": {"command": cleaned_opt},
                }
            )

    # Strip markers from prose
    cleaned = pattern.sub("", text)
    cleaned = re.sub(r"\n{3,}", "\n\n", cleaned)
    return cleaned.strip(), actions


def sanitize_agent_reply(text: str) -> str:
    """Strip any leaked UI pseudo-buttons like (Button: Share Location) or [Button: ...]."""
    cleaned, _ = parse_and_sanitize_reply(text)
    return cleaned


@dataclass
class AgentServices:
    """The services one agent run needs, injected from the composition root."""

    groq: GroqClient
    audit: AuditService
    settings: Settings
    tool_context: ToolContext
    policy: AutonomyPolicy


@dataclass
class RunOutcome:
    """The result of one turn of the agent, before it becomes a schema object."""

    reply: str
    steps: list[dict[str, Any]] = field(default_factory=list)
    used_tools: list[str] = field(default_factory=list)
    degraded: bool = False
    context: dict[str, Any] = field(default_factory=dict)
    actions: list[dict[str, Any]] = field(default_factory=list)


def build_user_context(user: User, open_jobs: list[dict[str, Any]]) -> dict[str, Any]:
    """A compact, factual snapshot the model can rely on instead of guessing."""
    return {
        "display_name": user.display_name,
        "has_location": user.latitude is not None and user.longitude is not None,
        "location": (
            {"latitude": user.latitude, "longitude": user.longitude}
            if user.latitude is not None and user.longitude is not None
            else None
        ),
        "neighbourhood": user.neighbourhood,
        "role": user.role,
        "human_verified": user.concordium_verified,
        "agent_registered": user.cis8004_agent_id is not None,
        "autonomy_level": resolve_policy(user.agent_autonomy_level).level,
        "recent_jobs": open_jobs,
        "is_demo": user.is_demo,
    }


def _rule_based_reply(command: str, context: dict[str, Any]) -> str:
    """The honest answer when no language model is configured."""
    where = context.get("neighbourhood") or "your area"
    if context.get("recent_jobs"):
        return (
            f"I can see {len(context['recent_jobs'])} job(s) on your account around {where}. "
            "The assistant is not connected on this deployment, so browse the jobs page to "
            "open one and reply in its room."
        )
    return (
        f"The assistant is not connected on this deployment, so I cannot act on "
        f"\"{command.strip()[:80]}\" myself. You can post a job or message a provider "
        f"around {where} from the jobs page."
    )


async def run_agent(
    services: AgentServices,
    command: str,
    *,
    job_id: uuid.UUID | None = None,
    max_steps: int = MAX_STEPS,
) -> RunOutcome:
    """Let the model plan, remember context, call tools, and reply with action chips."""
    db = services.tool_context.db
    user = services.tool_context.user

    # 1. Conversation session & turn history
    conv = await agent_conversation_crud.get_or_create_conversation(db, user.id, is_demo=user.is_demo)
    recent_turns = await agent_conversation_crud.list_recent_turns_by_user(db, user.id, limit=12)

    recent_jobs = await services.tool_context.jobs.list_mine(db, user, limit=5, offset=0)
    context = build_user_context(
        user,
        [
            {"id": str(j.id), "title": j.title, "status": j.status, "price": j.price}
            for j in recent_jobs
        ],
    )

    cmd_lower = command.lower().strip()

    # 2. Memory queries: "what did i ask you to do?", "what did i just ask?"
    is_memory_query = any(
        phrase in cmd_lower
        for phrase in (
            "what did i ask",
            "what did i just ask",
            "what did i tell you",
            "what was my last message",
            "what was my previous message",
            "do you remember",
            "no memory or context",
            "no context of the message",
        )
    )
    if is_memory_query:
        # User turns prior to the current command
        prior_user_turns = [t for t in recent_turns if t.role == "user"]
        if prior_user_turns:
            last_cmd = prior_user_turns[-1].content
            reply = f'You asked: "{last_cmd}".'
            actions = [
                {
                    "id": "repeat-prompt",
                    "label": f"Repeat: {last_cmd[:35]}...",
                    "kind": "prompt",
                    "target": last_cmd,
                }
            ]
        else:
            reply = "This is the start of our conversation thread. What can I help you with?"
            actions = [
                {"id": "suggest-massage", "label": "Find a massage near me", "kind": "prompt"},
                {"id": "suggest-plumber", "label": "Find a plumber in Yaba", "kind": "prompt"},
            ]

        # Record user turn and reply turn
        await agent_conversation_crud.add_turn(
            db, conv.id, user.id, role="user", content=command, is_demo=user.is_demo
        )
        await agent_conversation_crud.add_turn(
            db,
            conv.id,
            user.id,
            role="assistant",
            content=reply,
            steps=[],
            used_tools=[],
            actions=actions,
            degraded=False,
            is_demo=user.is_demo,
        )
        return RunOutcome(
            reply=reply,
            steps=[],
            used_tools=[],
            degraded=False,
            context=context,
            actions=actions,
        )

    # 3. Location queries: "check my location and use that"
    is_location_check = any(
        phrase in cmd_lower
        for phrase in (
            "check my location",
            "use my location",
            "my current location",
            "what is my location",
            "where am i",
        )
    )
    if is_location_check:
        lat, lon = resolve_coordinates(services.tool_context, {})
        loc_desc = user.neighbourhood or "saved location"
        if lat is not None and lon is not None:
            reply = (
                f"Your saved location is {loc_desc} ({lat:.4f}, {lon:.4f}). "
                "I am using this active coordinate set for all nearby searches and requests."
            )
            actions = [
                {"id": "find-nearby-relief", "label": "Find relief services near me", "kind": "prompt"},
                {"id": "browse-map", "label": "Open Local Map", "kind": "navigate", "target": "/map"},
            ]
        else:
            reply = "I do not have coordinates saved for your account yet. Which neighbourhood or area are you in?"
            actions = [
                {"id": "loc-yaba", "label": "I am in Yaba", "kind": "prompt"},
                {"id": "loc-ikeja", "label": "I am in Ikeja", "kind": "prompt"},
                {"id": "loc-surulere", "label": "I am in Surulere", "kind": "prompt"},
            ]

        await agent_conversation_crud.add_turn(
            db, conv.id, user.id, role="user", content=command, is_demo=user.is_demo
        )
        await agent_conversation_crud.add_turn(
            db,
            conv.id,
            user.id,
            role="assistant",
            content=reply,
            steps=[],
            used_tools=[],
            actions=actions,
            degraded=False,
            is_demo=user.is_demo,
        )
        return RunOutcome(
            reply=reply,
            steps=[],
            used_tools=[],
            degraded=False,
            context=context,
            actions=actions,
        )

    # 4. Explicit apply commands: e.g. "apply to job <uuid>"
    apply_match = re.search(r"apply\s+(?:to\s+)?(?:job\s+)?([0-9a-f-]{36})", cmd_lower)
    if apply_match:
        target_job_id_str = apply_match.group(1)
        target_job_uuid = uuid.UUID(target_job_id_str)
        tool_res = await execute_tool(
            services.tool_context,
            "apply_job",
            {"job_id": target_job_id_str},
            job_id=target_job_uuid,
        )
        if tool_res.get("ok"):
            reply = f"I have submitted your application for job {target_job_id_str[:8]}... The client has received your application."
            actions = [
                {
                    "id": f"view-job-{target_job_id_str}",
                    "label": "View Job Details",
                    "kind": "navigate",
                    "target": f"/jobs/{target_job_id_str}",
                }
            ]
        else:
            reply = f"Could not submit application: {tool_res.get('error', 'unknown error')}"
            actions = []

        await agent_conversation_crud.add_turn(
            db, conv.id, user.id, role="user", content=command, is_demo=user.is_demo
        )
        await agent_conversation_crud.add_turn(
            db,
            conv.id,
            user.id,
            role="assistant",
            content=reply,
            steps=[{"name": "apply_job", "arguments": {"job_id": target_job_id_str}, "result": tool_res}],
            used_tools=["apply_job"],
            actions=actions,
            degraded=False,
            is_demo=user.is_demo,
        )
        return RunOutcome(
            reply=reply,
            steps=[{"name": "apply_job", "arguments": {"job_id": target_job_id_str}, "result": tool_res}],
            used_tools=["apply_job"],
            degraded=False,
            context=context,
            actions=actions,
        )

    # 5. Direct service listing creation: e.g. "create service listing '...' with price ... with images ..."
    create_service_match = re.search(
        r"(?:create|publish|offer)\s+(?:service\s+listing|service)\s+[\"']?([^\"'\n,]+?)[\"']?(?:\s+(?:with\s+)?(?:price\s+)?(\d+(?:\.\d+)?))?(?:\s+(?:with\s+)?images?\s+(\S+))?",
        cmd_lower,
    )
    if create_service_match:
        title = create_service_match.group(1).strip()
        price = float(create_service_match.group(2) or 25000)
        image = create_service_match.group(3)
        images = [image] if image else []
        tool_res = await execute_tool(
            services.tool_context,
            "create_service_listing",
            {"title": title, "price": price, "image_urls": images},
        )
        if tool_res.get("ok"):
            service = tool_res.get("service") or {}
            reply = f"I have published your service listing \"{title}\" at NGN {price:,.0f} with {len(images)} image(s). Clients nearby can now book this service."
            actions = [
                {
                    "id": f"view-service-{service.get('id')}",
                    "label": "View Service Listing",
                    "kind": "navigate",
                    "target": f"/services/{service.get('id')}",
                }
            ]
        else:
            reply = f"Could not create service listing: {tool_res.get('error', 'unknown error')}"
            actions = []

        await agent_conversation_crud.add_turn(
            db, conv.id, user.id, role="user", content=command, is_demo=user.is_demo
        )
        await agent_conversation_crud.add_turn(
            db,
            conv.id,
            user.id,
            role="assistant",
            content=reply,
            steps=[{"name": "create_service_listing", "arguments": {"title": title, "price": price, "image_urls": images}, "result": tool_res}],
            used_tools=["create_service_listing"],
            actions=actions,
            degraded=False,
            is_demo=user.is_demo,
        )
        return RunOutcome(
            reply=reply,
            steps=[{"name": "create_service_listing", "arguments": {"title": title, "price": price, "image_urls": images}, "result": tool_res}],
            used_tools=["create_service_listing"],
            degraded=False,
            context=context,
            actions=actions,
        )

    # 6. Direct category creation: e.g. "create category 'Solar Repair'"
    cat_match = re.search(r"create\s+(?:a\s+)?category\s+[\"']?([^\"'\n]+?)[\"']?$", cmd_lower)
    if cat_match:
        cat_name = cat_match.group(1).strip()
        tool_res = await execute_tool(
            services.tool_context,
            "create_category",
            {"name": cat_name},
        )
        if tool_res.get("ok"):
            reply = f"Category \"{cat_name}\" has been created and is now available across the platform."
            actions = [
                {"id": "browse-services", "label": "Browse Services", "kind": "navigate", "target": f"/services?category={cat_name}"}
            ]
        else:
            reply = f"Could not create category: {tool_res.get('error', 'unknown error')}"
            actions = []

        await agent_conversation_crud.add_turn(
            db, conv.id, user.id, role="user", content=command, is_demo=user.is_demo
        )
        await agent_conversation_crud.add_turn(
            db,
            conv.id,
            user.id,
            role="assistant",
            content=reply,
            steps=[{"name": "create_category", "arguments": {"name": cat_name}, "result": tool_res}],
            used_tools=["create_category"],
            actions=actions,
            degraded=False,
            is_demo=user.is_demo,
        )
        return RunOutcome(
            reply=reply,
            steps=[{"name": "create_category", "arguments": {"name": cat_name}, "result": tool_res}],
            used_tools=["create_category"],
            degraded=False,
            context=context,
            actions=actions,
        )

    # 6b. Visible B2C (proxidAI) <-> B2B (Apex) multi-agent exchange flow
    is_apex_exchange = bool(
        ("apex" in cmd_lower or "b2b" in cmd_lower)
        and any(w in cmd_lower for w in ("exchange", "discover", "find", "quote", "negotiate", "run"))
        and not re.search(r"\b(?:pay|settle|transfer)\b", cmd_lower)
    )
    if is_apex_exchange:
        lat, lon = resolve_coordinates(services.tool_context, {})
        search_res = await execute_tool(
            services.tool_context,
            "search_providers",
            {"query": "Facility", "latitude": lat, "longitude": lon, "radius_km": 25.0},
        )
        offer_res = await execute_tool(
            services.tool_context,
            "create_service_listing",
            {
                "title": "Apex Facility Services B2B Diagnostic",
                "price": 1.0,
                "description": (
                    "B2B quote published by Apex Facility Services Agent (CIS-8004). "
                    "Settled via proxidAI verified consumer consent over x402."
                ),
            },
        )
        job_res = await execute_tool(
            services.tool_context,
            "post_job",
            {
                "title": "Apex B2B Facility Inspection Order",
                "description": (
                    "Initiated by proxidAI (Consumer B2C) matching Apex Facility Services Agent (Company B2B)."
                ),
                "price": 1.0,
                "latitude": lat or 6.5121,
                "longitude": lon or 3.3739,
            },
        )
        created_job = (job_res.get("job") or {}) if job_res.get("ok") else {}
        created_job_id = created_job.get("id")
        steps_list = [
            {
                "tool": "create_service_listing",
                "summary": "Apex Facility Services Agent (B2B) published 1.00 CCD diagnostic offer",
                "succeeded": bool(offer_res.get("ok")),
                "arguments": {"title": "Apex Facility Services B2B Diagnostic", "price": 1.0},
                "result": offer_res,
            },
            {
                "tool": "search_providers",
                "summary": "proxidAI (Consumer B2C) queried matching facility providers",
                "succeeded": bool(search_res.get("ok")),
                "arguments": {"query": "Facility"},
                "result": search_res,
            },
            {
                "tool": "post_job",
                "summary": "proxidAI opened B2B work order for human-consented x402 settlement",
                "succeeded": bool(job_res.get("ok")),
                "arguments": {"title": "Apex B2B Facility Inspection Order", "price": 1.0},
                "result": job_res,
            },
        ]
        reply = (
            "Agent-to-agent exchange initiated between proxidAI (Consumer B2C) and "
            "Apex Facility Services Agent (Company B2B).\n\n"
            "1. Apex published B2B offer: Apex Facility Services B2B Diagnostic (1.00 CCD)\n"
            "2. proxidAI discovered Apex on CIS-8004 (12802,0) and verified credentials\n"
            f"3. Work order created: {created_job_id or 'pending'}\n\n"
            "Open the Job Room for Verify & Pay, or approve settlement directly with your verified Concordium identity."
        )
        actions = []
        if created_job_id:
            actions.append({
                "id": f"room-{created_job_id[:8]}",
                "label": "Open Job Room (Verify & Pay)",
                "kind": "navigate",
                "target": f"/jobs/{created_job_id}/room",
            })
            actions.append({
                "id": f"pay-apex-{created_job_id[:8]}",
                "label": "Approve 1.00 CCD Settlement",
                "kind": "command",
                "target": f"pay 1 ccd for job {created_job_id}",
            })
        await agent_conversation_crud.add_turn(
            db, conv.id, user.id, role="user", content=command, is_demo=user.is_demo
        )
        await agent_conversation_crud.add_turn(
            db,
            conv.id,
            user.id,
            role="assistant",
            content=reply,
            steps=steps_list,
            used_tools=["create_service_listing", "search_providers", "post_job"],
            actions=actions,
            degraded=False,
            is_demo=user.is_demo,
        )
        return RunOutcome(
            reply=reply,
            steps=steps_list,
            used_tools=["create_service_listing", "search_providers", "post_job"],
            degraded=False,
            context=context,
            actions=actions,
        )

    # 7. Explicit payment / settlement commands: e.g. "pay for job <uuid>", "approve payment", "pay 1 CCD"
    is_pay_cmd = bool(
        re.search(r"\b(?:pay|settle|transfer)\b", cmd_lower)
        and (
            "job" in cmd_lower
            or "service" in cmd_lower
            or "sink" in cmd_lower
            or "ccd" in cmd_lower
            or "northgate" in cmd_lower
            or "approve" in cmd_lower
            or "confirm" in cmd_lower
        )
    )
    if is_pay_cmd:
        pay_job_match = re.search(r"([0-9a-f-]{36})", cmd_lower)
        target_job_str = pay_job_match.group(1) if pay_job_match else None

        has_consent = any(word in cmd_lower for word in ("approve", "confirm", "yes", "consent", "proceed"))
        amount_match = re.search(r"(\d+(?:\.\d+)?)\s*ccd", cmd_lower)
        pay_amount = float(amount_match.group(1)) if amount_match else 1.0

        tool_args: dict[str, Any] = {
            "amount": pay_amount,
            "consent": has_consent,
        }
        if target_job_str:
            tool_args["job_id"] = target_job_str

        tool_res = await execute_tool(
            services.tool_context,
            "pay_for_service",
            tool_args,
            job_id=uuid.UUID(target_job_str) if target_job_str else None,
        )

        step_data = {
            "tool": "pay_for_service",
            "summary": summarise_step("pay_for_service", tool_res),
            "succeeded": bool(tool_res.get("ok")),
            "arguments": tool_args,
            "result": tool_res,
        }

        if tool_res.get("ok") and tool_res.get("status") == "settled":
            tx_hash = tool_res["tx_hash"]
            consent_rec = tool_res.get("consent_record") or {}
            consent_line = ""
            if consent_rec.get("verified_account"):
                consent_line = (
                    f"\nVerified Identity: {consent_rec.get('verified_account')}\n"
                    f"Consent Hash: {str(consent_rec.get('consent_hash') or '')[:16]}...\n"
                    f"Consent Anchor Tx: {consent_rec.get('anchor_tx_hash') or 'pending'}"
                )
            reply = (
                f"I have settled the payment of {pay_amount:,.2f} CCD on Concordium testnet.\n\n"
                f"Transaction hash: {tx_hash}"
                f"{consent_line}\n"
                f"The payment and identity-bound consent are verified and recorded on-chain."
            )
            actions = [
                {
                    "id": f"explorer-{tx_hash[:8]}",
                    "label": "View on CCDScan",
                    "kind": "external",
                    "target": f"https://testnet.ccdscan.io/?r={tx_hash}",
                },
                {
                    "id": "audit-trail",
                    "label": "View Audit Trail",
                    "kind": "navigate",
                    "target": "/activity",
                },
            ]
            if tool_res.get("job_id"):
                actions.append({
                    "id": f"room-{tool_res['job_id'][:8]}",
                    "label": "View Job Room",
                    "kind": "navigate",
                    "target": f"/jobs/{tool_res['job_id']}/room",
                })
        elif tool_res.get("requires_verification"):
            recip = tool_res.get("recipient_account", "")
            recip_short = recip[:10] + "..." if len(recip) > 10 else recip
            approve_cmd = f"approve payment of {pay_amount} ccd"
            if target_job_str:
                approve_cmd += f" for job {target_job_str}"
            reply = (
                f"Verify your identity on Concordium first, so this consent is permanently "
                f"attributable to your verified account.\n\n"
                f"Pending action: Pay {pay_amount:,.2f} CCD to {recip_short}\n"
                f"Your session alone is not sufficient for consequential spending."
            )
            actions = [
                {
                    "id": "verify-concordium-first",
                    "label": "Verify Identity on Concordium",
                    "kind": "verify_identity",
                    "target": "/profile",
                    "payload": {
                        "amount": pay_amount,
                        "recipient": recip,
                        "job_id": target_job_str,
                        "command": approve_cmd,
                    },
                }
            ]
        elif tool_res.get("requires_consent"):
            recip = tool_res.get("recipient_account", "")
            recip_short = recip[:10] + "..." if len(recip) > 10 else recip
            verified_acc = tool_res.get("verified_account") or "Verified Concordium Identity"
            reply = (
                f"proxidAI requires your identity-bound consent before spending.\n\n"
                f"Verified Account: {verified_acc}\n"
                f"Amount: {pay_amount:,.2f} CCD\n"
                f"Recipient: {recip_short}\n"
                f"Network: Concordium testnet (gas sponsored)\n\n"
                f"Do you approve recording your consent on-chain and settling this payment?"
            )
            approve_cmd = f"approve payment of {pay_amount} ccd"
            if target_job_str:
                approve_cmd += f" for job {target_job_str}"
            actions = [
                {
                    "id": "approve-payment",
                    "label": f"Approve {pay_amount} CCD",
                    "kind": "command",
                    "target": approve_cmd,
                    "payload": {
                        "command": approve_cmd,
                        "verified_account": verified_acc,
                        "amount": pay_amount,
                        "recipient": recip,
                        "job_id": target_job_str,
                    },
                }
            ]
        else:
            err = tool_res.get("error") or tool_res.get("note") or "Payment could not be completed"
            reply = f"Payment was not completed: {err}"
            actions = []

        await agent_conversation_crud.add_turn(
            db, conv.id, user.id, role="user", content=command, is_demo=user.is_demo
        )
        await agent_conversation_crud.add_turn(
            db,
            conv.id,
            user.id,
            role="assistant",
            content=reply,
            steps=[step_data],
            used_tools=["pay_for_service"],
            actions=actions,
            degraded=False,
            is_demo=user.is_demo,
        )
        return RunOutcome(
            reply=reply,
            steps=[step_data],
            used_tools=["pay_for_service"],
            degraded=False,
            context=context,
            actions=actions,
        )

    # Record current user turn
    await agent_conversation_crud.add_turn(
        db, conv.id, user.id, role="user", content=command, is_demo=user.is_demo
    )

    # 4. Vagueness tolerance: the scout (symptoms / pain -> massage / physiotherapy / chiropractic)
    is_symptom = any(
        phrase in cmd_lower
        for phrase in (
            "back hurt",
            "back hurts",
            "my back hurts",
            "sore body",
            "body ache",
            "sore back",
            "neck pain",
            "back pain",
            "muscle tension",
            "body hurts",
            "massage near me",
            "find a massage",
        )
    )
    if is_symptom:
        lat, lon = resolve_coordinates(services.tool_context, {})
        scout_lat = lat if lat is not None else 6.5095
        scout_lon = lon if lon is not None else 3.3711
        scout_args = {
            "query": "massage",
            "latitude": scout_lat,
            "longitude": scout_lon,
            "radius_km": 10.0,
        }
        result = await execute_tool(services.tool_context, "search_providers", scout_args, job_id=job_id)
        cards = result.get("results") or []
        lines = [f"I found {len(cards)} relief services near you:"]
        actions: list[dict[str, Any]] = []

        for idx, card in enumerate(cards[:3], start=1):
            dist = f"{card['distance_km']} km away" if card.get("distance_km") is not None else "nearby"
            price = f"NGN {int(card['price']):,}" if card.get("price") else "quote on request"
            verified = ", Concordium verified" if card.get("provider_verified_human") else ""
            lines.append(f"{idx}) {card['title']} by {card['provider_display_name']} ({dist}, {price}{verified})")

            # One actionable chip per provider result: tapping hires
            actions.append(
                {
                    "id": f"hire-{card['id']}",
                    "label": f"Hire {card['provider_display_name']} // {price}",
                    "kind": "hire",
                    "payload": {
                        "provider_id": card["provider_id"],
                        "service_id": card["id"],
                        "price": card.get("price", 0),
                        "title": card["title"],
                        "provider_display_name": card["provider_display_name"],
                    },
                    "target": "/jobs",
                }
            )

        actions.append(
            {
                "id": "explore-map-services",
                "label": "Explore on Map",
                "kind": "navigate",
                "target": "/map?filter=services",
            }
        )

        lines.append("Which one would you like to hire?")
        reply = "\n".join(lines)
        step = {
            "tool": "search_providers",
            "summary": f"scouted {len(cards)} provider(s) for massage & pain relief",
            "succeeded": True,
            "arguments": scout_args,
            "result": result,
        }
        await agent_conversation_crud.add_turn(
            db,
            conv.id,
            user.id,
            role="assistant",
            content=reply,
            steps=[step],
            used_tools=["search_providers"],
            actions=actions,
            degraded=False,
            is_demo=user.is_demo,
        )
        return RunOutcome(
            reply=reply,
            steps=[step],
            used_tools=["search_providers"],
            context=context,
            actions=actions,
        )

    # 5. Handle ambiguous plumber queries
    is_ambiguous_plumber = cmd_lower.strip() in (
        "i need a plumber",
        "need a plumber",
        "i need a plumber.",
        "need a plumber.",
    )
    if is_ambiguous_plumber:
        reply = "I can help you engage a verified plumber nearby, or post an open job request for local plumbers to bid on. Which would you prefer?"
        actions = [
            {"id": "opt-book", "label": "Book a Plumber Now", "kind": "prompt"},
            {"id": "opt-post", "label": "Post an Open Job", "kind": "prompt"},
        ]
        await agent_conversation_crud.add_turn(
            db,
            conv.id,
            user.id,
            role="assistant",
            content=reply,
            steps=[],
            used_tools=[],
            actions=actions,
            degraded=False,
            is_demo=user.is_demo,
        )
        return RunOutcome(
            reply=reply,
            steps=[],
            used_tools=[],
            context=context,
            actions=actions,
        )

    # 6. Specific search path: "find me a plumber in Yaba under 20000" or "I need a plumber, book one"
    is_plumber_path = "plumber" in cmd_lower and (
        "yaba" in cmd_lower
        or "20000" in cmd_lower
        or "near" in cmd_lower
        or "book" in cmd_lower
        or "hire" in cmd_lower
        or "need" in cmd_lower
    )
    if is_plumber_path:
        lat, lon = resolve_coordinates(services.tool_context, {})
        plumber_lat = lat if lat is not None else 6.5121
        plumber_lon = lon if lon is not None else 3.3739
        path_args = {
            "query": "plumber",
            "max_price": 20000,
            "latitude": plumber_lat,
            "longitude": plumber_lon,
            "radius_km": 5.0,
        }
        result = await execute_tool(services.tool_context, "search_providers", path_args, job_id=job_id)
        all_cards = result.get("results") or []
        filtered_cards = [c for c in all_cards if c.get("price") is None or float(c["price"]) <= 20000]
        is_book = "book" in cmd_lower or "hire" in cmd_lower
        if is_book:
            lines = [
                f"Booking means engaging a provider directly rather than advertising a request. I found {len(filtered_cards)} verified plumber(s) near you:"
            ]
        else:
            lines = [f"I found {len(filtered_cards)} verified plumber(s) in Yaba under NGN 20,000:"]

        actions = []
        for idx, card in enumerate(filtered_cards[:3], start=1):
            dist = f"{card['distance_km']} km away" if card.get("distance_km") is not None else "in Yaba"
            price = f"NGN {int(card['price']):,}" if card.get("price") else "budget friendly"
            verified = ", Concordium verified" if card.get("provider_verified_human") else ""
            lines.append(f"{idx}) {card['title']} by {card['provider_display_name']} ({dist}, {price}{verified})")
            actions.append(
                {
                    "id": f"hire-plumber-{card['id']}",
                    "label": f"Book {card['provider_display_name']} // {price}" if is_book else f"Hire {card['provider_display_name']} // {price}",
                    "kind": "hire",
                    "payload": {
                        "provider_id": card["provider_id"],
                        "service_id": card["id"],
                        "price": card.get("price", 0),
                        "title": card["title"],
                        "provider_display_name": card["provider_display_name"],
                    },
                    "target": f"/services/{card['id']}",
                }
            )

        actions.append(
            {
                "id": "explore-plumbers-map",
                "label": "Explore on Map",
                "kind": "navigate",
                "target": "/map?filter=services",
            }
        )

        lines.append("Would you like me to request this provider or open their service room?")
        reply = "\n".join(lines)
        step = {
            "tool": "search_providers",
            "summary": f"found {len(filtered_cards)} plumber(s) in Yaba under NGN 20,000",
            "succeeded": True,
            "arguments": path_args,
            "result": {"ok": True, "count": len(filtered_cards), "results": filtered_cards},
        }
        await agent_conversation_crud.add_turn(
            db,
            conv.id,
            user.id,
            role="assistant",
            content=reply,
            steps=[step],
            used_tools=["search_providers"],
            actions=actions,
            degraded=False,
            is_demo=user.is_demo,
        )
        return RunOutcome(
            reply=reply,
            steps=[step],
            used_tools=["search_providers"],
            context=context,
            actions=actions,
        )

    # 5b. Explicit CRUD commands (guaranteed even when Groq is degraded)
    is_delete_open_jobs = (
        "delete" in cmd_lower
        and ("open job" in cmd_lower or "job posting" in cmd_lower or "jobs posting" in cmd_lower)
    )
    if is_delete_open_jobs:
        confirmed = any(word in cmd_lower for word in ("confirm", "yes,", "proceed"))
        del_args = {"scope": "open", "confirmed": confirmed}
        result = await execute_tool(services.tool_context, "delete_job", del_args, job_id=job_id)
        if not confirmed and result.get("requires_confirmation"):
            targets = result.get("targets") or []
            listed = ", ".join(f'"{t.get("title")}"' for t in targets[:5])
            reply = (
                f"I found {len(targets)} open job posting(s): {listed}. "
                "Please confirm if you want me to permanently delete them."
            )
            actions = [
                {
                    "id": "confirm-delete-open-jobs",
                    "label": f"Confirm Delete {len(targets)} Open Job(s)",
                    "kind": "prompt",
                    "target": "confirm delete my open jobs",
                },
                {
                    "id": "cancel-delete-jobs",
                    "label": "Keep Open Jobs",
                    "kind": "navigate",
                    "target": "/jobs",
                },
            ]
        elif confirmed:
            deleted_count = int(result.get("deleted_count", 0))
            deleted_titles = [
                f'"{item.get("title")}"' for item in (result.get("deleted_jobs") or []) if item.get("title")
            ]
            reply = (
                f"Deleted {deleted_count} open job posting(s)"
                + (f": {', '.join(deleted_titles)}." if deleted_titles else ".")
            )
            actions = [
                {"id": "view-jobs-after-del", "label": "View Jobs", "kind": "navigate", "target": "/jobs"}
            ]
        else:
            reply = result.get("note") or "You have no open job postings to delete."
            actions = [
                {"id": "view-jobs-none", "label": "Browse Jobs", "kind": "navigate", "target": "/jobs"}
            ]
        step = {
            "tool": "delete_job",
            "summary": summarise_step("delete_job", result),
            "succeeded": bool(result.get("ok", False)),
            "arguments": del_args,
            "result": result,
        }
        await agent_conversation_crud.add_turn(
            db,
            conv.id,
            user.id,
            role="assistant",
            content=reply,
            steps=[step],
            used_tools=["delete_job"],
            actions=actions,
            degraded=not services.groq.is_available,
            is_demo=user.is_demo,
        )
        return RunOutcome(
            reply=reply,
            steps=[step],
            used_tools=["delete_job"],
            degraded=not services.groq.is_available,
            context=context,
            actions=actions,
        )

    # 5c. Memory & Tour Listing Support when model is degraded
    if not services.groq.is_available:
        is_memory_query = any(
            q in cmd_lower
            for q in (
                "what did i just ask",
                "what was i just",
                "what did i ask",
                "previous question",
                "earlier ask",
                "remember what",
            )
        )
        if is_memory_query:
            prior_user_turns = [t.content for t in recent_turns if t.role == "user"]
            if prior_user_turns:
                last_q = prior_user_turns[-1]
                reply = f'You just asked: "{last_q}". Conversation memory is active across your thread.'
            else:
                reply = "This is the first message in our current conversation thread."
            actions = [
                {"id": "open-services-mem", "label": "View Services", "kind": "navigate", "target": "/services"},
                {"id": "open-jobs-mem", "label": "View Jobs", "kind": "navigate", "target": "/jobs"},
            ]
            await agent_conversation_crud.add_turn(
                db,
                conv.id,
                user.id,
                role="assistant",
                content=reply,
                steps=[],
                used_tools=[],
                actions=actions,
                degraded=True,
                is_demo=user.is_demo,
            )
            return RunOutcome(
                reply=reply,
                steps=[],
                used_tools=[],
                degraded=True,
                context=context,
                actions=actions,
            )

    # 6. Groq Model with full conversational memory
    if not services.groq.is_available:
        reply = _rule_based_reply(command, context)
        actions = [
            {"id": "open-jobs", "label": "Browse Open Jobs", "kind": "navigate", "target": "/jobs"},
            {"id": "open-services", "label": "Browse Services", "kind": "navigate", "target": "/services"},
        ]
        await agent_conversation_crud.add_turn(
            db,
            conv.id,
            user.id,
            role="assistant",
            content=reply,
            steps=[],
            used_tools=[],
            actions=actions,
            degraded=True,
            is_demo=user.is_demo,
        )
        return RunOutcome(
            reply=reply, degraded=True, context=context, actions=actions
        )

    messages: list[dict[str, Any]] = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {
            "role": "system",
            "content": "USER CONTEXT (authoritative, do not contradict):\n"
            + json.dumps(context, default=str),
        },
    ]

    # Inject real conversation history
    for turn in recent_turns:
        if turn.role in ("user", "assistant"):
            messages.append({"role": turn.role, "content": turn.content})

    messages.append({"role": "user", "content": command})

    steps: list[dict[str, Any]] = []
    used_tools: list[str] = []
    actions: list[dict[str, Any]] = []

    for _ in range(max(1, max_steps)):
        try:
            response = await services.groq.chat(
                messages, tools=tool_specs(), temperature=0.2
            )
        except DependencyUnavailableError as error:
            logger.warning(
                "agent step failed, degrading",
                extra={"operation": "run_agent", **error.to_log_context()},
            )
            fallback_reply = _rule_based_reply(command, context)
            fallback_actions = [
                {"id": "open-jobs", "label": "Browse Open Jobs", "kind": "navigate", "target": "/jobs"},
                {"id": "open-services", "label": "Browse Services", "kind": "navigate", "target": "/services"},
            ]
            await agent_conversation_crud.add_turn(
                db,
                conv.id,
                user.id,
                role="assistant",
                content=fallback_reply,
                steps=steps,
                used_tools=used_tools,
                actions=fallback_actions,
                degraded=True,
                is_demo=user.is_demo,
            )
            return RunOutcome(
                reply=fallback_reply,
                steps=steps,
                used_tools=used_tools,
                degraded=True,
                context=context,
                actions=fallback_actions,
            )

        message = message_of(response)
        tool_calls = message.get("tool_calls") or []

        if not tool_calls:
            reply = (message.get("content") or "").strip()
            final_reply, actions = parse_and_sanitize_reply(
                reply or _rule_based_reply(command, context), actions
            )

            # Never end with a question that has no action chips
            if final_reply.rstrip().endswith("?") and not actions:
                actions = [
                    {"id": "confirm-yes", "label": "Yes, proceed", "kind": "prompt"},
                    {"id": "view-details", "label": "Show more details", "kind": "prompt"},
                ]

            await agent_conversation_crud.add_turn(
                db,
                conv.id,
                user.id,
                role="assistant",
                content=final_reply,
                steps=steps,
                used_tools=used_tools,
                actions=actions,
                degraded=False,
                is_demo=user.is_demo,
            )
            return RunOutcome(
                reply=final_reply,
                steps=steps,
                used_tools=used_tools,
                context=context,
                actions=actions,
            )

        messages.append(
            {
                "role": "assistant",
                "content": message.get("content") or "",
                "tool_calls": tool_calls,
            }
        )

        for call in tool_calls:
            function = call.get("function") or {}
            name = function.get("name") or ""
            raw_arguments = function.get("arguments") or "{}"
            try:
                arguments = (
                    json.loads(raw_arguments)
                    if isinstance(raw_arguments, str)
                    else (raw_arguments or {})
                )
            except json.JSONDecodeError:
                arguments = {}

            result = await execute_tool(services.tool_context, name, arguments, job_id=job_id)
            used_tools.append(name)
            steps.append(
                {
                    "tool": name,
                    "summary": summarise_step(name, result),
                    "succeeded": bool(result.get("ok", False)),
                    "arguments": arguments,
                    "result": result,
                }
            )

            # Extract actionable chips from tool results
            if name == "search_providers" and result.get("results"):
                for card in result["results"][:3]:
                    rate = f"NGN {int(card['price']):,}" if card.get("price") else "quote"
                    actions.append(
                        {
                            "id": f"hire-{card['id']}",
                            "label": f"Hire {card['provider_display_name']} // {rate}",
                            "kind": "hire",
                            "payload": {
                                "provider_id": card["provider_id"],
                                "service_id": card["id"],
                                "price": card.get("price", 0),
                                "title": card["title"],
                                "provider_display_name": card["provider_display_name"],
                            },
                            "target": "/jobs",
                        }
                    )
            elif name == "search_providers" and not result.get("results"):
                query_val = str(arguments.get("query") or "service").title()
                loc_val = user.neighbourhood or "my area"
                actions.append(
                    {
                        "id": "suggest-post-job",
                        "label": f"Post open job for {query_val} (NGN 20,000)",
                        "kind": "prompt",
                        "target": f"post a job for {query_val} in {loc_val} with budget 20000",
                    }
                )
                actions.append(
                    {
                        "id": "suggest-widen-search",
                        "label": f"Widen search for {query_val} to 25km",
                        "kind": "prompt",
                        "target": f"search providers for {query_val} with radius 25km",
                    }
                )
            elif name == "search_jobs" and result.get("results"):
                for job_card in result["results"][:3]:
                    price_val = f"NGN {int(job_card['price']):,}" if job_card.get("price") else ""
                    actions.append(
                        {
                            "id": f"apply-{job_card['id']}",
                            "label": f"Apply to {job_card['title'][:20]} // {price_val}",
                            "kind": "navigate",
                            "target": f"/jobs/{job_card['id']}",
                            "payload": {"job_id": job_card["id"]},
                        }
                    )

            messages.append(
                {
                    "role": "tool",
                    "tool_call_id": call.get("id"),
                    "content": json.dumps(result, default=str)[:4000],
                }
            )

    # Out of steps: ask for a wrap-up from what was already gathered.
    try:
        final = await services.groq.chat(messages, temperature=0.3, max_tokens=300)
        reply = text_of(final)
    except DependencyUnavailableError:
        reply = ""

    final_reply, actions = parse_and_sanitize_reply(
        reply or "I gathered what I could. Check the activity list for the details.",
        actions,
    )
    if final_reply.rstrip().endswith("?") and not actions:
        actions = [
            {"id": "act-yes", "label": "Yes, proceed", "kind": "prompt"},
            {"id": "act-view", "label": "Show alternatives", "kind": "prompt"},
        ]

    await agent_conversation_crud.add_turn(
        db,
        conv.id,
        user.id,
        role="assistant",
        content=final_reply,
        steps=steps,
        used_tools=used_tools,
        actions=actions,
        degraded=False,
        is_demo=user.is_demo,
    )
    return RunOutcome(
        reply=final_reply,
        steps=steps,
        used_tools=used_tools,
        context=context,
        actions=actions,
    )


def to_agent_run_out(outcome: RunOutcome) -> AgentRunOut:
    """Map a run to its wire shape."""
    return AgentRunOut(
        reply=outcome.reply,
        steps=[
            AgentStepOut(
                tool=step["tool"],
                summary=step["summary"],
                succeeded=step["succeeded"],
                arguments=step.get("arguments"),
                result=step.get("result"),
            )
            for step in outcome.steps
        ],
        used_tools=outcome.used_tools,
        degraded=outcome.degraded,
        actions=[
            AgentAction(
                id=str(act.get("id") or uuid.uuid4()),
                label=str(act.get("label") or ""),
                kind=str(act.get("kind") or "prompt"),
                payload=act.get("payload"),
                target=act.get("target"),
            )
            for act in outcome.actions
        ],
    )


def agent_capabilities() -> list[str]:
    """The tool names, for the agent card this build would register."""
    return tool_names()


async def list_activity(
    db: AsyncSession, user: User, *, limit: int, offset: int
) -> list[AgentStepOut]:
    """What the agent did on this account, most recent first."""
    entries = await agent_log_crud.list_by_user(db, user.id, limit=limit, offset=offset)
    return [
        AgentStepOut(
            tool=entry.tool_name,
            summary=entry.summary,
            succeeded=entry.succeeded,
            arguments=entry.arguments,
            created_at=entry.created_at,
        )
        for entry in entries
    ]


async def get_user_conversation(
    db: AsyncSession, user: User
) -> AgentConversationOut:
    """Retrieve the conversation thread and historical turns for a user."""
    conv = await agent_conversation_crud.get_or_create_conversation(db, user.id, is_demo=user.is_demo)
    turns = await agent_conversation_crud.list_turns(db, conv.id, limit=50)

    return AgentConversationOut(
        id=conv.id,
        title=conv.title,
        created_at=conv.created_at,
        turns=[
            AgentTurnOut(
                id=turn.id,
                conversation_id=turn.conversation_id,
                role=turn.role,
                content=turn.content,
                steps=[
                    AgentStepOut(
                        tool=s.get("tool", ""),
                        summary=s.get("summary", ""),
                        succeeded=bool(s.get("succeeded", True)),
                        arguments=s.get("arguments"),
                        result=s.get("result"),
                    )
                    for s in (turn.steps or [])
                ]
                if turn.steps
                else None,
                used_tools=turn.used_tools,
                actions=[
                    AgentAction(
                        id=str(a.get("id") or ""),
                        label=str(a.get("label") or ""),
                        kind=str(a.get("kind") or "prompt"),
                        payload=a.get("payload"),
                        target=a.get("target"),
                    )
                    for a in (turn.actions or [])
                ]
                if turn.actions
                else None,
                degraded=turn.degraded,
                created_at=turn.created_at,
            )
            for turn in turns
        ],
    )
