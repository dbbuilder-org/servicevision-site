import { NextResponse } from "next/server";
import { getResend } from "@/lib/resend";
import ContactEmail from "@/emails/ContactEmail";
import { clientKey, isHoneypotFilled, isRateLimited, HONEYPOT_FIELD } from "@/lib/contact-guard";
import { verifyRecaptchaToken } from "@/lib/recaptcha-verify";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, email, phone, company, subject, message, recaptchaToken } = body;

    if (!name || !email || !message) {
      return NextResponse.json(
        { error: "Name, email, and message are required" },
        { status: 400 }
      );
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return NextResponse.json(
        { error: "Please provide a valid email address" },
        { status: 400 }
      );
    }

    // A filled hidden field means a bot: report success and send nothing
    if (isHoneypotFilled(body[HONEYPOT_FIELD])) {
      console.warn("contact: hidden field filled, message dropped");
      return NextResponse.json({ success: true });
    }

    // Invisible reCAPTCHA v3: once the secret is configured, every message needs a valid token
    if (!(await verifyRecaptchaToken(recaptchaToken))) {
      return NextResponse.json(
        { error: "We couldn't confirm this message came from a person. Please try again." },
        { status: 400 }
      );
    }

    // Counted only once the message passes validation and reCAPTCHA
    if (isRateLimited(clientKey(request))) {
      return NextResponse.json(
        { error: "Too many messages. Please wait a few minutes and try again." },
        { status: 429 }
      );
    }

    const resend = getResend();
    const { data, error } = await resend.emails.send({
      from: process.env.RESEND_FROM_EMAIL || "ServiceVision Contact <onboarding@resend.dev>",
      to: process.env.CONTACT_EMAIL || "info@servicevision.io",
      replyTo: email,
      subject: subject ? `[${subject}] from ${name}` : `New contact from ${name}`,
      react: ContactEmail({ name, email, phone, company, subject, message }),
    });

    if (error) {
      console.error("Resend error:", JSON.stringify(error));
      return NextResponse.json(
        { error: "Failed to send email. Please try again.", details: error.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, id: data?.id });
  } catch (error) {
    console.error("Contact form error:", error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json(
      { error: "An unexpected error occurred", details: errorMessage },
      { status: 500 }
    );
  }
}
