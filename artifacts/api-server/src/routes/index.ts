import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import adminRouter from "./admin";
import usersRouter from "./users";
import clientsRouter from "./clients";
import employeesRouter from "./employees";
import contractsRouter from "./contracts";
import consultationsRouter from "./consultations";
import topicsRouter from "./topics";
import documentsRouter from "./documents";
import tasksRouter from "./tasks";
import billingRouter from "./billing";
import calendarRouter from "./calendar";
import analyticsRouter from "./analytics";
import notificationsRouter from "./notifications";
import uploadRouter from "./upload";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use("/admin", adminRouter);
router.use("/users", usersRouter);
router.use("/clients", clientsRouter);
router.use("/clients/:clientId/contracts", contractsRouter);
router.use("/employees", employeesRouter);
router.use("/consultations", consultationsRouter);
router.use("/topics", topicsRouter);
router.use("/documents", documentsRouter);
router.use("/tasks", tasksRouter);
router.use("/billing", billingRouter);
router.use("/events", calendarRouter);
router.use("/analytics", analyticsRouter);
router.use("/notifications", notificationsRouter);
router.use("/upload", uploadRouter);

export default router;
