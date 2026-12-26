import {
  BarChart3,
  BookOpen,
  Building2,
  FileText,
  Handshake,
  LayoutDashboard,
  Megaphone,
  Scale,
  Settings,
  Sparkles,
  Users,
  Wallet,
  Workflow,
} from "lucide-react";

const icons = [
  LayoutDashboard,
  Handshake,
  Megaphone,
  Building2,
  Workflow,
  Wallet,
  Users,
  BookOpen,
  BarChart3,
  FileText,
  Scale,
  Sparkles,
  Settings,
];

export function ModuleIcon({ index }: { index: number }) {
  const Icon = icons[index] ?? LayoutDashboard;
  return <Icon aria-hidden="true" className="gh-module-icon" size={20} />;
}
