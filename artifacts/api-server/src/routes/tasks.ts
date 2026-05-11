import { Router } from "express";
import { db } from "@workspace/db";
import { tasksTable, taskCommentsTable, clientsTable, usersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { requireAuth } from "../middlewares/authMiddleware";

const router = Router();
router.use(requireAuth);

router.get("/", async (req, res) => {
  const { assignedTo, clientId, status, priority } = req.query as Record<string, string>;
  const conditions = [];
  if (assignedTo) conditions.push(eq(tasksTable.assignedToId, assignedTo));
  if (clientId) conditions.push(eq(tasksTable.clientId, clientId));
  if (status) conditions.push(eq(tasksTable.status, status as any));
  if (priority) conditions.push(eq(tasksTable.priority, priority as any));

  const where = conditions.length ? and(...conditions) : undefined;
  const tasks = await db.select({
    id: tasksTable.id,
    clientId: tasksTable.clientId,
    consultationId: tasksTable.consultationId,
    assignedToId: tasksTable.assignedToId,
    createdById: tasksTable.createdById,
    title: tasksTable.title,
    description: tasksTable.description,
    status: tasksTable.status,
    priority: tasksTable.priority,
    dueDate: tasksTable.dueDate,
    createdAt: tasksTable.createdAt,
    clientName: clientsTable.companyName,
    assignedToName: usersTable.fullName,
  })
    .from(tasksTable)
    .leftJoin(clientsTable, eq(tasksTable.clientId, clientsTable.id))
    .leftJoin(usersTable, eq(tasksTable.assignedToId, usersTable.id))
    .where(where)
    .orderBy(tasksTable.createdAt);

  return res.json({ items: tasks, total: tasks.length });
});

router.post("/", async (req, res) => {
  const userId = req.session.userId;
  const { clientId, consultationId, title, description, priority, dueDate } = req.body;
  const assignedToId = req.body.assignedToId || req.body.assignedTo || null;
  const resolvedClientId = (!clientId || clientId === "none") ? null : clientId;
  const [task] = await db.insert(tasksTable).values({
    clientId: resolvedClientId,
    consultationId: consultationId || null,
    assignedToId,
    createdById: userId || null,
    title,
    description: description || null,
    priority: priority || "medium",
    dueDate: dueDate || null,
    status: "todo",
  }).returning();
  return res.status(201).json(task);
});

router.put("/:taskId", async (req, res) => {
  const { taskId } = req.params;
  const { title, description, status, priority, assignedToId, dueDate } = req.body;
  const [updated] = await db.update(tasksTable)
    .set({ title, description, status, priority, assignedToId, dueDate })
    .where(eq(tasksTable.id, taskId))
    .returning();
  if (!updated) return res.status(404).json({ error: "Not found" });
  return res.json(updated);
});

router.delete("/:taskId", async (req, res) => {
  const { taskId } = req.params;
  await db.delete(tasksTable).where(eq(tasksTable.id, taskId));
  return res.status(204).send();
});

router.post("/:taskId/submit", async (req, res) => {
  const { taskId } = req.params;
  const [updated] = await db.update(tasksTable).set({ status: "review" }).where(eq(tasksTable.id, taskId)).returning();
  if (!updated) return res.status(404).json({ error: "Not found" });
  return res.json(updated);
});

router.post("/:taskId/approve", async (req, res) => {
  const { taskId } = req.params;
  const [updated] = await db.update(tasksTable).set({ status: "done" }).where(eq(tasksTable.id, taskId)).returning();
  if (!updated) return res.status(404).json({ error: "Not found" });
  return res.json(updated);
});

router.post("/:taskId/revision", async (req, res) => {
  const { taskId } = req.params;
  const [updated] = await db.update(tasksTable).set({ status: "revision" }).where(eq(tasksTable.id, taskId)).returning();
  if (!updated) return res.status(404).json({ error: "Not found" });
  return res.json(updated);
});

router.get("/:taskId/comments", async (req, res) => {
  const { taskId } = req.params;
  const comments = await db.select({
    id: taskCommentsTable.id,
    taskId: taskCommentsTable.taskId,
    authorId: taskCommentsTable.authorId,
    content: taskCommentsTable.content,
    fileUrl: taskCommentsTable.fileUrl,
    fileName: taskCommentsTable.fileName,
    fileSize: taskCommentsTable.fileSize,
    createdAt: taskCommentsTable.createdAt,
    authorName: usersTable.fullName,
  })
    .from(taskCommentsTable)
    .leftJoin(usersTable, eq(taskCommentsTable.authorId, usersTable.id))
    .where(eq(taskCommentsTable.taskId, taskId))
    .orderBy(taskCommentsTable.createdAt);
  return res.json(comments);
});

router.post("/:taskId/comments", async (req, res) => {
  const { taskId } = req.params;
  const userId = req.session.userId!;
  const { content, fileUrl, fileName, fileSize } = req.body;
  if (!content?.trim() && !fileUrl) return res.status(400).json({ error: "content or file required" });

  const [comment] = await db.insert(taskCommentsTable).values({
    taskId,
    authorId: userId,
    content: content?.trim() || null,
    fileUrl: fileUrl || null,
    fileName: fileName || null,
    fileSize: fileSize ? Number(fileSize) : null,
  }).returning();

  const [user] = await db.select({ fullName: usersTable.fullName }).from(usersTable).where(eq(usersTable.id, userId));
  return res.status(201).json({ ...comment, authorName: user?.fullName });
});

export default router;
