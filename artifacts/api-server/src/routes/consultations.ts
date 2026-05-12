import { Router } from "express";
import path from "path";
import { db } from "@workspace/db";
import {
  consultationsTable, consultationMessagesTable, topicsTable,
  clientsTable, usersTable, documentsTable, tasksTable, billingEntriesTable, contractsTable,
} from "@workspace/db";
import { eq, and, ilike, count, sql, gte, lte } from "drizzle-orm";
import { requireAuth } from "../middlewares/authMiddleware";
import { sendConsultationTakenEmail, sendLawyerMessageEmail } from "../lib/email";

const router = Router();

router.use(requireAuth);

function currentMonth() {
  return new Date().toISOString().substring(0, 7);
}

function formatDateRu(d: Date) {
  return d.toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" });
}

async function enrichConsultation(row: any) {
  const [msgCount] = await db.select({ count: count() }).from(consultationMessagesTable)
    .where(eq(consultationMessagesTable.consultationId, row.id));
  const [docCount] = await db.select({ count: count() }).from(documentsTable)
    .where(eq(documentsTable.consultationId, row.id));
  return {
    ...row,
    hoursSpent: Number(row.hoursSpent),
    messagesCount: Number(msgCount?.count ?? 0),
    documentsCount: Number(docCount?.count ?? 0),
  };
}

router.get("/", async (req, res) => {
  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 50;
  const offset = (page - 1) * limit;
  const { clientId, legalArea, topicId, assignedTo, status, search, dateFrom, dateTo } = req.query as Record<string, string>;

  const conditions = [];
  if (clientId) conditions.push(eq(consultationsTable.clientId, clientId));
  if (legalArea) conditions.push(eq(consultationsTable.legalArea, legalArea as any));
  if (topicId) conditions.push(eq(consultationsTable.topicId, topicId));
  if (assignedTo) conditions.push(eq(consultationsTable.assignedLawyerId, assignedTo));
  if (status) conditions.push(eq(consultationsTable.status, status as any));
  if (search) conditions.push(ilike(consultationsTable.title, `%${search}%`));
  if (dateFrom) conditions.push(gte(consultationsTable.createdAt, new Date(dateFrom)));
  if (dateTo) { const d = new Date(dateTo); d.setHours(23,59,59,999); conditions.push(lte(consultationsTable.createdAt, d)); }

  const where = conditions.length ? and(...conditions) : undefined;

  const [rows, totalResult] = await Promise.all([
    db.select({
      id: consultationsTable.id,
      clientId: consultationsTable.clientId,
      legalArea: consultationsTable.legalArea,
      topicId: consultationsTable.topicId,
      title: consultationsTable.title,
      status: consultationsTable.status,
      assignedLawyerId: consultationsTable.assignedLawyerId,
      hoursSpent: consultationsTable.hoursSpent,
      dueDate: consultationsTable.dueDate,
      createdAt: consultationsTable.createdAt,
      updatedAt: consultationsTable.updatedAt,
      clientName: clientsTable.companyName,
      clientEmail: clientsTable.email,
      topicName: topicsTable.name,
      assignedLawyerName: usersTable.fullName,
    })
      .from(consultationsTable)
      .leftJoin(clientsTable, eq(consultationsTable.clientId, clientsTable.id))
      .leftJoin(topicsTable, eq(consultationsTable.topicId, topicsTable.id))
      .leftJoin(usersTable, eq(consultationsTable.assignedLawyerId, usersTable.id))
      .where(where)
      .orderBy(sql`${consultationsTable.updatedAt} DESC`)
      .limit(limit)
      .offset(offset),
    db.select({ count: count() }).from(consultationsTable).where(where),
  ]);

  const items = await Promise.all(rows.map(enrichConsultation));
  return res.json({ items, total: Number(totalResult[0]?.count ?? 0), page, limit });
});

