import { Router } from "express";
import { db } from "@workspace/db";
import {
  clientsTable, usersTable, consultationsTable, tasksTable,
  billingEntriesTable,
} from "@workspace/db";
import { eq, count, sum, sql, and, lt, gte, lte, inArray } from "drizzle-orm";
import { requireAuth } from "../middlewares/authMiddleware";

const router = Router();

router.use(requireAuth);

router.get("/overview", async (req, res) => {
  const currentMonth = new Date().toISOString().substring(0, 7);

  const [totalClients] = await db.select({ count: count() }).from(clientsTable);
  const [totalEmployees] = await db.select({ count: count() }).from(usersTable)
    .where(eq(usersTable.role, "lawyer"));
  const [openConsultations] = await db.select({ count: count() }).from(consultationsTable)
    .where(eq(consultationsTable.status, "open"));
  const [openTasks] = await db.select({ count: count() }).from(tasksTable)
    .where(eq(tasksTable.status, "todo"));
  const [monthBilling] = await db.select({
    revenue: sum(billingEntriesTable.amount),
    hours: sum(billingEntriesTable.hours),
  }).from(billingEntriesTable).where(eq(billingEntriesTable.month, currentMonth));

  const revenueByMonth = await db.select({
    month: billingEntriesTable.month,
    amount: sum(billingEntriesTable.amount),
  })
    .from(billingEntriesTable)
    .groupBy(billingEntriesTable.month)
    .orderBy(billingEntriesTable.month)
    .limit(12);

  return res.json({
    totalClients: Number(totalClients?.count ?? 0),
    activeClients: Number(totalClients?.count ?? 0),
    totalEmployees: Number(totalEmployees?.count ?? 0),
    currentMonthRevenue: Number(monthBilling?.revenue ?? 0),
    currentMonthHours: Number(monthBilling?.hours ?? 0),
    openConsultations: Number(openConsultations?.count ?? 0),
    openTasks: Number(openTasks?.count ?? 0),
    revenueByMonth: revenueByMonth.map(r => ({
      month: r.month,
      amount: Number(r.amount ?? 0),
    })),
  });
});

router.get("/clients", async (req, res) => {
  const currentMonth = new Date().toISOString().substring(0, 7);
  const clients = await db.select({ id: clientsTable.id, companyName: clientsTable.companyName }).from(clientsTable);

  const result = await Promise.all(clients.map(async (c) => {
    const [total] = await db.select({ revenue: sum(billingEntriesTable.amount), hours: sum(billingEntriesTable.hours) })
      .from(billingEntriesTable).where(eq(billingEntriesTable.clientId, c.id));
    const [monthly] = await db.select({ revenue: sum(billingEntriesTable.amount), hours: sum(billingEntriesTable.hours) })
      .from(billingEntriesTable)
      .where(eq(billingEntriesTable.clientId, c.id));
    const [consultCount] = await db.select({ count: count() }).from(consultationsTable)
      .where(eq(consultationsTable.clientId, c.id));
    return {
      clientId: c.id,
      clientName: c.companyName,
      totalRevenue: Number(total?.revenue ?? 0),
      currentMonthRevenue: Number(monthly?.revenue ?? 0),
      totalHours: Number(total?.hours ?? 0),
      currentMonthHours: Number(monthly?.hours ?? 0),
      consultationsCount: Number(consultCount?.count ?? 0),
    };
  }));

  return res.json(result);
});

