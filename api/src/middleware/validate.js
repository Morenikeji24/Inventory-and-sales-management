import z from "zod";
export default (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);
  if (!result.success) {
    return res.status(400).json({
      error: "validation failed",
      details: z.flattenError(result.error).fieldErrors,
    });
  }
  req.body = result.data;
  next();
};
