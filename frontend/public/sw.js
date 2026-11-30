// Service Worker for ProxID Push Notifications and Offline Shell
// Pure ASCII only.

var CACHE_NAME = 'proxid-appshell-v5';
var APP_SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icon.png',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/pwa-maskable-512x512.png',
  '/badge-96x96.png',
  '/badge-72x72.png',
  '/banners/proxid-notification-banner.png',
  '/brands/concordium.svg'
];

// Why IndexedDB instead of localStorage?
// Service Workers execute in a ServiceWorkerGlobalScope off the main browser thread.
// The W3C Web Storage specification (localStorage and sessionStorage) is entirely
// synchronous and blocking, and is therefore strictly prohibited in Service Worker contexts.
// IndexedDB is asynchronous, non-blocking, and accessible to both Window and ServiceWorker scopes.
function getStoredAuthToken() {
  return new Promise(function(resolve) {
    if (typeof indexedDB === 'undefined') {
      return resolve(null);
    }
    try {
      var req = indexedDB.open('proxid_auth', 1);
      req.onupgradeneeded = function(e) {
        var db = e.target.result;
        if (!db.objectStoreNames.contains('auth')) {
          db.createObjectStore('auth');
        }
      };
      req.onsuccess = function(e) {
        var db = e.target.result;
        try {
          var tx = db.transaction('auth', 'readonly');
          var store = tx.objectStore('auth');
          var getReq = store.get('session_token');
          getReq.onsuccess = function() {
            resolve(getReq.result || null);
          };
          getReq.onerror = function() {
            resolve(null);
          };
        } catch (err) {
          resolve(null);
        }
      };
      req.onerror = function() {
        resolve(null);
      };
    } catch (e) {
      resolve(null);
    }
  });
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(APP_SHELL_ASSETS).catch(() => {});
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  var url = new URL(event.request.url);

  // Skip API requests from shell cache (API requests handled by TanStack Query or network)
  if (url.pathname.startsWith('/api/')) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(function () {
        return caches.match('/index.html') || caches.match('/');
      })
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then(function (cachedResponse) {
      if (cachedResponse) return cachedResponse;
      return fetch(event.request).then(function (networkResponse) {
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
          return networkResponse;
        }
        var responseToCache = networkResponse.clone();
        caches.open(CACHE_NAME).then(function (cache) {
          cache.put(event.request, responseToCache);
        });
        return networkResponse;
      }).catch(function () {
        return cachedResponse;
      });
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  if (event.data && event.data.type === 'GET_DELIVERED_NOTIFICATIONS') {
    if (event.ports && event.ports[0]) {
      event.ports[0].postMessage({
        notifications: self.__delivered_notifications || []
      });
    }
  }
  if (event.data && event.data.type === 'SIMULATE_PUSH') {
    var simData = event.data.payload || {};
    var simTitle = simData.title || 'ProxID Alert';
    var simMessage = simData.body || simData.message || 'New update from your ProxID agent';
    var simActions = simData.actions || [
      { action: 'apply', title: 'Apply Now' },
      { action: 'reply', title: 'Ask proxidAI' }
    ];
    var simOptions = {
      body: simMessage,
      icon: simData.icon || '/icon.png',
      badge: simData.badge || '/icon.png',
      data: {
        link: simData.link || '/jobs',
        actions: simActions
      },
      actions: simActions,
      tag: simData.tag || 'proxid-sim-push'
    };
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(clientList) {
      self.__delivered_notifications = self.__delivered_notifications || [];
      self.__delivered_notifications.push({
        title: simTitle,
        body: simMessage,
        tag: simOptions.tag,
        actions: simActions,
        open_windows_count: clientList.length,
        delivered_with_tab_closed: clientList.length === 0,
        timestamp: new Date().toISOString()
      });
      try {
        self.registration.showNotification(simTitle, simOptions);
      } catch (e) {}
    });
  }
  if (event.data && event.data.type === 'SCHEDULE_CLOSED_TAB_PUSH') {
    var schedDelay = event.data.delay || 1000;
    var schedPayload = event.data.payload || {};
    var schedActions = schedPayload.actions || [
      { action: 'apply', title: 'Apply Now' },
      { action: 'reply', title: 'Ask proxidAI' }
    ];
    setTimeout(function() {
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(clientList) {
        var notif = {
          title: schedPayload.title || 'Work Match Alert',
          body: schedPayload.body || 'New job matched while app was closed',
          tag: 'closed-tab-alert',
          actions: schedActions,
          open_windows_count: clientList.length,
          delivered_with_tab_closed: clientList.length === 0,
          timestamp: new Date().toISOString()
        };
        self.__delivered_notifications = self.__delivered_notifications || [];
        self.__delivered_notifications.push(notif);
        try {
          self.registration.showNotification(notif.title, {
            body: notif.body,
            tag: notif.tag,
            icon: '/icon.png',
            badge: '/icon.png',
            actions: schedActions,
            data: { link: schedPayload.link || '/jobs', actions: schedActions }
          });
        } catch (e) {}
      });
    }, schedDelay);
  }
});

