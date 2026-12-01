"use client";

import { useState, useTransition } from "react";
import { Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth-client";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { recordLinkConsent } from "./actions";

export function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form onSubmit={(event) => { event.preventDefault(); setError(null); setMessage(null); start(async () => { const result = await authClient.changePassword({ currentPassword, newPassword, revokeOtherSessions: true }); if (result.error) setError(result.error.message ?? "Could not change the password."); else { setMessage("Password changed. Other sessions were signed out."); setCurrentPassword(""); setNewPassword(""); } }); }} className="space-y-3">
      {error ? <p role="alert" className="text-xs text-[#7c2727]">{error}</p> : null}{message ? <p role="status" className="text-xs text-[#27603b]">{message}</p> : null}
      <Field label="Current password" htmlFor="currentPassword"><Input id="currentPassword" type="password" autoComplete="current-password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} required /></Field>
      <Field label="New password" htmlFor="newPassword" hint="At least 10 characters"><Input id="newPassword" type="password" autoComplete="new-password" minLength={10} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} required /></Field>
      <Button type="submit" size="sm" disabled={pending}>{pending ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : null}Change password</Button>
    </form>
  );
}

export function ChangeEmailForm() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form onSubmit={(event) => { event.preventDefault(); setError(null); setMessage(null); start(async () => { const result = await authClient.changeEmail({ newEmail: email, callbackURL: "/settings?email=1" }); if (result.error) setError(result.error.message ?? "Could not start the email change."); else setMessage("Check both inboxes. The change is not active until you confirm it."); }); }} className="space-y-3">
      {error ? <p role="alert" className="text-xs text-[#7c2727]">{error}</p> : null}{message ? <p role="status" className="text-xs text-[#27603b]">{message}</p> : null}
      <Field label="New email" htmlFor="newEmail"><Input id="newEmail" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></Field>
      <Button type="submit" size="sm" variant="outline" disabled={pending}>{pending ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : null}Send confirmation</Button>
    </form>
  );
}

export function LinkedAccountButton({ provider, label, enabled, linked }: { provider: "google" | "github"; label: string; enabled: boolean; linked: boolean }) {
  const [consent, setConsent] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  if (linked) return <p className="text-xs text-[#27603b]">{label} is linked.</p>;
  if (!enabled) return <p className="text-xs text-[#645a6d]">{label} is not configured in this environment. The adapter is ready; add credentials to enable it.</p>;
  return (
    <div className="space-y-2">
      {error ? <p role="alert" className="text-xs text-[#7c2727]">{error}</p> : null}
      <label className="flex items-start gap-2 text-xs text-[#645a6d]"><input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 accent-[#2e2535]" />I agree to link {label} to this account. Linking is explicit; matching emails is not enough.</label>
      <Button type="button" size="sm" variant="outline" disabled={!consent || pending} onClick={() => { setError(null); start(async () => { await recordLinkConsent(provider); const result = await authClient.linkSocial({ provider, callbackURL: "/settings?linked=1", errorCallbackURL: "/settings?error=link" }); if (result.error) setError(result.error.message ?? "Could not link the account."); }); }}>{pending ? <Loader2 size={14} className="animate-spin" aria-hidden="true" /> : null}Link {label}</Button>
    </div>
  );
}

export function UnlinkButton({ provider, label }: { provider: string; label: string }) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return <div>{error ? <p role="alert" className="mb-1 text-xs text-[#7c2727]">{error}</p> : null}<Button type="button" size="sm" variant="ghost" disabled={pending} onClick={() => start(async () => { const result = await authClient.unlinkAccount({ accountId: provider }); if (result.error) setError(result.error.message ?? "Could not unlink. Keep one sign-in method."); else window.location.reload(); })}>Unlink {label}</Button></div>;
}
