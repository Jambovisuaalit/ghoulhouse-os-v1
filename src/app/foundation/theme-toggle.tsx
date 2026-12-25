"use client";

import { useState } from "react";

export function ThemeToggle() {
  const [dark, setDark] = useState(false);
  return (
    <button
      aria-pressed={dark}
      className="gh-button"
      onClick={() => {
        document.documentElement.dataset.ghTheme = dark ? "light" : "dark";
        setDark(!dark);
      }}
      type="button"
    >
      Tumma tila
    </button>
  );
}
