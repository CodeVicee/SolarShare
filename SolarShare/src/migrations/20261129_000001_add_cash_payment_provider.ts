
import { MigrateUpArgs, MigrateDownArgs, sql } from '@payloadcms/db-postgres'

export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`
    ALTER TYPE "public"."enum_payment_transactions_provider" ADD VALUE 'cash';
    ALTER TYPE "public"."enum__payment_transactions_v_version_provider" ADD VALUE 'cash';
  `)
}

export async function down({ db }: MigrateDownArgs): Promise<void> {
  await db.execute(sql`
    ALTER TABLE "payment_transactions"
      ALTER COLUMN "provider" SET DATA TYPE text;

    ALTER TABLE "payment_transactions"
      ALTER COLUMN "provider" SET DEFAULT 'paystack'::text;

    ALTER TABLE "_payment_transactions_v"
      ALTER COLUMN "version_provider" SET DATA TYPE text;

    ALTER TABLE "_payment_transactions_v"
      ALTER COLUMN "version_provider" SET DEFAULT 'paystack'::text;

    DROP TYPE "public"."enum_payment_transactions_provider";
    DROP TYPE "public"."enum__payment_transactions_v_version_provider";

    CREATE TYPE "public"."enum_payment_transactions_provider" AS ENUM('paystack');
    CREATE TYPE "public"."enum__payment_transactions_v_version_provider" AS ENUM('paystack');

    ALTER TABLE "payment_transactions"
      ALTER COLUMN "provider" SET DEFAULT 'paystack'::"public"."enum_payment_transactions_provider",
      ALTER COLUMN "provider" SET DATA TYPE "public"."enum_payment_transactions_provider"
      USING "provider"::"public"."enum_payment_transactions_provider";

    ALTER TABLE "_payment_transactions_v"
      ALTER COLUMN "version_provider" SET DEFAULT 'paystack'::"public"."enum__payment_transactions_v_version_provider",
      ALTER COLUMN "version_provider" SET DATA TYPE "public"."enum__payment_transactions_v_version_provider"
      USING "version_provider"::"public"."enum__payment_transactions_v_version_provider";
  `)
}