router.post("/", async (req, res) => {
  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, req.session.userId!) });

  let { clientId, legalArea, topicId, title, assignedLawyerId, initialMessage } = req.body;

  if (!clientId && user?.role === "client") {
    const client = await db.query.clientsTable.findFirst({ where: (t, { eq }) => eq(t.userId, req.session.userId!) });
    if (client) clientId = client.id;
  }

  const [consultation] = await db.insert(consultationsTable).values({
    clientId, legalArea, topicId: topicId || null, title, assignedLawyerId: assignedLawyerId || null, status: "open",
  }).returning();

  if (initialMessage && user) {
    await db.insert(consultationMessagesTable).values({
      consultationId: consultation.id,
      authorId: user.id,
      authorName: user.fullName,
      authorRole: user.role,
      content: initialMessage,
      source: "web",
    });
  }

  return res.status(201).json({ ...consultation, messagesCount: initialMessage ? 1 : 0, documentsCount: 0 });
});

router.get("/:consultationId", async (req, res) => {
  const { consultationId } = req.params;
  const [row] = await db.select({
    id: consultationsTable.id,
    clientId: consultationsTable.clientId,
    legalArea: consultationsTable.legalArea,
    topicId: consultationsTable.topicId,
    title: consultationsTable.title,
    status: consultationsTable.status,
    assignedLawyerId: consultationsTable.assignedLawyerId,
    hoursSpent: consultationsTable.hoursSpent,
    dueDate: consultationsTable.dueDate,
    createdAt: consultationsTable.createdAt,
    updatedAt: consultationsTable.updatedAt,
    clientName: clientsTable.companyName,
    clientEmail: clientsTable.email,
    topicName: topicsTable.name,
    assignedLawyerName: usersTable.fullName,
  })
    .from(consultationsTable)
    .leftJoin(clientsTable, eq(consultationsTable.clientId, clientsTable.id))
    .leftJoin(topicsTable, eq(consultationsTable.topicId, topicsTable.id))
    .leftJoin(usersTable, eq(consultationsTable.assignedLawyerId, usersTable.id))
    .where(eq(consultationsTable.id, consultationId));

  if (!row) return res.status(404).json({ error: "Not found" });
  return res.json(await enrichConsultation(row));
});

router.put("/:consultationId", async (req, res) => {
  const { consultationId } = req.params;
  const { title, status, assignedLawyerId, hoursSpent, topicId, dueDate } = req.body;
  const [updated] = await db.update(consultationsTable)
    .set({
      title,
      status,
      assignedLawyerId,
      hoursSpent: hoursSpent != null ? String(hoursSpent) : undefined,
      topicId,
      dueDate: dueDate ? new Date(dueDate) : undefined,
      updatedAt: new Date(),
    })
    .where(eq(consultationsTable.id, consultationId))
    .returning();
  if (!updated) return res.status(404).json({ error: "Not found" });
  return res.json({ ...updated, hoursSpent: Number(updated.hoursSpent) });
});