// Lawyer personal dashboard stats
// When called with section=avg|time|revenue, returns filtered data for that section.
// Without section param, returns counts + in-progress + top-clients + myClients (no date filter).
router.get("/lawyer-stats", async (req, res) => {
  const lawyerId = req.session.userId!;
  const { startDate, endDate, clientIds } = req.query as Record<string, string>;

  const now = new Date();
  const start = startDate ? new Date(startDate) : new Date(now.getFullYear(), now.getMonth(), 1);
  const end = endDate ? new Date(endDate) : new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
  const clientIdList = clientIds ? clientIds.split(",").filter(Boolean) : [];

  // ── All consultations for this lawyer (no date filter — for counts/in-progress/top-clients) ──
  const allMyCons = await db.select({
    id: consultationsTable.id,
    status: consultationsTable.status,
    dueDate: consultationsTable.dueDate,
    clientId: consultationsTable.clientId,
    title: consultationsTable.title,
    createdAt: consultationsTable.createdAt,
    updatedAt: consultationsTable.updatedAt,
    clientName: clientsTable.companyName,
  })
    .from(consultationsTable)
    .leftJoin(clientsTable, eq(consultationsTable.clientId, clientsTable.id))
    .where(eq(consultationsTable.assignedLawyerId, lawyerId));

  const newCount = allMyCons.filter(c => c.status === "open" || c.status === "resumed").length;
  const inProgressList = allMyCons.filter(c => c.status === "in_progress");
  const overdueList = inProgressList.filter(c => c.dueDate && new Date(c.dueDate) < now);

  // ── Avg response time — filtered by date range (use updatedAt of closed cons) + clientIds ──
  let avgFilteredClosed = allMyCons.filter(c => c.status === "closed");

  // Filter by date range: closed (updatedAt) within start..end
  const startStr = start.toISOString().substring(0, 10);
  const endStr = end.toISOString().substring(0, 10);
  avgFilteredClosed = avgFilteredClosed.filter(c => {
    const d = new Date(c.updatedAt).toISOString().substring(0, 10);
    return d >= startStr && d <= endStr;
  });

  // Filter by clientIds
  if (clientIdList.length) {
    avgFilteredClosed = avgFilteredClosed.filter(c => clientIdList.includes(c.clientId));
  }

  let avgResponseHours = 0;
  if (avgFilteredClosed.length > 0) {
    const totalMs = avgFilteredClosed.reduce((acc, c) => {
      return acc + (new Date(c.updatedAt).getTime() - new Date(c.createdAt).getTime());
    }, 0);
    avgResponseHours = totalMs / avgFilteredClosed.length / 3600000;
  }

  // Avg response time broken down by client (within the filtered period)
  const avgByClientMap = new Map<string, { clientName: string; totalMs: number; count: number }>();
  for (const c of avgFilteredClosed) {
    const ms = new Date(c.updatedAt).getTime() - new Date(c.createdAt).getTime();
    const existing = avgByClientMap.get(c.clientId) ?? { clientName: c.clientName || "—", totalMs: 0, count: 0 };
    avgByClientMap.set(c.clientId, { ...existing, totalMs: existing.totalMs + ms, count: existing.count + 1 });
  }
  const avgByClient = [...avgByClientMap.entries()].map(([clientId, v]) => ({
    clientId,
    clientName: v.clientName,
    avgHours: v.totalMs / v.count / 3600000,
    closedCount: v.count,
  }));

  // ── Billing entries — filtered by date range + clientIds ──
  const billingConditions: any[] = [eq(billingEntriesTable.lawyerId, lawyerId)];
  if (clientIdList.length) billingConditions.push(inArray(billingEntriesTable.clientId, clientIdList));

  const billingEntries = await db.select({
    date: billingEntriesTable.date,
    hours: billingEntriesTable.hours,
    amount: billingEntriesTable.amount,
    clientId: billingEntriesTable.clientId,
    clientName: clientsTable.companyName,
  })
    .from(billingEntriesTable)
    .leftJoin(clientsTable, eq(billingEntriesTable.clientId, clientsTable.id))
    .where(and(
      ...billingConditions,
      gte(billingEntriesTable.date, startStr),
      lte(billingEntriesTable.date, endStr),
    ));

  // Group by date
  const byDateMap = new Map<string, { hours: number; amount: number }>();
  for (const e of billingEntries) {
    const d = e.date;
    const existing = byDateMap.get(d) ?? { hours: 0, amount: 0 };
    byDateMap.set(d, {
      hours: existing.hours + Number(e.hours),
      amount: existing.amount + Number(e.amount),
    });
  }
  const billingByDate = [...byDateMap.entries()]
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([date, v]) => ({ date, ...v }));

  // Group by client
  const byClientMap = new Map<string, { clientName: string; hours: number; amount: number }>();
  for (const e of billingEntries) {
    const existing = byClientMap.get(e.clientId) ?? { clientName: e.clientName || "—", hours: 0, amount: 0 };
    byClientMap.set(e.clientId, {
      clientName: existing.clientName,
      hours: existing.hours + Number(e.hours),
      amount: existing.amount + Number(e.amount),
    });
  }
  const billingByClient = [...byClientMap.entries()].map(([clientId, v]) => ({ clientId, ...v }));

  // ── Top 3 clients by consultation count (no date filter) ──
  const clientConsMap = new Map<string, { clientName: string; consultations: typeof allMyCons }>();
  for (const c of allMyCons) {
    const existing = clientConsMap.get(c.clientId) ?? { clientName: c.clientName || "—", consultations: [] };
    existing.consultations.push(c);
    clientConsMap.set(c.clientId, existing);
  }
  const topClients = [...clientConsMap.entries()]
    .map(([clientId, v]) => {
      const closed = v.consultations.filter(c => c.status === "closed");
      let avgResp = 0;
      if (closed.length > 0) {
        const total = closed.reduce((acc, c) => acc + (new Date(c.updatedAt).getTime() - new Date(c.createdAt).getTime()), 0);
        avgResp = total / closed.length / 3600000;
      }
      return { clientId, clientName: v.clientName, consultationCount: v.consultations.length, avgResponseHours: avgResp };
    })
    .sort((a, b) => b.consultationCount - a.consultationCount)
    .slice(0, 3);

  // In-progress consultations list
  const inProgressConsultations = inProgressList.map(c => ({
    id: c.id,
    title: c.title,
    clientName: c.clientName,
    clientId: c.clientId,
    dueDate: c.dueDate,
    isOverdue: !!(c.dueDate && new Date(c.dueDate) < now),
  }));

  // Clients list (for filter chips) — union of consultation clients + billing entry clients
  const myClientIds = [...new Set(allMyCons.map(c => c.clientId))];
  const myClients: { id: string; name: string }[] = myClientIds.map(cid => {
    const cons = allMyCons.find(c => c.clientId === cid);
    return { id: cid, name: cons?.clientName || cid };
  });
  // Add billing-only clients (e.g. lawyer has entries for a client they're not assigned to)
  const billingClientRows = await db.select({
    clientId: billingEntriesTable.clientId,
    clientName: clientsTable.companyName,
  })
    .from(billingEntriesTable)
    .leftJoin(clientsTable, eq(billingEntriesTable.clientId, clientsTable.id))
    .where(eq(billingEntriesTable.lawyerId, lawyerId))
    .groupBy(billingEntriesTable.clientId, clientsTable.companyName);
  for (const bc of billingClientRows) {
    if (!myClientIds.includes(bc.clientId)) {
      myClients.push({ id: bc.clientId, name: bc.clientName || bc.clientId });
    }
  }

  return res.json({
    newCount,
    inProgressCount: inProgressList.length,
    closedCount: allMyCons.filter(c => c.status === "closed").length,
    overdueCount: overdueList.length,
    avgResponseHours,
    avgByClient,
    billingByDate,
    billingByClient,
    topClients,
    inProgressConsultations,
    myClients,
  });
});

