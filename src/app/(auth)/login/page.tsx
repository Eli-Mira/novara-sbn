import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  const providers = { google: Boolean(process.env.GOOGLE_CLIENT_ID), github: Boolean(process.env.GITHUB_CLIENT_ID) };
  return (
    <AuthShell eyebrow="Welcome back" title="Sign in to Novara" description="Pick up where you left off. Your score is private unless you choose otherwise.">
      <Suspense fallback={<div className="h-64 animate-pulse rounded-xl bg-[#efe4ef]" />}>
        <LoginForm providers={providers} demoMode={process.env.NEXT_PUBLIC_DEMO_MODE === "true"} />
      </Suspense>
    </AuthShell>
  );
}