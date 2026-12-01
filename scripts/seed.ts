import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { sql } from "drizzle-orm";

const envPath = resolve(process.cwd(), ".env.local");
try {
  for (const line of readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const match = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2];
  }
} catch {}

if (process.env.NODE_ENV === "production") throw new Error("Refusing to seed demo data in production.");
const databaseUrl = process.env.DATABASE_URL ?? "";
const { assertLocalDatabaseUrl } = await import("../src/lib/local-db-guard");
assertLocalDatabaseUrl(databaseUrl, "Seeding");

const { db } = await import("../src/db/index");
const schema = await import("../src/db/schema");
const { hashPassword } = await import("better-auth/crypto");
const { CRITERIA, RUBRIC_VERSION, rubricChecksum, validateRubric } = await import("../src/lib/rubric");
const { scoreAndPersist } = await import("../src/lib/scoring-service");
const { appendAuditEvent } = await import("../src/lib/audit");

const rubricErrors = validateRubric();
if (rubricErrors.length) throw new Error(rubricErrors.join("; "));

const now = new Date();
const day = 86400000;
const dateOnly = (offset: number) => new Date(Date.now() + offset * day).toISOString().slice(0, 10);
const at = (offset: number) => new Date(Date.now() + offset * day);

const tables = await db.execute(sql.raw("select tablename from pg_tables where schemaname = 'public'")) as unknown as { rows: { tablename: string }[] };
if (tables.rows.length === 0) throw new Error("No public tables found. Run migrations first.");
const tableList = tables.rows.map((row) => '"' + row.tablename.replaceAll('"', '""') + '"').join(", ");
await db.execute(sql.raw("TRUNCATE TABLE " + tableList + " RESTART IDENTITY CASCADE"));

const password = await hashPassword("novara2026");

const seedUsers = [
  { key: "mira", name: "Mira Haddad", email: "admin@novara.dev", role: "product_owner", headline: "Learning designer, reluctant admin", school: "American University of Beirut", skills: ["research", "facilitation", "product"], bio: "I care about calm tools for students. I keep the rubric honest and stay out of the way." },
  { key: "omar", name: "Omar Nasser", email: "omar@novara.dev", role: "student", headline: "Backend and data, mostly", school: "Lebanese University", skills: ["TypeScript", "PostgreSQL", "testing"], bio: "I like small services and boring reliability. Currently learning accessibility." },
  { key: "lina", name: "Lina Farah", email: "lina@novara.dev", role: "student", headline: "Frontend, design systems, tiny animations", school: "American University of Beirut", skills: ["React", "Tailwind", "accessibility"], bio: "I make interfaces that feel like a deep breath. I ship with tests." },
  { key: "youssef", name: "Youssef Karam", email: "youssef@novara.dev", role: "student", headline: "Health informatics student", school: "University of Balamand", skills: ["Python", "FHIR", "research"], bio: "Trying to make clinic handoffs less chaotic." },
  { key: "salma", name: "Salma Rahal", email: "salma@novara.dev", role: "mentor", headline: "Mentor: product research and ethics", school: "Independent", skills: ["research", "ethics", "facilitation"], bio: "I help teams talk to users without pretending research is a survey." },
  { key: "karim", name: "Karim Saleh", email: "karim@novara.dev", role: "student", headline: "Mobile and offline-first", school: "Notre Dame University", skills: ["Flutter", "SQLite", "testing"], bio: "Building for patchy internet." },
  { key: "tarek", name: "Tarek Ayoub", email: "tarek@novara.dev", role: "student", headline: "Security learner", school: "Lebanese American University", skills: ["security", "Python", "docs"], bio: "Curious about safe defaults and boring threat models." },
  { key: "nour", name: "Nour Saad", email: "nour@novara.dev", role: "student", headline: "Community and support", school: "American University of Beirut", skills: ["support", "writing", "research"], bio: "I answer the hard emails and make sure nobody falls through." },
];

