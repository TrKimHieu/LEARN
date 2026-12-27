-- Cộng một lần 100.000 credit cho mọi tài khoản chưa xoá tại thời điểm chạy.
-- Cùng quy tắc với moveCredits: khoá dòng số dư, ghi sổ cái, `refKey` duy nhất chặn cộng hai lần.
INSERT INTO "CreditAccount" ("userId", "updatedAt")
SELECT "id", now() AT TIME ZONE 'UTC' FROM "User" WHERE "deletedAt" IS NULL
ON CONFLICT ("userId") DO NOTHING;

WITH moved AS (
    UPDATE "CreditAccount" a
    SET "balance" = a."balance" + 100000, "updatedAt" = now() AT TIME ZONE 'UTC'
    FROM "User" u
    WHERE u."id" = a."userId" AND u."deletedAt" IS NULL
    RETURNING a."userId", a."balance"
)
INSERT INTO "CreditTransaction" ("id", "userId", "type", "amount", "balanceAfter", "refKey", "note", "createdAt")
SELECT
    -- UUID v7: lịch sử credit sắp xếp và phân trang theo id.
    overlay(overlay(gen_random_uuid()::text
        placing substr(ms, 1, 8) || '-' || substr(ms, 9, 4) from 1 for 13)
        placing '7' from 15 for 1),
    "userId", 'ADJUST', 100000, "balance", 'grant:20261227:' || "userId", 'Tặng 100.000 credit',
    now() AT TIME ZONE 'UTC'
FROM moved, (SELECT lpad(to_hex((extract(epoch FROM now()) * 1000)::bigint), 12, '0') AS ms) t;
