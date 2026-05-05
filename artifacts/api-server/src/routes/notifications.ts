import { Router } from "express";
import { requireAuth } from "../middlewares/authMiddleware";

const router = Router();

router.use(requireAuth);

router.post("/broadcast", async (req, res) => {
  

  const { subject, message, clientIds } = req.body;

  req.log?.info({ subject, clientIds: clientIds?.length }, "Broadcast sent (simulated)");

  return res.json({ sent: clientIds?.length ?? 0, failed: 0 });
});

export default router;
