import { Router } from "express";
import { db } from "@workspace/db";
import { billingEntriesTable, billingPeriodsTable, clientsTable, usersTable, contractsTable } from "@workspace/db";
import { eq, and, sum, count } from "drizzle-orm";
import { getAuth } from "@clerk/express";

const router = Router();

function currentMonth() {
  return new Date().toISOString().substring(0, 7);
}

router.get("/current", async (req, res) => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });

  const clientId = req.query.clientId as string | undefined;
  const month = currentMonth();

  if (clientId) {
    const [agg] = await db.select({
      hoursSpent: sum(billingEntriesTable.hours),
      amount: sum(billingEntriesTable.amount),
    }).from(billingEntriesTable)
      .where(and(eq(billingEntriesTable.clientId, clientId), eq(billingEntriesTable.month, month)));

    return res.json({
      id: `current_${clientId}`,
      clientId,
      month,
      hoursSpent: Number(agg?.hoursSpent ?? 0),
      amount: Number(agg?.amount ?? 0),
      isClosed: false,
      createdAt: new Date().toISOString(),
    });
  }

  const [agg] = await db.select({
    hoursSpent: sum(billingEntriesTable.hours),
    amount: sum(billingEntriesTable.amount),
  }).from(billingEntriesTable).where(eq(billingEntriesTable.month, month));

  return res.json({
    id: `current_all`,
    clientId: null,
    month,
    hoursSpent: Number(agg?.hoursSpent ?? 0),
    amount: Number(agg?.amount ?? 0),
    isClosed: false,
    createdAt: new Date().toISOString(),
  });
});

router.get("/history", async (req, res) => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });

  const clientId = req.query.clientId as string | undefined;
  const where = clientId ? eq(billingPeriodsTable.clientId, clientId) : undefined;

  const periods = await db.select({
    id: billingPeriodsTable.id,
    clientId: billingPeriodsTable.clientId,
    month: billingPeriodsTable.month,
    hoursSpent: billingPeriodsTable.hoursSpent,
    amount: billingPeriodsTable.amount,
    isClosed: billingPeriodsTable.isClosed,
    closingDocumentUrl: billingPeriodsTable.closingDocumentUrl,
    createdAt: billingPeriodsTable.createdAt,
    clientName: clientsTable.companyName,
  })
    .from(billingPeriodsTable)
    .leftJoin(clientsTable, eq(billingPeriodsTable.clientId, clientsTable.id))
    .where(where);

  return res.json(periods.map(p => ({ ...p, hoursSpent: Number(p.hoursSpent), amount: Number(p.amount) })));
});

router.get("/entries", async (req, res) => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });

  const { clientId, month } = req.query as { clientId?: string; month?: string };
  const conditions = [];
  if (clientId) conditions.push(eq(billingEntriesTable.clientId, clientId));
  if (month) conditions.push(eq(billingEntriesTable.month, month));

  const where = conditions.length ? and(...conditions) : undefined;
  const entries = await db.select({
    id: billingEntriesTable.id,
    clientId: billingEntriesTable.clientId,
    consultationId: billingEntriesTable.consultationId,
    lawyerId: billingEntriesTable.lawyerId,
    description: billingEntriesTable.description,
    hours: billingEntriesTable.hours,
    amount: billingEntriesTable.amount,
    date: billingEntriesTable.date,
    month: billingEntriesTable.month,
    createdAt: billingEntriesTable.createdAt,
    lawyerName: usersTable.fullName,
  })
    .from(billingEntriesTable)
    .leftJoin(usersTable, eq(billingEntriesTable.lawyerId, usersTable.id))
    .where(where);

  return res.json(entries.map(e => ({ ...e, hours: Number(e.hours), amount: Number(e.amount) })));
});

router.post("/entries", async (req, res) => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });

  const { clientId, consultationId, lawyerId, description, hours, date } = req.body;
  const month = date.substring(0, 7);

  const [contract] = await db.select().from(contractsTable)
    .where(and(eq(contractsTable.clientId, clientId), eq(contractsTable.isActive, true)))
    .limit(1);
  const hourlyRate = contract ? Number(contract.hourlyRate) : 0;
  const amount = hourlyRate * Number(hours);

  const [entry] = await db.insert(billingEntriesTable).values({
    clientId, consultationId, lawyerId, description, hours: String(hours), amount: String(amount), date, month,
  }).returning();
  return res.status(201).json({ ...entry, hours: Number(entry.hours), amount: Number(entry.amount) });
});

export default router;