const insertedUsers: Record<string, { id: string; email: string }> = {};
for (const item of seedUsers) {
  const id = crypto.randomUUID();
  const [row] = await db.insert(schema.user).values({ id, name: item.name, email: item.email, emailVerified: true, role: item.role, createdAt: at(-180 + seedUsers.indexOf(item)), updatedAt: now }).returning();
  insertedUsers[item.key] = row;
  await db.insert(schema.account).values({ id: crypto.randomUUID(), accountId: id, providerId: "credential", userId: id, password, createdAt: at(-180), updatedAt: now });
  await db.insert(schema.profile).values({ userId: id, headline: item.headline, bio: item.bio, school: item.school, major: item.key === "youssef" ? "Health Informatics" : "Computer Science", skills: item.skills, goals: item.key === "lina" ? "Ship an accessible portfolio and mentor a first-time builder." : "Build something small that someone actually uses.", availabilityHours: item.key === "mira" ? 4 : 6, timezone: "Asia/Beirut", ageConfirmedAt: at(-180), onboardingCompletedAt: at(-179), privacyVersion: "2026-11-30" });
  await db.insert(schema.consent).values({ userId: id, kind: "privacy", policyVersion: "2026-11-30", grantedAt: at(-180) });
}

const ids = Object.fromEntries(Object.entries(insertedUsers).map(([key, row]) => [key, row.id]));
await db.insert(schema.adminCapability).values([
  { userId: ids.mira, capability: "rubric.publish", grantedBy: ids.mira },
  { userId: ids.mira, capability: "user.manage", grantedBy: ids.mira },
  { userId: ids.mira, capability: "score.correct", grantedBy: ids.mira },
  { userId: ids.mira, capability: "score.correct.approve", grantedBy: ids.mira },
  { userId: ids.mira, capability: "moderation.manage", grantedBy: ids.mira },
  { userId: ids.mira, capability: "support.access", grantedBy: ids.mira },
  { userId: ids.mira, capability: "retention.manage", grantedBy: ids.mira },
  { userId: ids.nour, capability: "support.access", grantedBy: ids.mira },
  { userId: ids.salma, capability: "moderation.manage", grantedBy: ids.mira },
]);

const [rubric] = await db.insert(schema.rubricVersion).values({ version: RUBRIC_VERSION, status: "active", baseMax: 100, bonusMax: 10, checksum: rubricChecksum(), createdBy: ids.mira, publishedBy: ids.mira, publishedAt: at(-90) }).returning();
await db.insert(schema.rubricCriterion).values(CRITERIA.map((criterion, index) => ({ rubricVersionId: rubric.id, code: criterion.code, title: criterion.title, description: criterion.description, maxPoints: criterion.maxPoints, sortOrder: index, attestationRequired: criterion.attestationRequired, evidenceRequired: criterion.evidenceRequired })));

const [nile] = await db.insert(schema.studio).values({ name: "Nile Labs", slug: "nile-labs", description: "A small studio for tools that make studying feel less lonely. We ship in six-week loops and write down what we learn.", createdBy: ids.mira }).returning();
const [orbit] = await db.insert(schema.studio).values({ name: "Orbit Health", slug: "orbit-health", description: "Student-built health tools with a strong bias toward privacy, offline use, and real clinical handoffs.", createdBy: ids.youssef }).returning();
await db.insert(schema.membership).values([
  { studioId: nile.id, userId: ids.mira, role: "steward" },
  { studioId: nile.id, userId: ids.lina, role: "member" },
  { studioId: nile.id, userId: ids.omar, role: "member" },
  { studioId: nile.id, userId: ids.salma, role: "mentor" },
  { studioId: nile.id, userId: ids.nour, role: "member" },
  { studioId: orbit.id, userId: ids.youssef, role: "steward" },
  { studioId: orbit.id, userId: ids.karim, role: "member" },
  { studioId: orbit.id, userId: ids.tarek, role: "member" },
]);

