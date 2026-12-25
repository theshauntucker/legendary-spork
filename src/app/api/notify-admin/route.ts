import { NextRequest, NextResponse } from "next/server";
import { notifyNewSignup } from "@/lib/notifications";
import { rateLimit, clientKey, escapeHtml } from "@/lib/internal-auth";
import { UTM_COOKIE, decodeFirstTouch, sourceLabel } from "@/lib/attribution";
import { NATIVE_SHELL_UA_TOKEN } from "@/lib/native-shell";

export const dynamic = "force-dynamic";

/**
 * Generic admin notification endpoint — called client-side from the signup
 * flow, where a server-side notification isn't possible (email/password
 * signup completes in the browser).
 *
 * SECURITY: this has to stay public, but it reaches the founder's inbox with
 * caller-supplied content. Unprotected it is a free inbox-flooding tool and an
 * HTML-injection vector. So: rate limited per IP, field lengths capped, and all
 * values escaped before they reach an email body.
 */
export async function POST(request: NextRequest) {
  try {
    const limit = rateLimit(clientKey(request, "notify-admin"), {
      max: 5,
      windowMs: 10 * 60 * 1000,
    });
    if (!limit.ok) {
      // Never reveal the limit to a prospective abuser — look like a success.
      console.warn("Rate-limited /api/notify-admin from", clientKey(request, "notify-admin"));
      return NextResponse.json({ ok: true });
    }

    const { type, email, name, role } = await request.json();

    if (type === "signup" && typeof email === "string" && email.includes("@")) {
      const safeEmail = escapeHtml(email.slice(0, 200));
      const safeName = escapeHtml(String(name ?? "").slice(0, 120));
      const who = role === "dancer" ? "Dancer" : role === "parent" ? "Parent" : role === "coach" ? "Coach" : "Not said";
      const where = (request.headers.get("user-agent") ?? "").includes(NATIVE_SHELL_UA_TOKEN) ? "iPhone app" : "Website";
      // Where they came from: the first-touch campaign cookie, if any.
      const source = escapeHtml(sourceLabel(decodeFirstTouch(request.cookies.get(UTM_COOKIE)?.value)));
      await notifyNewSignup(safeEmail, safeName, source, `${who}, on the ${where === "Website" ? "website" : where}`);
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: true }); // never fail the signup flow
  }
}
