import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db, payload, req }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
   CREATE TYPE "public"."enum_generation_meter_registrations_source" AS ENUM('smart-meter', 'inverter-feed', 'utility-feed', 'manual-audited');
  CREATE TYPE "public"."enum_generation_meter_registrations_status" AS ENUM('pending', 'active', 'suspended');
  CREATE TYPE "public"."enum__generation_meter_registrations_v_version_source" AS ENUM('smart-meter', 'inverter-feed', 'utility-feed', 'manual-audited');
  CREATE TYPE "public"."enum__generation_meter_registrations_v_version_status" AS ENUM('pending', 'active', 'suspended');
  CREATE TYPE "public"."enum_generation_meter_readings_source" AS ENUM('smart-meter', 'inverter-feed', 'utility-feed', 'manual-audited');
  CREATE TYPE "public"."enum_generation_meter_readings_quality" AS ENUM('verified', 'estimated', 'unverified');
  CREATE TYPE "public"."enum_generation_meter_readings_status" AS ENUM('accepted', 'out-of-order', 'rejected');
  CREATE TYPE "public"."enum__generation_meter_readings_v_version_source" AS ENUM('smart-meter', 'inverter-feed', 'utility-feed', 'manual-audited');
  CREATE TYPE "public"."enum__generation_meter_readings_v_version_quality" AS ENUM('verified', 'estimated', 'unverified');
  CREATE TYPE "public"."enum__generation_meter_readings_v_version_status" AS ENUM('accepted', 'out-of-order', 'rejected');
  CREATE TABLE "generation_meter_registrations" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"solar_owner_id" integer NOT NULL,
  	"system_id" integer NOT NULL,
  	"meter_identifier" varchar NOT NULL,
  	"source" "enum_generation_meter_registrations_source" NOT NULL,
  	"status" "enum_generation_meter_registrations_status" DEFAULT 'pending' NOT NULL,
  	"last_cumulative_k_wh" numeric,
  	"last_reading_at" timestamp(3) with time zone,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "generation_meter_registrations_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"admins_id" integer,
  	"users_id" integer
  );
  
  CREATE TABLE "_generation_meter_registrations_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_solar_owner_id" integer NOT NULL,
  	"version_system_id" integer NOT NULL,
  	"version_meter_identifier" varchar NOT NULL,
  	"version_source" "enum__generation_meter_registrations_v_version_source" NOT NULL,
  	"version_status" "enum__generation_meter_registrations_v_version_status" DEFAULT 'pending' NOT NULL,
  	"version_last_cumulative_k_wh" numeric,
  	"version_last_reading_at" timestamp(3) with time zone,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "_generation_meter_registrations_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"admins_id" integer,
  	"users_id" integer
  );
  
  CREATE TABLE "generation_meter_readings" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"meter_id" integer NOT NULL,
  	"solar_owner_id" integer NOT NULL,
  	"system_id" integer NOT NULL,
  	"cumulative_k_wh" numeric NOT NULL,
  	"credited_k_wh" numeric DEFAULT 0 NOT NULL,
  	"measured_at" timestamp(3) with time zone NOT NULL,
  	"source" "enum_generation_meter_readings_source" NOT NULL,
  	"quality" "enum_generation_meter_readings_quality" NOT NULL,
  	"dedupe_key" varchar NOT NULL,
  	"status" "enum_generation_meter_readings_status" NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "generation_meter_readings_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"admins_id" integer,
  	"users_id" integer
  );
  
  CREATE TABLE "_generation_meter_readings_v" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"parent_id" integer,
  	"version_meter_id" integer NOT NULL,
  	"version_solar_owner_id" integer NOT NULL,
  	"version_system_id" integer NOT NULL,
  	"version_cumulative_k_wh" numeric NOT NULL,
  	"version_credited_k_wh" numeric DEFAULT 0 NOT NULL,
  	"version_measured_at" timestamp(3) with time zone NOT NULL,
  	"version_source" "enum__generation_meter_readings_v_version_source" NOT NULL,
  	"version_quality" "enum__generation_meter_readings_v_version_quality" NOT NULL,
  	"version_dedupe_key" varchar NOT NULL,
  	"version_status" "enum__generation_meter_readings_v_version_status" NOT NULL,
  	"version_updated_at" timestamp(3) with time zone,
  	"version_created_at" timestamp(3) with time zone,
  	"created_at" timestamp(3) with time zone DEFAULT now() NOT NULL,
  	"updated_at" timestamp(3) with time zone DEFAULT now() NOT NULL
  );
  
  CREATE TABLE "_generation_meter_readings_v_rels" (
  	"id" serial PRIMARY KEY NOT NULL,
  	"order" integer,
  	"parent_id" integer NOT NULL,
  	"path" varchar NOT NULL,
  	"admins_id" integer,
  	"users_id" integer
  );
  
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "generation_meter_registrations_id" integer;
  ALTER TABLE "payload_locked_documents_rels" ADD COLUMN "generation_meter_readings_id" integer;
  ALTER TABLE "generation_meter_registrations" ADD CONSTRAINT "generation_meter_registrations_solar_owner_id_users_id_fk" FOREIGN KEY ("solar_owner_id") REFERENCES "public"."users"("id") ON DELETE RESTRICT ON UPDATE no action;
  ALTER TABLE "generation_meter_registrations" ADD CONSTRAINT "generation_meter_registrations_system_id_solar_systems_id_fk" FOREIGN KEY ("system_id") REFERENCES "public"."solar_systems"("id") ON DELETE RESTRICT ON UPDATE no action;
  ALTER TABLE "generation_meter_registrations_rels" ADD CONSTRAINT "generation_meter_registrations_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."generation_meter_registrations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "generation_meter_registrations_rels" ADD CONSTRAINT "generation_meter_registrations_rels_admins_fk" FOREIGN KEY ("admins_id") REFERENCES "public"."admins"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "generation_meter_registrations_rels" ADD CONSTRAINT "generation_meter_registrations_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_generation_meter_registrations_v" ADD CONSTRAINT "_generation_meter_registrations_v_parent_id_generation_meter_registrations_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."generation_meter_registrations"("id") ON DELETE RESTRICT ON UPDATE no action;
  ALTER TABLE "_generation_meter_registrations_v" ADD CONSTRAINT "_generation_meter_registrations_v_version_solar_owner_id_users_id_fk" FOREIGN KEY ("version_solar_owner_id") REFERENCES "public"."users"("id") ON DELETE RESTRICT ON UPDATE no action;
  ALTER TABLE "_generation_meter_registrations_v" ADD CONSTRAINT "_generation_meter_registrations_v_version_system_id_solar_systems_id_fk" FOREIGN KEY ("version_system_id") REFERENCES "public"."solar_systems"("id") ON DELETE RESTRICT ON UPDATE no action;
  ALTER TABLE "_generation_meter_registrations_v_rels" ADD CONSTRAINT "_generation_meter_registrations_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_generation_meter_registrations_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_generation_meter_registrations_v_rels" ADD CONSTRAINT "_generation_meter_registrations_v_rels_admins_fk" FOREIGN KEY ("admins_id") REFERENCES "public"."admins"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_generation_meter_registrations_v_rels" ADD CONSTRAINT "_generation_meter_registrations_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "generation_meter_readings" ADD CONSTRAINT "generation_meter_readings_meter_id_generation_meter_registrations_id_fk" FOREIGN KEY ("meter_id") REFERENCES "public"."generation_meter_registrations"("id") ON DELETE RESTRICT ON UPDATE no action;
  ALTER TABLE "generation_meter_readings" ADD CONSTRAINT "generation_meter_readings_solar_owner_id_users_id_fk" FOREIGN KEY ("solar_owner_id") REFERENCES "public"."users"("id") ON DELETE RESTRICT ON UPDATE no action;
  ALTER TABLE "generation_meter_readings" ADD CONSTRAINT "generation_meter_readings_system_id_solar_systems_id_fk" FOREIGN KEY ("system_id") REFERENCES "public"."solar_systems"("id") ON DELETE RESTRICT ON UPDATE no action;
  ALTER TABLE "generation_meter_readings_rels" ADD CONSTRAINT "generation_meter_readings_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."generation_meter_readings"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "generation_meter_readings_rels" ADD CONSTRAINT "generation_meter_readings_rels_admins_fk" FOREIGN KEY ("admins_id") REFERENCES "public"."admins"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "generation_meter_readings_rels" ADD CONSTRAINT "generation_meter_readings_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_generation_meter_readings_v" ADD CONSTRAINT "_generation_meter_readings_v_parent_id_generation_meter_readings_id_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."generation_meter_readings"("id") ON DELETE RESTRICT ON UPDATE no action;
  ALTER TABLE "_generation_meter_readings_v" ADD CONSTRAINT "_generation_meter_readings_v_version_meter_id_generation_meter_registrations_id_fk" FOREIGN KEY ("version_meter_id") REFERENCES "public"."generation_meter_registrations"("id") ON DELETE RESTRICT ON UPDATE no action;
  ALTER TABLE "_generation_meter_readings_v" ADD CONSTRAINT "_generation_meter_readings_v_version_solar_owner_id_users_id_fk" FOREIGN KEY ("version_solar_owner_id") REFERENCES "public"."users"("id") ON DELETE RESTRICT ON UPDATE no action;
  ALTER TABLE "_generation_meter_readings_v" ADD CONSTRAINT "_generation_meter_readings_v_version_system_id_solar_systems_id_fk" FOREIGN KEY ("version_system_id") REFERENCES "public"."solar_systems"("id") ON DELETE RESTRICT ON UPDATE no action;
  ALTER TABLE "_generation_meter_readings_v_rels" ADD CONSTRAINT "_generation_meter_readings_v_rels_parent_fk" FOREIGN KEY ("parent_id") REFERENCES "public"."_generation_meter_readings_v"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_generation_meter_readings_v_rels" ADD CONSTRAINT "_generation_meter_readings_v_rels_admins_fk" FOREIGN KEY ("admins_id") REFERENCES "public"."admins"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "_generation_meter_readings_v_rels" ADD CONSTRAINT "_generation_meter_readings_v_rels_users_fk" FOREIGN KEY ("users_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "generation_meter_registrations_solar_owner_idx" ON "generation_meter_registrations" USING btree ("solar_owner_id");
  CREATE INDEX "generation_meter_registrations_system_idx" ON "generation_meter_registrations" USING btree ("system_id");
  CREATE UNIQUE INDEX "generation_meter_registrations_meter_identifier_idx" ON "generation_meter_registrations" USING btree ("meter_identifier");
  CREATE INDEX "generation_meter_registrations_status_idx" ON "generation_meter_registrations" USING btree ("status");
  CREATE INDEX "generation_meter_registrations_last_reading_at_idx" ON "generation_meter_registrations" USING btree ("last_reading_at");
  CREATE INDEX "generation_meter_registrations_updated_at_idx" ON "generation_meter_registrations" USING btree ("updated_at");
  CREATE INDEX "generation_meter_registrations_created_at_idx" ON "generation_meter_registrations" USING btree ("created_at");
  CREATE INDEX "generation_meter_registrations_rels_order_idx" ON "generation_meter_registrations_rels" USING btree ("order");
  CREATE INDEX "generation_meter_registrations_rels_parent_idx" ON "generation_meter_registrations_rels" USING btree ("parent_id");
  CREATE INDEX "generation_meter_registrations_rels_path_idx" ON "generation_meter_registrations_rels" USING btree ("path");
  CREATE INDEX "generation_meter_registrations_rels_admins_id_idx" ON "generation_meter_registrations_rels" USING btree ("admins_id");
  CREATE INDEX "generation_meter_registrations_rels_users_id_idx" ON "generation_meter_registrations_rels" USING btree ("users_id");
  CREATE INDEX "_generation_meter_registrations_v_parent_idx" ON "_generation_meter_registrations_v" USING btree ("parent_id");
  CREATE INDEX "_generation_meter_registrations_v_version_version_solar__idx" ON "_generation_meter_registrations_v" USING btree ("version_solar_owner_id");
  CREATE INDEX "_generation_meter_registrations_v_version_version_system_idx" ON "_generation_meter_registrations_v" USING btree ("version_system_id");
  CREATE INDEX "_generation_meter_registrations_v_version_version_meter__idx" ON "_generation_meter_registrations_v" USING btree ("version_meter_identifier");
  CREATE INDEX "_generation_meter_registrations_v_version_version_status_idx" ON "_generation_meter_registrations_v" USING btree ("version_status");
  CREATE INDEX "_generation_meter_registrations_v_version_version_last_r_idx" ON "_generation_meter_registrations_v" USING btree ("version_last_reading_at");
  CREATE INDEX "_generation_meter_registrations_v_version_version_update_idx" ON "_generation_meter_registrations_v" USING btree ("version_updated_at");
  CREATE INDEX "_generation_meter_registrations_v_version_version_create_idx" ON "_generation_meter_registrations_v" USING btree ("version_created_at");
  CREATE INDEX "_generation_meter_registrations_v_created_at_idx" ON "_generation_meter_registrations_v" USING btree ("created_at");
  CREATE INDEX "_generation_meter_registrations_v_updated_at_idx" ON "_generation_meter_registrations_v" USING btree ("updated_at");
  CREATE INDEX "_generation_meter_registrations_v_rels_order_idx" ON "_generation_meter_registrations_v_rels" USING btree ("order");
  CREATE INDEX "_generation_meter_registrations_v_rels_parent_idx" ON "_generation_meter_registrations_v_rels" USING btree ("parent_id");
  CREATE INDEX "_generation_meter_registrations_v_rels_path_idx" ON "_generation_meter_registrations_v_rels" USING btree ("path");
  CREATE INDEX "_generation_meter_registrations_v_rels_admins_id_idx" ON "_generation_meter_registrations_v_rels" USING btree ("admins_id");
  CREATE INDEX "_generation_meter_registrations_v_rels_users_id_idx" ON "_generation_meter_registrations_v_rels" USING btree ("users_id");
  CREATE INDEX "generation_meter_readings_meter_idx" ON "generation_meter_readings" USING btree ("meter_id");
  CREATE INDEX "generation_meter_readings_solar_owner_idx" ON "generation_meter_readings" USING btree ("solar_owner_id");
  CREATE INDEX "generation_meter_readings_system_idx" ON "generation_meter_readings" USING btree ("system_id");
  CREATE INDEX "generation_meter_readings_measured_at_idx" ON "generation_meter_readings" USING btree ("measured_at");
  CREATE UNIQUE INDEX "generation_meter_readings_dedupe_key_idx" ON "generation_meter_readings" USING btree ("dedupe_key");
  CREATE INDEX "generation_meter_readings_status_idx" ON "generation_meter_readings" USING btree ("status");
  CREATE INDEX "generation_meter_readings_updated_at_idx" ON "generation_meter_readings" USING btree ("updated_at");
  CREATE INDEX "generation_meter_readings_created_at_idx" ON "generation_meter_readings" USING btree ("created_at");
  CREATE INDEX "generation_meter_readings_rels_order_idx" ON "generation_meter_readings_rels" USING btree ("order");
  CREATE INDEX "generation_meter_readings_rels_parent_idx" ON "generation_meter_readings_rels" USING btree ("parent_id");
  CREATE INDEX "generation_meter_readings_rels_path_idx" ON "generation_meter_readings_rels" USING btree ("path");
  CREATE INDEX "generation_meter_readings_rels_admins_id_idx" ON "generation_meter_readings_rels" USING btree ("admins_id");
  CREATE INDEX "generation_meter_readings_rels_users_id_idx" ON "generation_meter_readings_rels" USING btree ("users_id");
  CREATE INDEX "_generation_meter_readings_v_parent_idx" ON "_generation_meter_readings_v" USING btree ("parent_id");
  CREATE INDEX "_generation_meter_readings_v_version_version_meter_idx" ON "_generation_meter_readings_v" USING btree ("version_meter_id");
  CREATE INDEX "_generation_meter_readings_v_version_version_solar_owner_idx" ON "_generation_meter_readings_v" USING btree ("version_solar_owner_id");
  CREATE INDEX "_generation_meter_readings_v_version_version_system_idx" ON "_generation_meter_readings_v" USING btree ("version_system_id");
  CREATE INDEX "_generation_meter_readings_v_version_version_measured_at_idx" ON "_generation_meter_readings_v" USING btree ("version_measured_at");
  CREATE INDEX "_generation_meter_readings_v_version_version_dedupe_key_idx" ON "_generation_meter_readings_v" USING btree ("version_dedupe_key");
  CREATE INDEX "_generation_meter_readings_v_version_version_status_idx" ON "_generation_meter_readings_v" USING btree ("version_status");
  CREATE INDEX "_generation_meter_readings_v_version_version_updated_at_idx" ON "_generation_meter_readings_v" USING btree ("version_updated_at");
  CREATE INDEX "_generation_meter_readings_v_version_version_created_at_idx" ON "_generation_meter_readings_v" USING btree ("version_created_at");
  CREATE INDEX "_generation_meter_readings_v_created_at_idx" ON "_generation_meter_readings_v" USING btree ("created_at");
  CREATE INDEX "_generation_meter_readings_v_updated_at_idx" ON "_generation_meter_readings_v" USING btree ("updated_at");
  CREATE INDEX "_generation_meter_readings_v_rels_order_idx" ON "_generation_meter_readings_v_rels" USING btree ("order");
  CREATE INDEX "_generation_meter_readings_v_rels_parent_idx" ON "_generation_meter_readings_v_rels" USING btree ("parent_id");
  CREATE INDEX "_generation_meter_readings_v_rels_path_idx" ON "_generation_meter_readings_v_rels" USING btree ("path");
  CREATE INDEX "_generation_meter_readings_v_rels_admins_id_idx" ON "_generation_meter_readings_v_rels" USING btree ("admins_id");
  CREATE INDEX "_generation_meter_readings_v_rels_users_id_idx" ON "_generation_meter_readings_v_rels" USING btree ("users_id");
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_generation_meter_registrati_fk" FOREIGN KEY ("generation_meter_registrations_id") REFERENCES "public"."generation_meter_registrations"("id") ON DELETE cascade ON UPDATE no action;
  ALTER TABLE "payload_locked_documents_rels" ADD CONSTRAINT "payload_locked_documents_rels_generation_meter_readings_fk" FOREIGN KEY ("generation_meter_readings_id") REFERENCES "public"."generation_meter_readings"("id") ON DELETE cascade ON UPDATE no action;
  CREATE INDEX "payload_locked_documents_rels_generation_meter_registrat_idx" ON "payload_locked_documents_rels" USING btree ("generation_meter_registrations_id");
  CREATE INDEX "payload_locked_documents_rels_generation_meter_readings__idx" ON "payload_locked_documents_rels" USING btree ("generation_meter_readings_id");`)
}

export async function down({ db, payload, req }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
   ALTER TABLE "generation_meter_registrations" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "generation_meter_registrations_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_generation_meter_registrations_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_generation_meter_registrations_v_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "generation_meter_readings" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "generation_meter_readings_rels" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_generation_meter_readings_v" DISABLE ROW LEVEL SECURITY;
  ALTER TABLE "_generation_meter_readings_v_rels" DISABLE ROW LEVEL SECURITY;
  DROP TABLE "generation_meter_registrations" CASCADE;
  DROP TABLE "generation_meter_registrations_rels" CASCADE;
  DROP TABLE "_generation_meter_registrations_v" CASCADE;
  DROP TABLE "_generation_meter_registrations_v_rels" CASCADE;
  DROP TABLE "generation_meter_readings" CASCADE;
  DROP TABLE "generation_meter_readings_rels" CASCADE;
  DROP TABLE "_generation_meter_readings_v" CASCADE;
  DROP TABLE "_generation_meter_readings_v_rels" CASCADE;
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_generation_meter_registrati_fk";
  
  ALTER TABLE "payload_locked_documents_rels" DROP CONSTRAINT "payload_locked_documents_rels_generation_meter_readings_fk";
  
  DROP INDEX "payload_locked_documents_rels_generation_meter_registrat_idx";
  DROP INDEX "payload_locked_documents_rels_generation_meter_readings__idx";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "generation_meter_registrations_id";
  ALTER TABLE "payload_locked_documents_rels" DROP COLUMN "generation_meter_readings_id";
  DROP TYPE "public"."enum_generation_meter_registrations_source";
  DROP TYPE "public"."enum_generation_meter_registrations_status";
  DROP TYPE "public"."enum__generation_meter_registrations_v_version_source";
  DROP TYPE "public"."enum__generation_meter_registrations_v_version_status";
  DROP TYPE "public"."enum_generation_meter_readings_source";
  DROP TYPE "public"."enum_generation_meter_readings_quality";
  DROP TYPE "public"."enum_generation_meter_readings_status";
  DROP TYPE "public"."enum__generation_meter_readings_v_version_source";
  DROP TYPE "public"."enum__generation_meter_readings_v_version_quality";
  DROP TYPE "public"."enum__generation_meter_readings_v_version_status";`)
}
