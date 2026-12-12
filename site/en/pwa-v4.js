(() => {
  "use strict";
  let deferredInstall = null;
  let registration = null;
  let optionalWarmed = false;
  const ua = navigator.userAgent || "";
  const isWeChat = /MicroMessenger/i.test(ua);
  const isIPadOS = navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  const isIOS = /iPhone|iPad|iPod/i.test(ua) || isIPadOS;

  function isStandalone() {
    return window.matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  }

  function showInstallHelp(message) {
    window.dispatchEvent(new CustomEvent("schedule:pwa-help", { detail:{ message } }));
  }

  async function requestInstall(trigger) {
    if (isStandalone()) return;
    if (isWeChat) {
      showInstallHelp(isIOS
        ? "Open the top-right menu, choose 'Open in Safari', then tap Share -> 'Add to Home Screen'."
        : "Open the top-right menu, choose 'Open in Browser', then select 'Install App' or 'Add to Home Screen'.");
      return;
    }
    if (deferredInstall) {
      const prompt = deferredInstall;
      deferredInstall = null;
      await prompt.prompt();
      await prompt.userChoice;
      return;
    }
    if (isIOS) {
      showInstallHelp("Open this page in Safari, tap Share, and choose 'Add to Home Screen'.");
      return;
    }
    showInstallHelp("Open your browser menu and select 'Install App' or 'Add to Home Screen' (Chrome, Edge, or Safari recommended).");
    trigger?.blur?.();
  }

  let updating = false;

  async function applyUpdate(toast) {
    if (updating) return;
    updating = true;
    toast.classList.add("busy");
    toast.disabled = true;
    toast.querySelector(".pwa-update-text").textContent = "Updating…";

    let reg = registration;
    try { reg = reg || await navigator.serviceWorker?.getRegistration?.(); } catch (_) {}
    const waiting = reg?.waiting;
    if (waiting) {
      await new Promise(resolve => {
        const done = () => resolve();
        navigator.serviceWorker.addEventListener("controllerchange", done, { once:true });
        setTimeout(done, 2500);
        try { waiting.postMessage({ type:"SKIP_WAITING" }); } catch (_) { done(); }
      });
    }
    try {
      for (const key of await caches.keys()) {
        if (!key.startsWith("schedule-en-pwa-")) continue;
        const cache = await caches.open(key);
        await cache.delete("/en/");
        await cache.delete("/en/index.html");
      }
    } catch (_) {}
    location.reload();
    setTimeout(() => {
      updating = false;
      toast.disabled = false;
      toast.classList.remove("busy");
      toast.querySelector(".pwa-update-text").textContent = "New schedule version available";
    }, 4000);
  }

  function ensureUpdateToast() {
    let toast = document.querySelector(".pwa-update-toast");
    if (toast) return toast;
    toast = document.createElement("button");
    toast.type = "button";
    toast.className = "pwa-update-toast";
    toast.setAttribute("aria-live", "polite");
    toast.innerHTML = "<span class=\"pwa-update-text\">New schedule version available</span><span class=\"pwa-update-action\">Update</span>";
    toast.addEventListener("click", () => applyUpdate(toast));
    document.body.append(toast);
    requestAnimationFrame(() => requestAnimationFrame(() => toast.classList.add("visible")));
    return toast;
  }

  function showWorkerUpdate(reg) {
    registration = reg;
    ensureUpdateToast();
  }

  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    deferredInstall = event;
  });
  window.addEventListener("appinstalled", () => { deferredInstall = null; });

  navigator.serviceWorker?.addEventListener("message", event => {
    if (event.data?.type === "APP_UPDATED") ensureUpdateToast();
  });

  function idle(task, timeout = 6000) {
    if ("requestIdleCallback" in window) requestIdleCallback(task, { timeout });
    else setTimeout(task, 2200);
  }

  function warmOptional() {
    if (optionalWarmed || document.hidden) return;
    const conn = navigator.connection;
    if (conn && (conn.saveData || /(^|-)2g$/.test(conn.effectiveType || ""))) return;
    optionalWarmed = true;
    idle(() => {
      if (document.body.classList.contains("optical-on") || document.hidden) return;
      navigator.serviceWorker?.controller?.postMessage({ type:"WARM_OPTIONAL" });
    });
  }

  navigator.serviceWorker?.addEventListener("controllerchange", warmOptional);
  let lastCheck = 0;
  function checkForUpdate() {
    const now = Date.now();
    if (!registration || now - lastCheck < 60000) return;
    lastCheck = now;
    registration.update?.().catch(() => {});
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) checkForUpdate(); });
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")) {
    window.addEventListener("load", () => {
      idle(async () => {
        try {
          const reg = await navigator.serviceWorker.register("/en/sw.js", { scope:"/en/" });
          registration = reg;
          if (reg.waiting && navigator.serviceWorker.controller) showWorkerUpdate(reg);
          reg.addEventListener("updatefound", () => {
            const worker = reg.installing;
            worker?.addEventListener("statechange", () => {
              if (worker.state === "installed" && navigator.serviceWorker.controller) showWorkerUpdate(reg);
            });
          });
          navigator.serviceWorker.ready.then(warmOptional).catch(() => {});
        } catch (_) {}
      });
    }, { once:true });
  }

  window.SchedulePWA = { isStandalone, requestInstall };
})();
