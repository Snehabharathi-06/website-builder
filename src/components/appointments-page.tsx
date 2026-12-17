import { useState, type FormEvent } from "react";
import { ArrowDownWideNarrow, Sparkles } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField, PageHeading, PriorityBadge, SectionTitle, formatDateTime } from "@/components/hospital-ui";
import { useHospitalData } from "@/contexts/hospital-data";
import { sortAppointments, type Priority } from "@/services/api";

interface AppointmentForm {
  patientId: string;
  specialization: string;
  requestedTime: string;
  durationMinutes: string;
  priority: Priority;
  waitingMinutes: string;
}

const emptyAppointment: AppointmentForm = {
  patientId: "",
  specialization: "Cardiology",
  requestedTime: "2026-12-17T10:00",
  durationMinutes: "30",
  priority: "ROUTINE",
  waitingMinutes: "0",
};

export function AppointmentsPage() {
  const { state, addAppointment } = useHospitalData();
  const [form, setForm] = useState<AppointmentForm>(emptyAppointment);
  const queue = sortAppointments(state.appointments);

  function submitAppointment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.patientId || !form.requestedTime) return;
    addAppointment({
      patientId: Number(form.patientId),
      specialization: form.specialization,
      requestedTime: form.requestedTime,
      durationMinutes: Number(form.durationMinutes),
      priority: form.priority,
      waitingMinutes: Number(form.waitingMinutes),
    });
    setForm(emptyAppointment);
  }

  function fillEmergencyPreset() {
    setForm({
      patientId: "504",
      specialization: "Cardiology",
      requestedTime: "2026-12-17T10:00",
      durationMinutes: "30",
      priority: "EMERGENCY",
      waitingMinutes: "5",
    });
  }

  return (
    <>
      <PageHeading
        eyebrow="Incoming care"
        title="Appointment requests"
        description="Requests are ranked by clinical priority, then waiting time, then requested time."
        action={<span className="queue-count"><ArrowDownWideNarrow className="size-4" aria-hidden="true" />{queue.length} in queue</span>}
      />

      <section className="content-panel mb-6">
        <SectionTitle
          title="Add appointment request"
          supporting="Enter the requested visit details to add a patient to the live queue."
          action={
            <Button type="button" variant="outline" size="sm" onClick={fillEmergencyPreset}>
              <Sparkles aria-hidden="true" />Quick-fill emergency case
            </Button>
          }
        />
        <form onSubmit={submitAppointment} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          <FormField label="Patient ID">
            <Input type="number" min="1" required value={form.patientId} placeholder="e.g. 504" onChange={(event) => setForm({ ...form, patientId: event.target.value })} />
          </FormField>
          <FormField label="Specialization">
            <select className="form-select" value={form.specialization} onChange={(event) => setForm({ ...form, specialization: event.target.value })}>
              <option>Cardiology</option><option>Dermatology</option><option>Neurology</option><option>Orthopedics</option><option>Pediatrics</option><option>General Medicine</option>
            </select>
          </FormField>
          <FormField label="Requested time">
            <Input type="datetime-local" required value={form.requestedTime} onChange={(event) => setForm({ ...form, requestedTime: event.target.value })} />
          </FormField>
          <FormField label="Duration (minutes)">
            <Input type="number" min="5" step="5" required value={form.durationMinutes} onChange={(event) => setForm({ ...form, durationMinutes: event.target.value })} />
          </FormField>
          <FormField label="Priority">
            <select className="form-select" value={form.priority} onChange={(event) => setForm({ ...form, priority: event.target.value as Priority })}>
              <option value="EMERGENCY">Emergency</option><option value="URGENT">Urgent</option><option value="ROUTINE">Routine</option>
            </select>
          </FormField>
          <FormField label="Waiting time (minutes)">
            <Input type="number" min="0" required value={form.waitingMinutes} onChange={(event) => setForm({ ...form, waitingMinutes: event.target.value })} />
          </FormField>
          <div className="sm:col-span-2 xl:col-span-3">
            <Button type="submit">Add to request queue</Button>
          </div>
        </form>
      </section>

      <section className="content-panel">
        <SectionTitle title="Live priority queue" supporting="Highest clinical priority appears first; long waits never outrank a higher priority." />
        {queue.length === 0 ? (
          <div className="empty-state">The queue is clear. New appointment requests will appear here.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="data-table min-w-[760px]">
              <thead><tr><th>Rank</th><th>Patient</th><th>Specialization</th><th>Requested time</th><th>Duration</th><th>Priority</th><th>Waiting</th></tr></thead>
              <tbody>
                {queue.map((appointment, index) => (
                  <tr key={appointment.id} className={appointment.priority === "EMERGENCY" ? "queue-row--emergency" : undefined}>
                    <td><span className="queue-rank">{String(index + 1).padStart(2, "0")}</span></td>
                    <td className="font-semibold">#{appointment.patientId}<span className="ml-2 text-xs font-normal text-muted-foreground">REQ-{appointment.id}</span></td>
                    <td>{appointment.specialization}</td>
                    <td>{formatDateTime(appointment.requestedTime)}</td>
                    <td>{appointment.durationMinutes} min</td>
                    <td><PriorityBadge priority={appointment.priority} /></td>
                    <td className="tabular-nums">{appointment.waitingMinutes} min</td>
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