import * as z from "zod";

export const registerStaffSchema = z.object({
  firstName: z.string().trim(),
  middleName: z.string().trim(),
  lastName: z.string().trim(),
  email: z.string().trim().email(),
  phone: z.e164(),
  password: z.string().min(8).max(20),
});

export const registerCustomerSchema = z.object({
  firstName: z.string().trim(),
  middleName: z.string().trim(),
  lastName: z.string().trim(),
  email: z.string().trim().email(),
  phone: z.e164(),
  password: z.string().min(8).max(20),
  birthDate: z.iso.date(),
});

export const loginStaffSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
});
