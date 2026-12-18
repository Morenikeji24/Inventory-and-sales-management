import { Router } from "express";
import { authenticate } from "../middleware/auth.js";
import asyncHandler from "../middleware/asyncHandler.js";
import * as sales from "../controllers/sales.controller";
import validate from "../middleware/validate.js";
import { createSaleSchema } from "../validators/sales.js";
import parseId from "../middleware/parseId.js";
import { requireRole } from "../middleware/requireRole.js";

const router = Router();

router.use(authenticate);

router.get("/", requireRole("ADMIN"), asyncHandler(sales.listSales));
router.post("/", validate(createSaleSchema), asyncHandler(sales.createSale));
router.get("/:id", parseId("id"), asyncHandler(sales.getSale));

export default router;
