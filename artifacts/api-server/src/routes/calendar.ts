import { Router } from "express";
import { db } from "@workspace/db";
import { calendarEventsTable, clientsTable, usersTable } from "@workspace/db";
import { eq, and, gte, lte, sql } from "drizzle-orm";
import { getAuth } from "@clerk/express";

const router = Router();

router.get("/", async (req, res) => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });

  const { assignedTo, clientId, dateFrom, dateTo } = req.query as Record<string, string>;
  const conditions = [];
  if (assignedTo) conditions.push(eq(calendarEventsTable.assignedToId, assignedTo));
  if (clientId) conditions.push(eq(calendarEventsTable.clientId, clientId));
  if (dateFrom) conditions.push(gte(calendarEventsTable.startAt, new Date(dateFrom)));
  if (dateTo) conditions.push(lte(calendarEventsTable.endAt, new Date(dateTo)));

  const where = conditions.length ? and(...conditions) : undefined;
  const events = await db.select({
    id: calendarEventsTable.id,
    title: calendarEventsTable.title,
    description: calendarEventsTable.description,
    startAt: calendarEventsTable.startAt,
    endAt: calendarEventsTable.endAt,
    clientId: calendarEventsTable.clientId,
    assignedToId: calendarEventsTable.assignedToId,
    consultationId: calendarEventsTable.consultationId,
    createdAt: calendarEventsTable.createdAt,
    clientName: clientsTable.companyName,
    assignedToName: usersTable.fullName,
  })
    .from(calendarEventsTable)
    .leftJoin(clientsTable, eq(calendarEventsTable.clientId, clientsTable.id))
    .leftJoin(usersTable, eq(calendarEventsTable.assignedToId, usersTable.id))
    .where(where);

  return res.json(events);
});

router.post("/", async (req, res) => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });

  const user = await db.query.usersTable.findFirst({ where: eq(usersTable.clerkId, clerkId) });
  const { title, description, startAt, endAt, clientId, assignedToId, consultationId } = req.body;

  const [event] = await db.insert(calendarEventsTable).values({
    title, description,
    startAt: new Date(startAt),
    endAt: new Date(endAt),
    clientId, assignedToId, consultationId,
    createdById: user?.id,
  }).returning();
  return res.status(201).json(event);
});

router.put("/:eventId", async (req, res) => {
  const { eventId } = req.params;
  const { title, description, startAt, endAt } = req.body;
  const [updated] = await db.update(calendarEventsTable)
    .set({
      title, description,
      startAt: startAt ? new Date(startAt) : undefined,
      endAt: endAt ? new Date(endAt) : undefined,
    })
    .where(eq(calendarEventsTable.id, eventId))
    .returning();
  if (!updated) return res.status(404).json({ error: "Not found" });
  return res.json(updated);
});

router.delete("/:eventId", async (req, res) => {
  const { eventId } = req.params;
  await db.delete(calendarEventsTable).where(eq(calendarEventsTable.id, eventId));
  return res.status(204).send();
});

export default router;
