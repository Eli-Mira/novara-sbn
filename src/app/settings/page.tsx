import type { Metadata } from "next";
import Link from "next/link";
import { and, desc, eq, isNull } from "drizzle-orm";
import { AlertTriangle, Download, Github, KeyRound, Link2, Lock, ShieldCheck, Trash2 } from "lucide-react";
import { db } from "@/db";
import { account, consent, dataRequest, profile } from "@/db/schema";
import { requireOnboarded } from "@/lib/session";
import { Avatar, Badge, Card } from "@/components/ui/card";
import { Button, ButtonLink } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { formatDate } from "@/lib/utils";
import { cancelDataRequest, recordGithubEvidenceConsent, requestDeletion, requestExport, revokeGithubEvidenceConsent, updateProfile } from "./actions";
import { ChangeEmailForm, ChangePasswordForm, LinkedAccountButton, UnlinkButton } from "./security-forms";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const current = await requireOnboarded();
  const flags = await searchParams;
  const [profileRows, accounts, requests, consents] = await Promise.all([
    db.select().from(profile).where(eq(profile.userId, current.user.id)).limit(1),
    db.select({ providerId: account.providerId, accountId: account.accountId }).from(account).where(eq(account.userId, current.user.id)),
    db.select().from(dataRequest).where(eq(dataRequest.userId, current.user.id)).orderBy(desc(dataRequest.requestedAt)).limit(5),
    db.select().from(consent).where(and(eq(consent.userId, current.user.id), isNull(consent.revokedAt))),
  ]);
  const me = profileRows[0];
  const linked = new Set(accounts.map((item) => item.providerId));
  const githubConsent = consents.some((item) => item.kind === "github_evidence");
  const openDeletion = requests.find((item) => item.kind === "delete" && ["queued", "running"].includes(item.status));
  const openExport = requests.find((item) => item.kind === "export" && ["queued", "running"].includes(item.status));
  const googleEnabled = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
  const githubEnabled = Boolean(process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET);
  const githubAppEnabled = Boolean(process.env.GITHUB_APP_ID && process.env.GITHUB_APP_PRIVATE_KEY);

  const banner = flags.saved ? "Saved." : flags.export ? "Export requested. The download below is immediate and complete." : flags.deletion ? "Deletion requested. You have 30 days to cancel. Nothing was deleted automatically." : flags.github === "1" ? "GitHub evidence consent recorded. Connecting the App is a separate step." : flags.github === "revoked" ? "GitHub evidence consent revoked." : flags.linked ? "Account linked." : null;
  const error = flags.error;

  return (
    <div className="container-page max-w-4xl py-8 md:py-10">
      <div className="mb-6 flex items-center gap-4"><Avatar name={current.user.name} size={48} /><div><p className="eyebrow mb-1">Settings</p><h1 className="text-3xl font-bold tracking-tight">Your account, your terms.</h1><p className="text-sm text-[#645a6d]">{current.user.email} · {current.user.emailVerified ? "email verified" : "email not verified"}</p></div></div>
      {banner ? <div role="status" className="mb-5 rounded-xl border border-[#b9d8c4] bg-[#e9f6ee] p-3 text-sm text-[#27603b]">{banner}</div> : null}
      {error ? <div role="alert" className="mb-5 rounded-xl border border-[#efbaba] bg-[#ffe9e9] p-3 text-sm text-[#7c2727]">{error === "delete-confirm" ? "Type DELETE exactly to confirm." : error === "github-consent" ? "Tick the consent box first." : error === "link" ? "That account could not be linked. Check that the email matches and try again." : "Check the fields and try again."}</div> : null}

      <div className="space-y-6">
        <Card>
          <div className="mb-4 flex items-center justify-between gap-2"><div><p className="eyebrow mb-1">Profile</p><h2 className="text-xl font-bold">How you show up</h2></div><Link href="/onboarding" className="text-xs font-semibold text-[#7c5c9e] underline">Revisit onboarding</Link></div>
          <form action={updateProfile} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2"><Field label="Name" htmlFor="name"><Input id="name" name="name" defaultValue={current.user.name} required /></Field><Field label="Headline" htmlFor="headline"><Input id="headline" name="headline" defaultValue={me?.headline ?? ""} maxLength={120} placeholder="Student · accessible product design" /></Field></div>
            <Field label="Bio" htmlFor="bio"><Textarea id="bio" name="bio" defaultValue={me?.bio ?? ""} maxLength={1200} rows={3} /></Field>
            <div className="grid gap-4 sm:grid-cols-2"><Field label="School" htmlFor="school"><Input id="school" name="school" defaultValue={me?.school ?? ""} /></Field><Field label="Major" htmlFor="major"><Input id="major" name="major" defaultValue={me?.major ?? ""} /></Field></div>
            <Field label="Skills" htmlFor="skills" hint="Comma-separated"><Input id="skills" name="skills" defaultValue={me?.skills.join(", ") ?? ""} /></Field>
            <Field label="Goals" htmlFor="goals"><Textarea id="goals" name="goals" defaultValue={me?.goals ?? ""} rows={2} /></Field>
            <div className="grid gap-4 sm:grid-cols-2"><Field label="Hours per week" htmlFor="hoursPerWeek"><Input id="hoursPerWeek" name="hoursPerWeek" type="number" min={0} max={80} defaultValue={me?.availabilityHours ?? 5} /></Field><Field label="Timezone" htmlFor="timezone"><Input id="timezone" name="timezone" defaultValue={me?.timezone ?? "UTC"} /></Field></div>
            <Button type="submit" size="sm">Save profile</Button>
          </form>
        </Card>

        <Card>
          <div className="mb-4 flex items-center gap-2"><KeyRound size={17} className="text-[#7c5c9e]" aria-hidden="true" /><div><p className="eyebrow mb-1">Sign-in</p><h2 className="text-xl font-bold">Password and email</h2></div></div>
          <div className="grid gap-6 md:grid-cols-2"><div><h3 className="mb-2 text-sm font-semibold">Change password</h3><ChangePasswordForm /></div><div><h3 className="mb-2 text-sm font-semibold">Change email</h3><ChangeEmailForm /></div></div>
        </Card>

        <Card>
          <div className="mb-4 flex items-center gap-2"><Link2 size={17} className="text-[#7c5c9e]" aria-hidden="true" /><div><p className="eyebrow mb-1">Linked accounts</p><h2 className="text-xl font-bold">Connect, with consent</h2></div></div>
          <p className="mb-4 text-xs leading-relaxed text-[#645a6d]">Linking is explicit. We never merge accounts just because emails match. Keep at least one way to sign in.</p>
          <div className="grid gap-5 sm:grid-cols-2">
            <div className="rounded-xl border border-[#e2d5e2] p-3"><p className="mb-2 text-sm font-semibold">Google</p>{linked.has("google") ? <div className="flex items-center justify-between"><Badge tone="good">Linked</Badge><UnlinkButton provider={accounts.find((item) => item.providerId === "google")?.accountId ?? ""} label="Google" /></div> : <LinkedAccountButton provider="google" label="Google" enabled={googleEnabled} linked={false} />}</div>
            <div className="rounded-xl border border-[#e2d5e2] p-3"><p className="mb-2 text-sm font-semibold">GitHub sign-in</p>{linked.has("github") ? <div className="flex items-center justify-between"><Badge tone="good">Linked</Badge><UnlinkButton provider={accounts.find((item) => item.providerId === "github")?.accountId ?? ""} label="GitHub" /></div> : <LinkedAccountButton provider="github" label="GitHub" enabled={githubEnabled} linked={false} />}</div>
          </div>
          <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-[#645a6d]"><Lock size={13} className="mt-0.5 shrink-0" aria-hidden="true" />GitHub sign-in and GitHub repository evidence are separate consents. Signing in with GitHub does not grant repository access.</p>
        </Card>

        <Card className="border-[#d9cdf2] bg-[#f2e9f7]">
          <div className="mb-3 flex items-center gap-2"><Github size={18} className="text-[#7c5c9e]" aria-hidden="true" /><div><p className="eyebrow mb-1">Optional evidence</p><h2 className="text-xl font-bold">GitHub repository evidence</h2></div></div>
          <p className="text-sm leading-relaxed text-[#645a6d]">With your consent, a read-only GitHub App could attach repository metadata as evidence. We never score commits or lines of code, and we never post on your behalf. The App belongs to the Novara organization, not to a student.</p>
          <div className="mt-3 space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs"><Badge tone={githubConsent ? "good" : "default"}>{githubConsent ? "Consent active" : "Not connected"}</Badge><span className="text-[#645a6d]">App credentials: {githubAppEnabled ? "configured" : "not configured in this environment"}</span></div>
            <div className="flex flex-wrap gap-2">{githubConsent ? <ButtonLink href="/settings/github" size="sm" variant="secondary">Manage repository evidence</ButtonLink> : null}{githubConsent ? <form action={revokeGithubEvidenceConsent}><Button type="submit" size="sm" variant="outline">Revoke evidence consent</Button></form> : <form action={recordGithubEvidenceConsent} className="space-y-2"><label className="flex items-start gap-2 text-xs"><input type="checkbox" name="agree" required className="mt-0.5 accent-[#2e2535]" />I consent to read-only repository metadata being used as evidence for builds I choose. I can revoke this at any time.</label><Button type="submit" size="sm" variant="outline">Record consent</Button></form>}
            </div>
          </div>
        </Card>

        <Card>
          <div className="mb-3 flex items-center gap-2"><Download size={17} className="text-[#7c5c9e]" aria-hidden="true" /><div><p className="eyebrow mb-1">Your data</p><h2 className="text-xl font-bold">Export and deletion</h2></div></div>
          <p className="text-sm leading-relaxed text-[#645a6d]">You can download a machine-readable copy immediately. The download completes your export request; you can also log a formal request for the record. A deletion request keeps a 30-day cooling-off period and is carried out by an operator, never by a status button alone.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href="/api/me/export" className="inline-flex h-9 items-center justify-center rounded-lg border border-[#cbbccb] bg-[#fffaf5] px-3 text-sm font-semibold hover:bg-[#f7f0f7]"><Download size={14} className="mr-1.5" aria-hidden="true" />Download my data</a>
            {openExport ? <form action={cancelDataRequest.bind(null, openExport.id)}><Button type="submit" size="sm" variant="ghost">Cancel export request</Button></form> : <form action={requestExport}><Button type="submit" size="sm" variant="outline">Request formal export</Button></form>}
          </div>
          <div className="mt-5 rounded-xl border border-[#efd6b4] bg-[#fff4e3] p-3"><p className="flex items-center gap-1.5 text-sm font-semibold text-[#8a5a2b]"><AlertTriangle size={15} aria-hidden="true" />Delete my account</p><p className="mt-1 text-xs leading-relaxed text-[#6d512f]">This schedules deletion after 30 days. You can cancel any time before then. It is not immediate and it does not happen automatically today.</p>{openDeletion ? <form action={cancelDataRequest.bind(null, openDeletion.id)} className="mt-2"><p className="mb-2 text-xs">Deletion scheduled for {formatDate(openDeletion.dueAt)}.</p><Button type="submit" size="sm" variant="outline">Cancel deletion request</Button></form> : <form action={requestDeletion} className="mt-3 space-y-2"><Field label="Type DELETE to confirm" htmlFor="confirm"><Input id="confirm" name="confirm" required pattern="DELETE" autoComplete="off" /></Field><Button type="submit" size="sm" variant="danger"><Trash2 size={14} aria-hidden="true" />Request deletion</Button></form>}</div>
        </Card>

        <Card className="bg-[#f8f5f1]"><div className="flex items-start gap-2"><ShieldCheck size={17} className="mt-0.5 text-[#27603b]" aria-hidden="true" /><div><p className="text-sm font-bold">Retention, plainly</p><p className="mt-1 text-xs leading-relaxed text-[#645a6d]">Inactive accounts are reviewed after 24 months, with a warning 30 days before any action. Audit records may be retained pseudonymized where necessary for integrity and abuse review. Read the <Link href="/privacy" className="font-semibold underline">privacy notice</Link>.</p></div></div></Card>
      </div>
    </div>
  );
}