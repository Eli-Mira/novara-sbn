import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Client } from "pg";

const envPath = resolve(process.cwd(), ".env.local");
try {
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2];
  }
} catch {}

const apply = process.argv.includes("--apply");
const warn = process.argv.includes("--warn");
if (warn && !apply) throw new Error("Refusing to send warnings without --apply. Run the scan first, then add --warn --apply.");
if (!warn && apply) throw new Error("--apply only makes sense with --warn. This tool never deletes accounts.");

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) throw new Error("DATABASE_URL is required.");

const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? process.env.BETTER_AUTH_URL ?? "http://localhost:3000";
const inbox = process.env.EMAIL_DRIVER === "resend" && process.env.RESEND_API_KEY;

type Candidate = {
  id: string;
  name: string;
  email: string;
  role: string;
  last_seen: Date;
  days_inactive: number;
  warned_at: Date | null;
};

const client = new Client({ connectionString: databaseUrl });
await client.connect();

try {
  const result = await client.query<Candidate>(
    `with activity as (
       select u.id, u.name, u.email, u.role,
         greatest(
           u.updated_at,
           coalesce(max(s.updated_at), u.updated_at),
           coalesce(max(a.created_at), u.updated_at)
         ) as last_seen
       from "user" u
       left join session s on s.user_id = u.id
       left join audit_event a on a.actor_id = u.id
       where u.role in ('student', 'mentor')
       group by u.id
     )
     select activity.*,
       floor(extract(epoch from (now() - last_seen)) / 86400)::int as days_inactive,
       (
         select max(r.scheduled_for)
         from retention_action r
         where r.user_id = activity.id and r.kind = 'inactivity_warning'
       ) as warned_at
     from activity
     where last_seen <= now() - interval '24 months' + interval '30 days'
       and not exists (
         select 1 from retention_action r
         where r.user_id = activity.id
           and r.kind = 'inactivity_warning'
           and r.scheduled_for > now() - interval '30 days'
       )
     order by last_seen asc`,
  );

  const candidates = result.rows;
  console.log(`Retention scan: ${candidates.length} account(s) at or past the 30-day warning window.`);
  console.log(`Database host: ${new URL(databaseUrl).host}. Mode: ${apply && warn ? "WARN + RECORD" : "READ ONLY"}.`);
  for (const row of candidates) {
    console.log(`- ${row.email} (last activity ${row.last_seen.toISOString()}, ${row.days_inactive} days)`);
  }

  if (apply && warn && candidates.length > 0) {
    for (const row of candidates) {
      const text = [
        `Hi ${row.name},`,
        "",
        "Your Novara account has been quiet for almost 24 months. We are not deleting anything today.",
        "If you would like to keep it, sign in or export your work in the next 30 days:",
        `${appUrl}/settings`,
        "",
        "If you want your account removed, use the deletion request in settings. A person reviews every request; nothing is deleted automatically.",
        "",
        "If you need help, reply to this message or open support. No score or absence can remove you without this warning.",
        "",
        "— Novara, a daydream of planets",
      ].join("\n");
      const html = "<p>Hi " + escapeHtml(row.name) + ",</p><p>Your Novara account has been quiet for almost 24 months. We are not deleting anything today.</p><p>If you would like to keep it, sign in or export your work in the next 30 days: <a href=\"" + appUrl + "/settings\">open settings</a>.</p><p>If you want your account removed, use the deletion request in settings. A person reviews every request; nothing is deleted automatically.</p><p>If you need help, reply to this message or open support. No score or absence can remove you without this warning.</p><p>— Novara, a daydream of planets</p>";
      const subject = "Your Novara account: a 30-day heads-up";
      const actionId = crypto.randomUUID();
      let sentAt: Date | null = null;
      if (inbox) {
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: "Bearer " + process.env.RESEND_API_KEY, "Content-Type": "application/json" },
          body: JSON.stringify({ from: process.env.EMAIL_FROM ?? "Novara <hello@example.com>", to: [row.email], subject, html, text }),
        });
        if (!response.ok) throw new Error("Email provider rejected warning for " + row.email + " (" + response.status + ")");
        sentAt = new Date();
      }
      await client.query("begin");
      try {
        await client.query(
          "insert into retention_action (id, user_id, kind, scheduled_for, status, notes) values ($1,$2,'inactivity_warning',now() + interval '30 days','scheduled',$3)",
          [actionId, row.id, `Last activity ${row.last_seen.toISOString()}; warning sent. Deletion requires a separate human review and operator runbook. No automatic deletion.`],
        );
        await client.query(
          "insert into email_outbox (id, \"to\", subject, html, text, status, sent_at) values ($1,$2,$3,$4,$5,$6,$7)",
          [crypto.randomUUID(), row.email, subject, html, text, sentAt ? "sent" : "queued", sentAt],
        );
        await client.query("commit");
      } catch (error) {
        await client.query("rollback");
        throw error;
      }
      console.log(`  warned + recorded: ${row.email}`);
    }
  } else if (apply && warn) {
    console.log("Nothing to warn.");
  } else {
    console.log("Read-only. Re-run with --warn --apply to send the 30-day warning and record each review.");
  }
} finally {
  await client.end();
}

function escapeHtml(value: string) {
  // nosemgrep: javascript.audit.detect-replaceall-sanitization.detect-replaceall-sanitization -- escapes the four characters that matter in text and double-quoted attributes; no single-quoted attribute context exists.
  return value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");
}