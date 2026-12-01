import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { randomUUID } from "node:crypto";

const id = () => text("id").primaryKey().$defaultFn(() => randomUUID());
const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const USER_ROLES = ["student", "mentor", "admin", "product_owner"] as const;
export const CAPABILITIES = [
  "user.manage",
  "score.correct",
  "score.correct.approve",
  "rubric.publish",
  "moderation.manage",
  "support.access",
  "retention.manage",
] as const;

export const user = pgTable(
  "user",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    emailVerified: boolean("email_verified").notNull().default(false),
    image: text("image"),
    role: text("role").notNull().default("student"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("user_email_unique").on(t.email)],
);

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    token: text("token").notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
  },
  (t) => [uniqueIndex("session_token_unique").on(t.token), index("session_user_expires_idx").on(t.userId, t.expiresAt)],
);

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("account_provider_account_unique").on(t.providerId, t.accountId),
    index("account_user_idx").on(t.userId),
  ],
);

export const verification = pgTable(
  "verification",
  {
    id: text("id").primaryKey(),
    identifier: text("identifier").notNull(),
    value: text("value").notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("verification_identifier_idx").on(t.identifier)],
);

export const profile = pgTable("profile", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  headline: text("headline"),
  bio: text("bio"),
  school: text("school"),
  major: text("major"),
  skills: jsonb("skills").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
  goals: text("goals"),
  availabilityHours: integer("availability_hours").notNull().default(5),
  timezone: text("timezone").notNull().default("UTC"),
  ageConfirmedAt: timestamp("age_confirmed_at", { withTimezone: true }),
  onboardingCompletedAt: timestamp("onboarding_completed_at", { withTimezone: true }),
  privacyVersion: text("privacy_version"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const adminCapability = pgTable(
  "admin_capability",
  {
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    capability: text("capability").notNull(),
    grantedBy: text("granted_by").references(() => user.id, { onDelete: "set null" }),
    grantedAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.capability] })],
);

