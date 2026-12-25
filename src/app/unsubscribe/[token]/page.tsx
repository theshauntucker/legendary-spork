import type { Metadata } from "next";
import { readLink } from "@/lib/signed-link";
import StopEmails from "./StopEmails";

export const metadata: Metadata = { title: "Emails from RoutineX", robots: { index: false, follow: false } };

export default async function UnsubscribePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <div className="rx-screen">
      {readLink("emails", token) ? (
        <StopEmails token={token} />
      ) : (
        <>
          <h1 className="rx-h1">This link doesn&apos;t work</h1>
          <p className="rx-sub mt-2">It may have been cut off. Email danceroutinex@gmail.com and we turn the emails off for you.</p>
        </>
      )}
    </div>
  );
}
