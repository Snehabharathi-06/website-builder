import { useState } from "react";
import { CalendarCheck2, Clock3, RotateCw, ShieldAlert, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { EmptyState, PageHeading, PriorityBadge, SectionTitle, StatusBadge, formatDateTime, formatTimeRange } from "@/components/hospital-ui";
import { useHospitalData } from "@/contexts/hospital-data";
import { previewBookingRecovery, type ConfirmedBooking, type ScheduledAppointment } from "@/services/api";

export function BookingsPage() {
  const { state, acceptRecoveryProposal, removeBooking } = useHospitalData();
  const [activeBooking, setActiveBooking] = useState<number | null>(null);
  const [proposal, setProposal] = useState<ScheduledAppointment | null>(null);
  const [recoveryMessage, setRecoveryMessage] = useState("");
  const orderedBookings = [...state.bookings].sort((a, b) => a.start.localeCompare(b.start));
  const groupedBookings = state.doctors.map((doctor) => ({
    doctor,
    bookings: orderedBookings.filter((booking) => booking.doctorId === doctor.id),
  }));

  function simulateRecovery(booking: ConfirmedBooking) {
    const nextProposal = previewBookingRecovery(booking, state.doctors, state.bookings);
    setActiveBooking(booking.id);
    setProposal(nextProposal);
    setRecoveryMessage(nextProposal ? "Alternative slot proposed; the booking has not changed." : "No alternative slot is currently available.");
  }

  function acceptProposal() {
    if (activeBooking === null || !proposal) return;
    acceptRecoveryProposal(activeBooking, proposal);
    setProposal(null);
    setActiveBooking(null);
    setRecoveryMessage("Recovery accepted. The booking now uses the proposed slot.");
  }

  function rejectProposal() {
    setProposal(null);
    setActiveBooking(null);
    setRecoveryMessage("Recovery proposal rejected. The original booking is unchanged.");
  }

  async function handleCancel(booking: ConfirmedBooking) {
    if (!window.confirm(`Cancel booking BKG-${booking.id} for Patient #${booking.patientId}? This frees up ${booking.doctorName}'s slot.`)) return;
    await removeBooking(booking.id);
    setRecoveryMessage(`Booking BKG-${booking.id} has been cancelled. The slot is now available.`);
  }

  return (
    <>
      <PageHeading
        eyebrow="Confirmed visits"
        title="Bookings"
        description="Review confirmed appointments by time or doctor, preview recovery, or cancel a booking."
        action={<StatusBadge tone="good">{state.bookings.length} confirmed</StatusBadge>}
      />

      {recoveryMessage ? (
        <div className="recovery-message" role="status">
          <ShieldAlert className="size-4 shrink-0" aria-hidden="true" />
          <span>{recoveryMessage}</span>
          {proposal ? (
            <div className="ml-auto flex flex-wrap gap-2">
              <Button type="button" size="sm" onClick={acceptProposal}>Accept proposal</Button>
              <Button type="button" size="sm" variant="outline" onClick={rejectProposal}>Reject</Button>
            </div>
          ) : null}
        </div>
      ) : null}

      <section className="content-panel mt-5">
        <SectionTitle title="Confirmed schedule" supporting="Sorted by appointment start time." />
        {orderedBookings.length === 0 ? (
          <EmptyState title="No confirmed bookings" description="Run and confirm a schedule to populate the doctor-wise schedule." />
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[1040px]">
              <thead><tr><th>Booking</th><th>Appointment</th><th>Patient</th><th>Doctor</th><th>Visit time</th><th>Priority</th><th>Schedule status</th><th>Actions</th></tr></thead>
              <tbody>
                {orderedBookings.map((booking) => (
                  <tr key={booking.id}>
                    <td className="font-semibold">BKG-{booking.id}</td>
                    <td>REQ-{booking.appointmentId}</td>
                    <td>#{booking.patientId}</td>
                    <td>{booking.doctorName}<span className="block text-xs font-normal text-muted-foreground">{booking.specialization}</span></td>
                    <td><span className="block font-medium">{formatTimeRange(booking.start, booking.end)}</span><span className="text-xs text-muted-foreground">{formatDateTime(booking.start)}</span></td>
                    <td><PriorityBadge priority={booking.priority} /></td>
                    <td>{booking.moved ? <StatusBadge tone="warn">Moved</StatusBadge> : <StatusBadge tone="neutral">On request</StatusBadge>}</td>
                    <td>
                      <div className="flex flex-wrap gap-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => simulateRecovery(booking)}>
                          <RotateCw aria-hidden="true" />Preview recovery
                        </Button>
                        <Button type="button" variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => handleCancel(booking)}>
                          <Trash2 aria-hidden="true" />Cancel
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="mt-6">
        <SectionTitle title="Doctor-wise timeline" supporting="Confirmed visits grouped by assigned doctor." />
        {state.bookings.length === 0 ? (
          <div className="content-panel"><EmptyState title="No visits to display" description="Doctor timelines will appear after confirming the schedule." /></div>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {groupedBookings.filter((group) => group.bookings.length > 0).map(({ doctor, bookings }) => (
              <section key={doctor.id} className="timeline-panel">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                  <div>
                    <h2 className="font-semibold text-foreground">{doctor.name}</h2>
                    <p className="mt-1 text-sm text-muted-foreground">{doctor.specialization}</p>
                  </div>
                  <span className="text-xs text-muted-foreground">{bookings.length} visit{bookings.length === 1 ? "" : "s"}</span>
                </div>
                <div className="mt-4 space-y-3">
                  {bookings.map((booking) => (
                    <div key={booking.id} className="timeline-appointment">
                      <span className="timeline-time"><Clock3 className="size-3.5" aria-hidden="true" />{formatTimeRange(booking.start, booking.end)}</span>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-foreground">Patient #{booking.patientId}</p>
                        <p className="mt-1 text-xs text-muted-foreground">REQ-{booking.appointmentId} · {booking.durationMinutes} min</p>
                      </div>
                      <PriorityBadge priority={booking.priority} />
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </section>
      <p className="sr-only"><CalendarCheck2 aria-hidden="true" /></p>
    </>
  );
}