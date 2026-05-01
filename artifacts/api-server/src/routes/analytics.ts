import { Router } from "express";
import { db } from "@workspace/db";
import {
  clientsTable, usersTable, consultationsTable, tasksTable,
  billingEntriesTable,
} from "@workspace/db";
import { eq, count, sum, sql } from "drizzle-orm";
import { getAuth } from "@clerk/express";

const router = Router();

router.get("/overview", async (req, res) => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });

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
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });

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

export default router;
