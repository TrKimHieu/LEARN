-- CreateEnum
CREATE TYPE "UnitStatus" AS ENUM ('PENDING', 'GENERATING', 'READY', 'FAILED');

-- AlterTable
ALTER TABLE "Lesson" ADD COLUMN     "orderInUnit" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "unitId" TEXT;

-- CreateTable
CREATE TABLE "Unit" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "documentId" TEXT,
    "orderIndex" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "guidebookMd" TEXT,
    "status" "UnitStatus" NOT NULL DEFAULT 'PENDING',
    "sourceChunkIds" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Unit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Concept" (
    "id" TEXT NOT NULL,
    "courseId" TEXT NOT NULL,
    "unitId" TEXT,
    "term" TEXT NOT NULL,
    "termKey" TEXT NOT NULL,
    "definition" TEXT NOT NULL,
    "sourceChunkId" TEXT,
    "aliases" TEXT[],
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Concept_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Unit_courseId_idx" ON "Unit"("courseId");

-- CreateIndex
CREATE UNIQUE INDEX "Unit_courseId_orderIndex_key" ON "Unit"("courseId", "orderIndex");

-- CreateIndex
CREATE INDEX "Concept_unitId_idx" ON "Concept"("unitId");

-- CreateIndex
CREATE UNIQUE INDEX "Concept_courseId_termKey_key" ON "Concept"("courseId", "termKey");

-- CreateIndex
CREATE INDEX "Lesson_unitId_idx" ON "Lesson"("unitId");

-- AddForeignKey
ALTER TABLE "Lesson" ADD CONSTRAINT "Lesson_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Unit" ADD CONSTRAINT "Unit_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Concept" ADD CONSTRAINT "Concept_courseId_fkey" FOREIGN KEY ("courseId") REFERENCES "Course"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Concept" ADD CONSTRAINT "Concept_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Backfill (spec E10): mỗi khoá có bài thì có một chương mặc định, gán mọi bài vào đó.
INSERT INTO "Unit" ("id", "courseId", "orderIndex", "title", "status", "sourceChunkIds", "createdAt", "updatedAt")
SELECT gen_random_uuid()::text, c."id", 0, 'Chương 1', 'READY', '{}', now(), now()
FROM "Course" c
WHERE EXISTS (SELECT 1 FROM "Lesson" l WHERE l."courseId" = c."id" AND l."deletedAt" IS NULL);

UPDATE "Lesson" l SET "unitId" = u."id", "orderInUnit" = l."orderIndex"
FROM "Unit" u WHERE u."courseId" = l."courseId" AND u."orderIndex" = 0 AND l."unitId" IS NULL;
