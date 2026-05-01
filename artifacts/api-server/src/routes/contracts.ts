import { Router } from "express";
import { db } from "@workspace/db";
import { contractsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { getAuth } from "@clerk/express";

const router = Router({ mergeParams: true });

router.get("/", async (req, res) => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });
  const { clientId } = req.params;
  const contracts = await db.select().from(contractsTable)
    .where(eq(contractsTable.clientId, clientId));
  return res.json(contracts);
});

router.post("/", async (req, res) => {
  const { clientId } = req.params;
  const { title, hourlyRate, subscriptionHours, startDate, endDate, isActive, notes } = req.body;
  const [contract] = await db.insert(contractsTable).values({
    clientId,
    title,
    hourlyRate: String(hourlyRate),
    subscriptionHours,
    startDate,
    endDate,
    isActive: isActive ?? true,
    notes,
  }).returning();
  return res.status(201).json(contract);
});

router.get("/active", async (req, res) => {
  const { clientId } = req.params;
  const [contract] = await db.select().from(contractsTable)
    .where(and(eq(contractsTable.clientId, clientId), eq(contractsTable.isActive, true)))
    .limit(1);
  if (!contract) return res.status(404).json({ error: "No active contract" });
  return res.json(contract);
});

export default router;
