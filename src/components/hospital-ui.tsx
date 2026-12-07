import type { ReactNode } from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Priority } from "@/services/api";

export function PageHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow: string;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="eyebrow">{eyebrow}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-normal text-foreground">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">{description}</p>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export function MetricCard({
  label,
  value,
  supporting,
  icon,
  tone = "teal",
}: {
  label: string;
  value: string | number;
  supporting: string;
  icon: ReactNode;
  tone?: "teal" | "blue" | "amber" | "red";
}) {
  return (
    <section className="metric-panel">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="mt-3 text-3xl font-semibold tabular-nums text-foreground">{value}</p>
        </div>
        <span className={cn("metric-icon", `metric-icon--${tone}`)} aria-hidden="true">
          {icon}
        </span>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">{supporting}</p>
    </section>
  );
}

export function PriorityBadge({ priority }: { priority: Priority | string }) {
  const tone = priority.toLowerCase();
  return <Badge className={cn("priority-badge", `priority-badge--${tone}`)}>{priority}</Badge>;
}

export function StatusBadge({ children, tone = "neutral" }: { children: ReactNode; tone?: "good" | "warn" | "neutral" }) {
  return <span className={cn("status-badge", `status-badge--${tone}`)}>{children}</span>;
}

export function SectionTitle({
  title,
  supporting,
  action,
}: {
  title: string;
  supporting?: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-base font-semibold text-foreground">{title}</h2>
        {supporting ? <p className="mt-1 text-sm text-muted-foreground">{supporting}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function formatDateTime(value: string): string {
  const [date, time] = value.split("T");
  if (!date) return value;
  const parsedDate = new Date(`${date}T00:00:00`);
  const dateLabel = new Intl.DateTimeFormat("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(parsedDate);
  return `${dateLabel} · ${time ?? ""}`;
}

export function formatTimeRange(start: string, end: string): string {
  return `${start.split("T")[1] ?? start} – ${end.split("T")[1] ?? end}`;
}

export function FormField({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="form-field">
      <span>{label}</span>
      {children}
    </label>
  );
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="empty-state">
      <p className="font-medium text-foreground">{title}</p>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
    </div>
  );
}