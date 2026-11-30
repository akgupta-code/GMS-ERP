/* Push-only service worker: no fetch handler and no caching, so a deploy never serves stale files. */

function readPayload(event) {
  const fallback = { body: "", tag: "approval", title: "Approval needed", url: "/bookings" };
  if (!event.data) return fallback;
  try {
    const data = event.data.json();
    return {
      body: typeof data.body === "string" ? data.body : fallback.body,
      tag: typeof data.tag === "string" && data.tag ? data.tag : fallback.tag,
      title: typeof data.title === "string" && data.title ? data.title : fallback.title,
      url: typeof data.url === "string" && data.url ? data.url : fallback.url,
    };
  } catch {
    return fallback;
  }
}

function sameOriginClients(list) {
  return list.filter((client) => {
    try {
      return new URL(client.url).origin === self.location.origin;
    } catch {
      return false;
    }
  });
}

function safeUrl(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) {
    return "/bookings";
  }
  return value;
}

self.addEventListener("push", (event) => {
  const payload = readPayload(event);
  event.waitUntil(
    (async () => {
      const windows = sameOriginClients(
        await self.clients.matchAll({ includeUncontrolled: true, type: "window" })
      );
      // Every open app window refreshes its lists and badges, focused or not.
      for (const client of windows) {
        client.postMessage({ payload, type: "approval-notification" });
      }
      // Only a focused window gets the in-app toast instead; a merely visible window is not enough.
      const focused = windows.some((client) => client.focused === true);
      if (focused) return;
      // Chrome requires a visible notification for every push when no app window is focused.
      await self.registration.showNotification(payload.title, {
        badge: "/icon-192.png",
        body: payload.body,
        data: { url: safeUrl(payload.url) },
        icon: "/icon-192.png",
        renotify: true,
        tag: payload.tag,
      });
    })()
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = safeUrl(event.notification.data?.url);
  event.waitUntil(
    (async () => {
      const windows = sameOriginClients(
        await self.clients.matchAll({ includeUncontrolled: true, type: "window" })
      );
      const existing = windows.find((client) => client.focused) || windows[0];
      if (existing) {
        try {
          // Already on the target path: focus it, so an in-progress form is not reloaded.
          if (new URL(existing.url).pathname === new URL(url, self.location.origin).pathname) {
            await existing.focus();
            return;
          }
          if ("navigate" in existing) {
            const navigated = await existing.navigate(url);
            if (navigated && "focus" in navigated) {
              await navigated.focus();
              return;
            }
          }
        } catch {
          // Fall through to a new window.
        }
      }
      await self.clients.openWindow(url);
    })()
  );
});