router.post("/:consultationId/take-to-work", async (req, res) => {
  const { consultationId } = req.params;
  const { dueDate } = req.body as { dueDate?: string };

  const lawyer = await db.query.usersTable.findFirst({ where: eq(usersTable.id, req.session.userId!) });
  if (!lawyer) return res.status(403).json({ error: "Forbidden" });

  const [consultation] = await db.select({
    id: consultationsTable.id,
    title: consultationsTable.title,
    clientId: consultationsTable.clientId,
    status: consultationsTable.status,
    clientEmail: clientsTable.email,
    clientName: clientsTable.companyName,
  })
    .from(consultationsTable)
    .leftJoin(clientsTable, eq(consultationsTable.clientId, clientsTable.id))
    .where(eq(consultationsTable.id, consultationId));

  if (!consultation) return res.status(404).json({ error: "Not found" });

  const dueDateObj = dueDate ? new Date(dueDate) : null;
  const dueDateStr = dueDateObj ? formatDateRu(dueDateObj) : "не указан";

  const [updated] = await db.update(consultationsTable)
    .set({
      status: "in_progress",
      assignedLawyerId: lawyer.id,
      dueDate: dueDateObj,
      updatedAt: new Date(),
    })
    .where(eq(consultationsTable.id, consultationId))
    .returning();

  const systemMsg = `Вопрос принят в работу юристом ${lawyer.fullName}. Срок ответа до ${dueDateStr}.`;
  await db.insert(consultationMessagesTable).values({
    consultationId,
    authorId: lawyer.id,
    authorName: "Система",
    authorRole: "lawyer",
    content: systemMsg,
    source: "system",
  });

  await db.insert(tasksTable).values({
    clientId: consultation.clientId,
    consultationId,
    assignedToId: lawyer.id,
    title: `Консультация: ${consultation.title}`,
    description: `Срок ответа до ${dueDateStr}`,
    status: "in_progress",
    priority: "medium",
    dueDate: dueDate ? dueDate.substring(0, 10) : undefined,
  });

  if (consultation.clientEmail) {
    sendConsultationTakenEmail(
      consultation.clientEmail,
      lawyer.fullName,
      dueDateStr,
      consultation.title,
    ).catch(() => {});
  }

  return res.json({ ...updated, hoursSpent: Number(updated.hoursSpent) });
});

router.post("/:consultationId/assign", async (req, res) => {
  const { consultationId } = req.params;
  const { lawyerId, dueDate } = req.body as { lawyerId: string; dueDate?: string };

  if (!lawyerId) return res.status(400).json({ error: "lawyerId required" });

  const lawyer = await db.query.usersTable.findFirst({ where: eq(usersTable.id, lawyerId) });
  if (!lawyer) return res.status(404).json({ error: "Lawyer not found" });

  const manager = await db.query.usersTable.findFirst({ where: eq(usersTable.id, req.session.userId!) });

  const dueDateObj = dueDate ? new Date(dueDate) : null;
  const dueDateStr = dueDateObj ? formatDateRu(dueDateObj) : null;

  const [updated] = await db.update(consultationsTable)
    .set({
      assignedLawyerId: lawyerId,
      dueDate: dueDateObj,
      updatedAt: new Date(),
    })
    .where(eq(consultationsTable.id, consultationId))
    .returning();

  if (!updated) return res.status(404).json({ error: "Not found" });

  const systemMsg = `Руководитель ${manager?.fullName ?? "менеджер"} назначил консультацию юристу ${lawyer.fullName}.${dueDateStr ? ` Срок: ${dueDateStr}.` : ""}`;
  await db.insert(consultationMessagesTable).values({
    consultationId,
    authorId: req.session.userId!,
    authorName: "Система",
    authorRole: "manager",
    content: systemMsg,
    source: "system",
  });

  return res.json({ ...updated, hoursSpent: Number(updated.hoursSpent) });
});

router.get("/:consultationId/messages", async (req, res) => {
  const { consultationId } = req.params;
  const messages = await db.select().from(consultationMessagesTable)
    .where(eq(consultationMessagesTable.consultationId, consultationId))
    .orderBy(consultationMessagesTable.createdAt);
  return res.json(messages);
});

