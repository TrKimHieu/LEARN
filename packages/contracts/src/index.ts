/**
 * @learn/contracts — Zod schemas dùng chung giữa apps/api, apps/worker, apps/web.
 * Một schema duy nhất: validate request ở API, suy ra kiểu ở frontend, validate output LLM ở worker.
 */
export * from './common';
export * from './auth';
export * from './course';
export * from './document';
export * from './document-types';
export * from './lesson';
export * from './path';
export * from './exercise';
export * from './grading';
export * from './progress';
export * from './credits';
export * from './ai';
export * from './admin';
export * from './meta';
export * from './version';
export * from './review';
export * from './mistakes';
export * from './glossary';
export * from './study';
export * from './game';
export * from './prefs';
export * from './flashcard';
export * from './feedback';
export * from './friends';
export * from './sm2';
export * from './sharing';
export * from './notification';
export * from './moderation';
