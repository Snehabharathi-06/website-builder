import type { ReactNode } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import {
  Activity,
  CalendarCheck2,
  CalendarClock,
  ClipboardList,
  LayoutDashboard,
  RefreshCw,
  Stethoscope,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { useHospitalData } from "@/contexts/hospital-data";
import { cn } from "@/lib/utils";
import { StatusBadge } from "@/components/hospital-ui";

const navigation = [
  { to: "/", label: "Overview", icon: LayoutDashboard },
  { to: "/doctors", label: "Doctors", icon: Stethoscope },
  { to: "/appointments", label: "Appointments", icon: ClipboardList },
  { to: "/scheduler", label: "Scheduler", icon: CalendarClock },
  { to: "/bookings", label: "Bookings", icon: CalendarCheck2 },
] as const;

export function HospitalShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { resetDemoData, backendConnected } = useHospitalData();

  return (
    <div className="min-h-screen bg-background text-foreground lg:grid lg:grid-cols-[252px_minmax(0,1fr)]">
      <aside className="app-sidebar">
        <Link to="/" className="app-brand" aria-label="Hospital Scheduling Optimizer overview">
          <span className="app-brand-mark">
            <Activity className="size-5" aria-hidden="true" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold leading-5">Hospital Scheduling</span>
            <span className="block text-xs leading-5 text-sidebar-foreground/65">Optimizer</span>
          </span>
        </Link>

        <div className="px-4 pb-2 pt-6 text-[11px] font-semibold uppercase tracking-normal text-sidebar-foreground/50">
          Operations
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:overflow-visible" aria-label="Main navigation">
          {navigation.map(({ to, label, icon: Icon }) => {
            const active = pathname === to;
            return (
              <Link
                key={to}
                to={to}
                aria-current={active ? "page" : undefined}
                className={cn("app-nav-link", active && "app-nav-link--active")}
              >
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="app-sidebar-footer hidden lg:block">
          <div className="flex items-center gap-2 text-xs font-medium text-sidebar-foreground/75">
            <span className="status-dot" />
            {backendConnected ? "Connected to MySQL" : "Local workspace"}
          </div>
          <p className="mt-2 text-xs leading-5 text-sidebar-foreground/50">Outpatient Operations</p>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="app-topbar">
          <div className="min-w-0">
            <p className="text-xs font-medium text-muted-foreground">Outpatient Clinical Scheduling</p>
            <p className="mt-0.5 text-sm font-semibold text-foreground">Hospital Operations</p>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3">
            <StatusBadge tone="good">
              <span className="status-dot" />
              {backendConnected ? "Spring Boot + MySQL Live" : "Backend offline · Demo mode"}
            </StatusBadge>
            <Button type="button" variant="outline" size="sm" onClick={resetDemoData}>
              <RefreshCw aria-hidden="true" />
              <span className="hidden sm:inline">Refresh</span>
            </Button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1480px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}