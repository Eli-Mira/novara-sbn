"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useActionState, useState, type FormEvent } from "react";
import { AlertCircle, ArrowRight, CheckCircle2, Loader2, Mail } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { signInWithEmail } from "@/app/(auth)/login/actions";
import { safeNext } from "@/lib/redirect";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";

type Providers = { google: boolean; github: boolean };

function SocialButtons({ providers, callbackURL }: { providers: Providers; callbackURL: string }) {
  const [pending, setPending] = useState<string | null>(null);
  const available = [
    providers.google ? { id: "google", label: "Continue with Google" } : null,
    providers.github ? { id: "github", label: "Continue with GitHub" } : null,
  ].filter(Boolean) as { id: string; label: string }[];
  if (available.length === 0) return null;
  return (
    <div className="grid gap-2">
      {available.map((provider) => (
        <Button key={provider.id} variant="outline" disabled={pending !== null} onClick={async () => {
          setPending(provider.id);
          await authClient.signIn.social({ provider: provider.id, callbackURL, errorCallbackURL: "/login?error=oauth" });
          setPending(null);
        }}>
          {pending === provider.id ? <Loader2 size={16} className="animate-spin" aria-hidden="true" /> : null}
          {provider.label}
        </Button>
      ))}
      <div className="my-2 flex items-center gap-3 text-xs text-[#645a6d]"><span className="h-px flex-1 bg-[#e2d5e2]" />or use email<span className="h-px flex-1 bg-[#e2d5e2]" /></div>
    </div>
  );
}

function Notice({ tone, children }: { tone: "error" | "success" | "info"; children: React.ReactNode }) {
  const styles = { error: "border-[#efbaba] bg-[#ffe9e9] text-[#7c2727]", success: "border-[#b9d8c4] bg-[#e9f6ee] text-[#27603b]", info: "border-[#cfc2ea] bg-[#eee8fa] text-[#4d3870]" };
  return <div role={tone === "error" ? "alert" : "status"} className={`flex gap-2 rounded-lg border p-3 text-sm ${styles[tone]}`}>{tone === "success" ? <CheckCircle2 size={17} className="mt-0.5 shrink-0" aria-hidden="true" /> : <AlertCircle size={17} className="mt-0.5 shrink-0" aria-hidden="true" />}<div>{children}</div></div>;
}

export function LoginForm({ providers, demoMode }: { providers: Providers; demoMode: boolean }) {
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const [formState, formAction, pending] = useActionState(signInWithEmail, {});
  const [email, setEmail] = useState(demoMode ? "lina@novara.dev" : "");
  const [password, setPassword] = useState(demoMode ? "novara2026" : "");
  const [resending, setResending] = useState(false);
  const linkedError = params.get("error") ? "That sign-in link did not work. Try again or request a new one." : null;
  const error = formState.error ?? linkedError;
  const unverified = Boolean(formState.unverified);

  async function resend() {
    if (!email) return;
    setResending(true);
    await authClient.sendVerificationEmail({ email, callbackURL: next });
    setResending(false);
  }

  return (
    <div className="space-y-4">
      <SocialButtons providers={providers} callbackURL={next} />
      <form action={formAction} className="space-y-4" noValidate>
        <input type="hidden" name="next" value={next} />
        {error ? <Notice tone="error">{error}{unverified ? <button type="button" onClick={resend} disabled={resending} className="ml-1 font-semibold underline underline-offset-2">{resending ? "Sending…" : "Resend link"}</button> : null}</Notice> : null}
        <Field label="Email" htmlFor="email"><Input id="email" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@university.edu" /></Field>
        <Field label="Password" htmlFor="password"><Input id="password" name="password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
        <div className="flex justify-end"><Link href="/forgot-password" className="text-sm font-semibold text-[#7c5c9e] underline underline-offset-4">Forgot password?</Link></div>
        <Button type="submit" className="w-full" disabled={pending}>{pending ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : null}{pending ? "Signing in…" : "Sign in"} <ArrowRight size={16} aria-hidden="true" /></Button>
      </form>
      <p className="text-center text-sm text-[#645a6d]">New here? <Link href="/signup" className="font-semibold text-[#7c5c9e] underline underline-offset-4">Create an account</Link></p>
      <p className="text-center text-xs leading-relaxed text-[#645a6d]">By continuing you agree to our <Link href="/terms" className="underline">terms</Link> and <Link href="/privacy" className="underline">privacy notice</Link>. Demo accounts are for adults 18+.</p>
    </div>
  );
}