router.get("/manager-stats", async (req, res) => {
  const { startDate, endDate, clientIds } = req.query as Record<string, string>;
  const clientIdList = clientIds ? clientIds.split(",").filter(Boolean) : [];
  const now = new Date();
  const start = startDate ? new Date(startDate) : new Date(now.getFullYear(), now.getMonth(), 1);
  const end = endDate ? new Date(endDate) : new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);
  const startStr = start.toISOString().substring(0, 10);
  const endStr = end.toISOString().substring(0, 10);

  const allCons = await db.select({
    id: consultationsTable.id,
    status: consultationsTable.status,
    dueDate: consultationsTable.dueDate,
    clientId: consultationsTable.clientId,
    assignedLawyerId: consultationsTable.assignedLawyerId,
    createdAt: consultationsTable.createdAt,
    updatedAt: consultationsTable.updatedAt,
    clientName: clientsTable.companyName,
  })
    .from(consultationsTable)
    .leftJoin(clientsTable, eq(consultationsTable.clientId, clientsTable.id));

  const newCount = allCons.filter(c => c.status === "open" || c.status === "resumed").length;
  const inProgressList = allCons.filter(c => c.status === "in_progress");
  const closedList = allCons.filter(c => c.status === "closed");
  const overdueList = inProgressList.filter(c => c.dueDate && new Date(c.dueDate) < now);

  const closedInPeriod = closedList.filter(c => {
    const d = new Date(c.updatedAt).toISOString().substring(0, 10);
    return d >= startStr && d <= endStr;
  });
  let avgResponseHours = 0;
  if (closedInPeriod.length > 0) {
    const totalMs = closedInPeriod.reduce((acc, c) =>
      acc + (new Date(c.updatedAt).getTime() - new Date(c.createdAt).getTime()), 0);
    avgResponseHours = totalMs / closedInPeriod.length / 3600000;
  }

  const lawyers = await db.select({
    id: usersTable.id,
    fullName: usersTable.fullName,
    email: usersTable.email,
  }).from(usersTable).where(eq(usersTable.role, "lawyer"));

  const perLawyerAvg = lawyers.map(l => {
    const lCons = allCons.filter(c => c.assignedLawyerId === l.id);
    const lClosed = lCons.filter(c => c.status === "closed" && (() => {
      const d = new Date(c.updatedAt).toISOString().substring(0, 10);
      return d >= startStr && d <= endStr;
    })());
    let lAvg = 0;
    if (lClosed.length > 0) {
      const total = lClosed.reduce((acc, c) =>
        acc + (new Date(c.updatedAt).getTime() - new Date(c.createdAt).getTime()), 0);
      lAvg = total / lClosed.length / 3600000;
    }
    const lInProgress = lCons.filter(c => c.status === "in_progress");
    const lOverdue = lInProgress.filter(c => c.dueDate && new Date(c.dueDate) < now);
    return {
      lawyerId: l.id,
      lawyerName: l.fullName,
      lawyerEmail: l.email,
      avgHours: lAvg,
      closedCount: lClosed.length,
      inProgressCount: lInProgress.length,
      overdueCount: lOverdue.length,
    };
  });

  const billingConditions: any[] = [
    gte(billingEntriesTable.date, startStr),
    lte(billingEntriesTable.date, endStr),
  ];
  if (clientIdList.length) billingConditions.push(inArray(billingEntriesTable.clientId, clientIdList));

  const billingEntries = await db.select({
    clientId: billingEntriesTable.clientId,
    hours: billingEntriesTable.hours,
    amount: billingEntriesTable.amount,
    clientName: clientsTable.companyName,
  })
    .from(billingEntriesTable)
    .leftJoin(clientsTable, eq(billingEntriesTable.clientId, clientsTable.id))
    .where(and(...billingConditions));

  const byClientMap = new Map<string, { clientName: string; hours: number; amount: number; consultationCount: number }>();
  for (const e of billingEntries) {
    const existing = byClientMap.get(e.clientId) ?? { clientName: e.clientName || "—", hours: 0, amount: 0, consultationCount: 0 };
    byClientMap.set(e.clientId, {
      ...existing,
      hours: existing.hours + Number(e.hours),
      amount: existing.amount + Number(e.amount),
    });
  }
  for (const c of allCons) {
    if (!byClientMap.has(c.clientId)) continue;
    const existing = byClientMap.get(c.clientId)!;
    byClientMap.set(c.clientId, { ...existing, consultationCount: existing.consultationCount + 1 });
  }
  const billingByClient = [...byClientMap.entries()].map(([clientId, v]) => ({ clientId, ...v }))
    .sort((a, b) => b.amount - a.amount);

  return res.json({
    newCount,
    inProgressCount: inProgressList.length,
    closedCount: closedList.length,
    overdueCount: overdueList.length,
    avgResponseHours,
    perLawyerAvg,
    billingByClient,
  });
});

export default router;
