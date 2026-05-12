import Imap from "imap-simple";
import { simpleParser } from "mailparser";
import cron from "node-cron";
import { db } from "@workspace/db";
import {
  clientsTable,
  consultationsTable,
  consultationMessagesTable,
  documentsTable,
  usersTable,
} from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { logger } from "../lib/logger";
import fs from "fs";
import path from "path";
import crypto from "crypto";

const IMAP_HOST = process.env["IMAP_HOST"];
const IMAP_USER = process.env["IMAP_USER"];
const IMAP_PASSWORD = process.env["IMAP_PASSWORD"];
const IMAP_PORT = Number(process.env["IMAP_PORT"] ?? "993");
const IMAP_TLS = process.env["IMAP_TLS"] !== "false";

export function isEmailIngestEnabled(): boolean {
  return !!(IMAP_HOST && IMAP_USER && IMAP_PASSWORD);
}

function uploadsDir(): string {
  return path.join(process.cwd(), "uploads");
}

async function saveAttachment(content: Buffer, originalName: string): Promise<{ fileUrl: string; fileName: string; fileSize: number }> {
  const ext = path.extname(originalName) || "";
  const unique = crypto.randomUUID();
  const filename = `${unique}${ext}`;
  const filePath = path.join(uploadsDir(), filename);

  await fs.promises.mkdir(uploadsDir(), { recursive: true });
  await fs.promises.writeFile(filePath, content);

  return {
    fileUrl: `/api/uploads/${filename}`,
    fileName: originalName,
    fileSize: content.length,
  };
}

async function processEmail(raw: string): Promise<void> {
  const parsed = await simpleParser(raw);
  const fromAddress = parsed.from?.value?.[0]?.address ?? "";
  const subject = parsed.subject ?? "(Без темы)";
  const textBody = parsed.text ?? parsed.html ?? "";
  const cleanBody = typeof textBody === "string"
    ? textBody.replace(/<[^>]*>/g, "").trim()
    : String(textBody).trim();

  if (!fromAddress) {
    logger.warn("Email без адреса отправителя — пропускаем");
    return;
  }

  const emailDomain = fromAddress.split("@")[1]?.toLowerCase();

  let client = await db.query.clientsTable.findFirst({
    where: eq(clientsTable.email, fromAddress.toLowerCase()),
  });

  if (!client && emailDomain) {
    client = await db.query.clientsTable.findFirst({
      where: eq(clientsTable.emailDomain, emailDomain),
    });
  }

  if (!client) {
    logger.info({ fromAddress }, "Email от неизвестного клиента — пропускаем");
    return;
  }

  const isReply = !!parsed.inReplyTo;
  let consultationId: string;

  if (isReply) {
    const openConsultation = await db.query.consultationsTable.findFirst({
      where: and(
        eq(consultationsTable.clientId, client.id),
        eq(consultationsTable.status, "open"),
      ),
    });

    if (openConsultation) {
      consultationId = openConsultation.id;
      logger.info({ consultationId, clientId: client.id }, "Добавляем ответ к открытой консультации");
    } else {
      const [newConsultation] = await db.insert(consultationsTable).values({
        clientId: client.id,
        legalArea: "other",
        title: subject.slice(0, 200),
        status: "open",
        assignedLawyerId: client.assignedLawyerId ?? null,
      }).returning();
      consultationId = newConsultation.id;
      logger.info({ consultationId, clientId: client.id }, "Создана новая консультация из email (ответ, нет открытой)");
    }
  } else {
    const [newConsultation] = await db.insert(consultationsTable).values({
      clientId: client.id,
      legalArea: "other",
      title: subject.slice(0, 200),
      status: "open",
      assignedLawyerId: client.assignedLawyerId ?? null,
    }).returning();
    consultationId = newConsultation.id;
    logger.info({ consultationId, clientId: client.id, subject }, "Создана новая консультация из email");
  }

  const senderUser = await db.query.usersTable.findFirst({
    where: eq(usersTable.email, fromAddress.toLowerCase()),
  });
  const senderUserId: string | null = senderUser?.id ?? null;
  const authorName = parsed.from?.value?.[0]?.name ?? fromAddress;

  // Сохраняем текстовое сообщение (если есть тело)
  if (cleanBody) {
    await db.insert(consultationMessagesTable).values({
      consultationId,
      authorId: senderUserId,
      authorName,
      authorRole: senderUser?.role ?? "client",
      content: cleanBody.slice(0, 10000),
      source: "email",
    });
    logger.info({ consultationId, from: fromAddress }, "Email-сообщение сохранено");
  }

  // Сохраняем вложения
  const attachments = parsed.attachments ?? [];
  for (const att of attachments) {
    const content = att.content as Buffer;
    if (!content || content.length === 0) continue;

    const originalName = att.filename ?? "attachment";
    try {
      const { fileUrl, fileName, fileSize } = await saveAttachment(content, originalName);

      await db.insert(consultationMessagesTable).values({
        consultationId,
        authorId: senderUserId,
        authorName,
        authorRole: senderUser?.role ?? "client",
        content: fileName,
        source: "email",
        fileUrl,
        fileName,
        fileSize,
      });

      await db.insert(documentsTable).values({
        clientId: client.id,
        consultationId,
        title: fileName,
        type: "incoming",
        fileUrl,
        fileName,
        fileSize,
        uploadedById: senderUserId,
      });

      logger.info({ consultationId, fileName, fileSize }, "Email-вложение сохранено");
    } catch (err) {
      logger.error({ err, originalName }, "Ошибка сохранения email-вложения");
    }
  }
}

async function pollMailbox(): Promise<void> {
  if (!isEmailIngestEnabled()) return;

  let connection: Imap.ImapSimple | null = null;
  try {
    connection = await Imap.connect({
      imap: {
        user: IMAP_USER!,
        password: IMAP_PASSWORD!,
        host: IMAP_HOST!,
        port: IMAP_PORT,
        tls: IMAP_TLS,
        tlsOptions: { rejectUnauthorized: false },
        authTimeout: 10000,
      },
    });

    await connection.openBox("INBOX");

    const messages = await connection.search(["UNSEEN"], {
      bodies: [""],
      markSeen: true,
    });

    if (messages.length === 0) {
      logger.info("Email: нет новых писем");
    } else {
      logger.info({ count: messages.length }, "Email: обрабатываем новые письма");
    }

    for (const msg of messages) {
      try {
        const rawPart = msg.parts.find((p: any) => p.which === "");
        if (!rawPart) continue;
        await processEmail(rawPart.body as string);
      } catch (err) {
        logger.error({ err }, "Ошибка обработки письма");
      }
    }
  } catch (err) {
    logger.error({ err }, "Ошибка подключения к IMAP");
  } finally {
    if (connection) {
      try { connection.end(); } catch {}
    }
  }
}

export function startEmailIngest(): void {
  if (!isEmailIngestEnabled()) {
    logger.info("Email-интеграция не настроена (нет IMAP_HOST/IMAP_USER/IMAP_PASSWORD) — пропускаем");
    return;
  }

  logger.info({ host: IMAP_HOST, user: IMAP_USER }, "Запускаем Email-интеграцию IMAP");

  pollMailbox().catch((err) => logger.error({ err }, "Первый опрос IMAP завершился ошибкой"));

  cron.schedule("*/2 * * * *", () => {
    pollMailbox().catch((err) => logger.error({ err }, "Плановый опрос IMAP завершился ошибкой"));
  });
}
