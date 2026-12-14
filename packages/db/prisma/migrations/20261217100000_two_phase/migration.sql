-- AlterEnum
ALTER TYPE "AIJobType" ADD VALUE 'GENERATE_UNIT';

-- AlterEnum
ALTER TYPE "UsageMetric" ADD VALUE 'UNITS_GENERATED';

-- AlterTable
ALTER TABLE "AIJob" ADD COLUMN     "unitId" TEXT;

-- AlterTable
ALTER TABLE "Unit" ADD COLUMN     "plan" JSONB;

-- AddForeignKey
ALTER TABLE "AIJob" ADD CONSTRAINT "AIJob_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Hạn mức sinh chương theo ngày cho các gói đã có (spec §4 6.5).
UPDATE "Plan" SET "limits" = "limits" || jsonb_build_object('UNITS_GENERATED', jsonb_build_object('limit', 10, 'window', 'day')) WHERE "code" = 'FREE';
UPDATE "Plan" SET "limits" = "limits" || jsonb_build_object('UNITS_GENERATED', jsonb_build_object('limit', 100, 'window', 'day')) WHERE "code" = 'PRO';
UPDATE "Plan" SET "limits" = "limits" || jsonb_build_object('UNITS_GENERATED', jsonb_build_object('limit', 300, 'window', 'day')) WHERE "code" = 'TEAM';
