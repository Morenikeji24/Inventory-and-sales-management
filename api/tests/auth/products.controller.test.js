import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../../src/app.js";
import { prisma } from "../../lib/prisma.js";
import { expect, it, describe, vi, beforeEach, beforeAll } from "vitest";

vi.mock("../../lib/prisma.js", () => {
  const prisma = {
    product: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    stockMovement: { create: vi.fn(), findMany: vi.fn() },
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

const tokenFor = (role) =>
  jwt.sign({ id: 1, email: "a@b.com", role }, "test-secret");
const asAdmin = { Authorization: `Bearer ${tokenFor("ADMIN")}` };
const asManager = { Authorization: `Bearer ${tokenFor("MANAGER")}` };
const asOther = { Authorization: `Bearer ${tokenFor("STAFF")}` };

const product = { id: 1, name: "Cola 50cl", stock: 50 };
const validProduct = {
  name: "Cola 50cl",
  description: "Soft drink",
  producer: "FizzCo",
  price: 200,
  stock: 50,
  categoryId: 1,
};

describe("GET /api/products", () => {
  it("lists products sorted by name, with categories", async () => {
    prisma.product.findMany.mockResolvedValue([product]);

    const res = await request(app).get("/api/products").set(asOther);

    expect(res.status).toBe(200);
    expect(res.body.products).toHaveLength(1);
    expect(prisma.product.findMany).toHaveBeenCalledWith({
      orderBy: { name: "asc" },
      include: { category: true },
    });
  });
});

describe("GET /api/products/:id", () => {
  it("returns the product", async () => {
    prisma.product.findUnique.mockResolvedValue(product);

    const res = await request(app).get("/api/products/1").set(asOther);

    expect(res.status).toBe(200);
    expect(res.body.product.id).toBe(1);
    expect(prisma.product.findUnique.mock.calls[0][0].where).toEqual({ id: 1 });
  });

  it("returns 404 for a product that doesn't exist", async () => {
    prisma.product.findUnique.mockResolvedValue(null);

    const res = await request(app).get("/api/products/99").set(asOther);

    expect(res.status).toBe(404);
    expect(res.body.error).toEqual("Product doesn't exist");
  });
});

describe("POST /api/products", () => {
  it("rejects a user who isn't a manager or admin", async () => {
    const res = await request(app)
      .post("/api/products")
      .set(asOther)
      .send(validProduct);

    expect(res.status).toBe(403);
    expect(prisma.product.create).not.toHaveBeenCalled();
  });

  it.each([
    ["admin", asAdmin],
    ["manager", asManager],
  ])("lets a %s create a product", async (_, headers) => {
    prisma.product.create.mockResolvedValue({ id: 1, ...validProduct });

    const res = await request(app)
      .post("/api/products")
      .set(headers)
      .send(validProduct);

    expect(res.status).toBe(201);
    expect(res.body.product.name).toEqual("Cola 50cl");
    expect(prisma.product.create).toHaveBeenCalledWith({ data: validProduct });
  });

  it("returns 409 for a duplicate product from the same producer", async () => {
    prisma.product.create.mockRejectedValue({ code: "P2002" });

    const res = await request(app)
      .post("/api/products")
      .set(asAdmin)
      .send(validProduct);

    expect(res.status).toBe(409);
    expect(res.body.error).toEqual("Already exists");
  });

  it("returns 400 when the category doesn't exist", async () => {
    prisma.product.create.mockRejectedValue({ code: "P2003" });

    const res = await request(app)
      .post("/api/products")
      .set(asAdmin)
      .send({ ...validProduct, categoryId: 999 });

    expect(res.status).toBe(400);
  });

  it("records the starting stock as an INITIAL movement", async () => {
    prisma.product.create.mockResolvedValue({ id: 1, ...validProduct });

    await request(app).post("/api/products").set(asAdmin).send(validProduct);

    expect(prisma.stockMovement.create).toHaveBeenCalledWith({
      data: {
        productId: 1,
        change: 50,
        stockAfter: 50,
        reason: "INITIAL",
        staffId: 1,
      },
    });
  });

  it("records no movement when the starting stock is 0", async () => {
    prisma.product.create.mockResolvedValue({
      id: 1,
      ...validProduct,
      stock: 0,
    });

    const res = await request(app)
      .post("/api/products")
      .set(asAdmin)
      .send({ ...validProduct, stock: 0 });

    expect(res.status).toBe(201);
    expect(prisma.stockMovement.create).not.toHaveBeenCalled();
  });
});

describe("PATCH /api/products/:id", () => {
  it("rejects a user who isn't a manager or admin", async () => {
    const res = await request(app)
      .patch("/api/products/1")
      .set(asOther)
      .send({ stock: 75 });

    expect(res.status).toBe(403);
    expect(prisma.product.update).not.toHaveBeenCalled();
  });

  it("updates the stock and records an adjustment", async () => {
    prisma.product.findUnique.mockResolvedValue(product);
    prisma.product.update.mockResolvedValue({ ...product, stock: 75 });

    const res = await request(app)
      .patch("/api/products/1")
      .set(asManager)
      .send({ stock: 75 });

    expect(res.status).toBe(200);
    expect(res.body.product.stock).toBe(75);
    expect(prisma.product.update).toHaveBeenCalledWith({
      where: { id: 1 },
      data: { stock: 75 },
    });
    expect(prisma.stockMovement.create).toHaveBeenCalledWith({
      data: {
        productId: 1,
        change: 25,
        stockAfter: 75,
        reason: "ADJUSTMENT",
        staffId: 1,
      },
    });
  });

  it("Records no movement when only the price changes", async () => {
    prisma.product.findUnique.mockResolvedValue(product);
    prisma.product.update.mockResolvedValue({ ...product, price: 250 });

    const res = await request(app)
      .patch("/api/products/1")
      .set(asAdmin)
      .send({ price: 250 });

    expect(res.status).toBe(200);
    expect(prisma.stockMovement.create).not.toHaveBeenCalled();
  });

  it("returns 404 for a product that doesn't exist", async () => {
    prisma.product.findUnique.mockResolvedValue(null);

    const res = await request(app)
      .patch("/api/products/99")
      .set(asAdmin)
      .send({ price: 250 });

    expect(res.status).toBe(404);
    expect(res.body.error).toEqual("Product doesn't exist");
    expect(prisma.product.update).not.toHaveBeenCalled();
  });
});

describe("DELETE /api/products/:id", () => {
  it("rejects a user who isn't a manager or admin", async () => {
    const res = await request(app).delete("/api/products/1").set(asOther);

    expect(res.status).toBe(403);
    expect(prisma.product.delete).not.toHaveBeenCalled();
  });

  it("deletes the product", async () => {
    prisma.product.delete.mockResolvedValue(product);

    const res = await request(app).delete("/api/products/1").set(asAdmin);

    expect(res.status).toBe(204);
    expect(prisma.product.delete).toHaveBeenCalledWith({ where: { id: 1 } });
  });

  it("returns 404 for a product that doesn't exist", async () => {
    prisma.product.delete.mockRejectedValue({ code: "P2025" });

    const res = await request(app).delete("/api/products/99").set(asAdmin);

    expect(res.status).toBe(404);
  });
});

describe("GET /api/products/low-stock", () => {
  it("uses a default threshold of 10", async () => {
    prisma.product.findMany.mockResolvedValue([]);

    const res = await request(app)
      .get("/api/products/low-stock")
      .set(asManager);

    expect(res.status).toBe(200);
    expect(prisma.product.findMany).toHaveBeenCalledWith({
      where: { stock: { lte: 10 } },
      orderBy: { stock: "asc" },
    });
  });

  it("uses the threshold from the query", async () => {
    prisma.product.findMany.mockResolvedValue([]);

    await request(app)
      .get("/api/products/low-stock?threshold=5")
      .set(asManager);

    expect(prisma.product.findMany.mock.calls[0][0].where).toEqual({
      stock: { lte: 5 },
    });
  });

  it.each(["abc", "-1", "2.5"])("rejects threshold %s", async (value) => {
    const res = await request(app)
      .get(`/api/products/low-stock?threshold=${value}`)
      .set(asManager);

    expect(res.status).toBe(400);
    expect(prisma.product.findMany).not.toHaveBeenCalled();
  });
});

describe("GET /api/products/:id/movements", () => {
  it("returns the latest movements without exposing staff passwords", async () => {
    prisma.stockMovement.findMany.mockResolvedValue([{ id: 1, change: 50 }]);

    const res = await request(app)
      .get("/api/products/1/movements")
      .set(asManager);

    expect(res.status).toBe(200);
    expect(res.body.movements).toHaveLength(1);

    const query = prisma.stockMovement.findMany.mock.calls[0][0];
    expect(query.where).toEqual({ productId: 1 });
    expect(query.orderBy).toEqual({ createdAt: "desc" });
    expect(query.take).toBe(50);
    expect(query.include.staff.select).not.toHaveProperty("password");
  });
});
