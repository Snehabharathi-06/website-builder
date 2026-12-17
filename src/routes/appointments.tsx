import { createFileRoute } from "@tanstack/react-router";
import { AppointmentsPage } from "@/components/appointments-page";

export const Route = createFileRoute("/appointments")({
  component: AppointmentsPage,
});