self.addEventListener('push', (event) => {
  if (!event.data) return;

  var data = {};
  try {
    data = event.data.json();
  } catch (err) {
    data = { title: 'ProxID Alert', message: event.data.text() };
  }

  var origin = self.location.origin;
  var title = data.title || 'ProxID';
  var message = data.body || data.message || 'New update from your ProxID agent';
  var icon = data.icon ? new URL(data.icon, origin).href : new URL('/pwa-192x192.png', origin).href;
  var badge = data.badge ? new URL(data.badge, origin).href : new URL('/badge-96x96.png', origin).href;
  var image = data.image ? new URL(data.image, origin).href : new URL('/banners/proxid-notification-banner.png', origin).href;
  var link = data.link || data.url || '/agent';

  var actions = [];
  if (Array.isArray(data.actions) && data.actions.length > 0) {
    actions = data.actions.slice(0, 2).map(function(act) {
      return {
        action: act.action || act.kind || act.id || 'open',
        title: act.title || act.label || 'View',
        link: act.link || act.url || '',
        command: act.command || '',
        type: act.type || undefined,
        endpoint: act.endpoint || undefined,
        method: act.method || undefined,
        payload: act.payload || undefined,
        successMessage: act.successMessage || undefined,
        placeholder: act.placeholder || undefined
      };
    });
  }

  // Only attach inline reply if explicitly permitted and actions are active
  var hasReply = actions.some(function(a) { return a.action === 'reply'; });
  if (!hasReply && (data.allow_reply || (actions.length > 0 && (data.type === 'agent' || data.type === 'message')))) {
    actions.push({
      action: 'reply',
      type: 'text',
      title: 'Reply',
      placeholder: 'Ask proxidAI...'
    });
  }

  var options = {
    body: message,
    icon: icon,
    badge: badge,
    image: image,
    data: {
      link: link,
      actions: actions,
      image: image,
      job_id: data.job_id || undefined,
      job_title: data.job_title || undefined,
      notification_id: data.notification_id || undefined,
      receipt_id: data.receipt_id || undefined,
      amount: data.amount || undefined
    },
    actions: actions,
    tag: data.tag || 'proxid-notification',
    renotify: true,
    vibrate: [100, 50, 100]
  };

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(clientList) {
      self.__delivered_notifications = self.__delivered_notifications || [];
      self.__delivered_notifications.push({
        title: title,
        body: message,
        tag: options.tag,
        image: image,
        open_windows_count: clientList.length,
        delivered_with_tab_closed: clientList.length === 0,
        timestamp: new Date().toISOString()
      });
      try {
        return self.registration.showNotification(title, options);
      } catch (e) {
        return Promise.resolve();
      }
    })
  );
});

