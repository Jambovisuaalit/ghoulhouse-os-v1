"use client";

import { useSyncExternalStore } from "react";

const key = "gh-os-theme";
const event = "gh-theme-change";

function subscribe(callback: () => void) {
  window.addEventListener(event, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(event, callback);
    window.removeEventListener("storage", callback);
  };
}

function getTheme() {
  try {
    return localStorage.getItem(key) === "dark";
  } catch {
    return document.documentElement.dataset.ghTheme === "dark";
  }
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
