import { Router } from "express";
import { db } from "@workspace/db";
import {
  clientsTable, usersTable, contractsTable, consultationsTable,
  tasksTable, billingEntriesTable,
} from "@workspace/db";
import { eq, ilike, or, count, and, sum, sql } from "drizzle-orm";
import { getAuth } from "@clerk/express";

const router = Router();

router.get("/", async (req, res) => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });

  const page = Number(req.query.page) || 1;
  const limit = Number(req.query.limit) || 20;
  const search = req.query.search as string | undefined;
  const offset = (page - 1) * limit;

  const where = search
    ? or(
        ilike(clientsTable.companyName, `%${search}%`),
        ilike(clientsTable.email, `%${search}%`),
        ilike(clientsTable.contactPerson, `%${search}%`),
      )
    : undefined;

  const [items, totalResult] = await Promise.all([
    db.select({
      id: clientsTable.id,
      companyName: clientsTable.companyName,
      contactPerson: clientsTable.contactPerson,
      email: clientsTable.email,
      phone: clientsTable.phone,
      emailDomain: clientsTable.emailDomain,
      userId: clientsTable.userId,
      assignedLawyerId: clientsTable.assignedLawyerId,
      notes: clientsTable.notes,
      createdAt: clientsTable.createdAt,
      assignedLawyerName: usersTable.fullName,
    })
      .from(clientsTable)
      .leftJoin(usersTable, eq(clientsTable.assignedLawyerId, usersTable.id))
      .where(where)
      .limit(limit)
      .offset(offset),
    db.select({ count: count() }).from(clientsTable).where(where),
  ]);

  return res.json({ items, total: Number(totalResult[0]?.count ?? 0), page, limit });
});

router.post("/", async (req, res) => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });

  const { companyName, contactPerson, email, phone, emailDomain, assignedLawyerId, notes } = req.body;
  const [client] = await db.insert(clientsTable).values({
    companyName, contactPerson, email, phone, emailDomain, assignedLawyerId, notes,
  }).returning();
  return res.status(201).json(client);
});

router.get("/:clientId", async (req, res) => {
  const { clientId } = req.params;
  const [client] = await db.select({
    id: clientsTable.id,
    companyName: clientsTable.companyName,
    contactPerson: clientsTable.contactPerson,
    email: clientsTable.email,
    phone: clientsTable.phone,
    emailDomain: clientsTable.emailDomain,
    userId: clientsTable.userId,
    assignedLawyerId: clientsTable.assignedLawyerId,
    notes: clientsTable.notes,
    createdAt: clientsTable.createdAt,
    assignedLawyerName: usersTable.fullName,
  })
    .from(clientsTable)
    .leftJoin(usersTable, eq(clientsTable.assignedLawyerId, usersTable.id))
    .where(eq(clientsTable.id, clientId));

  if (!client) return res.status(404).json({ error: "Not found" });
  return res.json(client);
});

router.put("/:clientId", async (req, res) => {
  const { clientId } = req.params;
  const { companyName, contactPerson, email, phone, assignedLawyerId, notes } = req.body;
  const [updated] = await db.update(clientsTable)
    .set({ companyName, contactPerson, email, phone, assignedLawyerId, notes })
    .where(eq(clientsTable.id, clientId))
    .returning();
  if (!updated) return res.status(404).json({ error: "Not found" });
  return res.json(updated);
});

router.get("/:clientId/summary", async (req, res) => {
  const { clientId } = req.params;
  const currentMonth = new Date().toISOString().substring(0, 7);

  const [contract] = await db.select().from(contractsTable)
    .where(and(eq(contractsTable.clientId, clientId), eq(contractsTable.isActive, true)))
    .limit(1);

  const [billingAgg] = await db.select({
    hoursSpent: sum(billingEntriesTable.hours),
    amount: sum(billingEntriesTable.amount),
  }).from(billingEntriesTable)
    .where(and(eq(billingEntriesTable.clientId, clientId), eq(billingEntriesTable.month, currentMonth)));

  const [openConsultations] = await db.select({ count: count() }).from(consultationsTable)
    .where(and(eq(consultationsTable.clientId, clientId), eq(consultationsTable.status, "open")));
  const [totalConsultations] = await db.select({ count: count() }).from(consultationsTable)
    .where(eq(consultationsTable.clientId, clientId));
  const [openTasks] = await db.select({ count: count() }).from(tasksTable)
    .where(and(eq(tasksTable.clientId, clientId), eq(tasksTable.status, "todo")));

  return res.json({
    clientId,
    currentMonthHours: Number(billingAgg?.hoursSpent ?? 0),
    currentMonthAmount: Number(billingAgg?.amount ?? 0),
    subscriptionHoursTotal: contract?.subscriptionHours ?? null,
    subscriptionHoursUsed: Number(billingAgg?.hoursSpent ?? 0),
    openConsultations: Number(openConsultations?.count ?? 0),
    totalConsultations: Number(totalConsultations?.count ?? 0),
    openTasks: Number(openTasks?.count ?? 0),
    activeContractTitle: contract?.title ?? null,
    hourlyRate: contract ? Number(contract.hourlyRate) : null,
  });
});

export default router;