function handleExecuteAction(event, actionId, matchedAction, data) {
  return getStoredAuthToken().then(function(token) {
    if (!token) {
      return self.registration.showNotification('Authentication Required', {
        body: 'Sign in to ProxID to complete this action.',
        icon: new URL('/pwa-192x192.png', self.location.origin).href,
        badge: new URL('/badge-96x96.png', self.location.origin).href,
        actions: [{ action: 'open', title: 'Sign In', link: '/login' }],
        data: { link: '/login' }
      });
    }

    var endpoint = (matchedAction && matchedAction.endpoint) || '';
    var method = (matchedAction && matchedAction.method) || 'POST';
    var payload = (matchedAction && matchedAction.payload) || {};
    var actionTitle = (matchedAction && matchedAction.title) || actionId;
    var successMsg = (matchedAction && matchedAction.successMessage) || ('Completed: ' + actionTitle);

    if (!endpoint) {
      if (actionId.indexOf('apply') !== -1 && (data.job_id || (matchedAction && matchedAction.job_id))) {
        var jid = data.job_id || matchedAction.job_id;
        endpoint = '/api/v1/jobs/' + jid + '/apply';
        method = 'POST';
        payload = {};
        successMsg = data.job_title ? ('Applied to ' + data.job_title) : 'Application submitted successfully';
      } else if (actionId.indexOf('dismiss') !== -1 || actionId.indexOf('mark_read') !== -1) {
        if (data.notification_id) {
          endpoint = '/api/v1/notifications/' + data.notification_id + '/read';
          method = 'PATCH';
          successMsg = 'Notification dismissed';
        } else {
          return Promise.resolve();
        }
      } else if (actionId.indexOf('approve') !== -1 && (data.receipt_id || (matchedAction && matchedAction.receipt_id))) {
        endpoint = '/api/v1/payments/x402/settle';
        method = 'POST';
        payload = { receipt_id: data.receipt_id || matchedAction.receipt_id };
        successMsg = data.amount ? ('Payment approved (' + data.amount + ')') : 'Payment approved';
      } else if (actionId.indexOf('decline') !== -1) {
        if (data.notification_id) {
          endpoint = '/api/v1/notifications/' + data.notification_id + '/read';
          method = 'PATCH';
        }
        successMsg = 'Payment declined';
      } else if (actionId.indexOf('remind') !== -1) {
        endpoint = '/api/v1/agent/run';
        method = 'POST';
        payload = { command: 'Remind milestone for ' + (data.job_title || 'job') };
        successMsg = 'Reminder sent for milestone';
      } else {
        endpoint = '/api/v1/agent/run';
        method = 'POST';
        payload = { command: actionTitle };
        successMsg = 'Action completed: ' + actionTitle;
      }
    }

    var fetchUrl = new URL(endpoint, self.location.origin).href;
    var headers = {
      'Authorization': 'Bearer ' + token,
      'Accept': 'application/json'
    };
    var fetchOptions = {
      method: method,
      headers: headers
    };
    if (method !== 'GET' && method !== 'HEAD') {
      headers['Content-Type'] = 'application/json';
      fetchOptions.body = JSON.stringify(payload);
    }

    return fetch(fetchUrl, fetchOptions).then(function(res) {
      if (res.ok) {
        return self.registration.showNotification('Action Confirmed', {
          body: successMsg,
          icon: new URL('/pwa-192x192.png', self.location.origin).href,
          badge: new URL('/badge-96x96.png', self.location.origin).href,
          tag: 'confirm-' + Date.now(),
          actions: []
        });
      } else {
        return res.json().catch(function() { return {}; }).then(function(errBody) {
          var failReason = errBody.detail || errBody.message || ('Server error (' + res.status + ')');
          return self.registration.showNotification('Action Failed', {
            body: failReason,
            icon: new URL('/pwa-192x192.png', self.location.origin).href,
            badge: new URL('/badge-96x96.png', self.location.origin).href,
            tag: 'retry-' + Date.now(),
            actions: [
              {
                action: actionId,
                title: 'Retry',
                type: 'execute'
              }
            ],
            data: data
          });
        });
      }
    }).catch(function(err) {
      return self.registration.showNotification('Network Failure', {
        body: err.message || 'Could not reach ProxID server',
        icon: new URL('/pwa-192x192.png', self.location.origin).href,
        badge: new URL('/badge-96x96.png', self.location.origin).href,
        tag: 'retry-' + Date.now(),
        actions: [
          {
            action: actionId,
            title: 'Retry',
            type: 'execute'
          }
        ],
        data: data
      });
    });
  });
}

