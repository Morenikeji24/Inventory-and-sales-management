import { Router } from "express";
import asyncHandler from "../middleware/asyncHandler";
import * as auth from "../controllers/auth.controller.js";
import validate from "../middleware/validate.js";
import {
  loginStaffSchema,
  registerCustomerSchema,
  registerStaffSchema,
} from "../validators/auth.js";
import parseId from "../middleware/parseId.js";

const router = Router();

router.post(
  "/staff/register",
  validate(registerStaffSchema),
  asyncHandler(auth.registerStaff),
);
router.post(
  "/staff/login",
  validate(loginStaffSchema),
  asyncHandler(auth.loginStaff),
);
router.post(
  "/customer/register/:id",
  parseId("id"),
  validate(registerCustomerSchema),
  asyncHandler(auth.registerCustomer),
);
router.get("/user/:id", parseId("id"), asyncHandler(auth.currentUser));

export default router;
