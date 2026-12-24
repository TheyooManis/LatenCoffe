// Android only shows notifications that come from a service worker. This one
// exists for that alone: it caches nothing and intercepts no requests.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((windows) => {
        const open = windows.find((client) =>
          new URL(client.url).pathname.startsWith("/dashboard"),
        );
        return open ? open.focus() : self.clients.openWindow("/dashboard/orders");
      }),
  );
});
