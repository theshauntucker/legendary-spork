import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "RoutineX Studio — Private Routine Analysis for Dance & Cheer Studios",
  description: "Give every routine in the studio an AI practice score before it leaves the building. RoutineX Studio: a shared pool of analyses for the whole studio, season tracking, Team Board and Music Hub. $500 a month, set up with our team.",
  alternates: { canonical: "/studio/signup" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
