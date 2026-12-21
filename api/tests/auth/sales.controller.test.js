import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../../src/app.js";
import { prisma } from "../../lib/prisma.js";
import { expect, it, describe, vi, beforeEach, beforeAll } from "vitest";

vi.mock("../../lib/prisma.js", () => {
  const prisma = {
    product: { findUnique: vi.fn(), updateMany: vi.fn() },
    sale: { create: vi.fn(), findMany: vi.fn(), findUnique: vi.fn() },
    stockMovement: { createMany: vi.fn() },
    $transaction: vi.fn((fn) => fn(prisma)),
  };
  return { prisma };
});

beforeAll(() => {
  process.env.JWT_SECRET = "test-secret";
});

beforeEach(() => {
  vi.clearAllMocks();
});

const token = jwt.sign(
  { id: 7, email: "a@b.com", role: "STAFF" },
  "test-secret",
);
const auth = { Authorization: `Bearer ${token}` };

const adminAuth = {
  Authorization: `Bearer ${jwt.sign({ id: 1, email: "m@b.com", role: "ADMIN" }, "test-secret")}`,
};

const products = {
  1: { id: 1, name: "Cola", price: 200.5, stock: 50 },
  2: { id: 2, name: "Juice", price: 100, stock: 30 },
};

const validSale = {
  customerId: 2,
  items: [
    { productId: 1, quantity: 2 },
    { productId: 2, quantity: 1 },
  ],
};

const happyPath = () => {
  prisma.product.findUnique.mockImplementation(
    async ({ where }) => products[where.id] ?? null,
  );
  prisma.product.updateMany.mockResolvedValue({ count: 1 });
  prisma.sale.create.mockImplementation(async ({ data }) => ({
    id: 1,
    ...data,
  }));
};

describe("POST /api/sales (real controller)", () => {
  it("creates a sale, takes the stock and works out the total", async () => {
    happyPath();

    const res = await request(app).post("/api/sales").set(auth).send(validSale);

    expect(res.status).toBe(201);

    expect(prisma.product.updateMany).toHaveBeenCalledWith({
      where: { id: 1, stock: { gte: 2 } },
      data: { stock: { decrement: 2 } },
    });

    const { data } = prisma.sale.create.mock.calls[0][0];
    expect(data.total).toBe(501); // 200.50 x 2 + 100 x 1
    expect(data.items.create).toEqual([
      { productId: 1, quantity: 2, unitPrice: 200.5 },
      { productId: 2, quantity: 1, unitPrice: 100 },
    ]);
    expect(prisma.stockMovement.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          productId: 1,
          change: -2,
          reason: "SALE",
          staffId: 7,
          saleId: 1,
        }),
        expect.objectContaining({
          productId: 2,
          change: -1,
          reason: "SALE",
          staffId: 7,
          saleId: 1,
        }),
      ],
    });
  });

  it("takes the seller from the token, not the request body", async () => {
    happyPath();

    await request(app)
      .post("/api/sales")
      .set(auth)
      .send({ ...validSale, staffId: 999 });

    expect(prisma.sale.create.mock.calls[0][0].data.staffId).toBe(7);
  });

  it("allows a walk-in sale with no customer", async () => {
    happyPath();

    const res = await request(app)
      .post("/api/sales")
      .set(auth)
      .send({ items: validSale.items });

    expect(res.status).toBe(201);
    expect(prisma.sale.create.mock.calls[0][0].data.customerId).toBeUndefined();
  });

  it("returns 409 when there isn't enough stock, and saves no sale", async () => {
    happyPath();
    prisma.product.updateMany.mockResolvedValue({ count: 0 });

    const res = await request(app).post("/api/sales").set(auth).send(validSale);

    expect(res.status).toBe(409);
    expect(res.body.error).toEqual("Not enough stock for Cola");
    expect(prisma.sale.create).not.toHaveBeenCalled();
  });

  it("saves no sale when the second item is out of stock", async () => {
    happyPath();
    prisma.product.updateMany
      .mockResolvedValueOnce({ count: 1 })
      .mockResolvedValueOnce({ count: 0 });

    const res = await request(app).post("/api/sales").set(auth).send(validSale);

    expect(res.status).toBe(409);
    expect(res.body.error).toEqual("Not enough stock for Juice");
    expect(prisma.sale.create).not.toHaveBeenCalled();
  });

  it("returns 404 for a product that doesn't exist", async () => {
    happyPath();
    prisma.product.findUnique.mockResolvedValue(null);

    const res = await request(app).post("/api/sales").set(auth).send(validSale);

    expect(res.status).toBe(404);
    expect(prisma.product.updateMany).not.toHaveBeenCalled();
    expect(prisma.sale.create).not.toHaveBeenCalled();
  });

  // needs the P2003 case in your error handler
  it("returns 400 when the customer doesn't exist", async () => {
    happyPath();
    prisma.sale.create.mockRejectedValue({ code: "P2003" });

    const res = await request(app)
      .post("/api/sales")
      .set(auth)
      .send({ ...validSale, customerId: 999 });

    expect(res.status).toBe(400);
  });
});

describe("GET /api/sales (real controller)", () => {
  it("lists the latest sales without exposing customer passwords", async () => {
    prisma.sale.findMany.mockResolvedValue([{ id: 1, total: 501 }]);

    const res = await request(app).get("/api/sales").set(adminAuth);

    expect(res.status).toBe(200);
    expect(res.body.sales).toHaveLength(1);

    const query = prisma.sale.findMany.mock.calls[0][0];
    expect(query.orderBy).toEqual({ createdAt: "desc" });
    expect(query.take).toBe(50);
    expect(query.include.customer).not.toHaveProperty("password");
  });
});

describe("GET /api/sales/:id (real controller)", () => {
  it("returns the sale", async () => {
    prisma.sale.findUnique.mockResolvedValue({ id: 3, total: 501, items: [] });

    const res = await request(app).get("/api/sales/3").set(auth);

    expect(res.status).toBe(200);
    expect(res.body.sale.id).toBe(3);
    expect(prisma.sale.findUnique.mock.calls[0][0].where).toEqual({ id: 3 });
  });

  it("returns 404 for a sale that doesn't exist", async () => {
    prisma.sale.findUnique.mockResolvedValue(null);

    const res = await request(app).get("/api/sales/99").set(auth);

    expect(res.status).toBe(404);
    expect(res.body.error).toEqual("Sale doesn't exist");
  });
});
