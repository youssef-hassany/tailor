CREATE TABLE "group_member_skills" (
	"user_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	"skill_id" uuid NOT NULL,
	"level" smallint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "group_member_skills_user_id_group_id_skill_id_pk" PRIMARY KEY("user_id","group_id","skill_id"),
	CONSTRAINT "group_member_skills_level_range" CHECK ("group_member_skills"."level" BETWEEN 1 AND 5)
);
--> statement-breakpoint
CREATE TABLE "skills" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(40) NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "skills_name_not_blank" CHECK (length(btrim("skills"."name")) > 0)
);
--> statement-breakpoint
ALTER TABLE "group_member_skills" ADD CONSTRAINT "group_member_skills_skill_id_skills_id_fk" FOREIGN KEY ("skill_id") REFERENCES "public"."skills"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_member_skills" ADD CONSTRAINT "group_member_skills_membership_fk" FOREIGN KEY ("user_id","group_id") REFERENCES "public"."group_memberships"("user_id","group_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "group_member_skills_group_skill_idx" ON "group_member_skills" USING btree ("group_id","skill_id");--> statement-breakpoint
CREATE UNIQUE INDEX "skills_name_lower_key" ON "skills" USING btree (lower("name"));