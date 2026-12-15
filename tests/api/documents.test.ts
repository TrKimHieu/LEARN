import { beforeAll, describe, expect, it } from 'vitest';
import {
  addTextDoc,
  assertLocal,
  createCourse,
  http,
  registerUser,
  resetThrottle,
  sampleText,
  sha256,
  uuid,
  ZERO_UUID,
  type TestUser,
  type Json,
} from './helpers';

beforeAll(assertLocal);

async function uploadViaPresign(
  token: string,
  courseId: string,
  text: string,
  filename = 'bai-giang.txt',
) {
  const buf = Buffer.from(text);
  const up = await http('POST', `/courses/${courseId}/documents/upload-url`, {
    token,
    body: { filename, mimeType: 'text/plain', sizeBytes: buf.length, checksumSha256: sha256(buf) },
  });
  return { up, buf };
}

async function waitDoc(token: string, courseId: string, docId: string) {
  for (let i = 0; i < 80; i++) {
    const r = await http('GET', `/courses/${courseId}/documents`, { token });
    const d = r.body.documents.find((x: Json) => x.id === docId);
    if (d && ['EXTRACTED', 'FAILED'].includes(d.status)) return d;
    await new Promise((res) => setTimeout(res, 250));
  }
  throw new Error('tài liệu không xử lý xong');
}

describe('Tài liệu: nhập văn bản', () => {
  let user: TestUser;
  let courseId: string;
  beforeAll(async () => {
    user = await registerUser('doc');
    courseId = (await createCourse(user.token)).id;
  });

  it('TC-DOC-01 nhập văn bản trả 201 và trạng thái EXTRACTED', async () => {
    const d = await addTextDoc(user.token, courseId);
    const list = await http('GET', `/courses/${courseId}/documents`, { token: user.token });
    expect(list.body.documents.find((x: Json) => x.id === d.id).status).toBe('EXTRACTED');
  });
  it('TC-DOC-02 danh sách tài liệu của khóa học', async () => {
    const r = await http('GET', `/courses/${courseId}/documents`, { token: user.token });
    expect(r.status).toBe(200);
    expect(r.body.documents.length).toBeGreaterThanOrEqual(1);
    expect(r.body.documents[0]).toMatchObject({ filename: 'ghi-chu.txt', mimeType: 'text/plain' });
  });
  it('TC-DOC-03 tài liệu nhập văn bản không có tệp gốc (downloadUrl null)', async () => {
    const r = await http('GET', `/courses/${courseId}/documents`, { token: user.token });
    expect(r.body.documents[0].downloadUrl).toBeNull();
  });
  it('TC-DOC-04 nội dung trùng lặp trong cùng khóa học bị từ chối 409', async () => {
    const text = sampleText(4, 'trung-lap');
    const body = {
      filename: 'a.txt',
      sourceMimeType: 'text/plain',
      sourceSizeBytes: text.length,
      method: 'TEXT',
      pages: [{ page: null, text }],
    };
    const a = await http('POST', `/courses/${courseId}/documents/text`, {
      token: user.token,
      body,
    });
    const b = await http('POST', `/courses/${courseId}/documents/text`, {
      token: user.token,
      body,
    });
    expect(a.status).toBe(201);
    expect(b.status).toBe(409);
  });
  it('TC-DOC-05 thiếu trường bắt buộc trả 400', async () => {
    const r = await http('POST', `/courses/${courseId}/documents/text`, {
      token: user.token,
      body: { filename: 'a.txt' },
    });
    expect(r.status).toBe(400);
  });
  it('TC-DOC-06 nhập văn bản vào khóa học không tồn tại trả 404', async () => {
    const text = sampleText(3, uuid());
    const r = await http('POST', `/courses/${ZERO_UUID}/documents/text`, {
      token: user.token,
      body: {
        filename: 'a.txt',
        sourceMimeType: 'text/plain',
        sourceSizeBytes: text.length,
        method: 'TEXT',
        pages: [{ page: null, text }],
      },
    });
    expect(r.status).toBe(404);
  });
  it('TC-DOC-07 xóa tài liệu rồi không còn trong danh sách', async () => {
    const d = await addTextDoc(user.token, courseId);
    const del = await http('DELETE', `/documents/${d.id}`, { token: user.token });
    expect(del.status).toBeLessThan(300);
    const list = await http('GET', `/courses/${courseId}/documents`, { token: user.token });
    expect(list.body.documents.some((x: Json) => x.id === d.id)).toBe(false);
  });
  it('TC-DOC-08 xóa tài liệu không tồn tại trả 404', async () => {
    expect((await http('DELETE', `/documents/${ZERO_UUID}`, { token: user.token })).status).toBe(
      404,
    );
  });
});

