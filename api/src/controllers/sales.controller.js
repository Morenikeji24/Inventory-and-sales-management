import { prisma } from "../../lib/prisma.js";
import { httpError } from "../utils/httpError.js";

const customerFields = { id: true, firstName: true, lastName: true };

export const createSale = async (req, res) => {
  const { customerId, items } = req.body;

  const sale = await prisma.$transaction(async (tx) => {
    let totalInKobo = 0;
    const saleItems = [];
    const movements = [];

    for (const { productId, quantity } of items) {
      const product = await tx.product.findUnique({ where: { id: productId } });
      if (!product) {
        throw httpError(404, `Product ${productId} doesn't exist`);
      }

      const result = await tx.product.updateMany({
        where: { id: productId, stock: { gte: quantity } },
        data: { stock: { decrement: quantity } },
      });
      if (result.count === 0) {
        throw httpError(409, `Not enough stock for ${product.name}`);
      }

      const after = await tx.product.findUnique({ where: { id: productId } });
      movements.push({
        productId,
        change: -quantity,
        stockAfter: after.stock,
        reason: "SALE",
        staffId: req.user.id,
      });

      totalInKobo += Math.round(Number(product.price) * 100) * quantity;
      saleItems.push({ productId, quantity, unitPrice: product.price });
    }

    const created = await tx.sale.create({
      data: {
        staffId: req.user.id,
        customerId,
        total: totalInKobo / 100,
        items: { create: saleItems },
      },
      include: { items: true },
    });

    await tx.stockMovement.createMany({
      data: movements.map((m) => ({ ...m, saleId: created.id })),
    });

    return created;
  });

  res.status(201).json({ sale });
};

export const listSales = async (req, res) => {
  const sales = await prisma.sale.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      customer: customerFields,
    },
  });
  res.json({ sales });
};

export const getSale = async (req, res) => {
  const sale = await prisma.sale.findUnique({
    where: { id: req.params.id },
    include: {
      customer: { select: customerFields },
      items: { include: { product: { select: { id: true, name: true } } } },
    },
  });
  if (!sale) {
    return res.status(404).json({ error: "Sale doesn't exist" });
  }
  res.json({ sale });
};
