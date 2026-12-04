ALTER TABLE "tasks" DROP CONSTRAINT "tasks_created_by_users_id_fk";
--> statement-breakpoint
ALTER TABLE "tasks" DROP CONSTRAINT "tasks_assigned_to_users_id_fk";
--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_created_by_membership_fk" FOREIGN KEY ("created_by","group_id") REFERENCES "public"."group_memberships"("user_id","group_id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tasks" ADD CONSTRAINT "tasks_assigned_to_membership_fk" FOREIGN KEY ("assigned_to","group_id") REFERENCES "public"."group_memberships"("user_id","group_id") ON DELETE no action ON UPDATE no action;