function normalizeDoctor(d: any) {
  return {
    ...d,
    unavailablePeriods: Array.isArray(d?.unavailablePeriods)
      ? d.unavailablePeriods.map((p: any) => ({
          ...p,
          start: p.start ?? p.from ?? "",
          end: p.end ?? p.to ?? "",
          from: p.from ?? p.start ?? "",
          to: p.to ?? p.end ?? "",
        }))
      : [],
  };
}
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
  createAppointment,
  createDoctor,
  createInitialState,
  deleteAppointment,
  deleteBooking,
  deleteDoctor,
  getAppointments,
  getBackendHealth,
  getBookings,
  getDoctors,
  previewScheduling,
  recoverBookingOnBackend,
  runBackendScheduling,
  runScheduling,
  updateDoctor,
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
  backendConnected: boolean;
  resetDemoData: () => void;
  addDoctor: (doctor: Omit<Doctor, "id">) => Promise<void>;
  toggleDoctorLeave: (doctorId: number, onLeave: boolean) => Promise<void>;
  addUnavailablePeriod: (doctorId: number, period: UnavailablePeriod) => Promise<void>;
  addAppointment: (appointment: Omit<AppointmentRequest, "id">) => Promise<void>;
  removeAppointment: (appointmentId: number) => Promise<void>;
  removeBooking: (bookingId: number) => Promise<void>;
  removeDoctor: (doctorId: number) => Promise<void>;
  previewSchedule: () => Promise<SchedulingResult>;
  runAndConfirmSchedule: () => Promise<SchedulingResult>;
  acceptRecoveryProposal: (
    bookingId: number,
    proposal: NonNullable<ReturnType<typeof previewScheduling>["bookedAppointments"][number]>,
  ) => Promise<void>;
}

const HospitalDataContext = createContext<HospitalDataContextValue | null>(null);

function nextId(items: Array<{ id: number }>): number {
  return items.reduce((largest, item) => Math.max(largest, item.id), 0) + 1;
}

