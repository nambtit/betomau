// Generated from src/entries/refresh.ts by tools/build-assets.ts. Edit the source, not this file.
"use strict";
(() => {
  // src/app/site-reset.ts
  var OFFLINE_CACHE_PREFIX = "be-to-mau-";
  async function removeOfflineCopy() {
    if ("serviceWorker" in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((registration) => registration.unregister()));
    }
    if ("caches" in window) {
      const names = (await caches.keys()).filter((name) => name.startsWith(OFFLINE_CACHE_PREFIX));
      await Promise.all(names.map((name) => caches.delete(name)));
    }
  }
  async function refetchStartupFiles() {
    if (!location.protocol.startsWith("http")) return;
    const urls = /* @__PURE__ */ new Set([`${location.origin}${location.pathname}`]);
    document.querySelectorAll("script[src]").forEach((script) => {
      if (script instanceof HTMLScriptElement) urls.add(script.src);
    });
    document.querySelectorAll('link[rel~="stylesheet"][href]').forEach((link) => {
      if (link instanceof HTMLLinkElement) urls.add(link.href);
    });
    await Promise.all([...urls].map((url) => fetch(url, { cache: "reload" }).catch(() => null)));
  }
  async function resetSite() {
    await removeOfflineCopy().catch(() => {
    });
    await refetchStartupFiles();
  }

  // src/entries/refresh.ts
  var params = new URLSearchParams(location.search);
  if (params.has("refresh")) {
    window.BCB_REFRESHING = true;
    params.delete("refresh");
    const query = params.toString();
    const target = `${location.pathname}${query ? `?${query}` : ""}${location.hash}`;
    const start = () => {
      let storedLang = null;
      try {
        storedLang = localStorage.getItem("bcb:lang");
      } catch {
      }
      const vietnamese = storedLang ? storedLang === '"vi"' : navigator.language.toLowerCase().startsWith("vi");
      const app = document.getElementById("app");
      if (app) app.textContent = vietnamese ? "Đang làm mới trang web..." : "Refreshing the site...";
      resetSite().finally(() => location.replace(target));
    };
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
    else start();
  }
})();
