import type { Metadata } from "next";
import { AuthShell } from "@/components/auth-shell";
import { VerifyEmailForm } from "@/components/auth-forms";
export const metadata: Metadata = { title: "Verify email" };
export default function Page() { return <AuthShell eyebrow="One small step" title="Verify your email" description="Verification keeps the network human and your account recoverable."><VerifyEmailForm /></AuthShell>; }