const [studyIdea] = await db.insert(schema.projectIdea).values({ title: "StudyBuddy — a calm study companion", slug: "studybuddy", summary: "A low-pressure study planner that helps two students keep a weekly rhythm without streaks or surveillance.", description: "Students told us planners become another chore. We are testing a companion that asks one question a day, makes the next step obvious, and lets a partner quietly notice when someone goes quiet. No public streak, no leaderboard, no shame.", category: "education", skills: ["React", "TypeScript", "PostgreSQL", "accessibility"], createdBy: ids.lina, status: "in_progress", visibility: "public" }).returning();
const [orbitIdea] = await db.insert(schema.projectIdea).values({ title: "Orbit Handoff — offline clinic notes", slug: "orbit-handoff", summary: "A small offline-first handoff note for student-run clinics, with a printable summary and no patient identifiers.", description: "Clinic volunteers lose context between shifts. We are prototyping a structured handoff that works on a cheap tablet with patchy internet, syncs when it can, and never stores a patient name.", category: "health", skills: ["Flutter", "SQLite", "FHIR", "security"], createdBy: ids.youssef, status: "open", visibility: "public" }).returning();

const [studyProject] = await db.insert(schema.project).values({ ideaId: studyIdea.id, studioId: nile.id, title: "StudyBuddy", slug: "studybuddy", summary: "A calm weekly study companion for pairs, with opt-in accountability and no public streaks.", category: "education", status: "active", createdBy: ids.lina }).returning();
const [handoffProject] = await db.insert(schema.project).values({ ideaId: orbitIdea.id, studioId: orbit.id, title: "Orbit Handoff", slug: "orbit-handoff", summary: "An offline-first, identifier-free clinic handoff note for student volunteers.", category: "health", status: "active", createdBy: ids.youssef }).returning();
await db.insert(schema.projectMember).values([
  { projectId: studyProject.id, userId: ids.lina, role: "lead" },
  { projectId: studyProject.id, userId: ids.omar, role: "member" },
  { projectId: studyProject.id, userId: ids.nour, role: "member" },
  { projectId: handoffProject.id, userId: ids.youssef, role: "lead" },
  { projectId: handoffProject.id, userId: ids.karim, role: "member" },
  { projectId: handoffProject.id, userId: ids.tarek, role: "member" },
]);

const [m1] = await db.insert(schema.milestone).values({ projectId: studyProject.id, title: "Five student interviews", description: "Talk to pairs who study together. Record the exact language they use about accountability.", dueAt: at(-20), status: "done" }).returning();
const [m2] = await db.insert(schema.milestone).values({ projectId: studyProject.id, title: "Private weekly check-in", description: "Ship the smallest end-to-end check-in: one prompt, one private response, one partner nudge.", dueAt: at(5), status: "open" }).returning();
const [m3] = await db.insert(schema.milestone).values({ projectId: handoffProject.id, title: "Offline draft + printable summary", description: "Prove the note can be created offline and printed without patient identifiers.", dueAt: at(12), status: "open" }).returning();

const [t1] = await db.insert(schema.task).values({ projectId: studyProject.id, milestoneId: m1.id, title: "Synthesize interview notes", description: "Tag the five interviews into jobs, pains, and language we can reuse. Keep quotes anonymous.", status: "done", priority: "high", assigneeId: ids.lina, dueAt: at(-18), completedAt: at(-17), createdBy: ids.lina }).returning();
const [t2] = await db.insert(schema.task).values({ projectId: studyProject.id, milestoneId: m2.id, title: "Build the check-in form", description: "One textarea, two prompts, autosave, and a clear empty state. Server action with Zod validation.", status: "in_progress", priority: "high", assigneeId: ids.lina, dueAt: at(2), createdBy: ids.lina }).returning();
const [t3] = await db.insert(schema.task).values({ projectId: studyProject.id, milestoneId: m2.id, title: "Private partner nudge", description: "A partner can send one gentle nudge after 5 quiet days. No counts, no public status.", status: "todo", priority: "medium", assigneeId: ids.omar, dueAt: at(4), createdBy: ids.omar }).returning();
const [t4] = await db.insert(schema.task).values({ projectId: studyProject.id, milestoneId: m2.id, title: "Keyboard and screen-reader pass", description: "Test the check-in flow at 360px, with keyboard only, and with VoiceOver. Record issues.", status: "todo", priority: "medium", assigneeId: ids.nour, dueAt: at(6), createdBy: ids.nour }).returning();
await db.insert(schema.task).values({ projectId: handoffProject.id, milestoneId: m3.id, title: "Offline storage spike", description: "Compare SQLite and IndexedDB for a two-shift prototype. Write the trade-off note.", status: "in_progress", priority: "high", assigneeId: ids.karim, dueAt: at(3), createdBy: ids.karim }).returning();
await db.insert(schema.task).values({ projectId: handoffProject.id, milestoneId: m3.id, title: "Threat model the sync path", description: "List assets, trust boundaries, and what happens if a tablet is lost. No patient identifiers by design.", status: "todo", priority: "high", assigneeId: ids.tarek, dueAt: at(7), createdBy: ids.tarek }).returning();

