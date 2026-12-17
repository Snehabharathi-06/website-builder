import { useEffect, useState } from "react";
import {
  Bell,
  CalendarCheck2,
  CheckCircle2,
  Clock3,
  MessageSquare,
  RotateCw,
  Search,
  ShieldAlert,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  EmptyState,
  PageHeading,
  PriorityBadge,
  SectionTitle,
  StatusBadge,
  formatDateTime,
  formatTimeRange,
} from "@/components/hospital-ui";
import { useHospitalData } from "@/contexts/hospital-data";
import { previewBookingRecovery, type ConfirmedBooking, type ScheduledAppointment } from "@/services/api";

interface PatientDetails {
  name: string;
  age: string;
  gender: string;
  phone: string;
  email?: string;
  symptoms: string;
}

interface NotificationLog {
  id: string;
  type: "CONFIRMED" | "RESCHEDULED" | "CANCELLED";
  bookingRef: string;
  recipient: string;
  message: string;
  timestamp: string;
}

const PATIENT_STORAGE_KEY = "hospital-patient-details-v1";
const NOTIF_STORAGE_KEY = "hospital-notifications-v1";
const VERIFIED_STORAGE_KEY = "hospital-verified-bookings-v1";

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

async function sendBackendEmail(email: string | undefined, subject: string, message: string) {
  if (!email || !email.trim() || !email.includes("@")) return;
  try {
    await fetch("http://localhost:8080/api/notifications/email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: email.trim(), subject, message }),
    });
  } catch {
    // keep UI smooth even if email server is offline
  }
}

async function sendBackendNotification(phone: string | undefined, message: string) {
  if (!phone || !phone.trim()) return;
  try {
    await fetch("http://localhost:8080/api/notifications/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phone: phone.trim(), message }),
    });
  } catch {
    // keep UI smooth even if SMS gateway is offline
  }
}

