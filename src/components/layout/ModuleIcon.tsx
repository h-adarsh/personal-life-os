import {
  BarChart3,
  BookOpen,
  CalendarClock,
  CalendarDays,
  CheckSquare,
  Dumbbell,
  Flame,
  Home,
  Repeat,
  Settings,
  Target,
  UtensilsCrossed,
  Wallet,
  type LucideProps,
} from "lucide-react";
import type { ModuleIconKey } from "@/lib/modules";

const ICON_MAP = {
  home: Home,
  planner: CalendarClock,
  tasks: CheckSquare,
  habits: Flame,
  goals: Target,
  calendar: CalendarDays,
  finance: Wallet,
  fitness: Dumbbell,
  meals: UtensilsCrossed,
  routines: Repeat,
  journal: BookOpen,
  analytics: BarChart3,
  settings: Settings,
} as const;

interface ModuleIconProps extends LucideProps {
  icon: ModuleIconKey;
}

export function ModuleIcon({ icon, ...props }: ModuleIconProps) {
  const IconComponent = ICON_MAP[icon];
  return <IconComponent aria-hidden="true" {...props} />;
}
