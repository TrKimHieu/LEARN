-- CreateTable
CREATE TABLE "MistakeItem" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "questionId" TEXT NOT NULL,
    "firstWrongAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastWrongAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "wrongCount" INTEGER NOT NULL DEFAULT 1,
    "correctStreak" INTEGER NOT NULL DEFAULT 0,
    "resolvedAt" TIMESTAMP(3),
    "lastAnswerKey" TEXT,
    "lastRequestHash" TEXT,
    "lastResponse" JSONB,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MistakeItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LessonMastery" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "lessonId" TEXT NOT NULL,
    "halfLifeDays" DOUBLE PRECISION NOT NULL DEFAULT 2,
    "lastPracticedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LessonMastery_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MistakeItem_userId_resolvedAt_idx" ON "MistakeItem"("userId", "resolvedAt");

-- CreateIndex
CREATE UNIQUE INDEX "MistakeItem_userId_questionId_key" ON "MistakeItem"("userId", "questionId");

-- CreateIndex
CREATE UNIQUE INDEX "LessonMastery_userId_lessonId_key" ON "LessonMastery"("userId", "lessonId");

-- AddForeignKey
ALTER TABLE "MistakeItem" ADD CONSTRAINT "MistakeItem_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MistakeItem" ADD CONSTRAINT "MistakeItem_questionId_fkey" FOREIGN KEY ("questionId") REFERENCES "Question"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LessonMastery" ADD CONSTRAINT "LessonMastery_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LessonMastery" ADD CONSTRAINT "LessonMastery_lessonId_fkey" FOREIGN KEY ("lessonId") REFERENCES "Lesson"("id") ON DELETE CASCADE ON UPDATE CASCADE;

