export type Priority = "EMERGENCY" | "URGENT" | "ROUTINE";

export interface UnavailablePeriod {
  from: string;
  to: string;
}

export interface Doctor {
  id: number;
  name: string;
  specialization: string;
  workStart: string;
  workEnd: string;
  onLeave: boolean;
  unavailablePeriods: UnavailablePeriod[];
}

export interface AppointmentRequest {
  id: number;
  patientId: number;
  specialization: string;
  requestedTime: string;
  durationMinutes: number;
  priority: Priority;
  waitingMinutes: number;
}

export interface ConfirmedBooking {
  id: number;
  appointmentId: number;
  patientId: number;
  priority: Priority;
  specialization: string;
  durationMinutes: number;
  requestedTime: string;
  doctorId: number;
  doctorName: string;
  start: string;
  end: string;
  moved: boolean;
}

export interface ScheduledAppointment {
  bookingId: number | null;
  appointmentId: number;
  patientId: number;
  priority: string;
  specialization: string;
  doctorId: number;
  doctorName: string;
  requestedTime: string;
  start: string;
  end: string;
  moved: boolean;
}

export interface UnscheduledAppointment {
  appointmentId: number;
  patientId: number;
  priority: string;
  specialization: string;
  requestedTime: string;
  message: string;
}

export interface SchedulingResult {
  dryRun: boolean;
  pending: number;
  booked: number;
  unscheduled: number;
  bookedAppointments: ScheduledAppointment[];
  unscheduledAppointments: UnscheduledAppointment[];
}

export interface HospitalState {
  doctors: Doctor[];
  appointments: AppointmentRequest[];
  bookings: ConfirmedBooking[];
}

const priorityWeight: Record<Priority, number> = {
  EMERGENCY: 3,
  URGENT: 2,
  ROUTINE: 1,
};

export const initialDoctors: Doctor[] = [
  {
    id: 1,
    name: "Dr. Rao",
    specialization: "Cardiology",
    workStart: "09:00",
    workEnd: "13:00",
    onLeave: false,
    unavailablePeriods: [],
  },
  {
    id: 2,
    name: "Dr. Mehta",
    specialization: "Dermatology",
    workStart: "09:00",
    workEnd: "13:00",
    onLeave: true,
    unavailablePeriods: [],
  },
  {
    id: 3,
    name: "Dr. Shah",
    specialization: "Neurology",
    workStart: "09:00",
    workEnd: "13:00",
    onLeave: false,
    unavailablePeriods: [{ from: "2026-12-08T11:00", to: "2026-12-08T12:00" }],
  },
];

export const initialAppointments: AppointmentRequest[] = [
  {
    id: 101,
    patientId: 501,
    specialization: "Cardiology",
    requestedTime: "2026-12-08T10:00",
    durationMinutes: 30,
    priority: "ROUTINE",
    waitingMinutes: 120,
  },
  {
    id: 102,
    patientId: 502,
    specialization: "Cardiology",
    requestedTime: "2026-12-08T10:15",
    durationMinutes: 30,
    priority: "URGENT",
    waitingMinutes: 45,
  },
  {
    id: 103,
    patientId: 503,
    specialization: "Dermatology",
    requestedTime: "2026-12-08T09:30",
    durationMinutes: 20,
    priority: "URGENT",
    waitingMinutes: 30,
  },
];

export function createInitialState(): HospitalState {
  return {
    doctors: initialDoctors.map((doctor) => ({
      ...doctor,
      unavailablePeriods: doctor.unavailablePeriods.map((period) => ({ ...period })),
    })),
    appointments: initialAppointments.map((appointment) => ({ ...appointment })),
    bookings: [],
  };
}

export function sortAppointments(requests: AppointmentRequest[]): AppointmentRequest[] {
  return [...requests].sort((a, b) => {
    const priorityDifference = priorityWeight[b.priority] - priorityWeight[a.priority];
    if (priorityDifference !== 0) return priorityDifference;
    if (a.waitingMinutes !== b.waitingMinutes) return b.waitingMinutes - a.waitingMinutes;
    return a.requestedTime.localeCompare(b.requestedTime);
  });
}