export function BookingsPage() {
  const { state, acceptRecoveryProposal, removeBooking } = useHospitalData();
  const [activeBooking, setActiveBooking] = useState<number | null>(null);
  const [proposal, setProposal] = useState<ScheduledAppointment | null>(null);
  const [recoveryMessage, setRecoveryMessage] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [patientMap] = useState<Record<string, PatientDetails>>(() =>
    loadJson(PATIENT_STORAGE_KEY, {}),
  );
  const [notifications, setNotifications] = useState<NotificationLog[]>(() =>
    loadJson(NOTIF_STORAGE_KEY, []),
  );
  const [verifiedIds, setVerifiedIds] = useState<number[]>(() =>
    loadJson(VERIFIED_STORAGE_KEY, []),
  );

  useEffect(() => {
    try {
      window.localStorage.setItem(NOTIF_STORAGE_KEY, JSON.stringify(notifications));
    } catch {
      // ignore storage errors
    }
  }, [notifications]);

  useEffect(() => {
    try {
      window.localStorage.setItem(VERIFIED_STORAGE_KEY, JSON.stringify(verifiedIds));
    } catch {
      // ignore storage errors
    }
  }, [verifiedIds]);

  function pushNotification(
    type: NotificationLog["type"],
    bookingRef: string,
    patientId: number,
    message: string,
  ) {
    const details = patientMap[String(patientId)];
    const recipient = details?.phone
      ? `${details.name || `Patient #${patientId}`} (${details.phone})`
      : `Patient #${patientId}`;
    const entry: NotificationLog = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      bookingRef,
      recipient,
      message,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };
    sendBackendNotification(details?.phone, message);
    sendBackendEmail(details?.email, `Hospital OPD Update: ${bookingRef} ${type}`, message);
    setNotifications((prev) => [entry, ...prev].slice(0, 15));
  }

  // Auto-generate a "CONFIRMED" notification whenever a new booking appears
  useEffect(() => {
    setNotifications((prev) => {
      const existingRefs = new Set(
        prev.filter((n) => n.type === "CONFIRMED").map((n) => n.bookingRef),
      );
      const newlyConfirmed = state.bookings.filter(
        (b) => !existingRefs.has(`BKG-${b.id}`),
      );
      if (newlyConfirmed.length === 0) return prev;
      const additions: NotificationLog[] = newlyConfirmed.map((b) => {
        const details = patientMap[String(b.patientId)];
        const recipient = details?.phone
          ? `${details.name || `Patient #${b.patientId}`} (${details.phone})`
          : `Patient #${b.patientId}`;
        return {
          id: `conf-${b.id}`,
          type: "CONFIRMED",
          bookingRef: `BKG-${b.id}`,
          recipient,
          message: `Confirmed: Booking BKG-${b.id} with ${b.doctorName} (${b.specialization}) for ${formatDateTime(b.start)}. Show this ID at OPD reception 15 mins early.`,
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        };
      });
      additions.forEach((a) => {
        const bId = Number(a.bookingRef.replace('BKG-', ''));
        const booking = newlyConfirmed.find((b) => b.id === bId);
        if (booking) {
          const pd = patientMap[String(booking.patientId)];
          sendBackendNotification(pd?.phone, a.message);
          sendBackendEmail(pd?.email, `Appointment Confirmed: ${a.bookingRef}`, a.message);
        }
      });
      return [...additions, ...prev].slice(0, 15);
    });
  }, [state.bookings, patientMap]);

  const orderedBookings = [...state.bookings].sort((a, b) => a.start.localeCompare(b.start));
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredBookings = orderedBookings.filter((booking) => {
    if (!normalizedQuery) return true;
    const details = patientMap[String(booking.patientId)];
    const haystack = [
      `bkg-${booking.id}`,
      `req-${booking.appointmentId}`,
      `#${booking.patientId}`,
      booking.doctorName,
      booking.specialization,
      details?.name ?? "",
      details?.phone ?? "",
    ]
      .join(" ")
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  const groupedBookings = state.doctors.map((doctor) => ({
    doctor,
    bookings: orderedBookings.filter((booking) => booking.doctorId === doctor.id),
  }));

  function simulateRecovery(booking: ConfirmedBooking) {
    const nextProposal = previewBookingRecovery(booking, state.doctors, state.bookings);
    setActiveBooking(booking.id);
    setProposal(nextProposal);
    setRecoveryMessage(
      nextProposal
        ? "Alternative slot proposed; the booking has not changed."
        : "No alternative slot is currently available.",
    );
  }

  function acceptProposal() {
    if (activeBooking === null || !proposal) return;
    const target = state.bookings.find((b) => b.id === activeBooking);
    acceptRecoveryProposal(activeBooking, proposal);
    if (target) {
      pushNotification(
        "RESCHEDULED",
        `BKG-${target.id}`,
        target.patientId,
        `Rescheduled: Booking BKG-${target.id} moved to ${formatDateTime(proposal.start)} with ${proposal.doctorName}. Please show ref BKG-${target.id} at reception.`,
      );
    }
    setProposal(null);
    setActiveBooking(null);
    setRecoveryMessage("Recovery accepted. Patient notification logged.");
  }

  function rejectProposal() {
    setProposal(null);
    setActiveBooking(null);
    setRecoveryMessage("Recovery proposal rejected. The original booking is unchanged.");
  }

  async function handleCancel(booking: ConfirmedBooking) {
    if (
      !window.confirm(
        `Cancel booking BKG-${booking.id} for Patient #${booking.patientId}? This frees up ${booking.doctorName}'s slot.`,
      )
    )
      return;
    await removeBooking(booking.id);
    pushNotification(
      "CANCELLED",
      `BKG-${booking.id}`,
      booking.patientId,
      `Cancelled: Your appointment BKG-${booking.id} with ${booking.doctorName} has been cancelled and the slot released.`,
    );
    setRecoveryMessage(
      `Booking BKG-${booking.id} has been cancelled. The slot is now available and patient notification sent.`,
    );
  }

  function toggleVerified(bookingId: number) {
    setVerifiedIds((prev) =>
      prev.includes(bookingId) ? prev.filter((id) => id !== bookingId) : [...prev, bookingId],
    );
  }

  return (
    <>
      <PageHeading
        eyebrow="Confirmed visits"
        title="Bookings & Check-in"
        description="Verify arriving patients, preview recovery, cancel visits, and review patient SMS/WhatsApp alerts."
        action={<StatusBadge tone="good">{state.bookings.length} confirmed</StatusBadge>}
      />

      {recoveryMessage ? (
        <div className="recovery-message" role="status">
          <ShieldAlert className="size-4 shrink-0" aria-hidden="true" />
          <span>{recoveryMessage}</span>
          {proposal ? (
            <div className="ml-auto flex flex-wrap gap-2">
              <Button type="button" size="sm" onClick={acceptProposal}>
                Accept proposal
              </Button>
              <Button type="button" size="sm" variant="outline" onClick={rejectProposal}>
                Reject
              </Button>
            </div>
          ) : null}
        </div>
      ) : null}

      <section className="content-panel mt-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <SectionTitle
            title="Confirmed schedule & receptionist verification"
            supporting="Look up by Booking ID, Request ID, Patient ID, Name, or Phone to verify check-in."
          />
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={searchQuery}
              onChange={(event) => setSearchQuery(event.target.value)}
              placeholder="Search BKG-ID, name, phone..."
              className="pl-9 sm:w-64"
            />
          </div>
        </div>
        {filteredBookings.length === 0 ? (
          <EmptyState
            title="No matching bookings"
            description="Run and confirm a schedule or clear your search filter."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[1100px]">
              <thead>
                <tr>
                  <th>Booking</th>
                  <th>Patient & Identity</th>
                  <th>Doctor</th>
                  <th>Visit time</th>
                  <th>Priority</th>
                  <th>Check-in</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredBookings.map((booking) => {
                  const details = patientMap[String(booking.patientId)];
                  const isVerified = verifiedIds.includes(booking.id);
                  return (
                    <tr key={booking.id}>
                      <td>
                        <div className="font-semibold">BKG-{booking.id}</div>
                        <div className="text-xs text-muted-foreground">REQ-{booking.appointmentId}</div>
                      </td>
                      <td>
                        <div className="font-semibold">
                          #{booking.patientId}
                          {details?.name ? ` · ${details.name}` : ""}
                        </div>
                        {details ? (
                          <div className="text-xs text-muted-foreground">
                            {[
                              details.age ? `${details.age}y` : "",
                              details.gender,
                              details.phone,
                              details.email,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </div>
                        ) : (
                          <div className="text-xs text-muted-foreground">Verify photo ID at desk</div>
                        )}
                      </td>
                      <td>
                        {booking.doctorName}
                        <span className="block text-xs font-normal text-muted-foreground">
                          {booking.specialization}
                        </span>
                      </td>
                      <td>
                        <span className="block font-medium">
                          {formatTimeRange(booking.start, booking.end)}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {formatDateTime(booking.start)}
                        </span>
                      </td>
                      <td>
                        <PriorityBadge priority={booking.priority} />
                        <div className="mt-1">
                          {booking.moved ? (
                            <StatusBadge tone="warn">Moved</StatusBadge>
                          ) : (
                            <StatusBadge tone="neutral">On request</StatusBadge>
                          )}
                        </div>
                      </td>
                      <td>
                        {isVerified ? (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="border-emerald-300 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            onClick={() => toggleVerified(booking.id)}
                          >
                            <CheckCircle2 aria-hidden="true" />
                            Verified
                          </Button>
                        ) : (
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => toggleVerified(booking.id)}
                          >
                            Verify check-in
                          </Button>
                        )}
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => simulateRecovery(booking)}
                          >
                            <RotateCw aria-hidden="true" />
                            Preview recovery
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="text-destructive hover:text-destructive"
                            onClick={() => handleCancel(booking)}
                          >
                            <Trash2 aria-hidden="true" />
                            Cancel
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="content-panel mt-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <SectionTitle
            title="Patient notification log (SMS / WhatsApp)"
            supporting="Automated alerts generated whenever a visit is confirmed, rescheduled, or cancelled."
          />
          <StatusBadge tone="neutral">
            <Bell className="mr-1 inline size-3.5" aria-hidden="true" />
            {notifications.length} sent
          </StatusBadge>
        </div>
        {notifications.length === 0 ? (
          <div className="empty-state">
            No notifications sent yet. Confirm, reschedule, or cancel a booking to trigger a message.
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map((note) => (
              <div
                key={note.id}
                className="flex flex-col gap-1 rounded-lg border border-border bg-muted/30 p-3 sm:flex-row sm:items-start sm:justify-between"
              >
                <div className="flex items-start gap-2.5">
                  <MessageSquare
                    className="mt-0.5 size-4 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
                      <StatusBadge
                        tone={
                          note.type === "CONFIRMED"
                            ? "good"
                            : note.type === "RESCHEDULED"
                              ? "warn"
                              : "bad"
                        }
                      >
                        {note.type}
                      </StatusBadge>
                      <span className="text-foreground">{note.recipient}</span>
                      <span className="text-muted-foreground">· {note.bookingRef}</span>
                    </div>
                    <p className="mt-1 text-sm text-foreground">{note.message}</p>
                  </div>
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">{note.timestamp}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="mt-6">
        <SectionTitle
          title="Doctor-wise timeline"
          supporting="Confirmed visits grouped by assigned doctor."
        />
        {state.bookings.length === 0 ? (
          <div className="content-panel">
            <EmptyState
              title="No visits to display"
              description="Doctor timelines will appear after confirming the schedule."
            />
          </div>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {groupedBookings
              .filter((group) => group.bookings.length > 0)
              .map(({ doctor, bookings }) => (
                <section key={doctor.id} className="timeline-panel">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                    <div>
                      <h2 className="font-semibold text-foreground">{doctor.name}</h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {doctor.specialization}
                      </p>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {bookings.length} visit{bookings.length === 1 ? "" : "s"}
                    </span>
                  </div>
                  <div className="mt-4 space-y-3">
                    {bookings.map((booking) => (
                      <div key={booking.id} className="timeline-appointment">
                        <span className="timeline-time">
                          <Clock3 className="size-3.5" aria-hidden="true" />
                          {formatTimeRange(booking.start, booking.end)}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-foreground">
                            Patient #{booking.patientId}
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            REQ-{booking.appointmentId} · {booking.durationMinutes} min
                          </p>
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
      <p className="sr-only">
        <CalendarCheck2 aria-hidden="true" />
      </p>
    </>
  );
}