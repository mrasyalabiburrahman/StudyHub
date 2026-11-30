-- Quality upgrade: account preferences and secure Telegram linking.

-- AlterTable User
ALTER TABLE "User" ADD COLUMN "link_token_expires_at" DATETIME;
ALTER TABLE "User" ADD COLUMN "reminder_enabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "User" ADD COLUMN "timezone" TEXT NOT NULL DEFAULT 'Asia/Jakarta';

-- Satu chat Telegram hanya boleh terhubung ke satu akun.
-- Bersihkan duplikat lama (pertahankan akun terbaru) sebelum unique index dibuat.
UPDATE "User"
SET "telegram_chat_id" = NULL
WHERE "telegram_chat_id" IS NOT NULL
  AND "id" NOT IN (
    SELECT MAX("id") FROM "User" WHERE "telegram_chat_id" IS NOT NULL GROUP BY "telegram_chat_id"
  );

CREATE UNIQUE INDEX "User_telegram_chat_id_key" ON "User"("telegram_chat_id");
CREATE UNIQUE INDEX "User_bot_token_key" ON "User"("bot_token");