export function SignupForm({ providers }: { providers: Providers }) {
  const params = useSearchParams();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "", age: false, terms: false });
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (form.password.length < 10) return setError("Use at least 10 characters for your password.");
    if (form.password !== form.confirm) return setError("Those passwords do not match.");
    if (!form.age || !form.terms) return setError("Confirm both statements so we can create your account.");
    setPending(true);
    const result = await authClient.signUp.email({ name: form.name.trim(), email: form.email.trim(), password: form.password, callbackURL: "/onboarding" });
    setPending(false);
    if (result.error) {
      if (result.error.code === "USER_ALREADY_EXISTS") {
        setSent(true);
        return;
      }
      setError(result.error.message ?? "We could not create that account. Check your details and try again.");
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <div className="space-y-4">
        <Notice tone="success"><strong>Check your email.</strong> If an account can be created for that address, a verification link is on its way. It expires in one hour.</Notice>
        <div className="rounded-xl border border-[#e2d5e2] bg-[#fffaf5] p-4 text-sm text-[#645a6d]"><Mail size={17} className="mb-2 text-[#7c5c9e]" aria-hidden="true" />No email? Check spam, or <Link href="/verify" className="font-semibold underline">request another link</Link>. For local demo mode, open <Link href="/dev/mail" className="font-semibold underline">the mail outbox</Link>.</div>
        <Button variant="outline" className="w-full" onClick={() => setSent(false)}>Use a different email</Button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <SocialButtons providers={providers} callbackURL="/onboarding" />
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error ? <Notice tone="error">{error}</Notice> : null}
        <Field label="Name" htmlFor="name"><Input id="name" name="name" autoComplete="name" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Mira Haddad" /></Field>
        <Field label="Email" htmlFor="email"><Input id="email" name="email" type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} placeholder="you@university.edu" /></Field>
        <Field label="Password" htmlFor="password" hint="10+ characters"><Input id="password" name="password" type="password" autoComplete="new-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} /></Field>
        <Field label="Confirm password" htmlFor="confirm"><Input id="confirm" name="confirm" type="password" autoComplete="new-password" required value={form.confirm} onChange={(e) => setForm({ ...form, confirm: e.target.value })} /></Field>
        <div className="space-y-2">
          <label className="flex items-start gap-3 text-xs leading-relaxed"><input type="checkbox" className="mt-0.5 accent-[#2e2535]" checked={form.age} onChange={(e) => setForm({ ...form, age: e.target.checked })} /><span>I am 18 or older. This pilot is for adults.</span></label>
          <label className="flex items-start gap-3 text-xs leading-relaxed"><input type="checkbox" className="mt-0.5 accent-[#2e2535]" checked={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.checked })} /><span>I agree to the <Link href="/terms" className="underline">terms</Link>, <Link href="/privacy" className="underline">privacy notice</Link>, and the <Link href="/community" className="underline">community care</Link> commitments.</span></label>
        </div>
        <Button type="submit" className="w-full" disabled={pending}>{pending ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : null}{pending ? "Creating account…" : "Create account"}</Button>
      </form>
      <p className="text-center text-sm text-[#645a6d]">Already here? <Link href="/login" className="font-semibold text-[#7c5c9e] underline underline-offset-4">Sign in</Link></p>
      {params.get("error") ? <Notice tone="error">The sign-in attempt was cancelled or rejected. You can try again.</Notice> : null}
    </div>
  );
}

export function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  return sent ? (
    <div className="space-y-4"><Notice tone="success"><strong>Check your email.</strong> If that address has an account, a one-hour reset link is on its way.</Notice><Button variant="outline" className="w-full" onClick={() => setSent(false)}>Try another email</Button></div>
  ) : (
    <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); setPending(true); await authClient.requestPasswordReset({ email, redirectTo: "/reset-password" }); setPending(false); setSent(true); }}>
      <p className="text-sm text-[#645a6d]">Enter the email on your account. We will never reveal whether an address is registered.</p>
      <Field label="Email" htmlFor="email"><Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <Button type="submit" className="w-full" disabled={pending}>{pending ? "Sending…" : "Send reset link"}</Button>
      <p className="text-center text-sm"><Link href="/login" className="font-semibold underline">Back to sign in</Link></p>
    </form>
  );
}

export function ResetPasswordForm() {
  const params = useSearchParams();
  const router = useRouter();
  const token = params.get("token");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  if (!token) return <Notice tone="error">This reset link is missing its token. Request a new one from <Link href="/forgot-password" className="underline">forgot password</Link>.</Notice>;
  return (
    <form className="space-y-4" onSubmit={async (e) => {
      e.preventDefault();
      setError(null);
      if (password.length < 10) return setError("Use at least 10 characters.");
      if (password !== confirm) return setError("Those passwords do not match.");
      setPending(true);
      const result = await authClient.resetPassword({ newPassword: password, token });
      setPending(false);
      if (result.error) return setError("That reset link is invalid or expired. Request a new one.");
      router.push("/login?reset=1");
    }}>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Field label="New password" htmlFor="password" hint="10+ characters"><Input id="password" type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} /></Field>
      <Field label="Confirm new password" htmlFor="confirm"><Input id="confirm" type="password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} /></Field>
      <Button type="submit" className="w-full" disabled={pending}>{pending ? "Updating…" : "Set new password"}</Button>
      <p className="text-xs text-[#645a6d]">Resetting signs out other sessions.</p>
    </form>
  );
}

export function VerifyEmailForm({ initialEmail }: { initialEmail?: string }) {
  const [email, setEmail] = useState(initialEmail ?? "");
  const [sent, setSent] = useState(false);
  const [pending, setPending] = useState(false);
  return sent ? <Notice tone="success">If that account needs verification, a fresh link is on its way. It expires in one hour.</Notice> : (
    <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); setPending(true); await authClient.sendVerificationEmail({ email, callbackURL: "/onboarding" }); setPending(false); setSent(true); }}>
      <p className="text-sm text-[#645a6d]">Enter your email and we will send a new verification link. For local demo mode, find it in the mail outbox.</p>
      <Field label="Email" htmlFor="email"><Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
      <Button type="submit" className="w-full" disabled={pending}>{pending ? "Sending…" : "Send verification link"}</Button>
      <p className="text-center text-sm"><Link href="/login" className="font-semibold underline">Back to sign in</Link></p>
    </form>
  );
}