function toMinutes(value: string): number {
  const time = value.includes("T") ? value.split("T")[1] : value;
  const [hoursText, minutesText] = (time ?? "00:00").split(":");
  return Number(hoursText ?? 0) * 60 + Number(minutesText ?? 0);
}

function datePart(value: string): string {
  return value.split("T")[0] ?? "";
}

function atMinutes(date: string, minutes: number): string {
  const hours = Math.floor(minutes / 60)
    .toString()
    .padStart(2, "0");
  const remainder = (minutes % 60).toString().padStart(2, "0");
  return `${date}T${hours}:${remainder}`;
}

interface OccupiedPeriod {
  start: string;
  end: string;
}

function overlaps(start: number, end: number, periodStart: number, periodEnd: number): boolean {
  return start < periodEnd && end > periodStart;
}

function findEarliestSlot(
  request: AppointmentRequest,
  doctor: Doctor,
  occupied: OccupiedPeriod[],
): { start: string; end: string } | null {
  const requestedDate = datePart(request.requestedTime);
  const workStart = toMinutes(doctor.workStart);
  const workEnd = toMinutes(doctor.workEnd);
  let candidate = Math.max(toMinutes(request.requestedTime), workStart);

  while (candidate + request.durationMinutes <= workEnd) {
    const candidateEnd = candidate + request.durationMinutes;
    const blockedUntil: number[] = [];

    for (const period of doctor.unavailablePeriods) {
      if (datePart(period.from) !== requestedDate || datePart(period.to) !== requestedDate) continue;
      const periodStart = toMinutes(period.from);
      const periodEnd = toMinutes(period.to);
      if (overlaps(candidate, candidateEnd, periodStart, periodEnd)) blockedUntil.push(periodEnd);
    }

    for (const booking of occupied) {
      if (datePart(booking.start) !== requestedDate || datePart(booking.end) !== requestedDate) continue;
      const periodStart = toMinutes(booking.start);
      const periodEnd = toMinutes(booking.end);
      if (overlaps(candidate, candidateEnd, periodStart, periodEnd)) blockedUntil.push(periodEnd);
    }

    if (blockedUntil.length === 0) {
      return {
        start: atMinutes(requestedDate, candidate),
        end: atMinutes(requestedDate, candidateEnd),
      };
    }

    candidate = Math.max(...blockedUntil);
  }

  return null;
}

export function previewScheduling(
  requests: AppointmentRequest[],
  doctors: Doctor[],
  existingBookings: ConfirmedBooking[] = [],
  dryRun = true,
): SchedulingResult {
  const occupiedByDoctor = new Map<number, OccupiedPeriod[]>();
  for (const booking of existingBookings) {
    const periods = occupiedByDoctor.get(booking.doctorId) ?? [];
    periods.push({ start: booking.start, end: booking.end });
    occupiedByDoctor.set(booking.doctorId, periods);
  }

  const bookedAppointments: ScheduledAppointment[] = [];
  const unscheduledAppointments: UnscheduledAppointment[] = [];

  for (const request of sortAppointments(requests)) {
    const matchingDoctors = doctors.filter(
      (doctor) => doctor.specialization === request.specialization && !doctor.onLeave,
    );
    const candidates = matchingDoctors
      .map((doctor, index) => {
        const periodList = occupiedByDoctor.get(doctor.id) ?? [];
        const slot = findEarliestSlot(request, doctor, periodList);
        return slot ? { doctor, slot, index } : null;
      })
      .filter((candidate): candidate is NonNullable<typeof candidate> => candidate !== null)
      .sort((a, b) => a.slot.start.localeCompare(b.slot.start) || a.index - b.index);
    const selected = candidates[0];

    if (!selected) {
      unscheduledAppointments.push({
        appointmentId: request.id,
        patientId: request.patientId,
        priority: request.priority,
        specialization: request.specialization,
        requestedTime: request.requestedTime,
        message: `NOT BOOKED - no free slot with an available ${request.specialization} doctor that day`,
      });
      continue;
    }

    const periods = occupiedByDoctor.get(selected.doctor.id) ?? [];
    periods.push(selected.slot);
    occupiedByDoctor.set(selected.doctor.id, periods);
    bookedAppointments.push({
      bookingId: null,
      appointmentId: request.id,
      patientId: request.patientId,
      priority: request.priority,
      specialization: request.specialization,
      doctorId: selected.doctor.id,
      doctorName: selected.doctor.name,
      requestedTime: request.requestedTime,
      start: selected.slot.start,
      end: selected.slot.end,
      moved: selected.slot.start !== request.requestedTime,
    });
  }

  return {
    dryRun,
    pending: requests.length,
    booked: bookedAppointments.length,
    unscheduled: unscheduledAppointments.length,
    bookedAppointments,
    unscheduledAppointments,
  };
}

