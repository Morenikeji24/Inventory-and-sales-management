import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../../src/app.js";
import * as products from "../../src/controllers/products.controller.js";
import { expect, describe, it, vi, beforeAll, beforeEach } from "vitest";

vi.mock("../../src/controllers/products.controller.js", () => ({
  listProducts: vi.fn((req, res) => res.json({ products: [] })),
  getProduct: vi.fn((req, res) => res.json({ product: { id: 1 } })),
  createProduct: vi.fn((req, res) =>
    res.status(201).json({ product: { id: 1 } }),
  ),
  updateProduct: vi.fn((req, res) => res.json({ product: { id: 1 } })),
  deleteProduct: vi.fn((req, res) => res.status(204).send()),
  lowStock: vi.fn((req, res) => res.json({ products: [] })),
  stockHistory: vi.fn((req, res) => res.json({ movements: [] })),
}));

vi.mock("../../lib/prisma.js", () => ({ prisma: {} }));

beforeAll(() => {
  process.env.JWT_SECRET = "test-secret";
});

beforeEach(() => {
  vi.clearAllMocks();
});

const token = jwt.sign(
  { id: 1, email: "a@b.com", role: "ADMIN" },
  "test-secret",
);
const adminAuth = { Authorization: `Bearer ${token}` };

const staffAuth = {
  Authorization: `Bearer ${jwt.sign({ id: 2, email: "s@b.com", role: "STAFF" }, "test-secret")}`,
};

const validProduct = {
  name: "Cola 50cl",
  description: "Soft drink",
  producer: "FizzCo",
  price: 200,
  stock: 50,
  categoryId: 1,
};

describe("Authentication on all product routes", () => {
  it.each([
    ["get", "/api/products"],
    ["post", "/api/products"],
    ["get", "/api/products/1"],
    ["patch", "/api/products/1"],
    ["delete", "/api/products/1"],
    ["get", "/api/products/low-stock"],
    ["get", "/api/products/1/movements"],
  ])("%s %s rejects a request with no token", async (method, url) => {
    const res = await request(app)[method](url);

    expect(res.status).toBe(401);
    expect(products.listProducts).not.toHaveBeenCalled();
    expect(products.getProduct).not.toHaveBeenCalled();
    expect(products.createProduct).not.toHaveBeenCalled();
    expect(products.updateProduct).not.toHaveBeenCalled();
    expect(products.deleteProduct).not.toHaveBeenCalled();
  });
});

describe("id checks", () => {
  it.each([
    ["get", products.getProduct],
    ["patch", products.updateProduct],
    ["delete", products.deleteProduct],
  ])("%s rejects an invalid id", async (method, controller) => {
    const res = await request(app)[method]("/api/products/abc").set(adminAuth);

    expect(res.status).toBe(400);
    expect(controller).not.toHaveBeenCalled();
  });

  it("Passes the id to the controller as a number", async () => {
    await request(app).get("/api/products/5").set(adminAuth);

    expect(products.getProduct.mock.calls[0][0].params.id).toBe(5);
  });
});

describe("GET /api/products", () => {
  it("Reaches listProducts", async () => {
    const res = await request(app).get("/api/products").set(adminAuth);

    expect(res.status).toBe(200);
    expect(products.listProducts).toHaveResolvedTimes(1);
  });
});

describe("POST /api/products", () => {
  it.each([
    ["a missing name", { ...validProduct, name: undefined }],
    ["a negative price", { ...validProduct, price: -5 }],
    ["a negative stock", { ...validProduct, stock: -1 }],
    [
      "a categoryId that isn't a whole number",
      { ...validProduct, categoryId: 1.5 },
    ],
  ])("rejects %s", async (_, body) => {
    const res = await request(app)
      .post("/api/products")
      .set(adminAuth)
      .send(body);

    expect(res.status).toBe(400);
    expect(products.createProduct).not.toHaveBeenCalled();
  });

  it("Creates a product", async () => {
    const res = await request(app)
      .post("/api/products")
      .set(adminAuth)
      .send(validProduct);

    expect(res.status).toBe(201);
    expect(products.createProduct).toHaveBeenCalledTimes(1);
  });

  it("Defaults stock to 0 when it isn't sent", async () => {
    await request(app)
      .post("/api/products")
      .set(adminAuth)
      .send({ ...validProduct, stock: undefined });

    expect(products.createProduct.mock.calls[0][0].body.stock).toBe(0);
  });
});

