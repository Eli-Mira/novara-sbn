import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth-shell";
import { SignupForm } from "@/components/auth-forms";

export const metadata: Metadata = { title: "Join" };

export default function SignupPage() {
  const providers = { google: Boolean(process.env.GOOGLE_CLIENT_ID), github: Boolean(process.env.GITHUB_CLIENT_ID) };
  return (
    <AuthShell eyebrow="Start your orbit" title="Join the pilot" description="For students 18+ who want to build real projects with other students. One account, one human.">
      <Suspense fallback={<div className="h-96 animate-pulse rounded-xl bg-[#efe4ef]" />}>
        <SignupForm providers={providers} />
      </Suspense>
    </AuthShell>
  );
}
