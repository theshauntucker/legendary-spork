import type { Metadata } from "next";
import NotHere from "@/components/stage/NotHere";

export const metadata: Metadata = { title: "Page not found", robots: { index: false } };

export default function NotFound() {
  return <NotHere />;
}