await db.insert(schema.taskDependency).values({ taskId: t3.id, dependsOnTaskId: t2.id });
await db.insert(schema.taskEvent).values([
  { taskId: t2.id, actorId: ids.lina, kind: "status_changed", payloadJson: { from: "todo", to: "in_progress" } },
  { taskId: t1.id, actorId: ids.lina, kind: "completed", payloadJson: { summary: "Five interviews synthesized" } },
]);
await db.insert(schema.taskComment).values([
  { taskId: t2.id, authorId: ids.omar, body: "I can take the server action and validation if you keep the UI. Want to pair Thursday?" },
  { taskId: t4.id, authorId: ids.nour, body: "I will test with VoiceOver and keyboard only. Adding the 360px pass too." },
]);
await db.insert(schema.projectDecision).values([
  { projectId: studyProject.id, authorId: ids.lina, title: "Private by default, always", rationale: "We considered a partner-visible streak. It created pressure and could shame someone for resting. We chose a private check-in with an opt-in nudge instead." },
  { projectId: handoffProject.id, authorId: ids.youssef, title: "No patient identifiers in v0", rationale: "Even a name field turns a prototype into a liability. The handoff uses a generated shift code and free-text clinical context only." },
]);

const weekStart = dateOnly(-3);
await db.insert(schema.cadenceEntry).values([
  { projectId: studyProject.id, authorId: ids.lina, kind: "weekly", periodStart: weekStart, summary: "Shipped the check-in prompt and empty state. Two interviews coded; one contradicted our assumption about nudges.", blockers: "Need a decision on whether a partner can see a missed check-in at all.", nextStep: "Finish validation and test the nudge copy with two pairs.", visibility: "team" },
  { projectId: studyProject.id, authorId: ids.omar, kind: "weekly", periodStart: weekStart, summary: "Set up the server action and Zod schema. Added a rate limit for partner nudges.", blockers: "Waiting on the final prompt copy.", nextStep: "Wire the private partner nudge and write integration tests.", visibility: "team" },
  { projectId: studyProject.id, authorId: ids.nour, kind: "daily", periodStart: dateOnly(-1), summary: "Ran a keyboard pass. Found the save status was not announced; fixed with a polite live region.", nextStep: "VoiceOver pass on Friday.", visibility: "team" },
  { projectId: handoffProject.id, authorId: ids.karim, kind: "weekly", periodStart: weekStart, summary: "SQLite spike works offline for a full shift. Sync conflict is the hard part.", blockers: "Need a clear conflict rule before building sync.", nextStep: "Write the conflict ADR and test a lost tablet.", visibility: "team" },
]);

