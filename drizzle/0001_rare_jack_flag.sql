DROP INDEX "rubric_one_active_idx";--> statement-breakpoint
ALTER TABLE "audit_event" ADD COLUMN "sequence" bigint NOT NULL;--> statement-breakpoint
ALTER TABLE "build" ADD COLUMN "external_adoption" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "build" ADD COLUMN "reproducible" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "audit_sequence_unique" ON "audit_event" USING btree ("sequence");--> statement-breakpoint
CREATE UNIQUE INDEX "rubric_one_active_idx" ON "rubric_version" USING btree ("status") WHERE "rubric_version"."status" = 'active';