ALTER TYPE "public"."period_type" ADD VALUE 'round';--> statement-breakpoint
ALTER TABLE "prizes" ADD COLUMN "round_id" uuid;--> statement-breakpoint
ALTER TABLE "prizes" ADD CONSTRAINT "prizes_round_id_rounds_id_fk" FOREIGN KEY ("round_id") REFERENCES "public"."rounds"("id") ON DELETE cascade ON UPDATE no action;