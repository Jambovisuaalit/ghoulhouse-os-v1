"use client";

import { useSyncExternalStore } from "react";

import { applyThemeMode } from "@/lib/preferences/theme-utils";

const key = "gh-os-theme";
const event = "gh-theme-change";

function getTheme() {
  // The rendered theme is authoritative even when browser storage is blocked/full.
  return document.documentElement.dataset.ghTheme === "dark";
}

function subscribe(callback: () => void) {
  function synchronize() {
    try {
      const theme = localStorage.getItem(key) === "dark" ? "dark" : "light";
      document.documentElement.dataset.ghTheme = theme;
      applyThemeMode(theme);
    } catch {
      // Keep the current page's theme when storage is unavailable.
    }
    callback();
  }
  function handleStorage(change: StorageEvent) {
    if (change.key !== key && change.key !== null) return;
    // Ignore sessionStorage events; access to localStorage itself may be blocked.
    try {
      if (change.storageArea !== window.localStorage) return;
    } catch {
      return;
    }
    synchronize();
  }
  synchronize();
  window.addEventListener(event, callback);
  window.addEventListener("storage", handleStorage);
  window.addEventListener("pageshow", synchronize);
  return () => {
    window.removeEventListener(event, callback);
    window.removeEventListener("storage", handleStorage);
    window.removeEventListener("pageshow", synchronize);
  };
}

export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, getTheme, () => false);
  return (
    <button
      aria-pressed={dark}
      className="gh-button"
      onClick={() => {
        const next = dark ? "light" : "dark";
        document.documentElement.dataset.ghTheme = next;
        applyThemeMode(next);
        try {
          localStorage.setItem(key, next);
        } catch {
          // Theme remains available for the current page.
        }
        window.dispatchEvent(new Event(event));
      }}
      type="button"
    >
      Tumma tila
    </button>
  );
}