export const consent = pgTable(
  "consent",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    policyVersion: text("policy_version").notNull(),
    grantedAt: createdAt(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [index("consent_user_kind_idx").on(t.userId, t.kind)],
);

export const studio = pgTable(
  "studio",
  {
    id: id(),
    name: text("name").notNull(),
    slug: text("slug").notNull(),
    description: text("description"),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("studio_slug_unique").on(t.slug)],
);

export const membership = pgTable(
  "membership",
  {
    id: id(),
    studioId: text("studio_id")
      .notNull()
      .references(() => studio.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("member"),
    status: text("status").notNull().default("active"),
    joinedAt: createdAt(),
  },
  (t) => [uniqueIndex("membership_studio_user_unique").on(t.studioId, t.userId), index("membership_user_idx").on(t.userId)],
);

export const projectIdea = pgTable(
  "project_idea",
  {
    id: id(),
    title: text("title").notNull(),
    slug: text("slug").notNull(),
    summary: text("summary").notNull(),
    description: text("description").notNull(),
    category: text("category").notNull(),
    skills: jsonb("skills").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    status: text("status").notNull().default("open"),
    visibility: text("visibility").notNull().default("public"),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("project_idea_slug_unique").on(t.slug), index("project_idea_status_category_idx").on(t.status, t.category)],
);

export const projectApplication = pgTable(
  "project_application",
  {
    id: id(),
    ideaId: text("idea_id")
      .notNull()
      .references(() => projectIdea.id, { onDelete: "cascade" }),
    applicantId: text("applicant_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    message: text("message").notNull(),
    status: text("status").notNull().default("pending"),
    createdAt: createdAt(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("project_application_idea_applicant_unique").on(t.ideaId, t.applicantId)],
);

export const project = pgTable(
  "project",
  {
    id: id(),
    ideaId: text("idea_id").references(() => projectIdea.id, { onDelete: "set null" }),
    studioId: text("studio_id")
      .notNull()
      .references(() => studio.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    slug: text("slug").notNull(),
    summary: text("summary").notNull(),
    category: text("category").notNull(),
    status: text("status").notNull().default("active"),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("project_slug_unique").on(t.slug), index("project_studio_status_idx").on(t.studioId, t.status)],
);

export const projectMember = pgTable(
  "project_member",
  {
    id: id(),
    projectId: text("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role").notNull().default("member"),
    joinedAt: createdAt(),
    leftAt: timestamp("left_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("project_member_project_user_unique").on(t.projectId, t.userId), index("project_member_user_idx").on(t.userId)],
);

export const milestone = pgTable(
  "milestone",
  {
    id: id(),
    projectId: text("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    dueAt: timestamp("due_at", { withTimezone: true }),
    status: text("status").notNull().default("open"),
    createdAt: createdAt(),
  },
  (t) => [index("milestone_project_due_idx").on(t.projectId, t.dueAt)],
);

export const task = pgTable(
  "task",
  {
    id: id(),
    projectId: text("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    milestoneId: text("milestone_id").references(() => milestone.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    description: text("description"),
    status: text("status").notNull().default("todo"),
    priority: text("priority").notNull().default("medium"),
    assigneeId: text("assignee_id").references(() => user.id, { onDelete: "set null" }),
    dueAt: timestamp("due_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    createdAt: createdAt(),
  },
  (t) => [
    index("task_project_status_due_idx").on(t.projectId, t.status, t.dueAt),
    index("task_assignee_idx").on(t.assigneeId),
  ],
);

export const taskDependency = pgTable(
  "task_dependency",
  {
    taskId: text("task_id")
      .notNull()
      .references(() => task.id, { onDelete: "cascade" }),
    dependsOnTaskId: text("depends_on_task_id")
      .notNull()
      .references(() => task.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.taskId, t.dependsOnTaskId] }),
    check("task_dependency_not_self", sql`${t.taskId} <> ${t.dependsOnTaskId}`),
  ],
);

export const taskEvent = pgTable("task_event", {
  id: id(),
  taskId: text("task_id")
    .notNull()
    .references(() => task.id, { onDelete: "cascade" }),
  actorId: text("actor_id")
    .notNull()
    .references(() => user.id, { onDelete: "restrict" }),
  kind: text("kind").notNull(),
  payloadJson: jsonb("payload_json").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
  createdAt: createdAt(),
});

export const taskComment = pgTable("task_comment", {
  id: id(),
  taskId: text("task_id")
    .notNull()
    .references(() => task.id, { onDelete: "cascade" }),
  authorId: text("author_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  body: text("body").notNull(),
  createdAt: createdAt(),
});

export const projectDecision = pgTable("project_decision", {
  id: id(),
  projectId: text("project_id")
    .notNull()
    .references(() => project.id, { onDelete: "cascade" }),
  authorId: text("author_id")
    .notNull()
    .references(() => user.id, { onDelete: "restrict" }),
  title: text("title").notNull(),
  rationale: text("rationale").notNull(),
  createdAt: createdAt(),
});

export const cadenceEntry = pgTable(
  "cadence_entry",
  {
    id: id(),
    projectId: text("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    authorId: text("author_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    periodStart: date("period_start").notNull(),
    summary: text("summary").notNull(),
    blockers: text("blockers"),
    nextStep: text("next_step"),
    visibility: text("visibility").notNull().default("private"),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("cadence_project_author_kind_period_unique").on(t.projectId, t.authorId, t.kind, t.periodStart),
    index("cadence_project_kind_period_idx").on(t.projectId, t.kind, t.periodStart),
    check("cadence_kind_check", sql`${t.kind} in ('daily','weekly','monthly')`),
  ],
);

export const build = pgTable(
  "build",
  {
    id: id(),
    projectId: text("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    submittedBy: text("submitted_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    category: text("category").notNull(),
    skills: jsonb("skills").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    status: text("status").notNull().default("draft"),
    version: integer("version").notNull().default(1),
    repoUrl: text("repo_url"),
    demoUrl: text("demo_url"),
    docsUrl: text("docs_url"),
    problemStatement: text("problem_statement"),
    targetUser: text("target_user"),
    userConversations: integer("user_conversations").notNull().default(0),
    successMetric: text("success_metric"),
    originalityNote: text("originality_note"),
    priorArt: text("prior_art"),
    coreFeaturesPlanned: integer("core_features_planned").notNull().default(0),
    coreFeaturesComplete: integer("core_features_complete").notNull().default(0),
    knownLimitations: text("known_limitations"),
    demoWorking: boolean("demo_working").notNull().default(false),
    errorStatesCovered: boolean("error_states_covered").notNull().default(false),
    docsComplete: boolean("docs_complete").notNull().default(false),
    testsPassing: boolean("tests_passing").notNull().default(false),
    lintPassing: boolean("lint_passing").notNull().default(false),
    accessibilityNotes: text("accessibility_notes"),
    accessibilityChecked: boolean("accessibility_checked").notNull().default(false),
    securityNotes: text("security_notes"),
    responsibleChecked: boolean("responsible_checked").notNull().default(false),
    openSource: boolean("open_source").notNull().default(false),
    license: text("license"),
    externalReuse: boolean("external_reuse").notNull().default(false),
    externalAdoption: boolean("external_adoption").notNull().default(false),
    reproducible: boolean("reproducible").notNull().default(false),
    contributorAttested: boolean("contributor_attested").notNull().default(false),
    githubEvidenceUsed: boolean("github_evidence_used").notNull().default(false),
    repoOwnershipVerified: boolean("repo_ownership_verified").notNull().default(false),
    submittedAt: timestamp("submitted_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("build_project_submitted_idx").on(t.projectId, t.submittedAt),
    index("build_submitter_idx").on(t.submittedBy),
  ],
);

export const buildArtifact = pgTable("build_artifact", {
  id: id(),
  buildId: text("build_id")
    .notNull()
    .references(() => build.id, { onDelete: "cascade" }),
  uploadedBy: text("uploaded_by")
    .notNull()
    .references(() => user.id, { onDelete: "restrict" }),
  filename: text("filename").notNull(),
  contentType: text("content_type").notNull(),
  byteSize: bigint("byte_size", { mode: "number" }).notNull(),
  sha256: text("sha256").notNull(),
  storageKey: text("storage_key").notNull(),
  status: text("status").notNull().default("ready"),
  createdAt: createdAt(),
});

export const buildContribution = pgTable(
  "build_contribution",
  {
    id: id(),
    buildId: text("build_id")
      .notNull()
      .references(() => build.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    role: text("role").notNull(),
    statement: text("statement").notNull(),
    portfolioConsent: boolean("portfolio_consent").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("build_contribution_build_user_unique").on(t.buildId, t.userId)],
);

export const evidenceItem = pgTable(
  "evidence_item",
  {
    id: id(),
    buildId: text("build_id").references(() => build.id, { onDelete: "cascade" }),
    contributionId: text("contribution_id").references(() => buildContribution.id, { onDelete: "cascade" }),
    taskId: text("task_id").references(() => task.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    source: text("source").notNull(),
    url: text("url"),
    label: text("label").notNull(),
    metadataJson: jsonb("metadata_json").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    createdAt: createdAt(),
  },
  (t) => [
    check(
      "evidence_exactly_one_target",
      sql`(case when ${t.buildId} is null then 0 else 1 end + case when ${t.contributionId} is null then 0 else 1 end + case when ${t.taskId} is null then 0 else 1 end) = 1`,
    ),
  ],
);

export const attestation = pgTable(
  "attestation",
  {
    id: id(),
    buildId: text("build_id")
      .notNull()
      .references(() => build.id, { onDelete: "cascade" }),
    criterionCode: text("criterion_code").notNull(),
    reviewerId: text("reviewer_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    level: integer("level").notNull(),
    rationale: text("rationale").notNull(),
    conflicts: text("conflicts"),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("attestation_build_criterion_unique").on(t.buildId, t.criterionCode),
    check("attestation_level_check", sql`${t.level} between 0 and 4`),
  ],
);

export const githubInstallation = pgTable(
  "github_installation",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    installationId: bigint("installation_id", { mode: "number" }).notNull(),
    accountLogin: text("account_login").notNull(),
    accountType: text("account_type").notNull().default("Organization"),
    status: text("status").notNull().default("active"),
    createdAt: createdAt(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("github_installation_id_unique").on(t.installationId), index("github_installation_user_idx").on(t.userId)],
);

export const githubRepository = pgTable(
  "github_repository",
  {
    id: id(),
    installationId: text("installation_id")
      .notNull()
      .references(() => githubInstallation.id, { onDelete: "cascade" }),
    repoId: bigint("repo_id", { mode: "number" }).notNull(),
    fullName: text("full_name").notNull(),
    private: boolean("private").notNull().default(true),
    defaultBranch: text("default_branch").notNull().default("main"),
    selected: boolean("selected").notNull().default(false),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("github_repository_repo_id_unique").on(t.repoId), index("github_repository_installation_idx").on(t.installationId)],
);

export const githubEvidence = pgTable(
  "github_evidence",
  {
    id: id(),
    repositoryId: text("repository_id")
      .notNull()
      .references(() => githubRepository.id, { onDelete: "cascade" }),
    buildId: text("build_id").references(() => build.id, { onDelete: "cascade" }),
    contributionId: text("contribution_id").references(() => buildContribution.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    externalId: text("external_id").notNull(),
    title: text("title").notNull(),
    url: text("url").notNull(),
    occurredAt: timestamp("occurred_at", { withTimezone: true }),
    metadataJson: jsonb("metadata_json").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex("github_evidence_repo_kind_external_unique").on(t.repositoryId, t.kind, t.externalId)],
);

export const rubricVersion = pgTable(
  "rubric_version",
  {
    id: id(),
    version: text("version").notNull(),
    status: text("status").notNull().default("draft"),
    baseMax: integer("base_max").notNull().default(100),
    bonusMax: integer("bonus_max").notNull().default(10),
    checksum: text("checksum").notNull(),
    createdBy: text("created_by")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    publishedBy: text("published_by").references(() => user.id, { onDelete: "set null" }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("rubric_version_version_unique").on(t.version),
    uniqueIndex("rubric_one_active_idx").on(t.status).where(sql`${t.status} = 'active'`),
  ],
);

export const rubricCriterion = pgTable(
  "rubric_criterion",
  {
    id: id(),
    rubricVersionId: text("rubric_version_id")
      .notNull()
      .references(() => rubricVersion.id, { onDelete: "cascade" }),
    code: text("code").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    maxPoints: integer("max_points").notNull(),
    sortOrder: integer("sort_order").notNull(),
    attestationRequired: boolean("attestation_required").notNull().default(false),
    evidenceRequired: text("evidence_required").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("rubric_criterion_version_code_unique").on(t.rubricVersionId, t.code),
    check("rubric_criterion_points_check", sql`${t.maxPoints} > 0`),
  ],
);

export const scoringRun = pgTable(
  "scoring_run",
  {
    id: id(),
    buildId: text("build_id")
      .notNull()
      .references(() => build.id, { onDelete: "cascade" }),
    rubricVersionId: text("rubric_version_id")
      .notNull()
      .references(() => rubricVersion.id, { onDelete: "restrict" }),
    evidenceSnapshotHash: text("evidence_snapshot_hash").notNull(),
    engineVersion: text("engine_version").notNull(),
    status: text("status").notNull().default("queued"),
    confidence: text("confidence").notNull().default("low"),
    flagsJson: jsonb("flags_json").$type<Array<{ code: string; severity: string; message: string }>>().notNull().default(sql`'[]'::jsonb`),
    basePoints: integer("base_points").notNull().default(0),
    bonusPoints: integer("bonus_points").notNull().default(0),
    totalPoints: integer("total_points").notNull().default(0),
    createdAt: createdAt(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("scoring_run_build_rubric_snapshot_unique").on(t.buildId, t.rubricVersionId, t.evidenceSnapshotHash),
    index("scoring_run_build_created_idx").on(t.buildId, t.createdAt),
  ],
);

export const scoreItem = pgTable("score_item", {
  id: id(),
  scoringRunId: text("scoring_run_id")
    .notNull()
    .references(() => scoringRun.id, { onDelete: "cascade" }),
  criterionId: text("criterion_id")
    .notNull()
    .references(() => rubricCriterion.id, { onDelete: "restrict" }),
  code: text("code").notNull(),
  points: integer("points").notNull(),
  maxPoints: integer("max_points").notNull(),
  level: integer("level").notNull(),
  rationale: text("rationale").notNull(),
  judgment: text("judgment").notNull(),
  reviewerId: text("reviewer_id").references(() => user.id, { onDelete: "set null" }),
  evidenceRefsJson: jsonb("evidence_refs_json").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
});

export const scoreEvent = pgTable(
  "score_event",
  {
    id: id(),
    scoringRunId: text("scoring_run_id")
      .notNull()
      .references(() => scoringRun.id, { onDelete: "restrict" }),
    buildId: text("build_id")
      .notNull()
      .references(() => build.id, { onDelete: "cascade" }),
    eventType: text("event_type").notNull().default("initial"),
    status: text("status").notNull().default("provisional"),
    basePoints: integer("base_points").notNull(),
    bonusPoints: integer("bonus_points").notNull().default(0),
    totalPoints: integer("total_points").notNull(),
    confidence: text("confidence").notNull(),
    flagsJson: jsonb("flags_json").$type<Array<{ code: string; severity: string; message: string }>>().notNull().default(sql`'[]'::jsonb`),
    visibility: text("visibility").notNull().default("private"),
    supersedesEventId: text("supersedes_event_id"),
    actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
    reason: text("reason"),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("score_event_build_published_idx").on(t.buildId, t.publishedAt),
    check("score_event_points_check", sql`${t.totalPoints} >= 0`),
    check("score_event_visibility_check", sql`${t.visibility} in ('private','team','public')`),
  ],
);

export const scoreAdjustment = pgTable("score_adjustment", {
  id: id(),
  scoreEventId: text("score_event_id")
    .notNull()
    .references(() => scoreEvent.id, { onDelete: "cascade" }),
  requestedBy: text("requested_by")
    .notNull()
    .references(() => user.id, { onDelete: "restrict" }),
  approvedBy: text("approved_by").references(() => user.id, { onDelete: "set null" }),
  appealId: text("appeal_id"),
  deltaPoints: integer("delta_points").notNull(),
  reason: text("reason").notNull(),
  status: text("status").notNull().default("pending"),
  createdAt: createdAt(),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
});

export const scoreAppeal = pgTable(
  "score_appeal",
  {
    id: id(),
    scoreEventId: text("score_event_id")
      .notNull()
      .references(() => scoreEvent.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: text("status").notNull().default("open"),
    statement: text("statement").notNull(),
    resolution: text("resolution"),
    createdAt: createdAt(),
    decidedAt: timestamp("decided_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("score_appeal_open_unique")
      .on(t.scoreEventId, t.userId)
      .where(sql`status in ('open','under_review')`),
  ],
);

export const portfolioCase = pgTable(
  "portfolio_case",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    projectId: text("project_id")
      .notNull()
      .references(() => project.id, { onDelete: "cascade" }),
    buildId: text("build_id")
      .notNull()
      .references(() => build.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    story: text("story"),
    visibility: text("visibility").notNull().default("private"),
    selectedCriteria: jsonb("selected_criteria").$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("portfolio_case_slug_unique").on(t.slug), index("portfolio_case_user_visibility_idx").on(t.userId, t.visibility)],
);

export const supportCase = pgTable("support_case", {
  id: id(),
  subjectUserId: text("subject_user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  openedBy: text("opened_by")
    .notNull()
    .references(() => user.id, { onDelete: "restrict" }),
  kind: text("kind").notNull(),
  status: text("status").notNull().default("open"),
  summary: text("summary").notNull(),
  scoreEventId: text("score_event_id").references(() => scoreEvent.id, { onDelete: "set null" }),
  accessScope: text("access_scope"),
  createdAt: createdAt(),
  resolvedAt: timestamp("resolved_at", { withTimezone: true }),
});

export const supportUpdate = pgTable("support_update", {
  id: id(),
  caseId: text("case_id")
    .notNull()
    .references(() => supportCase.id, { onDelete: "cascade" }),
  authorId: text("author_id")
    .notNull()
    .references(() => user.id, { onDelete: "restrict" }),
  body: text("body").notNull(),
  internal: boolean("internal").notNull().default(false),
  createdAt: createdAt(),
});

export const notification = pgTable(
  "notification",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    title: text("title").notNull(),
    body: text("body"),
    href: text("href"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [index("notification_user_read_idx").on(t.userId, t.readAt)],
);

export const auditEvent = pgTable(
  "audit_event",
  {
    id: id(),
    actorId: text("actor_id").references(() => user.id, { onDelete: "set null" }),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id").notNull(),
    reason: text("reason"),
    beforeJson: jsonb("before_json").$type<Record<string, unknown> | null>(),
    afterJson: jsonb("after_json").$type<Record<string, unknown> | null>(),
    ipHash: text("ip_hash"),
    requestId: text("request_id"),
    sequence: bigint("sequence", { mode: "number" }).notNull(),
    prevHash: text("prev_hash").notNull(),
    entryHash: text("entry_hash").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("audit_entity_created_idx").on(t.entityType, t.entityId, t.createdAt),
    uniqueIndex("audit_entry_hash_unique").on(t.entryHash),
    uniqueIndex("audit_sequence_unique").on(t.sequence),
  ],
);

export const auditChainHead = pgTable("audit_chain_head", {
  id: integer("id").primaryKey().default(1),
  lastHash: text("last_hash").notNull(),
  sequence: bigint("sequence", { mode: "number" }).notNull().default(0),
  updatedAt: updatedAt(),
});

export const job = pgTable(
  "job",
  {
    id: id(),
    kind: text("kind").notNull(),
    idempotencyKey: text("idempotency_key").notNull(),
    payloadJson: jsonb("payload_json").$type<Record<string, unknown>>().notNull().default(sql`'{}'::jsonb`),
    status: text("status").notNull().default("queued"),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(5),
    runAt: timestamp("run_at", { withTimezone: true }).notNull().defaultNow(),
    leaseUntil: timestamp("lease_until", { withTimezone: true }),
    lastErrorCode: text("last_error_code"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("job_idempotency_unique").on(t.idempotencyKey), index("job_status_run_idx").on(t.status, t.runAt)],
);

export const dataRequest = pgTable(
  "data_request",
  {
    id: id(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    kind: text("kind").notNull(),
    status: text("status").notNull().default("queued"),
    artifactKey: text("artifact_key"),
    requestedAt: createdAt(),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    cancelledAt: timestamp("cancelled_at", { withTimezone: true }),
  },
  (t) => [
    uniqueIndex("data_request_open_unique")
      .on(t.userId, t.kind)
      .where(sql`status in ('queued','running')`),
  ],
);

export const retentionAction = pgTable("retention_action", {
  id: id(),
  userId: text("user_id")
    .notNull()
    .references(() => user.id, { onDelete: "cascade" }),
  kind: text("kind").notNull(),
  scheduledFor: timestamp("scheduled_for", { withTimezone: true }).notNull(),
  executedAt: timestamp("executed_at", { withTimezone: true }),
  status: text("status").notNull().default("scheduled"),
  notes: text("notes"),
});

export const emailOutbox = pgTable("email_outbox", {
  id: id(),
  to: text("to").notNull(),
  subject: text("subject").notNull(),
  html: text("html").notNull(),
  text: text("text").notNull(),
  status: text("status").notNull().default("queued"),
  createdAt: createdAt(),
  sentAt: timestamp("sent_at", { withTimezone: true }),
});

export const apiRateLimit = pgTable(
  "api_rate_limit",
  {
    key: text("key").primaryKey(),
    count: integer("count").notNull().default(0),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => [index("api_rate_limit_expiry_idx").on(t.expiresAt)],
);

export type User = typeof user.$inferSelect;
export type Profile = typeof profile.$inferSelect;
export type Project = typeof project.$inferSelect;
export type Build = typeof build.$inferSelect;
export type ScoreEvent = typeof scoreEvent.$inferSelect;
export type RubricVersion = typeof rubricVersion.$inferSelect;
export type RubricCriterion = typeof rubricCriterion.$inferSelect;
export type ScoreItem = typeof scoreItem.$inferSelect;
export type PortfolioCase = typeof portfolioCase.$inferSelect;