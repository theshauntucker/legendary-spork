import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About RoutineX: Built by Dance Parents",
  description: "RoutineX was built by a competitive-dance family who wanted more than a number: AI practice scores for dance and cheer, with the moments to fix circled.",
  alternates: { canonical: "/about" },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
