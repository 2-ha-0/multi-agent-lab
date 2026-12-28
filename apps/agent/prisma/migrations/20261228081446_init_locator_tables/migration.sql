-- CreateEnum
CREATE TYPE "LocatorAction" AS ENUM ('fill', 'click', 'check', 'select', 'wait');

-- CreateEnum
CREATE TYPE "LocatorStrategy" AS ENUM ('css', 'role', 'text', 'xpath', 'testid', 'label', 'placeholder');

-- CreateEnum
CREATE TYPE "LocatorStatus" AS ENUM ('pending', 'active', 'broken', 'healing');

-- CreateEnum
CREATE TYPE "LocatorAltSource" AS ENUM ('seed', 'fallback', 'healed');

-- CreateEnum
CREATE TYPE "LocatorAltStatus" AS ENUM ('pending', 'active', 'rejected', 'promoted');

-- CreateEnum
CREATE TYPE "LocatorEventType" AS ENUM ('success', 'miss', 'healed', 'rejected');

-- CreateEnum
CREATE TYPE "LocatorChangeType" AS ENUM ('created', 'updated', 'promoted', 'rolled_back', 'rejected');

-- CreateEnum
CREATE TYPE "LocatorChangeSource" AS ENUM ('seed', 'manual', 'heal', 'rollback');

-- CreateTable
CREATE TABLE "automation_locator" (
    "id" UUID NOT NULL,
    "site_code" VARCHAR(32) NOT NULL,
    "page_key" VARCHAR(64) NOT NULL,
    "locator_key" VARCHAR(128) NOT NULL,
    "action" "LocatorAction" NOT NULL,
    "strategy" "LocatorStrategy" NOT NULL,
    "selector" TEXT NOT NULL,
    "role_name" VARCHAR(128),
    "exact_match" BOOLEAN NOT NULL DEFAULT true,
    "has_text" VARCHAR(256),
    "filter_selector" TEXT,
    "nth_index" INTEGER,
    "timeout_ms" INTEGER NOT NULL DEFAULT 10000,
    "fingerprint_json" JSONB,
    "status" "LocatorStatus" NOT NULL DEFAULT 'pending',
    "version" INTEGER NOT NULL DEFAULT 1,
    "success_count" INTEGER NOT NULL DEFAULT 0,
    "fail_count" INTEGER NOT NULL DEFAULT 0,
    "last_success_at" TIMESTAMPTZ,
    "last_fail_at" TIMESTAMPTZ,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "automation_locator_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "automation_locator_alt" (
    "id" UUID NOT NULL,
    "locator_id" UUID NOT NULL,
    "priority" INTEGER NOT NULL,
    "strategy" "LocatorStrategy" NOT NULL,
    "selector" TEXT NOT NULL,
    "role_name" VARCHAR(128),
    "exact_match" BOOLEAN NOT NULL DEFAULT true,
    "has_text" VARCHAR(256),
    "filter_selector" TEXT,
    "nth_index" INTEGER,
    "source" "LocatorAltSource" NOT NULL,
    "status" "LocatorAltStatus" NOT NULL DEFAULT 'pending',
    "confidence" DECIMAL(4,3),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "automation_locator_alt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "automation_locator_event" (
    "id" UUID NOT NULL,
    "locator_id" UUID NOT NULL,
    "request_id" VARCHAR(64),
    "event_type" "LocatorEventType" NOT NULL,
    "used_strategy" "LocatorStrategy",
    "used_selector" TEXT,
    "page_url" TEXT,
    "screenshot_path" TEXT,
    "error_message" TEXT,
    "candidate_selector" TEXT,
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "automation_locator_event_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "automation_locator_history" (
    "id" UUID NOT NULL,
    "locator_id" UUID NOT NULL,
    "alt_id" UUID,
    "version" INTEGER NOT NULL,
    "change_type" "LocatorChangeType" NOT NULL,
    "before_strategy" "LocatorStrategy",
    "before_selector" TEXT,
    "before_role_name" VARCHAR(128),
    "before_exact_match" BOOLEAN,
    "before_has_text" VARCHAR(256),
    "before_filter_selector" TEXT,
    "before_nth_index" INTEGER,
    "after_strategy" "LocatorStrategy",
    "after_selector" TEXT,
    "after_role_name" VARCHAR(128),
    "after_exact_match" BOOLEAN,
    "after_has_text" VARCHAR(256),
    "after_filter_selector" TEXT,
    "after_nth_index" INTEGER,
    "change_source" "LocatorChangeSource" NOT NULL,
    "reason" TEXT,
    "request_id" VARCHAR(64),
    "created_at" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "automation_locator_history_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "automation_locator_site_code_page_key_status_idx" ON "automation_locator"("site_code", "page_key", "status");

-- CreateIndex
CREATE UNIQUE INDEX "automation_locator_site_code_locator_key_key" ON "automation_locator"("site_code", "locator_key");

-- CreateIndex
CREATE INDEX "automation_locator_alt_locator_id_status_priority_idx" ON "automation_locator_alt"("locator_id", "status", "priority");

-- CreateIndex
CREATE UNIQUE INDEX "automation_locator_alt_locator_id_priority_key" ON "automation_locator_alt"("locator_id", "priority");

-- CreateIndex
CREATE INDEX "automation_locator_event_locator_id_created_at_idx" ON "automation_locator_event"("locator_id", "created_at" DESC);

-- CreateIndex
CREATE INDEX "automation_locator_event_request_id_idx" ON "automation_locator_event"("request_id");

-- CreateIndex
CREATE INDEX "automation_locator_history_locator_id_version_idx" ON "automation_locator_history"("locator_id", "version" DESC);

-- CreateIndex
CREATE INDEX "automation_locator_history_created_at_idx" ON "automation_locator_history"("created_at" DESC);

-- AddForeignKey
ALTER TABLE "automation_locator_alt" ADD CONSTRAINT "automation_locator_alt_locator_id_fkey" FOREIGN KEY ("locator_id") REFERENCES "automation_locator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "automation_locator_event" ADD CONSTRAINT "automation_locator_event_locator_id_fkey" FOREIGN KEY ("locator_id") REFERENCES "automation_locator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "automation_locator_history" ADD CONSTRAINT "automation_locator_history_locator_id_fkey" FOREIGN KEY ("locator_id") REFERENCES "automation_locator"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "automation_locator_history" ADD CONSTRAINT "automation_locator_history_alt_id_fkey" FOREIGN KEY ("alt_id") REFERENCES "automation_locator_alt"("id") ON DELETE SET NULL ON UPDATE CASCADE;
