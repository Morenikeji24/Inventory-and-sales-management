import * as z from "zod";

const productFields = z.object({
  name: z.string().trim().min(1),
  description: z.string().trim(),
  producer: z.string().trim().min(1),
  price: z.coerce.number().positive(),
  stock: z.number().int().min(0),
  categoryId: z.number().int().positive(),
});

export const newProductSchema = productFields.extend({
  stock: z.number().int().min(0).default(0),
});

export const updateProductSchema = productFields.partial();
