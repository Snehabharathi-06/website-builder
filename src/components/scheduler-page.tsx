import { useState } from "react";
import { CalendarClock, CircleCheck, Play, RotateCcw, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState, PageHeading, PriorityBadge, SectionTitle, StatusBadge, formatDateTime, formatTimeRange } from "@/components/hospital-ui";
import { useHospitalData } from "@/contexts/hospital-data";
import type { SchedulingResult } from "@/services/api";

export function SchedulerPage() {
  const { state, previewSchedule, runAndConfirmSchedule } = useHospitalData();
  const [result, setResult] = useState<SchedulingResult | null>(null);
  const [notice, setNotice] = useState("");
  const [running, setRunning] = useState(false);

  function handlePreview() {
    setResult(previewSchedule());
    setNotice("Dry run complete — no bookings were changed.");
  }

  async function handleRun() {
    setRunning(true);
    try {
      const runResult = await runAndConfirmSchedule();
      setResult(runResult);
      setNotice("Schedule confirmed. Booked appointments are now in Confirmed Bookings.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <>
      <PageHeading
        eyebrow="Priority scheduler"
        title="Schedule appointments"
        description="Preview assignments without changing data, or run the scheduler to confirm available slots."
        action={<span className="queue-count"><CalendarClock className="size-4" aria-hidden="true" />{state.appointments.length} pending</span>}
      />

      <section className="scheduler-control-panel">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <p className="eyebrow">Scheduling run</p>
            <h2 className="mt-2 text-lg font-semibold text-foreground">Assign the highest-priority requests first</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">The engine observes doctor specialties, leave, blocked periods, working hours, and existing bookings.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={handlePreview}>
              <RotateCcw aria-hidden="true" />Preview schedule · Dry run
            </Button>
            <Button type="button" onClick={handleRun} disabled={running || state.appointments.length === 0}>
              <Play aria-hidden="true" />{running ? "Scheduling…" : "Run & confirm schedule"}
            </Button>
          </div>
        </div>
        {notice ? (
          <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-border pt-4 text-sm text-foreground" role="status">
            {result?.dryRun ? <Sparkles className="size-4 text-primary" aria-hidden="true" /> : <CircleCheck className="size-4 text-primary" aria-hidden="true" />}
            {notice}
          </div>
        ) : null}
      </section>

      {result ? (
        <>
          <div className="mt-5 grid gap-3 sm:grid-cols-3">
            <div className="result-stat"><span>Requests processed</span><strong>{result.pending}</strong></div>
            <div className="result-stat"><span>Scheduled</span><strong>{result.booked}</strong></div>
            <div className="result-stat"><span>Unscheduled</span><strong>{result.unscheduled}</strong></div>
          </div>

          <div className="mt-6 grid gap-6 xl:grid-cols-2">
            <section className="content-panel">
              <SectionTitle
                title="Scheduled slots"
                supporting={`${result.booked} request${result.booked === 1 ? "" : "s"} assigned to an available doctor.`}
                action={<StatusBadge tone="good">{result.dryRun ? "Preview" : "Confirmed"}</StatusBadge>}
              />
              {result.bookedAppointments.length === 0 ? (
                <EmptyState title="No slots assigned" description="No pending requests could be scheduled with the current doctor availability." />
              ) : (
                <div className="space-y-3">
                  {result.bookedAppointments.map((slot) => (
                    <article key={slot.appointmentId} className="schedule-row">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-foreground">Patient #{slot.patientId}</span>
                            <PriorityBadge priority={slot.priority} />
                            {slot.moved ? <Badge className="moved-badge">Moved</Badge> : null}
                          </div>
                          <p className="mt-1 text-sm text-muted-foreground">{slot.specialization} · {slot.doctorName}</p>
                        </div>
                        <span className="text-xs text-muted-foreground">REQ-{slot.appointmentId}</span>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-sm">
                        <span className="font-medium tabular-nums text-foreground">{formatTimeRange(slot.start, slot.end)}</span>
                        {slot.moved ? (
                          <span className="text-xs text-muted-foreground">Originally {formatDateTime(slot.requestedTime)}</span>
                        ) : (
                          <span className="text-xs text-muted-foreground">Requested slot honored</span>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section className="content-panel">
              <SectionTitle title="Unscheduled requests" supporting="These requests remain in the queue for a later run." />
              {result.unscheduledAppointments.length === 0 ? (
                <EmptyState title="No unscheduled requests" description="Every request found a free slot with an available doctor." />
              ) : (
                <div className="space-y-3">
                  {result.unscheduledAppointments.map((request) => (
                    <article key={request.appointmentId} className="unscheduled-row">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-semibold text-foreground">Patient #{request.patientId}</span>
                        <PriorityBadge priority={request.priority} />
                      </div>
                      <p className="mt-2 text-sm text-muted-foreground">{request.specialization} · {formatDateTime(request.requestedTime)}</p>
                      <p className="mt-3 text-sm font-medium text-destructive">{request.message}</p>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </div>
        </>
      ) : (
        <div className="mt-6 content-panel">
          <EmptyState title="Ready to schedule" description="Run a dry preview to see proposed slots before confirming any bookings." />
        </div>
      )}
    </>
  );
}