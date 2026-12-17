import { useState, type FormEvent } from "react";
import { Plus, Search, Stethoscope, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { FormField, PageHeading, SectionTitle, StatusBadge, formatDateTime } from "@/components/hospital-ui";
import { useHospitalData } from "@/contexts/hospital-data";

const SPECIALIZATIONS = [
  "General Medicine",
  "Cardiology",
  "Neurology",
  "Pediatrics",
  "Orthopedics",
  "ENT",
  "Dental",
  "Ophthalmology",
  "Dermatology",
];

export function DoctorsPage() {
  const { state, addDoctor, toggleDoctorLeave, addUnavailablePeriod, removeDoctor } = useHospitalData();
  const [name, setName] = useState("");
  const [specialization, setSpecialization] = useState("General Medicine");
  const [workStart, setWorkStart] = useState("09:00");
  const [workEnd, setWorkEnd] = useState("18:00");
  const [searchQuery, setSearchQuery] = useState("");
  const [deptFilter, setDeptFilter] = useState("ALL");
  const [blockedInputs, setBlockedInputs] = useState<Record<number, { start: string; end: string }>>({});

  async function handleAddDoctor(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!name.trim()) return;
    await addDoctor({
      name: name.trim(),
      specialization,
      workStart,
      workEnd,
      onLeave: false,
      unavailablePeriods: [],
    });
    setName("");
  }

  async function handleAddPeriod(doctorId: number) {
    const entry = blockedInputs[doctorId];
    if (!entry?.start || !entry?.end) return;
    const s = entry.start.length === 16 ? entry.start + ":00" : entry.start; const e = entry.end.length === 16 ? entry.end + ":00" : entry.end; await addUnavailablePeriod(doctorId, { start: s, end: e });
    setBlockedInputs((prev) => ({ ...prev, [doctorId]: { start: "", end: "" } }));
  }

  
  async function handleRemoveDoctor(doctorId: number, doctorName: string) {
    if (!window.confirm(`Remove ${doctorName} from the hospital roster?`)) return;
    await removeDoctor(doctorId);
  }
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredDoctors = state.doctors.filter((doctor) => {
    const matchesDept = deptFilter === "ALL" || doctor.specialization === deptFilter;
    const matchesQuery =
      !normalizedQuery ||
      doctor.name.toLowerCase().includes(normalizedQuery) ||
      doctor.specialization.toLowerCase().includes(normalizedQuery);
    return matchesDept && matchesQuery;
  });

  const availableCount = state.doctors.filter((d) => !d.onLeave).length;

  return (
    <>
      <PageHeading
        eyebrow="Clinical team"
        title="Doctors"
        description="Manage specialties, working hours, leave, and unavailable periods."
        action={<StatusBadge tone="good">{availableCount} available</StatusBadge>}
      />

      <section className="content-panel mb-6">
        <SectionTitle
          title="Add a doctor"
          supporting="New doctors are available for scheduling by default."
        />
        <form onSubmit={handleAddDoctor} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[1.5fr_1fr_0.7fr_0.7fr_auto] items-end">
          <FormField label="Doctor name">
            <Input
              required
              value={name}
              placeholder="e.g. Dr. Iyer"
              onChange={(event) => setName(event.target.value)}
            />
          </FormField>
          <FormField label="Specialization">
            <select
              className="form-select"
              value={specialization}
              onChange={(event) => setSpecialization(event.target.value)}
            >
              {SPECIALIZATIONS.map((spec) => (
                <option key={spec} value={spec}>{spec}</option>
              ))}
            </select>
          </FormField>
          <FormField label="Work starts">
            <Input type="time" required value={workStart} onChange={(event) => setWorkStart(event.target.value)} />
          </FormField>
          <FormField label="Work ends">
            <Input type="time" required value={workEnd} onChange={(event) => setWorkEnd(event.target.value)} />
          </FormField>
          <Button type="submit" className="w-full xl:w-auto">
            <Plus aria-hidden="true" />Add doctor
          </Button>
        </form>
      </section>

      <section>
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-foreground">Doctor roster</h2>
            <p className="text-sm text-muted-foreground">
              Showing {filteredDoctors.length} of {state.doctors.length} doctors in this hospital workspace.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
              <Input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder="Search doctor or specialty..."
                className="pl-9 sm:w-64"
              />
            </div>
            <select
              className="form-select sm:w-48"
              value={deptFilter}
              onChange={(event) => setDeptFilter(event.target.value)}
            >
              <option value="ALL">All departments</option>
              {SPECIALIZATIONS.map((spec) => (
                <option key={spec} value={spec}>{spec}</option>
              ))}
            </select>
          </div>
        </div>

        {filteredDoctors.length === 0 ? (
          <div className="content-panel empty-state">
            No doctors match your search. Try clearing the search box or switching the department filter.
          </div>
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {filteredDoctors.map((doctor) => {
              const entry = blockedInputs[doctor.id] ?? { start: "", end: "" };
              return (
                <article key={doctor.id} className="content-panel">
                  <div className="flex items-start justify-between gap-3 border-b border-border pb-4">
                    <div className="flex items-center gap-3">
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <Stethoscope className="size-5" aria-hidden="true" />
                      </span>
                      <div>
                        <h3 className="font-semibold text-foreground">{doctor.name}</h3>
                        <p className="text-sm text-muted-foreground">{doctor.specialization}</p>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-muted-foreground">
                        <span>{doctor.onLeave ? "On leave" : "Available"}</span>
                        <input
                          type="checkbox"
                          checked={!doctor.onLeave}
                          onChange={(event) => toggleDoctorLeave(doctor.id, !event.target.checked)}
                          className="size-4 accent-primary"
                        />
                      </label>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="text-destructive hover:text-destructive"
                        onClick={() => handleRemoveDoctor(doctor.id, doctor.name)}
                      >
                        <Trash2 aria-hidden="true" />Remove
                      </Button>
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Working hours</p>
                      <p className="mt-1 text-sm font-medium text-foreground">{doctor.workStart} – {doctor.workEnd}</p>
                    </div>
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Scheduling status</p>
                      <div className="mt-1">
                        {doctor.onLeave ? (
                          <StatusBadge tone="bad">Not assignable today</StatusBadge>
                        ) : (
                          <StatusBadge tone="good">Open for appointments</StatusBadge>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-4 border-t border-border pt-4">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">Unavailable periods</p>
                    {doctor.unavailablePeriods.length === 0 ? (
                      <p className="mt-1 text-xs text-muted-foreground">No blocked periods</p>
                    ) : (
                      <ul className="mt-2 space-y-1 text-xs text-foreground">
                        {doctor.unavailablePeriods.map((period, idx) => (
                          <li key={idx}>
                            {formatDateTime((period as any).start ?? (period as any).from ?? "")} – {formatDateTime((period as any).end ?? (period as any).to ?? "")}
                          </li>
                        ))}
                      </ul>
                    )}
                    <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto] items-end">
                      <FormField label="From">
                        <Input
                          type="datetime-local"
                          value={entry.start}
                          onChange={(event) =>
                            setBlockedInputs((prev) => ({
                              ...prev,
                              [doctor.id]: { ...entry, start: event.target.value },
                            }))
                          }
                        />
                      </FormField>
                      <FormField label="To">
                        <Input
                          type="datetime-local"
                          value={entry.end}
                          onChange={(event) =>
                            setBlockedInputs((prev) => ({
                              ...prev,
                              [doctor.id]: { ...entry, end: event.target.value },
                            }))
                          }
                        />
                      </FormField>
                      <Button type="button" variant="outline" size="sm" onClick={() => handleAddPeriod(doctor.id)}>
                        Add period
                      </Button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </>
  );
}