const [build1] = await db.insert(schema.build).values({
  projectId: studyProject.id, submittedBy: ids.lina, title: "StudyBuddy v0.3 — private weekly check-in",
  summary: "A working check-in loop for study pairs: one private prompt, a calm save state, and an opt-in partner nudge after five quiet days.",
  category: "education", skills: ["React", "TypeScript", "PostgreSQL", "accessibility"], status: "submitted",
  repoUrl: "https://github.com/novara-demo/studybuddy", demoUrl: "https://studybuddy.demo.novara.local", docsUrl: "https://github.com/novara-demo/studybuddy#readme",
  problemStatement: "Study pairs tell each other they will study, then quietly drift. Existing planners turn that drift into a public streak or a guilt notification. We interviewed five pairs; four said they wanted a private prompt and one trusted person who could notice, not a scoreboard.",
  targetUser: "Pairs of university students who already choose to study together and want a light weekly rhythm.", userConversations: 5,
  successMetric: "Four of five pilot pairs complete two consecutive weekly check-ins without a reminder from us.",
  originalityNote: "The difference is what we refuse to expose. The check-in is private; a partner can send one nudge, never see the answer or a missed-day count. The unit is a pair, not a personal streak.",
  priorArt: "Compared with Notion templates, Habitica, and Finch. Notion is flexible but blank; Habitica gamifies; Finch is solo. We borrow the calm tone, not the streak mechanics.",
  coreFeaturesPlanned: 4, coreFeaturesComplete: 4,
  knownLimitations: "No mobile app. The nudge is email-only. We have not tested with more than two people in a pair. Demo data resets nightly.",
  demoWorking: true, errorStatesCovered: true, docsComplete: true, testsPassing: true, lintPassing: true,
  accessibilityNotes: "Keyboard-only pass at 360px and 1280px. Save status announced politely. Contrast checked for body and muted text. Reduced-motion honored. VoiceOver pass found one unlabeled icon button, now fixed. Full axe report in the repo.",
  securityNotes: "Server actions validate with Zod and check pair membership. No public score endpoint. Session cookies are httpOnly. Rate limit on nudge creation. No secrets in the repo.",
  responsibleChecked: true, openSource: true, license: "MIT", externalReuse: true, externalAdoption: false, reproducible: true,
  contributorAttested: true, githubEvidenceUsed: false, repoOwnershipVerified: false, submittedAt: at(-2), createdAt: at(-12), updatedAt: at(-2),
}).returning();

const [build2] = await db.insert(schema.build).values({
  projectId: handoffProject.id, submittedBy: ids.karim, title: "Orbit Handoff — offline note prototype",
  summary: "An early offline note with a printable shift summary. Sync is not built yet; conflict handling is still an open decision.",
  category: "health", skills: ["Flutter", "SQLite", "security"], status: "submitted",
  repoUrl: "https://github.com/novara-demo/orbit-handoff", demoUrl: null, docsUrl: null,
  problemStatement: "Student clinic volunteers lose context between shifts. We observed two handoffs where the outgoing volunteer retold the same story three times because notes lived in a chat thread.",
  targetUser: "Student-run clinic volunteers working shifts with patchy internet.", userConversations: 2,
  successMetric: "A volunteer can reconstruct the last shift's open items in under two minutes without asking the previous volunteer.",
  originalityNote: "The prototype refuses patient identifiers entirely and treats the shift code as the unit.",
  priorArt: "Reviewed openEHR and FHIR handoff profiles; too heavy for a two-shift prototype.",
  coreFeaturesPlanned: 5, coreFeaturesComplete: 2,
  knownLimitations: "Sync is not implemented. Printable layout only tested on one tablet. No clinical validation.",
  demoWorking: false, errorStatesCovered: false, docsComplete: false, testsPassing: false, lintPassing: true,
  accessibilityNotes: null, accessibilityChecked: false,
  securityNotes: "Threat model draft only. Lost-tablet scenario not tested.",
  responsibleChecked: true, openSource: false, license: null, externalReuse: false, externalAdoption: false, reproducible: false,
  contributorAttested: true, githubEvidenceUsed: false, repoOwnershipVerified: false, submittedAt: at(-1), createdAt: at(-8), updatedAt: at(-1),
}).returning();

