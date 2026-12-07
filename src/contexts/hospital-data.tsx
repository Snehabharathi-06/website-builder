import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  createInitialState,
  previewScheduling,
  runScheduling,
  type AppointmentRequest,
  type ConfirmedBooking,
  type Doctor,
  type HospitalState,
  type SchedulingResult,
  type UnavailablePeriod,
} from "@/services/api";

const STORAGE_KEY = "hospital-scheduling-demo-v1";

interface HospitalDataContextValue {
  state: HospitalState;
  resetDemoData: () => void;
  addDoctor: (doctor: Omit<Doctor, "id">) => void;
  toggleDoctorLeave: (doctorId: number, onLeave: boolean) => void;
  addUnavailablePeriod: (doctorId: number, period: UnavailablePeriod) => void;
  addAppointment: (appointment: Omit<AppointmentRequest, "id">) => void;
  previewSchedule: () => SchedulingResult;
  runAndConfirmSchedule: () => Promise<SchedulingResult>;
  acceptRecoveryProposal: (bookingId: number, proposal: NonNullable<ReturnType<typeof previewScheduling>["bookedAppointments"][number]>) => void;
}

const HospitalDataContext = createContext<HospitalDataContextValue | null>(null);

function isHospitalState(value: unknown): value is HospitalState {
  if (!value || typeof value !== "object") return false;
  const candidate = value as Partial<HospitalState>;
  return (
    Array.isArray(candidate.doctors) &&
    Array.isArray(candidate.appointments) &&
    Array.isArray(candidate.bookings)
  );
}

function nextId(items: Array<{ id: number }>): number {
  return items.reduce((largest, item) => Math.max(largest, item.id), 0) + 1;
}

export function HospitalDataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<HospitalState>(() => createInitialState());
  const [storageReady, setStorageReady] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (isHospitalState(parsed)) setState(parsed);
      }
    } catch {
      window.localStorage.removeItem(STORAGE_KEY);
    }
    setStorageReady(true);
  }, []);

  useEffect(() => {
    if (!storageReady) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state, storageReady]);

  const resetDemoData = useCallback(() => setState(createInitialState()), []);

  const addDoctor = useCallback((doctor: Omit<Doctor, "id">) => {
    setState((current) => ({
      ...current,
      doctors: [...current.doctors, { ...doctor, id: nextId(current.doctors) }],
    }));
  }, []);

  const toggleDoctorLeave = useCallback((doctorId: number, onLeave: boolean) => {
    setState((current) => ({
      ...current,
      doctors: current.doctors.map((doctor) =>
        doctor.id === doctorId ? { ...doctor, onLeave } : doctor,
      ),
    }));
  }, []);

  const addUnavailablePeriod = useCallback((doctorId: number, period: UnavailablePeriod) => {
    setState((current) => ({
      ...current,
      doctors: current.doctors.map((doctor) =>
        doctor.id === doctorId
          ? { ...doctor, unavailablePeriods: [...doctor.unavailablePeriods, period] }
          : doctor,
      ),
    }));
  }, []);

  const addAppointment = useCallback((appointment: Omit<AppointmentRequest, "id">) => {
    setState((current) => ({
      ...current,
      appointments: [...current.appointments, { ...appointment, id: nextId(current.appointments) }],
    }));
  }, []);

  const previewSchedule = useCallback(
    () => previewScheduling(state.appointments, state.doctors, state.bookings, true),
    [state],
  );

  const runAndConfirmSchedule = useCallback(async () => {
    const result = await runScheduling(state.appointments, state.doctors, state.bookings, false);
    let bookingId = nextId(state.bookings);
    const requestById = new Map(state.appointments.map((appointment) => [appointment.id, appointment]));
    const createdBookings: ConfirmedBooking[] = [];
    const confirmed = result.bookedAppointments.map((scheduled) => {
      const request = requestById.get(scheduled.appointmentId);
      if (!request) return scheduled;
      const created: ConfirmedBooking = {
        id: bookingId,
        appointmentId: request.id,
        patientId: request.patientId,
        priority: request.priority,
        specialization: request.specialization,
        durationMinutes: request.durationMinutes,
        requestedTime: request.requestedTime,
        doctorId: scheduled.doctorId,
        doctorName: scheduled.doctorName,
        start: scheduled.start,
        end: scheduled.end,
        moved: scheduled.moved,
      };
      createdBookings.push(created);
      const confirmedResult = { ...scheduled, bookingId };
      bookingId += 1;
      return confirmedResult;
    });
    const bookedAppointmentIds = new Set(createdBookings.map((booking) => booking.appointmentId));

    setState((current) => ({
      ...current,
      appointments: current.appointments.filter((appointment) => !bookedAppointmentIds.has(appointment.id)),
      bookings: [...current.bookings, ...createdBookings],
    }));

    return { ...result, bookedAppointments: confirmed };
  }, [state]);

  const acceptRecoveryProposal = useCallback(
    (bookingId: number, proposal: SchedulingResult["bookedAppointments"][number]) => {
      setState((current) => ({
        ...current,
        bookings: current.bookings.map((booking) =>
          booking.id === bookingId
            ? {
                ...booking,
                doctorId: proposal.doctorId,
                doctorName: proposal.doctorName,
                start: proposal.start,
                end: proposal.end,
                moved: true,
              }
            : booking,
        ),
      }));
    },
  );

  const value = useMemo(
    () => ({
      state,
      resetDemoData,
      addDoctor,
      toggleDoctorLeave,
      addUnavailablePeriod,
      addAppointment,
      previewSchedule,
      runAndConfirmSchedule,
      acceptRecoveryProposal,
    }),
    [
      state,
      resetDemoData,
      addDoctor,
      toggleDoctorLeave,
      addUnavailablePeriod,
      addAppointment,
      previewSchedule,
      runAndConfirmSchedule,
      acceptRecoveryProposal,
    ],
  );

  return <HospitalDataContext.Provider value={value}>{children}</HospitalDataContext.Provider>;
}

export function useHospitalData(): HospitalDataContextValue {
  const context = useContext(HospitalDataContext);
  if (!context) throw new Error("useHospitalData must be used within HospitalDataProvider");
  return context;
}