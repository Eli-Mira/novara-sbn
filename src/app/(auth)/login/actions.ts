"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { safeNext } from "@/lib/redirect";

export type LoginState = { error?: string; unverified?: boolean };

export async function signInWithEmail(_state: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(String(formData.get("next") ?? "/dashboard"));
  if (!email || !password) return { error: "Enter your email and password." };

  try {
    await auth.api.signInEmail({ body: { email, password }, headers: await headers() });
  } catch (error) {
    const code = (error as { body?: { code?: string } }).body?.code;
    if (code === "EMAIL_NOT_VERIFIED") {
      return { error: "Verify your email before signing in. We can send a fresh link.", unverified: true };
    }
    return { error: "Email or password is incorrect." };
  }

  redirect(next);
}
