// SwipeHire's service worker. It only shows morning reminders (sent by the
// hourly GitHub job, scripts/send-reminders.mjs) and opens the app when one is
// tapped. It doesn't cache anything; the app keeps its own copy of postings.

self.addEventListener("push", (event) => {
  const message = event.data?.json() ?? {};
  event.waitUntil(
    self.registration.showNotification(message.title ?? "SwipeHire", {
      body: message.body ?? "",
      icon: "icons/icon-192.png",
      tag: "morning-reminder",
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      if (windows.length > 0) return windows[0].focus();
      return self.clients.openWindow("./");
    })(),
  );
});
