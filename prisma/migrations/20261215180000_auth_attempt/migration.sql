-- CreateEnum
CREATE TYPE "auth_attempt_action" AS ENUM ('LOGIN', 'SIGNUP', 'RESET_REQUEST', 'VERIFY_RESEND');

-- CreateEnum
CREATE TYPE "auth_attempt_key_type" AS ENUM ('ACCOUNT', 'EMAIL', 'USERNAME', 'IP', 'GLOBAL');

-- CreateTable
CREATE TABLE "auth_attempt" (
    "id" SERIAL NOT NULL,
    "action" "auth_attempt_action" NOT NULL,
    "key_type" "auth_attempt_key_type" NOT NULL,
    "key_hash" TEXT NOT NULL,
    "success" BOOLEAN NOT NULL DEFAULT false,
    "attempted_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "auth_attempt_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_auth_attempt_action_key_type_key_hash_attempted_at" ON "auth_attempt"("action", "key_type", "key_hash", "attempted_at" DESC);

-- CreateIndex
CREATE INDEX "idx_auth_attempt_attempted_at" ON "auth_attempt"("attempted_at");