export function previewBookingRecovery(
  booking: ConfirmedBooking,
  doctors: Doctor[],
  existingBookings: ConfirmedBooking[],
): ScheduledAppointment | null {
  const blockedDoctors = doctors.map((doctor) =>
    doctor.id === booking.doctorId
      ? {
          ...doctor,
          unavailablePeriods: [
            ...doctor.unavailablePeriods,
            { from: booking.start, to: booking.end },
          ],
        }
      : doctor,
  );
  const request: AppointmentRequest = {
    id: booking.appointmentId,
    patientId: booking.patientId,
    specialization: booking.specialization,
    requestedTime: booking.start,
    durationMinutes: booking.durationMinutes,
    priority: booking.priority,
    waitingMinutes: 0,
  };
  const result = previewScheduling(
    [request],
    blockedDoctors,
    existingBookings.filter((candidate) => candidate.id !== booking.id),
  );
  return result.bookedAppointments[0] ?? null;
}

// TODO: connect to http://localhost:8080 — GET /api/doctors
export async function getDoctors(): Promise<Doctor[]> {
  return createInitialState().doctors;
}

// TODO: connect to http://localhost:8080 — POST /api/doctors
export async function createDoctor(doctor: Omit<Doctor, "id">): Promise<Doctor> {
  return { ...doctor, id: Date.now() };
}

// TODO: connect to http://localhost:8080 — GET /api/appointments
export async function getAppointments(): Promise<AppointmentRequest[]> {
  return createInitialState().appointments;
}

// TODO: connect to http://localhost:8080 — POST /api/appointments
export async function createAppointment(
  appointment: Omit<AppointmentRequest, "id">,
): Promise<AppointmentRequest> {
  return { ...appointment, id: Date.now() };
}

// TODO: connect to http://localhost:8080 — GET /api/bookings
export async function getBookings(): Promise<ConfirmedBooking[]> {
  return [];
}

// TODO: connect to http://localhost:8080 — POST /api/scheduling/preview
export async function getSchedulingPreview(
  requests: AppointmentRequest[],
  doctors: Doctor[],
  bookings: ConfirmedBooking[] = [],
): Promise<SchedulingResult> {
  return previewScheduling(requests, doctors, bookings, true);
}

// TODO: connect to http://localhost:8080 — POST /api/scheduling/run?dryRun=boolean
export async function runScheduling(
  requests: AppointmentRequest[],
  doctors: Doctor[],
  bookings: ConfirmedBooking[] = [],
  dryRun = false,
): Promise<SchedulingResult> {
  return previewScheduling(requests, doctors, bookings, dryRun);
}

// TODO: connect to http://localhost:8080 — GET /api/health
export async function getBackendHealth(): Promise<{ status: "UP" }> {
  return { status: "UP" };
}