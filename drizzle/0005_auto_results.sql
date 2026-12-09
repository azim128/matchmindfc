ALTER TABLE "matches" ADD COLUMN "fd_id" integer;--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "result_source" text;--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "finished_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN "synced_at" timestamp with time zone;