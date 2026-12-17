import { createFileRoute } from "@tanstack/react-router";
import { DoctorsPage } from "@/components/doctors-page";

export const Route = createFileRoute("/doctors")({
  component: DoctorsPage,
});
