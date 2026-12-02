"""Agent routes: run a command, inspect the tool log, read the agent card."""

from __future__ import annotations


from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from ....core.container import Container
from ....core.errors import NotConfiguredError
from ....schemas.agent import (
    AgentCardUpdate,
    AgentConversationOut,
    AgentRunOut,
    AgentRunRequest,
    AgentStepOut,
)
from ...deps import CurrentUser, get_container, get_current_user, get_db

router = APIRouter()


@router.post("/run", response_model=AgentRunOut)
async def run(
    payload: AgentRunRequest,
    db: AsyncSession = Depends(get_db),
    container: Container = Depends(get_container),
    current_user: CurrentUser = Depends(get_current_user),
) -> AgentRunOut:
    """Ask the agent to do something, and report what it actually did.

    With no Groq key the agent answers in a degraded mode that says so, rather than
    failing the request or pretending it reasoned.
    """
    from ....services.agent_service import run_agent, to_agent_run_out

    services = container.agent_services(db, current_user)
    outcome = await run_agent(services, payload.command, job_id=payload.job_id)
    await container.concordium.audit.record(
        db,
        action="run_agent",
        subject_type="user",
        subject_id=str(current_user.id),
        outcome="success",
        actor_id=current_user.id,
        detail={"tools": outcome.used_tools, "degraded": outcome.degraded},
    )

    try:
        from ....services.notification_service import dispatch_notification

        push_actions = []
        for act in (outcome.actions or [])[:2]:
            act_id = act.get("id") or "open"
            act_label = act.get("label") or act.get("title") or "View"
            act_kind = act.get("kind") or "prompt"
            target = act.get("target") or act.get("link") or "/agent"
            command_text = target if act_kind == "prompt" else act_label
            action_link = target if act_kind == "navigate" else f"/agent?ask={command_text}"
            push_actions.append(
                {
                    "action": f"agent:{act_kind}:{act_id}",
                    "title": str(act_label)[:24],
                    "link": action_link,
                    "command": command_text if act_kind == "prompt" else "",
                }
            )

        summary = outcome.reply.replace("\n", " ").strip()
        if len(summary) > 200:
            summary = summary[:197] + "..."

        await dispatch_notification(
            db,
            container.settings,
            user_id=current_user.id,
            title="proxidAI",
            message=summary,
            link="/agent",
            type="agent",
            actions=push_actions,
            image="/banners/proxid-notification-banner.png",
        )
    except Exception:
        pass

    return to_agent_run_out(outcome)


@router.get("/conversation", response_model=AgentConversationOut)
async def conversation(
    db: AsyncSession = Depends(get_db),
    current_user: CurrentUser = Depends(get_current_user),
) -> AgentConversationOut:
    """Retrieve the current user's conversation thread with historical turns."""
    from ....services.agent_service import get_user_conversation

    return await get_user_conversation(db, current_user)


@router.get("/tools")
async def tools(container: Container = Depends(get_container)) -> dict[str, object]:
    """The tool names this build exposes, with whether the model is configured."""
    from ....services.agent_tools import tool_names

    return {
        "tools": tool_names(),
        "llm_configured": container.groq.is_available,
        "model": container.groq.model if container.groq.is_available else None,
    }


@router.get("/log", response_model=list[AgentStepOut])
async def log(
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
    container: Container = Depends(get_container),
    current_user: CurrentUser = Depends(get_current_user),
) -> list[AgentStepOut]:
    """What the agent did on this account, most recent first."""
    from ....services.agent_service import list_activity

    return await list_activity(db, current_user, limit=limit, offset=offset)


@router.get("/card")
async def card(
    db: AsyncSession = Depends(get_db),
    container: Container = Depends(get_container),
    current_user: CurrentUser = Depends(get_current_user),
) -> dict[str, object]:
    """The agent card this build would register, and whether it can be verified.

    The card is real: it lists the tools the agent actually has, the limits it runs
    under, and the badge extension block a verifier looks for. The registration is not,
    and the response says so rather than showing an invented agent id.
    """
    from ....services.agent_service import agent_capabilities
    from ....services.concordium.registry_service import build_agent_card

    card_payload = build_agent_card(
        name=getattr(current_user, "agent_name", None) or f"{current_user.display_name} agent",
        description=getattr(current_user, "agent_description", None)
        or "Books local services, messages providers and reports on jobs.",
        account_address=current_user.agent_account_address,
        owner_account=current_user.concordium_account_address,
        tool_names=agent_capabilities(),
        card_url=current_user.agent_card_url or "",
    ).to_payload()

    verification = await container.concordium.registry.verify_registered_agent(
        agent_id=current_user.cis8004_agent_id or "",
        live_card=card_payload,
        live_card_url=current_user.agent_card_url,
    )
    return {
        "card": card_payload,
        "registered": current_user.cis8004_agent_id is not None,
        "agent_id": current_user.cis8004_agent_id,
        "agent_verified": current_user.agent_verified,
        "agent_account_address": current_user.agent_account_address,
        "registry_configured": container.concordium.registry.is_configured,
        "registry_address": container.concordium.registry.expected_registry,
        "verification": {
            "valid": verification.valid,
            "checks": [
                {"name": check.name, "passed": check.passed, "detail": check.detail}
                for check in verification.checks
            ],
            "failed": verification.failed,
        },
        "spending_limits": container.spending.describe_limits(),
        "is_demo": current_user.is_demo,
    }


