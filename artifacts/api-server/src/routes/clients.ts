import { Router } from "express";
import { db } from "@workspace/db";
import {
  clientsTable, usersTable, contractsTable, consultationsTable,
  tasksTable, billingEntriesTable,
} from "@workspace/db";
import { eq, ilike, or, count, and, sum, sql, gte, lte, inArray } from "drizzle-orm";
import { requireAuth } from "../middlewares/authMiddleware";

const router = Router();

router.use(requireAuth);

function getPeriodDates(period: string, startDate?: string, endDate?: string): { start: string; end: string } {
  const now = new Date();
  const toYYYYMM = (d: Date) => d.toISOString().substring(0, 7);
  if (period === "custom" && startDate && endDate) {
    return { start: startDate.substring(0, 7), end: endDate.substring(0, 7) };
  }
  const end = toYYYYMM(now);
  if (period === "quarter") {
    const d = new Date(now); d.setMonth(d.getMonth() - 2);
    return { start: toYYYYMM(d), end };
  }
  if (period === "half") {
    const d = new Date(now); d.setMonth(d.getMonth() - 5);
    return { start: toYYYYMM(d), end };
  }
  if (period === "year") {
    const d = new Date(now); d.setMonth(d.getMonth() - 11);
    return { start: toYYYYMM(d), end };
  }
  return { start: end, end };
}

router.get("/", async (req, res) => {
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

  const itemsWithContract = await Promise.all(items.map(async (client) => {
    const [contract] = await db.select({
      id: contractsTable.id,
      contractNumber: (contractsTable as any).contractNumber,
      title: contractsTable.title,
      startDate: contractsTable.startDate,
    }).from(contractsTable)
      .where(and(eq(contractsTable.clientId, client.id), eq(contractsTable.isActive, true)))
      .limit(1);
    return {
      ...client,
      contractNumber: (contract as any)?.contractNumber || contract?.title || null,
      contractStartDate: contract?.startDate || null,
    };
  }));

  return res.json({ items: itemsWithContract, total: Number(totalResult[0]?.count ?? 0), page, limit });
});

router.post("/", async (req, res) => {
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
    position: (clientsTable as any).position,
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

  const [contract] = await db.select().from(contractsTable)
    .where(and(eq(contractsTable.clientId, clientId), eq(contractsTable.isActive, true)))
    .limit(1);

  return res.json({ ...client, contract: contract || null });
});

router.get("/:clientId/representatives", async (req, res) => {
  const { clientId } = req.params;

  const [thisClient] = await db.select({ companyName: clientsTable.companyName })
    .from(clientsTable).where(eq(clientsTable.id, clientId));

  if (!thisClient) return res.json([]);

  const reps = await db.select({
    id: clientsTable.id,
    contactPerson: clientsTable.contactPerson,
    position: (clientsTable as any).position,
    email: clientsTable.email,
    phone: clientsTable.phone,
    userId: clientsTable.userId,
    userFullName: usersTable.fullName,
    userPhone: usersTable.phone,
  })
    .from(clientsTable)
    .leftJoin(usersTable, eq(clientsTable.userId, usersTable.id))
    .where(and(
      eq(clientsTable.companyName, thisClient.companyName),
      sql`${clientsTable.id} != ${clientId}`,
    ));

  return res.json(reps.map(r => ({
    id: r.id,
    fullName: r.userFullName || r.contactPerson || "—",
    phone: r.userPhone || r.phone || null,
    email: r.email || null,
    position: r.position || null,
  })));
});

router.put("/:clientId", async (req, res) => {
  const { clientId } = req.params;
  const { companyName, contactPerson, position, email, phone, assignedLawyerId, notes } = req.body;
  const [updated] = await db.update(clientsTable)
    .set({ companyName, contactPerson, position, email, phone, assignedLawyerId, notes } as any)
    .where(eq(clientsTable.id, clientId))
    .returning();
  if (!updated) return res.status(404).json({ error: "Not found" });
  return res.json(updated);
});

router.put("/:clientId/contract", async (req, res) => {
  const { clientId } = req.params;
  const {
    contractNumber, title, hourlyRate, subscriptionHours, subscriptionAmount,
    startDate, endDate, legalAreas, isActive, fileUrl,
  } = req.body;

  const existing = await db.select({ id: contractsTable.id })
    .from(contractsTable)
    .where(and(eq(contractsTable.clientId, clientId), eq(contractsTable.isActive, true)))
    .limit(1);

  if (existing.length) {
    const [updated] = await db.update(contractsTable)
      .set({
        title: title || contractNumber,
        hourlyRate,
        subscriptionHours: subscriptionHours || null,
        startDate,
        endDate: endDate || null,
        isActive: isActive !== false,
        ...(contractNumber !== undefined ? { contractNumber } as any : {}),
        ...(legalAreas !== undefined ? { legalAreas } as any : {}),
        ...(subscriptionAmount !== undefined ? { subscriptionAmount } as any : {}),
        ...(fileUrl !== undefined ? { fileUrl } : {}),
      })
      .where(eq(contractsTable.id, existing[0].id))
      .returning();
    return res.json(updated);
  } else {
    const [created] = await db.insert(contractsTable).values({
      clientId,
      title: title || contractNumber || "Договор",
      hourlyRate: hourlyRate || "0",
      subscriptionHours: subscriptionHours || null,
      startDate: startDate || new Date().toISOString().substring(0, 10),
      endDate: endDate || null,
      isActive: true,
      ...(contractNumber !== undefined ? { contractNumber } as any : {}),
      ...(legalAreas !== undefined ? { legalAreas } as any : {}),
      ...(subscriptionAmount !== undefined ? { subscriptionAmount } as any : {}),
      ...(fileUrl !== undefined ? { fileUrl } : {}),
    }).returning();
    return res.status(201).json(created);
  }
});

router.get("/:clientId/summary", async (req, res) => {
  const { clientId } = req.params;
  const period = (req.query.period as string) || "month";
  const { start, end } = getPeriodDates(period, req.query.startDate as string, req.query.endDate as string);

  const [billingAgg] = await db.select({
    hoursSpent: sum(billingEntriesTable.hours),
    amount: sum(billingEntriesTable.amount),
  }).from(billingEntriesTable)
    .where(and(
      eq(billingEntriesTable.clientId, clientId),
      gte(billingEntriesTable.month, start),
      lte(billingEntriesTable.month, end),
    ));

  const [activeConsultations] = await db.select({ count: count() }).from(consultationsTable)
    .where(and(
      eq(consultationsTable.clientId, clientId),
      inArray(consultationsTable.status, ["in_progress", "open", "resumed"] as any[]),
    ));

  const [closedConsultations] = await db.select({ count: count() }).from(consultationsTable)
    .where(and(
      eq(consultationsTable.clientId, clientId),
      eq(consultationsTable.status, "closed" as any),
    ));

  return res.json({
    clientId,
    period,
    activeConsultations: Number(activeConsultations?.count ?? 0),
    closedConsultations: Number(closedConsultations?.count ?? 0),
    billingAmount: Number(billingAgg?.amount ?? 0),
    billingHours: Number(billingAgg?.hoursSpent ?? 0),
  });
});

export default router;
