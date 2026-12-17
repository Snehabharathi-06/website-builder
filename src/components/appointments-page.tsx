import { useEffect, useState, type FormEvent } from "react";
import { ArrowDownWideNarrow, Sparkles, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField, PageHeading, PriorityBadge, SectionTitle, formatDateTime } from "@/components/hospital-ui";
import { useHospitalData } from "@/contexts/hospital-data";
import { sortAppointments, type Priority } from "@/services/api";

interface PatientDetails {
  name: string;
  age: string;
  gender: string;
  phone: string;
  email?: string;
  symptoms: string;
}

interface AppointmentForm extends PatientDetails {
  patientId: string;
  specialization: string;
  requestedTime: string;
  durationMinutes: string;
  priority: Priority;
  waitingMinutes: string;
}

const PATIENT_STORAGE_KEY = "hospital-patient-details-v1";

const emptyAppointment: AppointmentForm = {
  patientId: "",
  name: "",
  age: "",
  gender: "Female",
  phone: "",
  email: "",
  symptoms: "",
  specialization: "Cardiology",
  requestedTime: "2026-12-17T10:00",
  durationMinutes: "30",
  priority: "ROUTINE",
  waitingMinutes: "0",
};

function loadPatientMap(): Record<string, PatientDetails> {
  try {
    const raw = window.localStorage.getItem(PATIENT_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function AppointmentsPage() {
  const { state, addAppointment, removeAppointment } = useHospitalData();
  const [form, setForm] = useState<AppointmentForm>(emptyAppointment);
  const [patientMap, setPatientMap] = useState<Record<string, PatientDetails>>(() => loadPatientMap());
  const queue = sortAppointments(state.appointments);

  useEffect(() => {
    try {
      window.localStorage.setItem(PATIENT_STORAGE_KEY, JSON.stringify(patientMap));
    } catch {
      // ignore storage errors
    }
  }, [patientMap]);

  function submitAppointment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.patientId || !form.requestedTime) return;

    setPatientMap((prev) => ({
      ...prev,
      [form.patientId]: {
        name: form.name.trim(),
        age: form.age.trim(),
        gender: form.gender,
        phone: form.phone.trim(),
        email: (form.email ?? "").trim(),
        symptoms: form.symptoms.trim(),
      },
    }));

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
      name: "Rajesh Kumar",
      age: "58",
      gender: "Male",
      phone: "9876543210",
      email: "patient@example.com",
      symptoms: "Acute chest discomfort and shortness of breath",
      specialization: "Cardiology",
      requestedTime: "2026-12-17T10:00",
      durationMinutes: "30",
      priority: "EMERGENCY",
      waitingMinutes: "5",
    });
  }

  async function handleDelete(id: number, patientId: number) {
    if (!window.confirm(`Cancel and delete appointment request REQ-${id} for Patient #${patientId}?`)) return;
    await removeAppointment(id);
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
          supporting="Enter patient demographics and requested visit details to add them to the live queue."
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
          <FormField label="Patient Name">
            <Input type="text" required value={form.name} placeholder="e.g. Rajesh Kumar" onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </FormField>
          <FormField label="Age">
            <Input type="number" min="0" max="120" required value={form.age} placeholder="e.g. 58" onChange={(event) => setForm({ ...form, age: event.target.value })} />
          </FormField>
          <FormField label="Gender">
            <select className="form-select" value={form.gender} onChange={(event) => setForm({ ...form, gender: event.target.value })}>
              <option value="Female">Female</option>
              <option value="Male">Male</option>
              <option value="Other">Other</option>
            </select>
          </FormField>
          <FormField label="Phone Number">
            <Input type="tel" value={form.phone} placeholder="e.g. 9876543210" onChange={(event) => setForm({ ...form, phone: event.target.value })} />
          </FormField>
          <FormField label="Patient Email">
            <Input type="email" value={form.email ?? ""} placeholder="patient@example.com" onChange={(event) => setForm({ ...form, email: event.target.value })} />
          </FormField>
          <FormField label="Symptoms / Reason for Visit">
            <Input type="text" value={form.symptoms} placeholder="e.g. Chest discomfort, check-up" onChange={(event) => setForm({ ...form, symptoms: event.target.value })} />
          </FormField>
          <FormField label="Specialization">
            <select className="form-select" value={form.specialization} onChange={(event) => setForm({ ...form, specialization: event.target.value })}>
              <option>General Medicine</option><option>Cardiology</option><option>Neurology</option><option>Pediatrics</option><option>Orthopedics</option><option>ENT</option><option>Dental</option><option>Ophthalmology</option><option>Dermatology</option>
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
            <table className="data-table min-w-[920px]">
              <thead><tr><th>Rank</th><th>Patient</th><th>Specialization</th><th>Requested time</th><th>Duration</th><th>Priority</th><th>Waiting</th><th>Action</th></tr></thead>
              <tbody>
                {queue.map((appointment, index) => {
                  const details = patientMap[String(appointment.patientId)];
                  return (
                    <tr key={appointment.id} className={appointment.priority === "EMERGENCY" ? "queue-row--emergency" : undefined}>
                      <td><span className="queue-rank">{String(index + 1).padStart(2, "0")}</span></td>
                      <td>
                        <div className="font-semibold">
                          #{appointment.patientId}
                          {details?.name ? ` · ${details.name}` : ""}
                          <span className="ml-2 text-xs font-normal text-muted-foreground">REQ-{appointment.id}</span>
                        </div>
                        {details ? (
                          <div className="mt-0.5 text-xs text-muted-foreground">
                            {[
                              details.age ? `${details.age}y` : "",
                              details.gender,
                              details.phone,
                              details.email,
                            ].filter(Boolean).join(" · ")}
                            {details.symptoms ? ` — ${details.symptoms}` : ""}
                          </div>
                        ) : null}
                      </td>
                      <td>{appointment.specialization}</td>
                      <td>{formatDateTime(appointment.requestedTime)}</td>
                      <td>{appointment.durationMinutes} min</td>
                      <td><PriorityBadge priority={appointment.priority} /></td>
                      <td className="tabular-nums">{appointment.waitingMinutes} min</td>
                      <td>
                        <Button type="button" variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => handleDelete(appointment.id, appointment.patientId)}>
                          <Trash2 aria-hidden="true" />Delete
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}