@router.patch("/card")
async def update_card(
    payload: AgentCardUpdate,
    db: AsyncSession = Depends(get_db),
    container: Container = Depends(get_container),
    current_user: CurrentUser = Depends(get_current_user),
) -> dict[str, object]:
    """Update editable agent card metadata owned by the caller."""
    updated = await container.users.update_agent_card_metadata(
        db,
        current_user,
        name=payload.name,
        description=payload.description,
        card_url=payload.card_url,
    )
    await container.concordium.audit.record(
        db,
        action="update_agent_card",
        subject_type="user",
        subject_id=str(current_user.id),
        outcome="success",
        actor_id=current_user.id,
        detail={"agent_name": updated.agent_name or ""},
    )
    return await card(db=db, container=container, current_user=updated)


@router.post("/register")
async def register_agent(
    db: AsyncSession = Depends(get_db),
    container: Container = Depends(get_container),
    current_user: CurrentUser = Depends(get_current_user),
) -> dict[str, object]:
    """Register the agent on chain.

    Not configured: raises ``NotConfiguredError``, which the transport renders as a 503
    with a sentence that says nothing was registered. A registration is refused without
    the agent's own account, because an agent that borrows the human's identity is
    exactly what the delegated-identity design exists to avoid.
    """
    from ....services.agent_service import agent_capabilities
    from ....services.concordium.registry_service import build_agent_card

    if not current_user.agent_account_address:
        raise NotConfiguredError(
            "the agent identity (no agent account address)", operation="register_agent"
        )
    card = build_agent_card(
        name=getattr(current_user, "agent_name", None) or f"{current_user.display_name} agent",
        description=getattr(current_user, "agent_description", None)
        or "Books local services, messages providers and reports on jobs.",
        account_address=current_user.agent_account_address,
        owner_account=current_user.concordium_account_address,
        tool_names=agent_capabilities(),
        card_url=current_user.agent_card_url or "",
    )
    registration = await container.concordium.registry.register_agent(
        account_address=current_user.agent_account_address, card=card
    )
    await container.concordium.audit.record(
        db,
        action="register_agent",
        subject_type="user",
        subject_id=str(current_user.id),
        outcome="success",
        actor_id=current_user.id,
        detail={"configured": True},
    )
    return {"agent_id": registration.agent_id, "agent_card_url": registration.agent_card_url}


@router.get("/identity")
async def agent_identity(
    container: Container = Depends(get_container),
    current_user: CurrentUser = Depends(get_current_user),
) -> dict[str, object]:
    """The agent's own scoped identity, kept separate from the human's.

    Concordium's Agent IDP issues that credential after the human reveals one attribute
    with a zero-knowledge proof. Agent IDP is DevNet only, so the boundary is left here
    and nothing is called.
    """
    return {
        "agent_account_address": current_user.agent_account_address,
        "agent_verified": current_user.agent_verified,
        "agent_verification_ref": current_user.agent_verification_ref,
        "human_verified": current_user.concordium_verified,
        "human_account_address": current_user.concordium_account_address,
        "idp_configured": bool(container.settings.FEATURE_AGENT_IDP and container.settings.CONCORDIUM_AGENT_IDP_URL),
        "separate_account": bool(
            current_user.agent_account_address
            and current_user.agent_account_address != current_user.concordium_account_address
        ),
        "is_demo": current_user.is_demo,
        "note": (
            "The agent holds its own scoped identity and its own low-balance account. It "
            "never spends from the human's account."
            if current_user.agent_account_address
            else "No agent account has been issued on this deployment."
        ),
    }