router.post("/:consultationId/messages", async (req, res) => {
  const { consultationId } = req.params;

  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, req.session.userId!) });
  if (!user) return res.status(403).json({ error: "User not found" });

  const [consultation] = await db.select({
    id: consultationsTable.id,
    title: consultationsTable.title,
    status: consultationsTable.status,
    clientEmail: clientsTable.email,
  })
    .from(consultationsTable)
    .leftJoin(clientsTable, eq(consultationsTable.clientId, clientsTable.id))
    .where(eq(consultationsTable.id, consultationId));

  if (!consultation) return res.status(404).json({ error: "Not found" });

  const { content, fileUrl, fileName, fileSize } = req.body;

  const msgContent = content?.trim() || (fileName ? fileName : "");
  if (!msgContent && !fileUrl) return res.status(400).json({ error: "content or file required" });

  const [msg] = await db.insert(consultationMessagesTable).values({
    consultationId,
    authorId: user.id,
    authorName: user.fullName,
    authorRole: user.role,
    content: msgContent,
    source: "web",
    fileUrl: fileUrl || null,
    fileName: fileName || null,
    fileSize: fileSize ? Number(fileSize) : null,
  }).returning();

  // Если прикреплён файл — сохраняем в раздел документов клиента
  if (fileUrl && fileName) {
    const [cons] = await db.select({ clientId: consultationsTable.clientId })
      .from(consultationsTable).where(eq(consultationsTable.id, consultationId));
    if (cons) {
      const docType = (user.role === "client") ? "incoming" : "outgoing";
      await db.insert(documentsTable).values({
        clientId: cons.clientId,
        consultationId,
        title: fileName,
        type: docType,
        fileUrl,
        fileName,
        fileSize: fileSize ? Number(fileSize) : null,
        uploadedById: user.id,
      });
    }
  }

  const updates: any = { updatedAt: new Date() };
  if (user.role === "client" && consultation.status === "closed") {
    updates.status = "resumed";
  }
  await db.update(consultationsTable).set(updates).where(eq(consultationsTable.id, consultationId));

  // Если юрист/руководитель пишет — отправляем письмо клиенту
  if ((user.role === "lawyer" || user.role === "manager") && consultation.clientEmail) {
    let emailAttachment: { filePath: string; fileName: string } | undefined;
    if (fileUrl && fileName) {
      const filename = fileUrl.replace(/^\/api\/uploads\//, "");
      emailAttachment = {
        filePath: path.join(process.cwd(), "uploads", filename),
        fileName,
      };
    }
    sendLawyerMessageEmail(
      consultation.clientEmail,
      user.fullName,
      consultation.title,
      content || "",
      emailAttachment,
    ).catch(() => {});
  }

  return res.status(201).json({ ...msg, statusChanged: updates.status ?? null });
});

router.post("/:consultationId/resume", async (req, res) => {
  const { consultationId } = req.params;
  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, req.session.userId!) });
  if (!user) return res.status(403).json({ error: "Forbidden" });
  if (user.role !== "client") return res.status(403).json({ error: "Only clients can resume consultations" });

  const [cons] = await db.select({
    id: consultationsTable.id,
    status: consultationsTable.status,
    clientId: consultationsTable.clientId,
  }).from(consultationsTable).where(eq(consultationsTable.id, consultationId));

  if (!cons) return res.status(404).json({ error: "Not found" });
  if (!["closed", "cancelled"].includes(cons.status)) return res.json({ ok: true });

  await db.update(consultationsTable)
    .set({ status: "resumed", updatedAt: new Date() })
    .where(eq(consultationsTable.id, consultationId));

  await db.insert(consultationMessagesTable).values({
    consultationId,
    authorId: user.id,
    authorName: "Система",
    authorRole: user.role,
    content: "Клиент возобновил консультацию",
    source: "system" as any,
  });

  return res.json({ ok: true });
});

router.post("/:consultationId/cancel", async (req, res) => {
  const { consultationId } = req.params;
  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.id, req.session.userId!) });
  if (!user) return res.status(403).json({ error: "Forbidden" });

  const [cons] = await db.select({
    id: consultationsTable.id,
    status: consultationsTable.status,
    clientId: consultationsTable.clientId,
    title: consultationsTable.title,
  }).from(consultationsTable).where(eq(consultationsTable.id, consultationId));

  if (!cons) return res.status(404).json({ error: "Not found" });
  if (cons.status === "cancelled") return res.json({ ok: true });

  await db.update(consultationsTable)
    .set({ status: "cancelled", updatedAt: new Date() })
    .where(eq(consultationsTable.id, consultationId));

  await db.insert(consultationMessagesTable).values({
    consultationId,
    authorId: user.id,
    authorName: "Система",
    authorRole: user.role,
    content: `Консультация отменена клиентом`,
    source: "system" as any,
  });

  return res.json({ ok: true });
});

