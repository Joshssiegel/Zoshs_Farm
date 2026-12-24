/**
 * Registers the service worker (production builds only) and applies new versions when `canReload`
 * allows. A version that has to wait is applied when the app goes to the background, or else the
 * next time it is opened.
 *
 * This uses the browser's API directly: the plugin's helper never reloads a page that had no
 * service worker when it loaded, which is every player's first visit.
 */
export function keepUpdated(canReload: (hidden: boolean, touched: boolean) => boolean): void {
  // Missing in development, over plain HTTP and in some private modes.
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;

  const workers = navigator.serviceWorker;
  let registration: ServiceWorkerRegistration | undefined;
  let controlled = workers.controller !== null;
  /** A newer version has taken over, and this page is still the old one. */
  let stale = false;
  let touched = false;

  let watched: ServiceWorker | null = null;

  const apply = () => {
    if (!canReload(document.hidden, touched)) return;
    if (stale) {
      stale = false;
      window.location.reload();
    } else {
      // Asks a downloaded version to take over, which comes back as `controllerchange`.
      registration?.waiting?.postMessage({ type: 'SKIP_WAITING' });
    }
  };

  for (const type of ['pointerdown', 'keydown']) {
    window.addEventListener(type, () => (touched = true), { capture: true });
  }
  workers.addEventListener('controllerchange', () => {
    // The first worker to take over is this page's own version.
    if (controlled) stale = true;
    controlled = true;
    apply();
  });
  document.addEventListener('visibilitychange', () => {
    apply();
    // An installed app can stay open for days, so look again each time it comes back.
    if (!document.hidden) registration?.update().catch(() => {});
  });

  /** Applies a downloading version once it is ready. Safe to call twice for the same worker. */
  const watch = (worker: ServiceWorker | null) => {
    if (!worker || worker === watched) return;
    watched = worker;
    worker.addEventListener('statechange', () => {
      if (worker.state === 'installed') apply();
    });
  };

  workers
    .register('./sw.js')
    .then((found) => {
      registration = found;
      found.addEventListener('updatefound', () => watch(found.installing));
      // An install may have started before we were listening.
      watch(found.installing);
      apply();
    })
    .catch(() => {
      // Without a service worker the game still runs, just not offline.
    });
}
