const values = process.env;
const problems = [];
const notes = [];
const url = values.NEXT_PUBLIC_APP_URL ?? "";
const db = values.DATABASE_URL ?? "";

if (!/^postgres(ql)?:\/\//.test(db)) problems.push("DATABASE_URL must be a PostgreSQL URL");
if (/localhost|127\.0\.0\.1/.test(db)) problems.push("DATABASE_URL still points at localhost");
if (!url.startsWith("https://")) problems.push("NEXT_PUBLIC_APP_URL must be https in production");
if (values.NEXT_PUBLIC_DEMO_MODE === "true") problems.push("NEXT_PUBLIC_DEMO_MODE must be false/unset in production");
if ((values.BETTER_AUTH_SECRET ?? "").length < 32) problems.push("BETTER_AUTH_SECRET must be at least 32 characters");
if ((values.IP_HASH_SECRET ?? "").length < 16) problems.push("IP_HASH_SECRET must be at least 16 characters");
if (values.BETTER_AUTH_URL !== url) problems.push("BETTER_AUTH_URL must exactly match NEXT_PUBLIC_APP_URL");
if (values.EMAIL_DRIVER !== "resend") problems.push("EMAIL_DRIVER must be resend in production");
if (!values.RESEND_API_KEY) problems.push("RESEND_API_KEY is required");
if (!values.EMAIL_FROM || /example\.com/.test(values.EMAIL_FROM)) problems.push("EMAIL_FROM must use a verified domain, not example.com");
if (values.STORAGE_DRIVER !== "r2") problems.push("STORAGE_DRIVER must be r2 in production");
for (const key of ["R2_ACCOUNT_ID", "R2_ACCESS_KEY_ID", "R2_SECRET_ACCESS_KEY", "R2_BUCKET"]) {
  if (!values[key]) problems.push(key + " is required for R2 storage");
}

const githubIdentity = ["GITHUB_CLIENT_ID", "GITHUB_CLIENT_SECRET"];
const githubEvidence = ["GITHUB_APP_ID", "GITHUB_APP_SLUG", "GITHUB_APP_PRIVATE_KEY", "GITHUB_WEBHOOK_SECRET"];
for (const group of [githubIdentity, githubEvidence]) {
  const present = group.filter((key) => Boolean(values[key]));
  if (present.length > 0 && present.length < group.length) problems.push("Incomplete GitHub configuration: " + group.join(", "));
  if (present.length === 0) notes.push("GitHub disabled (optional): " + group.join(", "));
}

if (problems.length > 0) {
  console.error("Release environment check failed:");
  for (const problem of problems) console.error(" - " + problem);
  process.exit(1);
}
console.log("Release environment check passed.");
for (const note of notes) console.log(" - " + note);
console.log(" - Demo mode off, HTTPS origin, production email/storage configured.");