@router.get("/registry")
async def list_registry_agents(
    container: Container = Depends(get_container),
) -> list[dict[str, object]]:
    """List ProxID's two distinct agents backed by live CIS-8004 testnet lookups (12802,0)."""
    return await container.concordium.registry.list_registered_agents()


@router.post("/register-apex")
async def register_apex_agent(
    db: AsyncSession = Depends(get_db),
    container: Container = Depends(get_container),
    current_user: CurrentUser = Depends(get_current_user),
) -> dict[str, object]:
    """Register Apex Facility Services Agent on Concordium testnet CIS-8004 via facilitator."""
    from ....services.concordium.registry_service import AGENT_PROFILES

    card_url = str(AGENT_PROFILES["apex"]["card_url"])
    reg_result = await container.concordium.registry.register_agent_via_facilitator(
        agent_uri=card_url
    )
    audit_event = await container.concordium.audit.record(
        db,
        action="register_agent",
        subject_type="agent",
        subject_id=str(reg_result.get("tokenId") or "apex"),
        outcome="success",
        actor_id=current_user.id,
        detail={
            "configured": True,
            "tx_hash": str(reg_result.get("txHash") or ""),
            "verified_account": str(reg_result.get("owner") or ""),
        },
    )
    await container.concordium.audit.anchor_event(db, audit_event)
    await db.commit()
    return reg_result


@router.get("/verify-card")
async def verify_card(
    agent_key: str = Query(default="proxidai", description="Agent key: proxidai or apex"),
    tamper: bool = Query(default=False, description="Demonstrate card tampering hash mismatch"),
    container: Container = Depends(get_container),
) -> dict[str, object]:
    """Execute live five-point agent card verification against the CIS-8004 registry.

    1. Registry address is official (12802,0)
    2. Agent status is Active
    3. Card URL fetched live matches registered URL
    4. SHA-256 of fetched response bytes matches on-chain metadata_hash
    5. Owner named in card matches NFT owner
    """
    import json
    from ....services.concordium.registry_service import raw_bytes_hash

    state = await container.concordium.registry.get_registration_state(agent_key)
    if state is None:
        return {
            "registered": False,
            "agent_id": None,
            "registry_address": container.concordium.registry.expected_registry,
            "valid": False,
            "summary": "Agent could not be resolved in the CIS-8004 registry",
            "checks": [],
            "on_chain_hash": None,
            "live_hash": None,
            "hash_mismatch": False,
            "fetch_source": "unavailable",
        }

    card_json, raw_bytes, fetched_url, fetch_source = (
        await container.concordium.registry.get_agent_card_with_bytes(agent_key)
    )
    card_copy = dict(card_json or {})
    if tamper:
        card_copy["description"] = card_copy.get("description", "") + " [TAMPERED_MODIFIED_PAYLOAD]"
        card_copy["tampered"] = True
        actual_bytes = json.dumps(card_copy, indent=2).encode("utf-8")
    elif raw_bytes is not None:
        actual_bytes = raw_bytes
    else:
        actual_bytes = json.dumps(card_copy, sort_keys=True, separators=(",", ":")).encode("utf-8")

    verification = await container.concordium.registry.verify_registered_agent(
        agent_id=agent_key,
        live_card=card_copy,
        live_card_url=fetched_url or state.card_url,
        live_card_bytes=actual_bytes,
    )

    actual_hash = raw_bytes_hash(actual_bytes)
    on_chain_hash = (state.card_hash or "").lower() or None
    hash_mismatch = bool(on_chain_hash and actual_hash.lower() != on_chain_hash)
    passed_count = sum(1 for c in verification.checks if c.passed)
    total_count = len(verification.checks)

    if not state.registered:
        summary = f"Unregistered on CIS-8004 ({passed_count}/{total_count} checks passed)"
    elif verification.valid:
        summary = "5/5 on-chain verification checks passed"
    else:
        summary = f"{passed_count}/{total_count} on-chain verification checks passed"

    return {
        "registered": state.registered,
        "agent_id": state.agent_id,
        "token_address": state.token_address,
        "registry_address": state.registry_address,
        "valid": verification.valid,
        "summary": summary,
        "checks": [
            {
                "name": check.name,
                "passed": check.passed,
                "detail": check.detail,
                "on_chain_val": check.on_chain_val,
                "live_val": check.live_val,
            }
            for check in verification.checks
        ],
        "failed": verification.failed,
        "card": card_copy,
        "card_url": state.card_url,
        "fetch_source": fetch_source,
        "byte_length": len(actual_bytes),
        "on_chain_hash": on_chain_hash,
        "live_hash": actual_hash,
        "hash_mismatch": hash_mismatch,
    }