describe('Tài liệu: tải tệp lên qua URL ký sẵn', () => {
  let user: TestUser;
  let courseId: string;
  beforeAll(async () => {
    user = await registerUser('up');
    courseId = (await createCourse(user.token)).id;
  });

  it('TC-DOC-09 xin URL tải lên trả documentId, uploadUrl và thời hạn', async () => {
    const { up } = await uploadViaPresign(user.token, courseId, sampleText(3, uuid()));
    expect(up.status).toBe(201);
    expect(up.body.documentId).toBeTruthy();
    expect(up.body.uploadUrl).toMatch(/^https?:\/\//);
    expect(up.body.expiresInSec).toBeGreaterThan(0);
  });
  it('TC-DOC-10 tải lên, xác nhận rồi worker trích xuất tới EXTRACTED', async () => {
    const { up, buf } = await uploadViaPresign(user.token, courseId, sampleText(5, uuid()));
    const put = await fetch(up.body.uploadUrl, {
      method: 'PUT',
      headers: { 'content-type': 'text/plain' },
      body: buf,
    });
    expect(put.ok).toBe(true);
    const c = await http('POST', `/documents/${up.body.documentId}/confirm`, {
      token: user.token,
      body: { sizeBytes: buf.length },
    });
    expect(c.status).toBeLessThan(300);
    expect((await waitDoc(user.token, courseId, up.body.documentId)).status).toBe('EXTRACTED');
  });
  it('TC-DOC-11 tệp đã trích xuất có đường dẫn tải về ký sẵn', async () => {
    const { up, buf } = await uploadViaPresign(user.token, courseId, sampleText(5, uuid()));
    await fetch(up.body.uploadUrl, {
      method: 'PUT',
      headers: { 'content-type': 'text/plain' },
      body: buf,
    });
    await http('POST', `/documents/${up.body.documentId}/confirm`, {
      token: user.token,
      body: { sizeBytes: buf.length },
    });
    await waitDoc(user.token, courseId, up.body.documentId);
    const r = await http('GET', `/documents/${up.body.documentId}/download`, { token: user.token });
    expect(r.status).toBe(200);
    expect(JSON.stringify(r.body)).toMatch(/https?:\/\//);
  });
  it('TC-DOC-12 loại tệp không được hỗ trợ bị từ chối', async () => {
    const buf = Buffer.from('MZ-giả-lập');
    const r = await http('POST', `/courses/${courseId}/documents/upload-url`, {
      token: user.token,
      body: {
        filename: 'chay.exe',
        mimeType: 'application/x-msdownload',
        sizeBytes: buf.length,
        checksumSha256: sha256(buf),
      },
    });
    expect([400, 415, 422]).toContain(r.status);
  });
  it('TC-DOC-13 tệp lớn hơn 25 MB bị từ chối trước khi tải', async () => {
    const r = await http('POST', `/courses/${courseId}/documents/upload-url`, {
      token: user.token,
      body: {
        filename: 'lon.pdf',
        mimeType: 'application/pdf',
        sizeBytes: 26_214_401,
        checksumSha256: sha256('x'),
      },
    });
    expect(r.status).toBe(400);
  });
  it('TC-DOC-14 checksum sai độ dài trả 400', async () => {
    const r = await http('POST', `/courses/${courseId}/documents/upload-url`, {
      token: user.token,
      body: { filename: 'a.txt', mimeType: 'text/plain', sizeBytes: 10, checksumSha256: 'abc' },
    });
    expect(r.status).toBe(400);
  });
  it('TC-DOC-15 xác nhận tài liệu không tồn tại trả 404', async () => {
    resetThrottle();
    const r = await http('POST', `/documents/${ZERO_UUID}/confirm`, {
      token: user.token,
      body: { sizeBytes: 10 },
    });
    expect(r.status).toBe(404);
  });
  it('TC-DOC-16 gói FREE tối đa 5 tài liệu mỗi tháng, tài liệu thứ 6 bị từ chối', async () => {
    const u = await registerUser('docq');
    const c = await createCourse(u.token);
    for (let i = 0; i < 5; i++) await addTextDoc(u.token, c.id);
    const text = sampleText(3, uuid());
    const r = await http('POST', `/courses/${c.id}/documents/text`, {
      token: u.token,
      body: {
        filename: 'sau.txt',
        sourceMimeType: 'text/plain',
        sourceSizeBytes: text.length,
        method: 'TEXT',
        pages: [{ page: null, text }],
      },
    });
    expect(r.status).toBe(402);
    expect(r.body.code).toBe('QUOTA_EXCEEDED');
  });
});