router.post("/:consultationId/billing", async (req, res) => {
  const { consultationId } = req.params;
  const { description, hours, minutes, notBillable } = req.body as {
    description?: string;
    hours?: number;
    minutes?: number;
    notBillable?: boolean;
  };

  const [consultation] = await db.select({
    clientId: consultationsTable.clientId,
  }).from(consultationsTable).where(eq(consultationsTable.id, consultationId));

  if (!consultation) return res.status(404).json({ error: "Not found" });

  // Закрываем консультацию в любом случае (биллинг или без)
  await db.update(consultationsTable)
    .set({ status: "closed", updatedAt: new Date() })
    .where(eq(consultationsTable.id, consultationId));

  if (notBillable) {
    return res.json({ ok: true, billed: false, closed: true });
  }

  const totalHours = (Number(hours ?? 0) + Number(minutes ?? 0) / 60);

  const [contract] = await db.select({
    hourlyRate: contractsTable.hourlyRate,
    subscriptionHours: contractsTable.subscriptionHours,
    subscriptionAmount: contractsTable.subscriptionAmount,
  })
    .from(contractsTable)
    .where(and(eq(contractsTable.clientId, consultation.clientId), eq(contractsTable.isActive, true)))
    .limit(1);

  let amount: number;

  if (contract?.subscriptionHours && contract?.subscriptionAmount) {
    // Subscription = fixed monthly flat fee covering up to subscriptionHours hours.
    // The flat fee is charged ONCE on the first billing entry of the month.
    // Subsequent entries within the subscription window cost 0.
    // Hours exceeding the subscription window are charged at hourlyRate.
    const thisMonth = currentMonth();
    const [monthUsed] = await db.select({
      usedHours: sql<string>`COALESCE(SUM(${billingEntriesTable.hours}::numeric), 0)`,
      usedAmount: sql<string>`COALESCE(SUM(${billingEntriesTable.amount}::numeric), 0)`,
    }).from(billingEntriesTable)
      .where(and(
        eq(billingEntriesTable.clientId, consultation.clientId),
        eq(billingEntriesTable.month, thisMonth),
      ));

    const usedHours = Number(monthUsed?.usedHours ?? 0);
    const subHours = Number(contract.subscriptionHours);
    const subAmount = Number(contract.subscriptionAmount);
    const hourlyRate = Number(contract.hourlyRate);
    const isFirstEntryThisMonth = usedHours === 0;

    if (usedHours >= subHours) {
      // All subscription hours already used — charge everything at hourly rate
      amount = totalHours * hourlyRate;
    } else if (usedHours + totalHours <= subHours) {
      // Entirely within subscription window
      // Flat fee already charged on first entry → subsequent entries = 0
      amount = isFirstEntryThisMonth ? subAmount : 0;
    } else {
      // Straddles the subscription boundary
      const overageHours = (usedHours + totalHours) - subHours;
      const overageCost = overageHours * hourlyRate;
      // Flat fee on first entry, then only overage; if not first — only overage
      amount = isFirstEntryThisMonth ? subAmount + overageCost : overageCost;
    }
  } else {
    const rate = Number(contract?.hourlyRate ?? 0);
    amount = totalHours * rate;
  }
  const today = new Date();

  await db.insert(billingEntriesTable).values({
    clientId: consultation.clientId,
    consultationId,
    lawyerId: req.session.userId!,
    description: description || "Консультация",
    hours: String(totalHours.toFixed(2)),
    amount: String(amount.toFixed(2)),
    date: today.toISOString().substring(0, 10),
    month: currentMonth(),
  });

  return res.json({ ok: true, billed: true, closed: true, hours: totalHours, amount });
});

export default router;
