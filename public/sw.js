/* Khariati Blood Bank service worker: push notifications only.
 *
 * It does NOT handle page loads or files any more. On iPhone, a service worker that answers
 * page loads can get stuck after the app was in the background, which shows a black screen.
 * Pages now load the normal way, straight from the website.
 */

self.addEventListener("install", () => self.skipWaiting());

// Remove everything older versions saved, then take over open pages
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .catch(() => {})
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "Khariati Blood Bank", body: event.data ? event.data.text() : "" };
  }
  const title = data.title || "খরিয়াটি ব্লাড ব্যাংক";
  event.waitUntil(
    self.registration.showNotification(title, {
      body: data.body || "",
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      tag: data.tag || undefined,
      renotify: Boolean(data.tag),
      vibrate: [200, 100, 200],
      data: { url: data.url || "/requests" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if ("focus" in c) {
          c.navigate(target);
          return c.focus();
        }
      }
      return self.clients.openWindow(target);
    }),
  );
});
