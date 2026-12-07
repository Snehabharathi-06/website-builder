import { useState, type FormEvent } from "react";
import { Plus, Stethoscope } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { EmptyState, FormField, PageHeading, SectionTitle, StatusBadge, formatDateTime } from "@/components/hospital-ui";
import { useHospitalData } from "@/contexts/hospital-data";

interface DoctorForm {
  name: string;
  specialization: string;
  workStart: string;
  workEnd: string;
}

const emptyDoctor: DoctorForm = {
  name: "",
  specialization: "Cardiology",
  workStart: "09:00",
  workEnd: "13:00",
};

export function DoctorsPage() {
  const { state, addDoctor, toggleDoctorLeave, addUnavailablePeriod } = useHospitalData();
  const [form, setForm] = useState<DoctorForm>(emptyDoctor);
  const [periodDrafts, setPeriodDrafts] = useState<Record<number, { from: string; to: string }>>({});

  function submitDoctor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!form.name.trim()) return;
    addDoctor({ ...form, name: form.name.trim(), onLeave: false, unavailablePeriods: [] });
    setForm(emptyDoctor);
  }

  function submitUnavailablePeriod(event: FormEvent<HTMLFormElement>, doctorId: number) {
    event.preventDefault();
    const draft = periodDrafts[doctorId];
    if (!draft?.from || !draft.to || draft.from >= draft.to) return;
    addUnavailablePeriod(doctorId, draft);
    setPeriodDrafts((current) => ({ ...current, [doctorId]: { from: "", to: "" } }));
  }

  return (
    <>
      <PageHeading
        eyebrow="Clinical team"
        title="Doctors"
        description="Manage specialties, working hours, leave, and unavailable periods."
        action={<StatusBadge tone="good">{state.doctors.filter((doctor) => !doctor.onLeave).length} available</StatusBadge>}
      />

      <section className="content-panel mb-6">
        <SectionTitle title="Add a doctor" supporting="New doctors are available for scheduling by default." />
        <form onSubmit={submitDoctor} className="grid gap-4 md:grid-cols-2 xl:grid-cols-[1.2fr_1fr_0.7fr_0.7fr_auto] xl:items-end">
          <FormField label="Doctor name">
            <Input required value={form.name} placeholder="e.g. Dr. Iyer" onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </FormField>
          <FormField label="Specialization">
            <select className="form-select" value={form.specialization} onChange={(event) => setForm({ ...form, specialization: event.target.value })}>
              <option>Cardiology</option><option>Dermatology</option><option>Neurology</option><option>Orthopedics</option><option>Pediatrics</option><option>General Medicine</option>
            </select>
          </FormField>
          <FormField label="Work starts">
            <Input type="time" required value={form.workStart} onChange={(event) => setForm({ ...form, workStart: event.target.value })} />
          </FormField>
          <FormField label="Work ends">
            <Input type="time" required value={form.workEnd} onChange={(event) => setForm({ ...form, workEnd: event.target.value })} />
          </FormField>
          <Button type="submit"><Plus aria-hidden="true" />Add doctor</Button>
        </form>
      </section>

      <SectionTitle title="Doctor roster" supporting={`${state.doctors.length} doctors in this hospital workspace.`} />
      {state.doctors.length === 0 ? (
        <EmptyState title="No doctors yet" description="Add a doctor to make them available for scheduling." />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {state.doctors.map((doctor) => {
            const draft = periodDrafts[doctor.id] ?? { from: "", to: "" };
            return (
              <section key={doctor.id} className="doctor-panel">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="doctor-avatar"><Stethoscope className="size-5" aria-hidden="true" /></span>
                    <div className="min-w-0">
                      <h2 className="truncate text-base font-semibold text-foreground">{doctor.name}</h2>
                      <p className="mt-1 text-sm text-muted-foreground">{doctor.specialization}</p>
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span>{doctor.onLeave ? "On leave" : "Available"}</span>
                    <Switch
                      checked={!doctor.onLeave}
                      onCheckedChange={(available) => toggleDoctorLeave(doctor.id, !available)}
                      aria-label={`Set ${doctor.name} ${doctor.onLeave ? "available" : "on leave"}`}
                    />
                  </label>
                </div>

                <div className="mt-5 grid gap-3 border-y border-border py-4 sm:grid-cols-2">
                  <div>
                    <p className="eyebrow">Working hours</p>
                    <p className="mt-1 text-sm font-medium text-foreground">{doctor.workStart} – {doctor.workEnd}</p>
                  </div>
                  <div>
                    <p className="eyebrow">Scheduling status</p>
                    <div className="mt-1"><StatusBadge tone={doctor.onLeave ? "warn" : "good"}>{doctor.onLeave ? "Not assignable today" : "Open for appointments"}</StatusBadge></div>
                  </div>
                </div>

                <div className="mt-4">
                  <p className="mb-2 text-xs font-semibold uppercase tracking-normal text-muted-foreground">Unavailable periods</p>
                  {doctor.unavailablePeriods.length === 0 ? (
                    <p className="text-sm text-muted-foreground">No blocked periods</p>
                  ) : (
                    <ul className="mb-3 space-y-2">
                      {doctor.unavailablePeriods.map((period, index) => (
                        <li key={`${period.from}-${index}`} className="flex flex-wrap items-center justify-between gap-2 text-sm">
                          <span className="text-foreground">{formatDateTime(period.from)} – {period.to.split("T")[1]}</span>
                          <span className="text-xs text-muted-foreground">Unavailable</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  <form onSubmit={(event) => submitUnavailablePeriod(event, doctor.id)} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                    <FormField label="From">
                      <Input type="datetime-local" required value={draft.from} onChange={(event) => setPeriodDrafts((current) => ({ ...current, [doctor.id]: { ...draft, from: event.target.value } }))} />
                    </FormField>
                    <FormField label="To">
                      <Input type="datetime-local" required value={draft.to} onChange={(event) => setPeriodDrafts((current) => ({ ...current, [doctor.id]: { ...draft, to: event.target.value } }))} />
                    </FormField>
                    <Button type="submit" variant="outline" size="sm">Add period</Button>
                  </form>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}