const contributions = await db.insert(schema.buildContribution).values([
  { buildId: build1.id, userId: ids.lina, role: "Product and frontend", statement: "Ran and synthesized all five interviews, designed the private check-in flow, built the responsive UI and empty/error states, and wrote the accessibility notes." },
  { buildId: build1.id, userId: ids.omar, role: "Backend and data", statement: "Built the server actions and Zod validation, added pair-membership checks, wrote the integration tests for the nudge rate limit, and set up the local Postgres job runner." },
  { buildId: build1.id, userId: ids.nour, role: "Research and accessibility", statement: "Recruited three of the five pairs, co-coded the interview notes, ran the keyboard and VoiceOver passes, and rewrote the nudge copy after testing." },
  { buildId: build2.id, userId: ids.karim, role: "Mobile and offline", statement: "Built the SQLite schema and offline note form, implemented the printable summary, and wrote the offline spike notes." },
  { buildId: build2.id, userId: ids.tarek, role: "Security", statement: "Drafted the threat model and reviewed the note schema for identifier leakage." },
]).returning();

await db.insert(schema.evidenceItem).values([
  { buildId: build1.id, kind: "interview", source: "peer", url: null, label: "Five anonymized interview notes and synthesis", metadataJson: { count: 5 } },
  { buildId: build1.id, kind: "test-report", source: "artifact", url: "https://github.com/novara-demo/studybuddy/actions", label: "CI run: unit, integration, typecheck", metadataJson: { passing: true } },
  { buildId: build1.id, kind: "accessibility-report", source: "artifact", url: "https://github.com/novara-demo/studybuddy/blob/main/docs/a11y.md", label: "Keyboard, VoiceOver, contrast, and axe notes", metadataJson: { axeViolations: 0 } },
  { buildId: build1.id, kind: "decision", source: "peer", url: "https://github.com/novara-demo/studybuddy/blob/main/docs/adr-001-private-checkin.md", label: "ADR: private check-in, no partner-visible streak", metadataJson: {} },
  { buildId: build2.id, kind: "observation", source: "peer", url: null, label: "Two clinic handoff observations", metadataJson: { count: 2 } },
  { contributionId: contributions[0].id, kind: "interview", source: "peer", url: null, label: "Lina led interviews 1, 3, and 5 and coded all five", metadataJson: {} },
  { contributionId: contributions[1].id, kind: "test-report", source: "artifact", url: "https://github.com/novara-demo/studybuddy/actions", label: "Omar integration tests for nudges", metadataJson: {} },
  { contributionId: contributions[2].id, kind: "accessibility-report", source: "artifact", url: "https://github.com/novara-demo/studybuddy/blob/main/docs/a11y.md", label: "Nour VoiceOver findings and fixes", metadataJson: {} },
]);

await db.insert(schema.attestation).values([
  { buildId: build1.id, criterionCode: "problem_usefulness", reviewerId: ids.salma, level: 3, rationale: "Five interviews with real pairs; the success metric is specific and falsifiable. Research quality is good, not exceptional." },
  { buildId: build1.id, criterionCode: "meaningful_originality", reviewerId: ids.salma, level: 3, rationale: "The refusal to expose a missed check-in is a real product insight. Prior art is attributed honestly." },
  { buildId: build1.id, criterionCode: "documentation", reviewerId: ids.mira, level: 3, rationale: "Setup, decisions, limitations, and attribution are clear. The API section could be deeper." },
  { buildId: build1.id, criterionCode: "code_quality", reviewerId: ids.omar, level: 3, rationale: "Typed, tested, and readable. Error handling is consistent. A few components could be split." },
  { buildId: build1.id, criterionCode: "accessibility_inclusion", reviewerId: ids.nour, level: 3, rationale: "Keyboard, VoiceOver, contrast, and reduced-motion evidence. One low-confidence mobile Safari issue remains." },
  { buildId: build1.id, criterionCode: "verified_difficulty", reviewerId: ids.salma, level: 3, rationale: "Three students, six weeks. The private-nudge rate limit and pair authorization are non-trivial for the scope." },
  { buildId: build1.id, criterionCode: "collaboration_contribution", reviewerId: ids.mira, level: 3, rationale: "Each contribution statement names specific work. Handoffs are in task comments. No peer review link for the frontend, so not a 4." },
  { buildId: build2.id, criterionCode: "problem_usefulness", reviewerId: ids.salma, level: 3, rationale: "Two observations, a clear user, and a measurable success metric. Early but grounded." },
  { buildId: build2.id, criterionCode: "verified_difficulty", reviewerId: ids.tarek, level: 3, rationale: "Offline storage and print layout are non-trivial. Sync is not implemented." },
  { buildId: build2.id, criterionCode: "collaboration_contribution", reviewerId: ids.mira, level: 2, rationale: "Statements are specific; the team is still small and handoffs are thin." },
]);

