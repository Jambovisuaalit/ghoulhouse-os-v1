import type { ReactNode } from "react";

import { Anton, Montserrat } from "next/font/google";

import { WorkspaceShell } from "./workspace-shell";

import "./foundation.css";

const anton = Anton({ subsets: ["latin"], weight: "400", variable: "--gh-font-brand" });
const montserrat = Montserrat({ subsets: ["latin"], variable: "--gh-font-heading" });

export default function FoundationLayout({ children }: { children: ReactNode }) {
  return (
    <div className={`${anton.variable} ${montserrat.variable}`}>
      <WorkspaceShell>{children}</WorkspaceShell>
    </div>
  );
}
