import { Router } from "express";
import { db } from "@workspace/db";
import { tasksTable, clientsTable, usersTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { getAuth } from "@clerk/express";

const router = Router();

router.get("/", async (req, res) => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });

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
    .where(where);

  return res.json(tasks);
});

router.post("/", async (req, res) => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });

  const { clientId, consultationId, assignedToId, title, description, priority, dueDate } = req.body;
  const [task] = await db.insert(tasksTable).values({
    clientId, consultationId, assignedToId, title, description, priority, dueDate, status: "todo",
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

export default router;
