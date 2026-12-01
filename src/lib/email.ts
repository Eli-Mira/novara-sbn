import "server-only";
import { db } from "@/db";
import { emailOutbox } from "@/db/schema";

type Mail = { to: string; subject: string; html: string; text: string };

/**
 * In production EMAIL_DRIVER=resend sends through Resend. Without a provider the
 * message is persisted in email_outbox so local/demo flows remain testable and
 * no external account is required.
 */
export async function sendEmail(mail: Mail): Promise<void> {
  if (process.env.EMAIL_DRIVER === "resend" && process.env.RESEND_API_KEY) {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM ?? "Novara <hello@example.com>",
        to: [mail.to],
        subject: mail.subject,
        html: mail.html,
        text: mail.text,
      }),
    });
    if (!response.ok) {
      throw new Error(`Email provider rejected the message (${response.status})`);
    }
    await db.insert(emailOutbox).values({ ...mail, status: "sent", sentAt: new Date() });
    return;
  }

  await db.insert(emailOutbox).values({ ...mail, status: "queued" });
}

export function appUrl(path = "/"): string {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? process.env.BETTER_AUTH_URL ?? "http://127.0.0.1:3000";
  return new URL(path, base).toString();
}