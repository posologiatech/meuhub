import {
  Search,
  Bot,
  FileCheck,
  HeartPulse,
  Users,
  RefreshCw,
  Lightbulb,
  Globe,
  BookOpen,
  Brain,
  GraduationCap,
  Beaker,
  type LucideIcon,
} from "lucide-react";

export const iconMap: Record<string, LucideIcon> = {
  Search,
  Bot,
  FileCheck,
  HeartPulse,
  Users,
  RefreshCw,
  Lightbulb,
  Globe,
  BookOpen,
  Brain,
  GraduationCap,
  Beaker,
};

export const getIcon = (name: string): LucideIcon => {
  return iconMap[name] || Globe;
};
