import { Router } from "express";
import { getAuth } from "@clerk/express";

const router = Router();

router.post("/broadcast", async (req, res) => {
  const { userId: clerkId } = getAuth(req);
  if (!clerkId) return res.status(401).json({ error: "Unauthorized" });

  const { subject, message, clientIds } = req.body;

  req.log?.info({ subject, clientIds: clientIds?.length }, "Broadcast sent (simulated)");

  return res.json({ sent: clientIds?.length ?? 0, failed: 0 });
});

export default router;
