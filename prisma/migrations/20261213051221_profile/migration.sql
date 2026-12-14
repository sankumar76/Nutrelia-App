-- CreateEnum
CREATE TYPE "profile_guideline" AS ENUM ('ICMR_NIN', 'GENERAL');

-- CreateTable
CREATE TABLE "profile" (
    "user_id" TEXT NOT NULL,
    "date_of_birth" DATE NOT NULL,
    "first_name" TEXT,
    "last_name" TEXT,
    "sex" TEXT,
    "country" TEXT,
    "guideline" "profile_guideline",
    "height_cm" DECIMAL(5,1),
    "current_weight_kg" DECIMAL(5,1),
    "goal_weight_kg" DECIMAL(5,1),
    "goal" TEXT,
    "weekly_rate_kg" DECIMAL(3,2),
    "activity_level" TEXT,
    "diet_preference" TEXT,
    "allergies" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "conditions" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "units" TEXT,
    "time_zone" TEXT,
    "onboarding_step" INTEGER NOT NULL DEFAULT 0,
    "onboarding_completed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "profile_pkey" PRIMARY KEY ("user_id")
);

-- AddForeignKey
ALTER TABLE "profile" ADD CONSTRAINT "fk_profile_app_user" FOREIGN KEY ("user_id") REFERENCES "app_user"("id") ON DELETE CASCADE ON UPDATE CASCADE;
