import { Router } from "express";
import { authenticate } from "../middleware/auth.js";
import asyncHandler from "../middleware/asyncHandler.js";
import * as products from "../controllers/products.controller.js";
import validate from "../middleware/validate.js";
import {
  newProductSchema,
  updateProductSchema,
} from "../validators/products.js";
import parseId from "../middleware/parseId.js";
import { requireRole } from "../middleware/requireRole.js";

const router = Router();

router.use(authenticate);

router.get("/", asyncHandler(products.listProducts));

router.post(
  "/",
  requireRole("ADMIN", "MANAGER"),
  validate(newProductSchema),
  asyncHandler(products.createProduct),
);

router.patch(
  "/:id",
  parseId("id"),
  validate(updateProductSchema),
  asyncHandler(products.updateProduct),
);

router.get("/:id", parseId("id"), asyncHandler(products.getProduct));

router.delete("/:id", parseId("id"), asyncHandler(products.deleteProduct));

export default router;
