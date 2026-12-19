import { Router } from "express";
import asyncHandler from "../middleware/asyncHandler";
import * as auth from "../controllers/auth.controller.js";
import validate from "../middleware/validate.js";
import {
  loginStaffSchema,
  registerCustomerSchema,
  registerStaffSchema,
} from "../validators/auth.js";
import { authenticate } from "../middleware/auth.js";
import rateLimit from "express-rate-limit";
import { requireRole } from "../middleware/requireRole.js";

const router = Router();

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  message: { error: "Too many attempts, try again later" },
});

router.post(
  "/staff/register",
  authenticate,
  requireRole("ADMIN"),
  validate(registerStaffSchema),
  asyncHandler(auth.registerStaff),
);
router.post(
  "/staff/login",
  authLimiter,
  validate(loginStaffSchema),
  asyncHandler(auth.loginStaff),
);
router.post(
  "/customer/register",
  authenticate,
  validate(registerCustomerSchema),
  asyncHandler(auth.registerCustomer),
);
router.get("/user", authenticate, asyncHandler(auth.currentUser));

export default router;
