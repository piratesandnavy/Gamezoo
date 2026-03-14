// Push notification handler for GameZoo PWA service worker
// This file is injected into the service worker by vite-plugin-pwa

self.addEventListener("push", (event) => {
  const data = event.data?.json() ?? {};
  event.waitUntil(
    self.registration.showNotification(data.title || "GameZoo", {
      body: data.body || "New games are waiting!",
      icon: "/pwa-icon-512.png",
      badge: "/pwa-icon-512.png",
      data: { url: data.url || "/" },
      actions: [
        { action: "play", title: "🎮 Play Now" },
        { action: "dismiss", title: "Later" },
      ],
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  if (event.action === "dismiss") return;

  event.waitUntil(
    clients.matchAll({ type: "window" }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.includes(self.location.origin) && "focus" in client) {
          client.navigate(event.notification.data.url);
          return client.focus();
        }
      }
      return clients.openWindow(event.notification.data.url);
    })
  );
});
