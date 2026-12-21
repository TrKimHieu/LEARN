import { openAccountDb } from '../sqlite';

let finishWrite: () => void = () => {};
const mockDb = {
  execAsync: jest.fn(async () => {}),
  runAsync: jest.fn(() => new Promise<void>((r) => (finishWrite = r))),
  getFirstAsync: jest.fn(async () => null),
  closeAsync: jest.fn(async () => {}),
};
jest.mock('expo-sqlite', () => ({ openDatabaseAsync: async () => mockDb, deleteDatabaseAsync: jest.fn() }));
jest.mock('../migrations', () => ({ migrate: async () => {} }));

it('đóng DB chỉ sau khi lệnh ghi đang chạy xong; cache ghi sau đó bị bỏ qua', async () => {
  const db = await openAccountDb('t.db');
  const write = db.kv.set('k', 'v');
  const closing = db.close();
  await new Promise((r) => setTimeout(r, 0));
  expect(mockDb.closeAsync).not.toHaveBeenCalled();
  finishWrite();
  await Promise.all([write, closing]);
  expect(mockDb.closeAsync).toHaveBeenCalledTimes(1);

  await db.kv.set('k', 'v2');
  expect(mockDb.runAsync).toHaveBeenCalledTimes(1);
});
