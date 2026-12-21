-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "core";

-- CreateEnum
CREATE TYPE "core"."Role" AS ENUM ('AUDITOR', 'VIEWER');

-- CreateEnum
CREATE TYPE "core"."ContractEventType" AS ENUM ('ADITIVO_LPU', 'ADITIVO_VALOR', 'PRORROGACAO', 'SUSPENSAO', 'ENCERRAMENTO');

-- CreateEnum
CREATE TYPE "core"."ContractEventStatus" AS ENUM ('PENDING_REVIEW', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "core"."ContractEventOrigin" AS ENUM ('SOURCE_COLUMNS', 'AI_EXTRACTION');

-- CreateEnum
CREATE TYPE "core"."MovementType" AS ENUM ('FATURA', 'ESTORNO');

-- CreateEnum
CREATE TYPE "core"."AiExtractionStatus" AS ENUM ('SUCCEEDED', 'INVALID', 'FAILED');

-- CreateEnum
CREATE TYPE "core"."Severity" AS ENUM ('LOW', 'MEDIUM', 'HIGH');

-- CreateEnum
CREATE TYPE "core"."ExceptionStatus" AS ENUM ('OPEN', 'CONFIRMED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "core"."DecisionOutcome" AS ENUM ('CONFIRMED', 'REJECTED');

-- CreateEnum
CREATE TYPE "core"."RejectionReason" AS ENUM ('EVENT_NOT_CONSIDERED', 'SOURCE_DATA_ERROR', 'WITHIN_TOLERANCE', 'DUPLICATE_ALERT', 'OTHER');

-- CreateTable
CREATE TABLE "core"."users" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "core"."Role" NOT NULL,
    "regional" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core"."contracts" (
    "id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "regional" TEXT NOT NULL,
    "start_date" DATE NOT NULL,
    "original_end_date" DATE NOT NULL,
    "initial_ceiling" DECIMAL(15,2) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "contracts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core"."contract_snapshots" (
    "id" UUID NOT NULL,
    "contract_id" UUID NOT NULL,
    "row_hash" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "ingested_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contract_snapshots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core"."contract_events" (
    "id" UUID NOT NULL,
    "contract_id" UUID NOT NULL,
    "type" "core"."ContractEventType" NOT NULL,
    "status" "core"."ContractEventStatus" NOT NULL,
    "origin" "core"."ContractEventOrigin" NOT NULL,
    "effective_from" DATE,
    "effective_to" DATE,
    "amount" DECIMAL(15,2),
    "details" JSONB,
    "literal_excerpt" TEXT,
    "snapshot_id" UUID,
    "extraction_id" UUID,
    "reviewed_by_id" UUID,
    "reviewed_at" TIMESTAMP(3),
    "review_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "contract_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core"."lpu_prices" (
    "id" UUID NOT NULL,
    "source_seq_id" BIGINT NOT NULL,
    "contract_id" UUID NOT NULL,
    "item_code" TEXT NOT NULL,
    "unit_price" DECIMAL(18,4) NOT NULL,
    "valid_from" DATE NOT NULL,
    "valid_to" DATE,
    "amendment_number" INTEGER,

    CONSTRAINT "lpu_prices_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core"."measurements" (
    "id" UUID NOT NULL,
    "bulletin_id" TEXT NOT NULL,
    "contract_id" UUID NOT NULL,
    "item_code" TEXT NOT NULL,
    "execution_date" DATE NOT NULL,
    "approval_date" DATE,
    "quantity" DECIMAL(15,4) NOT NULL,
    "sla_pct" DECIMAL(5,2),

    CONSTRAINT "measurements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core"."invoice_movements" (
    "id" UUID NOT NULL,
    "idempotency_key" TEXT NOT NULL,
    "doc_number" TEXT NOT NULL,
    "contract_id" UUID NOT NULL,
    "bulletin_ref" TEXT,
    "measurement_id" UUID,
    "type" "core"."MovementType" NOT NULL,
    "issue_date" DATE NOT NULL,
    "quantity" DECIMAL(15,4) NOT NULL,
    "unit_price" DECIMAL(18,4) NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,

    CONSTRAINT "invoice_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core"."legal_documents" (
    "id" UUID NOT NULL,
    "source_attachment_id" BIGINT NOT NULL,
    "contract_id" UUID NOT NULL,
    "type" TEXT NOT NULL,
    "file_name" TEXT NOT NULL,
    "uploaded_at" TIMESTAMP(3) NOT NULL,
    "content" TEXT,
    "content_hash" TEXT,

    CONSTRAINT "legal_documents_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core"."ai_extractions" (
    "id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "content_hash" TEXT NOT NULL,
    "prompt_version" TEXT NOT NULL,
    "model" TEXT NOT NULL,
    "status" "core"."AiExtractionStatus" NOT NULL,
    "output" JSONB,
    "error" TEXT,
    "input_tokens" INTEGER,
    "output_tokens" INTEGER,
    "latency_ms" INTEGER,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ai_extractions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core"."audit_exceptions" (
    "id" UUID NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "contract_id" UUID NOT NULL,
    "rule_code" TEXT NOT NULL,
    "severity" "core"."Severity" NOT NULL,
    "status" "core"."ExceptionStatus" NOT NULL DEFAULT 'OPEN',
    "competence_date" DATE,
    "expected_amount" DECIMAL(15,2),
    "charged_amount" DECIMAL(15,2),
    "difference" DECIMAL(15,2),
    "calculation" JSONB NOT NULL,
    "measurement_id" UUID,
    "invoice_movement_id" UUID,
    "contract_event_id" UUID,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "audit_exceptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "core"."decisions" (
    "id" UUID NOT NULL,
    "exception_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "outcome" "core"."DecisionOutcome" NOT NULL,
    "rejection_reason" "core"."RejectionReason",
    "comment" TEXT,
    "notification_draft" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "decisions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "core"."users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "contracts_code_key" ON "core"."contracts"("code");

-- CreateIndex
CREATE INDEX "contracts_regional_idx" ON "core"."contracts"("regional");

-- CreateIndex
CREATE INDEX "contract_snapshots_contract_id_ingested_at_idx" ON "core"."contract_snapshots"("contract_id", "ingested_at");

-- CreateIndex
CREATE INDEX "contract_events_contract_id_status_effective_from_idx" ON "core"."contract_events"("contract_id", "status", "effective_from");

-- CreateIndex
CREATE UNIQUE INDEX "lpu_prices_source_seq_id_key" ON "core"."lpu_prices"("source_seq_id");

-- CreateIndex
CREATE INDEX "lpu_prices_contract_id_item_code_valid_from_idx" ON "core"."lpu_prices"("contract_id", "item_code", "valid_from");

-- CreateIndex
CREATE UNIQUE INDEX "measurements_bulletin_id_key" ON "core"."measurements"("bulletin_id");

-- CreateIndex
CREATE INDEX "measurements_contract_id_execution_date_idx" ON "core"."measurements"("contract_id", "execution_date");

-- CreateIndex
CREATE UNIQUE INDEX "invoice_movements_idempotency_key_key" ON "core"."invoice_movements"("idempotency_key");

-- CreateIndex
CREATE INDEX "invoice_movements_contract_id_issue_date_idx" ON "core"."invoice_movements"("contract_id", "issue_date");

-- CreateIndex
CREATE INDEX "invoice_movements_doc_number_idx" ON "core"."invoice_movements"("doc_number");

-- CreateIndex
CREATE UNIQUE INDEX "legal_documents_source_attachment_id_key" ON "core"."legal_documents"("source_attachment_id");

-- CreateIndex
CREATE UNIQUE INDEX "ai_extractions_content_hash_prompt_version_model_key" ON "core"."ai_extractions"("content_hash", "prompt_version", "model");

-- CreateIndex
CREATE UNIQUE INDEX "audit_exceptions_fingerprint_key" ON "core"."audit_exceptions"("fingerprint");

-- CreateIndex
CREATE INDEX "audit_exceptions_contract_id_status_idx" ON "core"."audit_exceptions"("contract_id", "status");

-- CreateIndex
CREATE INDEX "decisions_exception_id_idx" ON "core"."decisions"("exception_id");

-- AddForeignKey
ALTER TABLE "core"."contract_snapshots" ADD CONSTRAINT "contract_snapshots_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "core"."contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core"."contract_events" ADD CONSTRAINT "contract_events_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "core"."contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core"."contract_events" ADD CONSTRAINT "contract_events_snapshot_id_fkey" FOREIGN KEY ("snapshot_id") REFERENCES "core"."contract_snapshots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core"."contract_events" ADD CONSTRAINT "contract_events_extraction_id_fkey" FOREIGN KEY ("extraction_id") REFERENCES "core"."ai_extractions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core"."contract_events" ADD CONSTRAINT "contract_events_reviewed_by_id_fkey" FOREIGN KEY ("reviewed_by_id") REFERENCES "core"."users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core"."lpu_prices" ADD CONSTRAINT "lpu_prices_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "core"."contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core"."measurements" ADD CONSTRAINT "measurements_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "core"."contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core"."invoice_movements" ADD CONSTRAINT "invoice_movements_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "core"."contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core"."invoice_movements" ADD CONSTRAINT "invoice_movements_measurement_id_fkey" FOREIGN KEY ("measurement_id") REFERENCES "core"."measurements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core"."legal_documents" ADD CONSTRAINT "legal_documents_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "core"."contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core"."ai_extractions" ADD CONSTRAINT "ai_extractions_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "core"."legal_documents"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core"."audit_exceptions" ADD CONSTRAINT "audit_exceptions_contract_id_fkey" FOREIGN KEY ("contract_id") REFERENCES "core"."contracts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core"."audit_exceptions" ADD CONSTRAINT "audit_exceptions_measurement_id_fkey" FOREIGN KEY ("measurement_id") REFERENCES "core"."measurements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core"."audit_exceptions" ADD CONSTRAINT "audit_exceptions_invoice_movement_id_fkey" FOREIGN KEY ("invoice_movement_id") REFERENCES "core"."invoice_movements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core"."audit_exceptions" ADD CONSTRAINT "audit_exceptions_contract_event_id_fkey" FOREIGN KEY ("contract_event_id") REFERENCES "core"."contract_events"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core"."decisions" ADD CONSTRAINT "decisions_exception_id_fkey" FOREIGN KEY ("exception_id") REFERENCES "core"."audit_exceptions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "core"."decisions" ADD CONSTRAINT "decisions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "core"."users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
