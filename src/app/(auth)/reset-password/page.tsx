import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth-shell";
import { ResetPasswordForm } from "@/components/auth-forms";
export const metadata: Metadata = { title: "Choose a new password" };
export default function Page() { return <AuthShell eyebrow="Fresh start" title="Choose a new password" description="Make it at least 10 characters. Resetting signs out other sessions."><Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-[#efe4ef]" />}><ResetPasswordForm /></Suspense></AuthShell>; }