await db.insert(schema.projectApplication).values({ ideaId: orbitIdea.id, applicantId: ids.nour, message: "I have done two clinic volunteer shifts and can help with the handoff language and accessibility. I am comfortable with research and testing, less so with Flutter.", status: "pending" });

const event1 = await scoreAndPersist(build1.id, ids.mira);
const event2 = await scoreAndPersist(build2.id, ids.mira);

await db.insert(schema.portfolioCase).values({ userId: ids.lina, projectId: studyProject.id, buildId: build1.id, slug: "lina-studybuddy", title: "StudyBuddy — making accountability quiet", summary: "A working check-in loop for study pairs, built with two collaborators over six weeks.", story: "I led the research and frontend. The hardest part was not the form; it was deciding what not to show. We removed a partner-visible streak after an interview made us uncomfortable. The score is private. The portfolio is opt-in. That is the point.", visibility: "unlisted", selectedCriteria: ["problem_usefulness", "accessibility_inclusion", "collaboration_contribution"], publishedAt: at(-1) });

const [support] = await db.insert(schema.supportCase).values({ subjectUserId: ids.karim, openedBy: ids.karim, kind: "score_question", status: "open", summary: "I think the collaboration criterion is undercounting Tarek's security review. We do not have a PR link because the review happened in a call.", scoreEventId: event2.id, accessScope: "score_and_build" }).returning();
await db.insert(schema.supportUpdate).values([
  { caseId: support.id, authorId: ids.karim, body: "Adding context: Tarek reviewed the note schema and caught an identifier leak in a draft. We fixed it before the demo.", internal: false },
  { caseId: support.id, authorId: ids.nour, body: "Thanks Karim. I will ask Tarek to add a short evidence note, then a reviewer can look at the criterion again. No automatic change.", internal: false },
]);

await db.insert(schema.notification).values([
  { userId: ids.lina, kind: "score_published", title: "Your StudyBuddy score is ready", body: "It is private by default. Open the build to see the itemized rubric and evidence.", href: "/builds/" + build1.id },
  { userId: ids.omar, kind: "task_assigned", title: "Partner nudge is waiting", body: "Lina moved the private nudge to you. Due in four days.", href: "/projects/" + studyProject.id },
  { userId: ids.karim, kind: "support_update", title: "Nour replied to your score question", body: "No automatic change. She asked for a short evidence note from Tarek.", href: "/support/" + support.id },
  { userId: ids.mira, kind: "review_needed", title: "One new build needs a reviewer", body: "Orbit Handoff has no documentation or demo yet. Consider an improvement note, not a penalty.", href: "/admin" },
]);

await db.insert(schema.dataRequest).values({ userId: ids.youssef, kind: "export", status: "queued", dueAt: at(30) });

await appendAuditEvent({ actorId: ids.mira, action: "demo.seeded", entityType: "system", entityId: "seed", reason: "Local demo fixture", after: { users: seedUsers.length, builds: 2, scores: 2 } });

console.log(JSON.stringify({ ok: true, users: Object.fromEntries(Object.entries(insertedUsers).map(([key, row]) => [key, row.email])), password: "novara2026", scores: { studybuddy: { base: event1.basePoints, total: event1.totalPoints, status: event1.status }, orbit: { base: event2.basePoints, total: event2.totalPoints, status: event2.status } } }, null, 2));