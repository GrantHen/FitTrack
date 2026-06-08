"use client";
import { useEffect } from "react";

// Registers the PWA service worker (offline shell + add-to-home-screen).
export function ServiceWorker() {
  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);
  return null;
}
