CREATE TYPE "public"."task_priority" AS ENUM('LOW', 'MEDIUM', 'HIGH', 'URGENT');--> statement-breakpoint
CREATE TYPE "public"."task_source" AS ENUM('MANUAL', 'AI', 'GITHUB');--> statement-breakpoint
CREATE TYPE "public"."task_status" AS ENUM('TODO', 'ASSIGNED', 'IN_PROGRESS', 'IN_REVIEW', 'TESTING', 'DONE', 'CANCELLED');--> statement-breakpoint
CREATE TABLE "tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"group_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"title" varchar(200) NOT NULL,
	"description" text,
	"status" "task_status" DEFAULT 'TODO' NOT NULL,
	"priority" "task_priority" DEFAULT 'MEDIUM' NOT NULL,
	"difficulty" smallint,
	"estimated_hours" numeric(6, 1),
	"deadline" date,
	"source" "task_source" DEFAULT 'MANUAL' NOT NULL,
	"created_by" uuid,
	"assigned_to" uuid,
	"needs_attention" boolean DEFAULT false NOT NULL,
	"started_at" timestamp with time zone,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tasks_group_number_key" UNIQUE("group_id","number"),
	CONSTRAINT "tasks_title_not_blank" CHECK (length(btrim("tasks"."title")) > 0),
	CONSTRAINT "tasks_difficulty_range" CHECK ("tasks"."difficulty" IS NULL OR "tasks"."difficulty" BETWEEN 1 AND 5),
	CONSTRAINT "tasks_estimated_hours_range" CHECK ("tasks"."estimated_hours" IS NULL OR ("tasks"."estimated_hours" > 0 AND "tasks"."estimated_hours" <= 10000)),
	CONSTRAINT "tasks_number_positive" CHECK ("tasks"."number" > 0)
);
--> statement-breakpoint
ALTER TABLE "groups" ADD COLUMN "last_task_number" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_group_id_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."groups"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assigned_to_users_id_fk" FOREIGN KEY ("assigned_to") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "tasks_group_status_idx" ON "tasks" USING btree ("group_id","status");--> statement-breakpoint
CREATE INDEX "tasks_assigned_to_idx" ON "tasks" USING btree ("assigned_to");