export function HospitalDataProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<HospitalState>(() => createInitialState());
  const [backendConnected, setBackendConnected] = useState(false);

  const refreshFromBackend = useCallback(async () => {
    const health = await getBackendHealth();
    if (!health || health.status !== "UP") {
      setBackendConnected(false);
      return false;
    }
    const [doctors, allAppointments, bookings] = await Promise.all([
      getDoctors(),
      getAppointments(),
      getBookings(),
    ]);
    const bookedIds = new Set(bookings.map((b) => b.appointmentId));
    const pendingAppointments = allAppointments.filter((a) => !bookedIds.has(a.id));
    setState({ doctors, appointments: pendingAppointments, bookings });
    setBackendConnected(true);
    return true;
  }, []);

  useEffect(() => {
    refreshFromBackend().catch(() => setBackendConnected(false));
  }, [refreshFromBackend]);

  const resetDemoData = useCallback(async () => {
    const live = await refreshFromBackend();
    if (!live) {
      window.localStorage.removeItem(STORAGE_KEY);
      setState(createInitialState());
    }
  }, [refreshFromBackend]);

  const addDoctor = useCallback(
    async (doctor: Omit<Doctor, "id">) => {
      if (backendConnected) {
        const created = await createDoctor(doctor);
        setState((current) => ({ ...current, doctors: [...current.doctors, created] }));
        return;
      }
      setState((current) => ({
        ...current,
        doctors: [...current.doctors, { ...doctor, id: nextId(current.doctors) }],
      }));
    },
    [backendConnected],
  );

  const toggleDoctorLeave = useCallback(
    async (doctorId: number, onLeave: boolean) => {
      const target = state.doctors.find((d) => d.id === doctorId);
      if (backendConnected && target) {
        const updated = await updateDoctor(doctorId, {
          name: target.name,
          specialization: target.specialization,
          workStart: target.workStart,
          workEnd: target.workEnd,
          onLeave,
          unavailablePeriods: target.unavailablePeriods,
        });
        setState((current) => ({
          ...current,
          doctors: current.doctors.map((d) => (d.id === doctorId ? normalizeDoctor(updated) : d)),
        }));
        return;
      }
      setState((current) => ({
        ...current,
        doctors: current.doctors.map((doctor) =>
          doctor.id === doctorId ? { ...doctor, onLeave } : doctor,
        ),
      }));
    },
    [backendConnected, state.doctors],
  );

  const addUnavailablePeriod = useCallback(
    async (doctorId: number, period: UnavailablePeriod) => {
      const target = state.doctors.find((d) => d.id === doctorId);
      if (backendConnected && target) {
        const updated = await updateDoctor(doctorId, {
          name: target.name,
          specialization: target.specialization,
          workStart: target.workStart,
          workEnd: target.workEnd,
          onLeave: target.onLeave,
          unavailablePeriods: [...target.unavailablePeriods, period].map((p: any) => ({ from: p.from ?? p.start, to: p.to ?? p.end, start: p.start ?? p.from, end: p.end ?? p.to })),
        });
        setState((current) => ({
          ...current,
          doctors: current.doctors.map((d) => (d.id === doctorId ? normalizeDoctor(updated) : d)),
        }));
        return;
      }
      setState((current) => ({
        ...current,
        doctors: current.doctors.map((doctor) =>
          doctor.id === doctorId
            ? { ...doctor, unavailablePeriods: [...doctor.unavailablePeriods, period] }
            : doctor,
        ),
      }));
    },
    [backendConnected, state.doctors],
  );

  const addAppointment = useCallback(
    async (appointment: Omit<AppointmentRequest, "id">) => {
      if (backendConnected) {
        const created = await createAppointment(appointment);
        setState((current) => ({
          ...current,
          appointments: [...current.appointments, created],
        }));
        return;
      }
      setState((current) => ({
        ...current,
        appointments: [...current.appointments, { ...appointment, id: nextId(current.appointments) }],
      }));
    },
    [backendConnected],
  );

  const removeAppointment = useCallback(
    async (appointmentId: number) => {
      if (backendConnected) {
        await deleteAppointment(appointmentId);
      }
      setState((current) => ({
        ...current,
        appointments: current.appointments.filter((a) => a.id !== appointmentId),
      }));
    },
    [backendConnected],
  );

  
  const removeDoctor = useCallback(
    async (doctorId: number) => {
      if (backendConnected) {
        await deleteDoctor(doctorId);
      }
      setState((current) => ({
        ...current,
        doctors: current.doctors.filter((d) => d.id !== doctorId),
      }));
    },
    [backendConnected],
  );
  const removeBooking = useCallback(
    async (bookingId: number) => {
      if (backendConnected) {
        await deleteBooking(bookingId);
        await refreshFromBackend();
        return;
      }
      setState((current) => ({
        ...current,
        bookings: current.bookings.filter((b) => b.id !== bookingId),
      }));
    },
    [backendConnected, refreshFromBackend],
  );

  const previewSchedule = useCallback(async () => {
    if (backendConnected) {
      return runBackendScheduling(true);
    }
    return previewScheduling(state.appointments, state.doctors, state.bookings, true);
  }, [backendConnected, state]);

  const runAndConfirmSchedule = useCallback(async () => {
    if (backendConnected) {
      const res = await runBackendScheduling(false);
      await refreshFromBackend();
      return res;
    }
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
  }, [backendConnected, refreshFromBackend, state]);

  const acceptRecoveryProposal = useCallback(
    async (bookingId: number, proposal: SchedulingResult["bookedAppointments"][number]) => {
      if (backendConnected) {
        await recoverBookingOnBackend(bookingId, proposal.doctorId, proposal.start, proposal.end);
        await refreshFromBackend();
        return;
      }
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
    [backendConnected, refreshFromBackend],
  );

  const value = useMemo(
    () => ({
      state,
      backendConnected,
      resetDemoData,
      addDoctor,
      toggleDoctorLeave,
      addUnavailablePeriod,
      addAppointment,
      removeAppointment,
      removeBooking,
      removeDoctor,
      previewSchedule,
      runAndConfirmSchedule,
      acceptRecoveryProposal,
    }),
    [
      state,
      backendConnected,
      resetDemoData,
      addDoctor,
      toggleDoctorLeave,
      addUnavailablePeriod,
      addAppointment,
      removeAppointment,
      removeBooking,
      removeDoctor,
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