describe("PATCH /api/products/:id", () => {
  it("Rejects a negative stock", async () => {
    const res = await request(app)
      .patch("/api/products/1")
      .set(adminAuth)
      .send({ stock: -5 });

    expect(res.status).toBe(400);
    expect(products.updateProduct).not.toHaveBeenCalled();
  });

  it("Rejects a stock that isn't a whole number", async () => {
    const res = await request(app)
      .patch("/api/products/1")
      .set(adminAuth)
      .send({ stock: 1.5 });

    expect(res.status).toBe(400);
    expect(products.updateProduct).not.toHaveBeenCalled();
  });

  it("Updates only the fields that were sent", async () => {
    const res = await request(app)
      .patch("/api/products/1")
      .set(adminAuth)
      .send({ price: 250 });

    expect(products.updateProduct.mock.calls[0][0].body).toEqual({
      price: 250,
    });
  });

  it("Allows stock to be updated", async () => {
    const res = await request(app)
      .patch("/api/products/1")
      .set(adminAuth)
      .send({ stock: 75 });

    expect(res.status).toBe(200);
    expect(products.updateProduct.mock.calls[0][0].body).toEqual({ stock: 75 });
  });

  it("Drops fields that aren't in the schema", async () => {
    const res = await request(app)
      .patch("/api/products/1")
      .set(adminAuth)
      .send({ stock: 250, hacker: true });

    expect(products.updateProduct.mock.calls[0][0].body).toEqual({
      stock: 250,
    });
  });
});

describe("DELETE /api/products/:id", () => {
  it("Deletes a product", async () => {
    const res = await request(app).delete("/api/products/1").set(adminAuth);

    expect(res.status).toBe(204);
    expect(products.deleteProduct).toHaveBeenCalledTimes(1);
  });
});

describe("GET /api/products/low-stock", () => {
  it("Rejects a user who isn't a manager or admin", async () => {
    const res = await request(app)
      .get("/api/products/low-stock")
      .set(staffAuth);

    expect(res.status).toBe(403);
    expect(products.lowStock).not.toHaveBeenCalled();
  });

  it("Reaches low-stock and isn't mistaken for an id", async () => {
    const res = await request(app)
      .get("/api/products/low-stock")
      .set(adminAuth);

    expect(res.status).toBe(200);
    expect(products.lowStock).toHaveBeenCalledTimes(1);
    expect(products.getProduct).not.toHaveBeenCalled();
  });
});

describe("GET /api/products/:id/movements", () => {
  it("Rejects a user who isn't a manager or admin", async () => {
    const res = await request(app)
      .get("/api/products/2/movements")
      .set(staffAuth);

    expect(res.status).toBe(403);
    expect(products.stockHistory).not.toHaveBeenCalled();
  });

  it("Rejects an invalid id", async () => {
    const res = await request(app)
      .get("/api/products/abc/movements")
      .set(adminAuth);

    expect(res.status).toBe(400);
    expect(products.stockHistory).not.toHaveBeenCalled();
  });

  it("Reaches stockHistory with the id as a number", async () => {
    const res = await request(app)
      .get("/api/products/2/movements")
      .set(adminAuth);

    expect(res.status).toBe(200);
    expect(products.stockHistory).toHaveBeenCalledTimes(1);
    expect(products.stockHistory.mock.calls[0][0].params.id).toBe(2);
  });
});
