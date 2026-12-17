import { Activity, CalendarCheck2, ClipboardList, HeartPulse, Stethoscope, Users } from "lucide-react";
import { Link } from "@tanstack/react-router";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MetricCard, PageHeading, PriorityBadge, SectionTitle, StatusBadge, formatDateTime, formatTimeRange } from "@/components/hospital-ui";
import { useHospitalData } from "@/contexts/hospital-data";
import { sortAppointments } from "@/services/api";

export function OverviewPage() {
  const { state } = useHospitalData();
  const activeDoctors = state.doctors.filter((doctor) => !doctor.onLeave).length;
  const onLeaveDoctors = state.doctors.length - activeDoctors;
  const highPriority = state.appointments.filter((item) => item.priority !== "ROUTINE").length;
  const queue = sortAppointments(state.appointments).slice(0, 5);

  return (
    <>
      <PageHeading
        eyebrow="Outpatient Command Center"
        title="Overview"
        description="A live view of clinical capacity, incoming requests, and confirmed visits."
        action={
          <Link to="/scheduler">
            <Button type="button">
              <Activity aria-hidden="true" />
              Open scheduler
            </Button>
          </Link>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Total doctors"
          value={state.doctors.length}
          supporting={`${activeDoctors} active \u00B7 ${onLeaveDoctors} on leave`}
          icon={<Stethoscope className="size-5" />}
          tone="teal"
        />
        <MetricCard
          label="Pending requests"
          value={state.appointments.length}
          supporting="Waiting to be assigned a slot"
          icon={<ClipboardList className="size-5" />}
          tone="blue"
        />
        <MetricCard
          label="Confirmed bookings"
          value={state.bookings.length}
          supporting="Scheduled for the selected day"
          icon={<CalendarCheck2 className="size-5" />}
          tone="teal"
        />
        <MetricCard
          label="High-priority queue"
          value={highPriority}
          supporting="Emergency and urgent requests"
          icon={<HeartPulse className="size-5" />}
          tone="red"
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.8fr)]">
        <section className="content-panel">
          <SectionTitle title="Scheduling engine" supporting="Two stages turn the queue into conflict-free appointments." />
          <div className="engine-flow">
            <div className="engine-stage">
              <span className="engine-stage-number">01</span>
              <div>
                <p className="text-sm font-semibold text-foreground">PriorityQueue ordering</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Emergency (3) \u2192 Urgent (2) \u2192 Routine (1)
                </p>
                <p className="mt-1 text-xs leading-5 text-muted-foreground">
                  Then waiting time, longest first \u00B7 requested time, earliest first
                </p>
              </div>
            </div>
            <div className="engine-connector" aria-hidden="true"><span /></div>
            <div className="engine-stage">
              <span className="engine-stage-number engine-stage-number--blue">02</span>
              <div>
                <p className="text-sm font-semibold text-foreground">Conflict-free assignment</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Match specialties, check leave and unavailable periods, then find the earliest free slot.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <StatusBadge tone="good">Available doctors only</StatusBadge>
                  <StatusBadge tone="neutral">No overlapping visits</StatusBadge>
                </div>
              </div>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="health-dot" />
              <span>GET /api/health</span>
              <Badge variant="outline" className="font-mono text-[10px]">&#123;"status":"UP"&#125;</Badge>
            </div>
            <StatusBadge tone="good">Ready \u00B7 Mock mode</StatusBadge>
          </div>
        </section>

        <section className="content-panel">
          <SectionTitle
            title="Priority queue"
            supporting="Sorted using the scheduling engine rules."
            action={
              <Link to="/appointments" className="text-xs font-semibold text-primary hover:underline">
                View all
              </Link>
            }
          />
          {queue.length === 0 ? (
            <div className="empty-state">No pending appointment requests.</div>
          ) : (
            <div className="divide-y divide-border">
              {queue.map((appointment, index) => (
                <div key={appointment.id} className="flex items-center gap-3 py-3 first:pt-1 last:pb-1">
                  <span className="queue-rank">{String(index + 1).padStart(2, "0")}</span>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-foreground">Patient #{appointment.patientId}</p>
                      <PriorityBadge priority={appointment.priority} />
                    </div>
                    <p className="mt-1 truncate text-xs text-muted-foreground">
                      {appointment.specialization} \u00B7 {formatDateTime(appointment.requestedTime)}
                    </p>
                  </div>
                  <span className="hidden text-xs tabular-nums text-muted-foreground sm:block">{appointment.waitingMinutes}m waiting</span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="mt-6 content-panel">
        <SectionTitle
          title="Confirmed schedule"
          supporting="Todayâ€™s confirmed doctor assignments."
          action={
            <Link to="/bookings">
              <Button type="button" variant="outline" size="sm">Open bookings</Button>
            </Link>
          }
        />
        {state.bookings.length === 0 ? (
          <div className="empty-state flex flex-col items-center">
            <CalendarCheck2 className="mb-2 size-5 text-muted-foreground" aria-hidden="true" />
            <p className="font-medium text-foreground">No bookings confirmed yet</p>
            <p className="mt-1 text-sm text-muted-foreground">Preview the queue, then confirm the schedule.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[640px]">
              <thead><tr><th>Patient</th><th>Specialty</th><th>Doctor</th><th>Visit time</th><th>Priority</th></tr></thead>
              <tbody>
                {[...state.bookings].sort((a, b) => a.start.localeCompare(b.start)).map((booking) => (
                  <tr key={booking.id}>
                    <td>#{booking.patientId}</td>
                    <td>{booking.specialization}</td>
                    <td>{booking.doctorName}</td>
                    <td>{formatTimeRange(booking.start, booking.end)}</td>
                    <td><PriorityBadge priority={booking.priority} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}