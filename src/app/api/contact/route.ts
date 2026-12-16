import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { rateLimit, clientKey, escapeHtml } from "@/lib/internal-auth";
import { ownerEmail } from "@/lib/notifications";

export const dynamic = "force-dynamic";

/**
 * POST /api/contact — the contact form on /contact and /support.
 *
 * Dec 15 2026: this route told the customer "sent" without ever looking at
 * what Resend answered (the SDK returns { data, error } and does not throw), so
 * a rejected message was lost with a success screen on top. It also put the
 * visitor's text into the email unescaped and had no rate limit. All three
 * fixed: a rejection is now an error the customer sees, with the address to
 * write to instead.
 */
export async function POST(request: NextRequest) {
  try {
    const limit = rateLimit(clientKey(request, "contact"), { max: 5, windowMs: 10 * 60 * 1000 });
    if (!limit.ok) {
      return NextResponse.json(
        { error: "Too many messages in a row. Please email danceroutinex@gmail.com." },
        { status: 429, headers: { "Retry-After": String(limit.retryAfterSec) } }
      );
    }

    const body = await request.json();
    const name = typeof body.name === "string" ? body.name.trim().slice(0, 120) : "";
    const email = typeof body.email === "string" ? body.email.trim().slice(0, 200) : "";
    const message = typeof body.message === "string" ? body.message.trim().slice(0, 5000) : "";

    if (!name || !email || !message) {
      return NextResponse.json(
        { error: "Name, email, and message are required" },
        { status: 400 }
      );
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Please enter a valid email address" }, { status: 400 });
    }

    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) {
      console.error("RESEND_API_KEY not set");
      return NextResponse.json(
        { error: "Email service not configured" },
        { status: 500 }
      );
    }

    const resend = new Resend(apiKey);

    const result = await resend.emails.send({
      from: "RoutineX <notifications@routinex.org>",
      to: [ownerEmail(), "danceroutinex@gmail.com"],
      replyTo: email,
      subject: `Contact Form: ${name.replace(/[\r\n]+/g, " ")}`,
      html: `
      <div style="font-family: sans-serif; max-width: 500px;">
        <h2 style="color: #7c3aed;">New Contact Form Submission</h2>
        <p><strong>Name:</strong> ${escapeHtml(name)}</p>
        <p><strong>Email:</strong> ${escapeHtml(email)}</p>
        <p><strong>Message:</strong></p>
        <p style="background: #f3f4f6; padding: 12px; border-radius: 8px; white-space: pre-wrap;">${escapeHtml(message)}</p>
        <hr style="border: none; border-top: 1px solid #e5e7eb;" />
        <p style="color: #6b7280; font-size: 12px;">RoutineX Contact Form · reply to this email to answer them</p>
      </div>
      `,
      text: `Contact form\n\nName: ${name}\nEmail: ${email}\n\n${message}`,
    });

    if (result.error) {
      console.error("CONTACT FORM EMAIL REJECTED by Resend:", JSON.stringify(result.error), "from:", email);
      return NextResponse.json(
        { error: "We couldn't send that. Please email danceroutinex@gmail.com directly." },
        { status: 502 }
      );
    }
    console.log("Contact form email sent, id:", result.data?.id);

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Contact form error:", err);
    return NextResponse.json(
      { error: "Failed to send message" },
      { status: 500 }
    );
  }
}
