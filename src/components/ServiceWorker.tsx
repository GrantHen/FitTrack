"use client";
import { useEffect, useState } from "react";

// Two complementary update-detection strategies:
//
// 1. Service-worker waiting state — triggered when sw.js file content changes.
//    The new SW installs but stays "waiting". We detect it and offer to activate
//    it by posting SKIP_WAITING, which triggers a controllerchange → page reload.
//
// 2. Version polling — polls /api/version every 5 minutes. The server returns
//    a token that changes on every restart (i.e. every docker deploy). Catches
//    deploys where only JS bundles changed but sw.js stayed the same.

export function ServiceWorker() {
  const [waitingSW, setWaitingSW] = useState<ServiceWorker | null>(null);
  const [serverUpdated, setServerUpdated] = useState(false);
  const showBanner = waitingSW !== null || serverUpdated;

  // ── SW registration + update detection ──────────────────────────────────────
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    navigator.serviceWorker.register("/sw.js", { scope: "/" }).then((reg) => {
      // Already a waiting SW when page loaded (e.g. user opened app after deploy)
      if (reg.waiting) setWaitingSW(reg.waiting);

      reg.addEventListener("updatefound", () => {
        const sw = reg.installing;
        if (!sw) return;
        sw.addEventListener("statechange", () => {
          if (sw.state === "installed" && navigator.serviceWorker.controller) {
            setWaitingSW(sw);
          }
        });
      });

      // Poll the SW registration for updates every 5 minutes
      const interval = setInterval(() => reg.update(), 5 * 60 * 1000);
      return () => clearInterval(interval);
    }).catch(() => {});

    // When a new SW activates, reload to load fresh assets
    let refreshing = false;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (!refreshing) {
        refreshing = true;
        window.location.reload();
      }
    });
  }, []);

  // ── Version polling ──────────────────────────────────────────────────────────
  useEffect(() => {
    let initialVersion: string | null = null;

    async function checkVersion() {
      try {
        const res = await fetch("/api/version", { cache: "no-store" });
        const { version } = await res.json();
        if (initialVersion === null) {
          initialVersion = version; // store the version we started with
        } else if (version !== initialVersion) {
          setServerUpdated(true);
        }
      } catch { /* offline — ignore */ }
    }

    checkVersion();
    const interval = setInterval(checkVersion, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // ── Apply update ─────────────────────────────────────────────────────────────
  function applyUpdate() {
    if (waitingSW) {
      // Tell waiting SW to activate — controllerchange listener above will reload
      waitingSW.postMessage("SKIP_WAITING");
    } else {
      window.location.reload();
    }
  }

  if (!showBanner) return null;

  return (
    <div className="fixed bottom-20 left-3 right-3 z-50 flex items-center justify-between rounded-2xl bg-brand px-4 py-3 shadow-xl">
      <div>
        <p className="text-sm font-bold text-black">Update available 🎉</p>
        <p className="text-xs text-black/70">Tap Refresh to get the latest version</p>
      </div>
      <button
        onClick={applyUpdate}
        className="ml-3 shrink-0 rounded-xl bg-black/20 px-4 py-2 text-sm font-bold text-black active:bg-black/30"
      >
        Refresh
      </button>
    </div>
  );
}