function handleInlineReply(event, replyText, data) {
  return getStoredAuthToken().then(function(token) {
    if (!token) {
      return self.registration.showNotification('Authentication Required', {
        body: 'Sign in to ProxID to chat with proxidAI.',
        icon: new URL('/pwa-192x192.png', self.location.origin).href,
        badge: new URL('/badge-96x96.png', self.location.origin).href,
        actions: [{ action: 'open', title: 'Sign In', link: '/login' }],
        data: { link: '/login' }
      });
    }

    var agentUrl = new URL('/api/v1/agent/run', self.location.origin).href;
    return fetch(agentUrl, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + token,
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({ command: replyText })
    }).then(function(res) {
      if (res.ok) {
        return res.json();
      }
      throw new Error('Agent failed to respond (' + res.status + ')');
    }).then(function(agentOut) {
      // Inline reply round trip: resolves first notification into a second follow-up notification
      // with agent reasoning and a single 'View' action, keeping the PWA in the background.
      var fullReply = (agentOut && agentOut.reply) ? agentOut.reply : 'Ready to help with verified work.';
      var cleanSummary = fullReply.replace(/[\n\r]+/g, ' ').trim();
      if (cleanSummary.length > 160) {
        cleanSummary = cleanSummary.slice(0, 157) + '...';
      }

      return self.registration.showNotification('proxidAI', {
        body: cleanSummary,
        icon: new URL('/pwa-192x192.png', self.location.origin).href,
        badge: new URL('/badge-96x96.png', self.location.origin).href,
        image: new URL('/banners/proxid-notification-banner.png', self.location.origin).href,
        tag: 'agent-reply-' + Date.now(),
        actions: [
          {
            action: 'open',
            title: 'View',
            link: '/agent'
          }
        ],
        data: {
          link: '/agent'
        }
      });
    }).catch(function(err) {
      return self.registration.showNotification('proxidAI', {
        body: 'Unable to process reply: ' + (err.message || 'Offline'),
        icon: new URL('/pwa-192x192.png', self.location.origin).href,
        badge: new URL('/badge-96x96.png', self.location.origin).href,
        tag: 'agent-error-' + Date.now(),
        actions: [
          {
            action: 'open',
            title: 'Open',
            link: '/agent'
          }
        ],
        data: { link: '/agent' }
      });
    });
  });
}

function handleOpenAction(event, matchedAction, data) {
  var targetUrl = (matchedAction && matchedAction.link) || data.link || '/agent';
  if (matchedAction && matchedAction.command) {
    targetUrl = '/agent?ask=' + encodeURIComponent(matchedAction.command);
  }
  var absoluteTargetUrl = new URL(targetUrl, self.location.origin).href;

  return self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(clientList) {
    for (var i = 0; i < clientList.length; i++) {
      var client = clientList[i];
      if ('focus' in client) {
        if (client.navigate) {
          client.navigate(absoluteTargetUrl);
        }
        return client.focus();
      }
    }
    if (self.clients.openWindow) {
      return self.clients.openWindow(absoluteTargetUrl);
    }
  });
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  var data = event.notification.data || {};
  var replyText = event.reply ? String(event.reply).trim() : '';

  // 1. Inline Reply: reaches the agent without opening the app
  if (replyText) {
    event.waitUntil(handleInlineReply(event, replyText, data));
    return;
  }

  // 2. Action Buttons or Notification Body Click
  var actionId = event.action || 'open';
  var matchedAction = null;
  if (data.actions && Array.isArray(data.actions)) {
    for (var i = 0; i < data.actions.length; i++) {
      if (data.actions[i].action === actionId) {
        matchedAction = data.actions[i];
        break;
      }
    }
  }

  // Classify action: EXECUTE vs OPEN
  var isExecute = false;
  if (matchedAction) {
    if (matchedAction.kind === 'execute' || matchedAction.type === 'execute') {
      isExecute = true;
    } else if (matchedAction.kind === 'open' || matchedAction.kind === 'navigate' || matchedAction.type === 'open') {
      isExecute = false;
    } else {
      var execVerbs = ['apply', 'approve', 'decline', 'dismiss', 'mark_read', 'accept_match', 'confirm_payment', 'remind'];
      for (var v = 0; v < execVerbs.length; v++) {
        if (actionId.toLowerCase().indexOf(execVerbs[v]) !== -1) {
          isExecute = true;
          break;
        }
      }
    }
  } else {
    var execVerbs = ['apply', 'approve', 'decline', 'dismiss', 'mark_read', 'accept_match', 'confirm_payment', 'remind'];
    for (var v = 0; v < execVerbs.length; v++) {
      if (actionId.toLowerCase().indexOf(execVerbs[v]) !== -1) {
        isExecute = true;
        break;
      }
    }
  }

  if (isExecute) {
    event.waitUntil(handleExecuteAction(event, actionId, matchedAction, data));
    return;
  }

  // 3. OPEN action: focus the PWA if running, otherwise open it
  event.waitUntil(handleOpenAction(event, matchedAction, data));
});
