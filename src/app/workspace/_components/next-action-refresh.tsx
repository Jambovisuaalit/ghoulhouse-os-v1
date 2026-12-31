"use client";

import { useEffect } from "react";

import { useRouter } from "next/navigation";

export function NextActionRefresh() {
  const router = useRouter();
  useEffect(() => {
    const refresh = () => {
      if (!document.hidden && !document.querySelector(".gh-unsaved")) router.refresh();
    };
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, [router]);
  return (
    <button type="button" onClick={() => router.refresh()} className="gh-secondary-action">
      Päivitä suositus
    </button>
  );
}
