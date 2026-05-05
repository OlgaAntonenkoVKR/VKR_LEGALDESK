import { Router } from "express";
import { db } from "@workspace/db";
import { employeesTable, usersTable, tasksTable, clientsTable } from "@workspace/db";
import { eq, count } from "drizzle-orm";
import { requireAuth } from "../middlewares/authMiddleware";

const router = Router();

router.use(requireAuth);

router.get("/", async (req, res) => {
  

  const rows = await db.select({
    id: employeesTable.id,
    userId: employeesTable.userId,
    specializations: employeesTable.specializations,
    fullName: usersTable.fullName,
    email: usersTable.email,
    phone: usersTable.phone,
    createdAt: employeesTable.createdAt,
  })
    .from(employeesTable)
    .leftJoin(usersTable, eq(employeesTable.userId, usersTable.id));

  const result = await Promise.all(rows.map(async (emp) => {
    const [activeTasks] = await db.select({ count: count() }).from(tasksTable)
      .where(eq(tasksTable.assignedToId, emp.userId));
    const [activeClients] = await db.select({ count: count() }).from(clientsTable)
      .where(eq(clientsTable.assignedLawyerId, emp.userId));
    return {
      ...emp,
      activeTasksCount: Number(activeTasks?.count ?? 0),
      activeClientsCount: Number(activeClients?.count ?? 0),
    };
  }));

  return res.json(result);
});

router.post("/", async (req, res) => {
  

  const { fullName, email, phone, specializations } = req.body;

  const [user] = await db.insert(usersTable).values({
    email,
    fullName,
    phone,
    role: "lawyer",
  }).returning();

  const [emp] = await db.insert(employeesTable).values({
    userId: user.id,
    specializations: specializations || [],
  }).returning();

  return res.status(201).json({ ...emp, fullName, email, phone });
});

router.get("/:employeeId", async (req, res) => {
  const { employeeId } = req.params;
  const [emp] = await db.select({
    id: employeesTable.id,
    userId: employeesTable.userId,
    specializations: employeesTable.specializations,
    fullName: usersTable.fullName,
    email: usersTable.email,
    phone: usersTable.phone,
    createdAt: employeesTable.createdAt,
  })
    .from(employeesTable)
    .leftJoin(usersTable, eq(employeesTable.userId, usersTable.id))
    .where(eq(employeesTable.id, employeeId));

  if (!emp) return res.status(404).json({ error: "Not found" });

  const [activeTasks] = await db.select({ count: count() }).from(tasksTable)
    .where(eq(tasksTable.assignedToId, emp.userId));
  const [activeClients] = await db.select({ count: count() }).from(clientsTable)
    .where(eq(clientsTable.assignedLawyerId, emp.userId));

  return res.json({
    ...emp,
    activeTasksCount: Number(activeTasks?.count ?? 0),
    activeClientsCount: Number(activeClients?.count ?? 0),
  });
});

export default router;
