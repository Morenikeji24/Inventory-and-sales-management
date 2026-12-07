import { prisma } from "../../lib/prisma.js";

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
    return res.status(403).json({ error: "Unauthorized" });
  }
  const product = await prisma.product.create({ data: req.body });
  res.status(201).json({ product });
};

export const updateProduct = async (req, res) => {
  if (!isAuthorised(req.user)) {
    return res.status(403).json({ error: "Forbidden" });
  }
  const product = await prisma.product.update({
    where: { id: req.params.id },
    data: req.body,
  });
  res.json({ product });
};

export const deleteProduct = async (req, res) => {
  if (!isAuthorised(req.user)) {
    return res.status(403).json({ error: "Unauthorized" });
  }
  await prisma.product.delete({ where: { id: req.params.id } });
  res.status(204).send();
};
