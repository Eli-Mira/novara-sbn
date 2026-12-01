ALTER TABLE "portfolio_case" ALTER COLUMN "visibility" SET DEFAULT 'private';--> statement-breakpoint
ALTER TABLE "build_contribution" ADD COLUMN "portfolio_consent" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "membership" ADD COLUMN "status" text DEFAULT 'active' NOT NULL;--> statement-breakpoint
ALTER TABLE "score_adjustment" ADD COLUMN "appeal_id" text;