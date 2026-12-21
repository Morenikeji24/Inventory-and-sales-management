import { prisma } from "../../lib/prisma.js";
import { httpError } from "../utils/httpError.js";

const isAuthorised = (user) => ["MANAGER", "ADMIN"].includes(user?.role);

export const listProducts = async (req, res) => {
  const products = await prisma.product.findMany({
    orderBy: { name: "asc" },
    include: { category: true },
  });
  res.json({ products });
};

export const getProduct = async (req, res) => {
  const product = await prisma.product.findUnique({
    where: { id: req.params.id },
    include: { category: true },
  });
  if (!product) {
    return res.status(404).json({ error: "Product doesn't exist" });
  }
  res.json({ product });
};

export const createProduct = async (req, res) => {
  if (!isAuthorised(req.user)) {
    return res.status(403).json({ error: "Forbidden" });
  }
  const product = await prisma.$transaction(async (tx) => {
    const created = await tx.product.create({ data: req.body });
    if (created.stock > 0) {
      await tx.stockMovement.create({
        data: {
          productId: created.id,
          change: created.stock,
          stockAfter: created.stock,
          reason: "INITIAL",
          staffId: req.user.id,
        },
      });
    }
    return created;
  });
  res.status(201).json({ product });
};

export const updateProduct = async (req, res) => {
  if (!isAuthorised(req.user)) {
    return res.status(403).json({ error: "Forbidden" });
  }
  const id = req.params.id;
  const product = await prisma.$transaction(async (tx) => {
    const before = await tx.product.findUnique({ where: { id } });
    if (!before) throw httpError(404, "Product doesn't exist");

    const updated = await tx.product.update({ where: { id }, data: req.body });

    if (updated.stock !== before.stock) {
      await tx.stockMovement.create({
        data: {
          productId: id,
          change: updated.stock - before.stock,
          stockAfter: updated.stock,
          reason: "ADJUSTMENT",
          staffId: req.user.id,
        },
      });
    }
    return updated;
  });
  res.json({ product });
};

export const deleteProduct = async (req, res) => {
  if (!isAuthorised(req.user)) {
    return res.status(403).json({ error: "Forbidden" });
  }
  await prisma.product.delete({ where: { id: req.params.id } });
  res.status(204).send();
};

export const lowStock = async (req, res) => {
  const threshold = Number(req.query.threshold ?? 10);
  if (!Number.isInteger(threshold) || threshold < 0) {
    return res.status(400).json({ error: "Invalid threshold" });
  }
  const products = await prisma.product.findMany({
    where: { stock: { lte: threshold } },
    orderBy: { stock: "asc" },
  });
  res.json({ products });
};

export const stockHistory = async (req, res) => {
  const movements = await prisma.stockMovement.findMany({
    where: { productId: req.params.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      staff: { select: { id: true, firstName: true, lastName: true } },
    },
  });
  res.json({ movements });
};
