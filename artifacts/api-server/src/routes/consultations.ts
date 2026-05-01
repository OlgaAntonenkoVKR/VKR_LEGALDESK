import { Router } from "express";
import { db } from "@workspace/db";
import {
  consultationsTable, consultationMessagesTable, topicsTable,
  clientsTable, usersTable, documentsTable,
} from "@workspace/db";
import { eq, and, ilike, count, sql } from "drizzle-orm";
import { getAuth } from "@clerk/express";

const router = Router();

router.get("/", async (req, res) => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });

  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const offset = (page - 1) * limit;
  const { clientId, legalArea, topicId, assignedTo, status, search } = req.query as Record<string, string>;

  const conditions = [];
  if (clientId) conditions.push(eq(consultationsTable.clientId, clientId));
  if (legalArea) conditions.push(eq(consultationsTable.legalArea, legalArea as any));
  if (topicId) conditions.push(eq(consultationsTable.topicId, topicId));
  if (assignedTo) conditions.push(eq(consultationsTable.assignedLawyerId, assignedTo));
  if (status) conditions.push(eq(consultationsTable.status, status as any));
  if (search) conditions.push(ilike(consultationsTable.title, `%${search}%`));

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
      createdAt: consultationsTable.createdAt,
      updatedAt: consultationsTable.updatedAt,
      clientName: clientsTable.companyName,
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

  const items = await Promise.all(rows.map(async (row) => {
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
  }));

  return res.json({ items, total: Number(totalResult[0]?.count ?? 0), page, limit });
});

router.post("/", async (req, res) => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });

  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.clerkId, clerkId) });

  const { clientId, legalArea, topicId, title, assignedLawyerId, initialMessage } = req.body;
  const [consultation] = await db.insert(consultationsTable).values({
    clientId, legalArea, topicId, title, assignedLawyerId, status: "open",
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
    createdAt: consultationsTable.createdAt,
    updatedAt: consultationsTable.updatedAt,
    clientName: clientsTable.companyName,
    topicName: topicsTable.name,
    assignedLawyerName: usersTable.fullName,
  })
    .from(consultationsTable)
    .leftJoin(clientsTable, eq(consultationsTable.clientId, clientsTable.id))
    .leftJoin(topicsTable, eq(consultationsTable.topicId, topicsTable.id))
    .leftJoin(usersTable, eq(consultationsTable.assignedLawyerId, usersTable.id))
    .where(eq(consultationsTable.id, consultationId));

  if (!row) return res.status(404).json({ error: "Not found" });

  const [msgCount] = await db.select({ count: count() }).from(consultationMessagesTable)
    .where(eq(consultationMessagesTable.consultationId, consultationId));
  const [docCount] = await db.select({ count: count() }).from(documentsTable)
    .where(eq(documentsTable.consultationId, consultationId));

  return res.json({
    ...row,
    hoursSpent: Number(row.hoursSpent),
    messagesCount: Number(msgCount?.count ?? 0),
    documentsCount: Number(docCount?.count ?? 0),
  });
});

router.put("/:consultationId", async (req, res) => {
  const { consultationId } = req.params;
  const { title, status, assignedLawyerId, hoursSpent, topicId } = req.body;
  const [updated] = await db.update(consultationsTable)
    .set({ title, status, assignedLawyerId, hoursSpent: hoursSpent != null ? String(hoursSpent) : undefined, topicId, updatedAt: new Date() })
    .where(eq(consultationsTable.id, consultationId))
    .returning();
  if (!updated) return res.status(404).json({ error: "Not found" });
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
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });

  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.clerkId, clerkId) });
  if (!user) return res.status(403).json({ error: "User not found" });

  const { content } = req.body;
  const [msg] = await db.insert(consultationMessagesTable).values({
    consultationId,
    authorId: user.id,
    authorName: user.fullName,
    authorRole: user.role,
    content,
    source: "web",
  }).returning();

  await db.update(consultationsTable)
    .set({ updatedAt: new Date() })
    .where(eq(consultationsTable.id, consultationId));

  return res.status(201).json(msg);
});

export default router;
