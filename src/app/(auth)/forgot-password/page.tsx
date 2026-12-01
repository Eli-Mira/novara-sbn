import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { ForgotPasswordForm } from "@/components/auth-forms";
export const metadata: Metadata = { title: "Reset password" };
export default function Page() { return <AuthShell eyebrow="No drama" title="Reset your password" description="We will email a one-hour link if the address has an account."><ForgotPasswordForm /></AuthShell>; }
