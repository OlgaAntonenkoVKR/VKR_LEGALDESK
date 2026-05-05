import { Router } from "express";
import { db } from "@workspace/db";
import { topicsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth } from "../middlewares/authMiddleware";

const router = Router();

router.use(requireAuth);

router.get("/", async (req, res) => {
  

  const { legalArea } = req.query as { legalArea?: string };
  const topics = legalArea
    ? await db.select().from(topicsTable).where(eq(topicsTable.legalArea, legalArea as any))
    : await db.select().from(topicsTable);
  return res.json(topics);
});

router.post("/", async (req, res) => {
  
  const { name, legalArea } = req.body;
  const [topic] = await db.insert(topicsTable).values({ name, legalArea }).returning();
  return res.status(201).json(topic);
});

export default router;
