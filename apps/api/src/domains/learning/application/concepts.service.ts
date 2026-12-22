import { Injectable } from '@nestjs/common';
import { newId } from '@learn/db';
import type { ConceptDeckResult, ConceptList } from '@learn/contracts';
import { ApiError } from '../../../core/exceptions/errors';
import { PrismaService } from '../../../infra/services';
import { CourseRepository } from '../../courses/infrastructure/repositories/course.repository';

const DECK_TITLE_MAX = 100;

/** Thuật ngữ của khoá và bộ thẻ thuật ngữ (spec §4 1.3, 3.3). Không gọi AI nên không tốn credit. */
@Injectable()
export class ConceptsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly courses: CourseRepository,
  ) {}

  async list(userId: string, courseId: string): Promise<ConceptList> {
    await this.readable(userId, courseId);
    const rows = await this.prisma.client.concept.findMany({
      where: { courseId },
      include: { unit: { select: { title: true, orderIndex: true } } },
      orderBy: { term: 'asc' },
    });
    rows.sort((a, b) => (a.unit?.orderIndex ?? Infinity) - (b.unit?.orderIndex ?? Infinity) || 0);
    return {
      concepts: rows.map((c) => ({
        id: c.id,
        term: c.term,
        definition: c.definition,
        aliases: c.aliases,
        unitId: c.unitId,
        unitTitle: c.unit?.title ?? null,
      })),
    };
  }

  /** Tạo bộ thẻ "Thuật ngữ", hoặc bổ sung thuật ngữ còn thiếu vào bộ đã có. */
  async makeDeck(userId: string, courseId: string): Promise<ConceptDeckResult> {
    const course = await this.readable(userId, courseId);
    const { concepts } = await this.list(userId, courseId);
    if (concepts.length === 0) throw ApiError.conflict('Khoá này chưa có thuật ngữ.');
    // shortcut: nhận ra bộ thẻ theo tên, đổi tên bộ thì lần sau tạo bộ mới; thêm cột nguồn khi cần.
    const title = `Thuật ngữ · ${course.title}`.slice(0, DECK_TITLE_MAX);
    return this.prisma.client.$transaction(async (tx) => {
      // Bấm hai lần song song: lượt sau chờ rồi thấy bộ của lượt trước.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`deck:${userId}:${courseId}`}))`;
      const deck =
        (await tx.deck.findFirst({ where: { userId, courseId, title, deletedAt: null } })) ??
        (await tx.deck.create({ data: { id: newId(), userId, courseId, title } }));
      const have = new Set(
        (await tx.flashcard.findMany({ where: { deckId: deck.id }, select: { front: true } })).map(
          (c) => c.front,
        ),
      );
      const now = new Date();
      const { count } = await tx.flashcard.createMany({
        data: concepts
          .filter((c) => !have.has(c.term))
          .map((c) => ({
            id: newId(),
            deckId: deck.id,
            userId,
            front: c.term,
            back: c.definition,
            dueAt: now,
          })),
      });
      return { deckId: deck.id, added: count };
    });
  }

  private async readable(userId: string, courseId: string) {
    const course = await this.courses.findReadable(courseId, userId);
    if (!course) throw ApiError.notFound('Không tìm thấy khóa học.');
    return course;
  }
}
