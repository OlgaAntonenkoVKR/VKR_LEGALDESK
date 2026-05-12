import { Router } from "express";
import { db } from "@workspace/db";
import { billingEntriesTable, billingPeriodsTable, clientsTable, usersTable, contractsTable } from "@workspace/db";
import { eq, and, sum, count, gte, lte, inArray } from "drizzle-orm";
import { requireAuth } from "../middlewares/authMiddleware";
import { generateBillingDocx } from "../services/billingDocx";
import { generateActDocx } from "../services/actDocx";

const router = Router();

router.use(requireAuth);

function currentMonth() {
  return new Date().toISOString().substring(0, 7);
}

router.get("/current", async (req, res) => {
  let clientId = req.query.clientId as string | undefined;
  const month = currentMonth();

  if (!clientId) {
    const user = await db.query.usersTable.findFirst({ where: (t, { eq }) => eq(t.id, req.session.userId!) });
    if (user?.role === "client") {
      const client = await db.query.clientsTable.findFirst({ where: (t, { eq }) => eq(t.userId, req.session.userId!) });
      if (client) clientId = client.id;
    }
  }

  if (clientId) {
    const [agg] = await db.select({
      hoursSpent: sum(billingEntriesTable.hours),
      amount: sum(billingEntriesTable.amount),
    }).from(billingEntriesTable)
      .where(and(eq(billingEntriesTable.clientId, clientId), eq(billingEntriesTable.month, month)));

    const clientRow = await db.query.clientsTable.findFirst({ where: (t, { eq }) => eq(t.id, clientId) });

    return res.json({
      id: `current_${clientId}`,
      clientId,
      clientName: clientRow?.companyName ?? null,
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
  let clientId = req.query.clientId as string | undefined;

  if (!clientId) {
    const user = await db.query.usersTable.findFirst({ where: (t, { eq }) => eq(t.id, req.session.userId!) });
    if (user?.role === "client") {
      const client = await db.query.clientsTable.findFirst({ where: (t, { eq }) => eq(t.userId, req.session.userId!) });
      if (client) clientId = client.id;
    }
  }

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
  let { clientId, month, lawyerId } = req.query as { clientId?: string; month?: string; lawyerId?: string };

  if (!clientId) {
    const user = await db.query.usersTable.findFirst({ where: (t, { eq }) => eq(t.id, req.session.userId!) });
    if (user?.role === "client") {
      const client = await db.query.clientsTable.findFirst({ where: (t, { eq }) => eq(t.userId, req.session.userId!) });
      if (client) clientId = client.id;
    }
  }

  const conditions = [];
  if (clientId) conditions.push(eq(billingEntriesTable.clientId, clientId));
  if (month) conditions.push(eq(billingEntriesTable.month, month));
  if (lawyerId) conditions.push(eq(billingEntriesTable.lawyerId, lawyerId));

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
    lawyerRole: usersTable.role,
  })
    .from(billingEntriesTable)
    .leftJoin(usersTable, eq(billingEntriesTable.lawyerId, usersTable.id))
    .where(where);

  return res.json(entries.map(e => ({ ...e, hours: Number(e.hours), amount: Number(e.amount) })));
});

router.get("/download", async (req, res) => {
  const { clientId, startDate, endDate } = req.query as Record<string, string>;

  const conditions: any[] = [];
  if (clientId) conditions.push(eq(billingEntriesTable.clientId, clientId));
  if (startDate) conditions.push(gte(billingEntriesTable.date, startDate));
  if (endDate) conditions.push(lte(billingEntriesTable.date, endDate));

  const entries = await db.select({
    id: billingEntriesTable.id,
    date: billingEntriesTable.date,
    description: billingEntriesTable.description,
    hours: billingEntriesTable.hours,
    amount: billingEntriesTable.amount,
    clientId: billingEntriesTable.clientId,
    lawyerName: usersTable.fullName,
  })
    .from(billingEntriesTable)
    .leftJoin(usersTable, eq(billingEntriesTable.lawyerId, usersTable.id))
    .where(conditions.length ? and(...conditions) : undefined)
    .orderBy(billingEntriesTable.date);

  const client = clientId
    ? await db.select({ name: clientsTable.companyName }).from(clientsTable).where(eq(clientsTable.id, clientId)).limit(1)
    : null;
  const clientName = client?.[0]?.name || "Клиент";

  const contract = clientId
    ? await db.select({ contractNumber: contractsTable.contractNumber, startDate: contractsTable.startDate, hourlyRate: contractsTable.hourlyRate })
        .from(contractsTable)
        .where(and(eq(contractsTable.clientId, clientId), eq(contractsTable.isActive, true)))
        .limit(1)
    : null;

  const totalAmount = entries.reduce((s, e) => s + Number(e.amount), 0);
  const billingDate = new Date().toISOString().substring(0, 10);

  const buffer = await generateBillingDocx({
    contractNumber: contract?.[0]?.contractNumber || null,
    contractDate: contract?.[0]?.startDate ? String(contract[0].startDate) : null,
    clientName,
    billingDate,
    entries: entries.map(e => ({
      date: String(e.date),
      description: e.description,
      hours: Number(e.hours),
      amount: Number(e.amount),
      lawyerName: e.lawyerName,
    })),
    totalAmount,
  });

  const safeClientName = clientName.replace(/[^\wА-Яа-яёЁ\s-]/g, "").trim().replace(/\s+/g, "_");
  const periodStr = startDate && endDate ? `_${startDate}_${endDate}` : `_${billingDate}`;
  const filename = `billing_${safeClientName}${periodStr}.docx`;

  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
  return res.send(buffer);
});

router.get("/download-act", async (req, res) => {
  const { clientId, startDate, endDate } = req.query as Record<string, string>;

  const conditions: any[] = [];
  if (clientId) conditions.push(eq(billingEntriesTable.clientId, clientId));
  if (startDate) conditions.push(gte(billingEntriesTable.date, startDate));
  if (endDate) conditions.push(lte(billingEntriesTable.date, endDate));

  let resolvedClientId = clientId;
  if (!resolvedClientId) {
    const user = await db.query.usersTable.findFirst({ where: (t, { eq }) => eq(t.id, req.session.userId!) });
    if (user?.role === "client") {
      const client = await db.query.clientsTable.findFirst({ where: (t, { eq }) => eq(t.userId, req.session.userId!) });
      if (client) {
        resolvedClientId = client.id;
        conditions.push(eq(billingEntriesTable.clientId, resolvedClientId));
      }
    }
  }

  const entries = await db.select({ amount: billingEntriesTable.amount })
    .from(billingEntriesTable)
    .where(conditions.length ? and(...conditions) : undefined);

  const totalAmount = entries.reduce((s, e) => s + Number(e.amount), 0);

  const client = resolvedClientId
    ? await db.select({ name: clientsTable.companyName }).from(clientsTable).where(eq(clientsTable.id, resolvedClientId)).limit(1)
    : null;
  const clientName = client?.[0]?.name || "Клиент";

  const contract = resolvedClientId
    ? await db.select({ contractNumber: contractsTable.contractNumber, startDate: contractsTable.startDate })
        .from(contractsTable)
        .where(and(eq(contractsTable.clientId, resolvedClientId), eq(contractsTable.isActive, true)))
        .limit(1)
    : null;

  const actDate = new Date().toISOString().substring(0, 10);

  const buffer = await generateActDocx({
    contractNumber: contract?.[0]?.contractNumber || null,
    contractDate: contract?.[0]?.startDate ? String(contract[0].startDate) : null,
    clientName,
    actDate,
    totalAmount,
  });

  const safeClientName = clientName.replace(/[^\wА-Яа-яёЁ\s-]/g, "").trim().replace(/\s+/g, "_");
  const periodStr = startDate && endDate ? `_${startDate}_${endDate}` : `_${actDate}`;
  const filename = `act_${safeClientName}${periodStr}.docx`;

  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.wordprocessingml.document");
  res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
  return res.send(buffer);
});

router.post("/entries", async (req, res) => {
  const { clientId, consultationId, lawyerId, description, hours, date } = req.body;
  const month = date.substring(0, 7);

  const [contract] = await db.select().from(contractsTable)
    .where(and(eq(contractsTable.clientId, clientId), eq(contractsTable.isActive, true)))
    .limit(1);

  const hourlyRate = contract ? Number(contract.hourlyRate) : 0;
  const subscriptionHours = contract?.subscriptionHours ? Number(contract.subscriptionHours) : 0;
  const subscriptionAmount = contract?.subscriptionAmount ? Number(contract.subscriptionAmount) : 0;

  let amount: number;

  if (subscriptionHours > 0 && subscriptionAmount > 0) {
    const [existing] = await db.select({ totalHours: sum(billingEntriesTable.hours) })
      .from(billingEntriesTable)
      .where(and(eq(billingEntriesTable.clientId, clientId), eq(billingEntriesTable.month, month)));

    const existingHours = Number(existing?.totalHours ?? 0);
    const newHours = Number(hours);
    const subscriptionRate = subscriptionAmount / subscriptionHours;
    const withinSubscription = Math.max(0, Math.min(newHours, subscriptionHours - existingHours));
    const overageHours = newHours - withinSubscription;
    amount = withinSubscription * subscriptionRate + overageHours * hourlyRate;
  } else {
    amount = hourlyRate * Number(hours);
  }

  const [entry] = await db.insert(billingEntriesTable).values({
    clientId, consultationId, lawyerId, description, hours: String(hours), amount: String(amount), date, month,
  }).returning();
  return res.status(201).json({ ...entry, hours: Number(entry.hours), amount: Number(entry.amount) });
});

export default router;
