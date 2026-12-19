import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../../src/app.js";
import * as sales from "../../src/controllers/sales.controller.js";
import { expect, it, describe, vi, beforeEach, beforeAll } from "vitest";

vi.mock("../../src/controllers/sales.controller.js", () => ({
  createSale: vi.fn((req, res) => res.status(201).json({ sale: { id: 1 } })),
  listSales: vi.fn((req, res) => res.json({ sales: [] })),
  getSale: vi.fn((req, res) => res.json({ sale: { id: 1 } })),
}));

vi.mock("../../lib/prisma.js", () => ({ prisma: {} }));

beforeAll(() => {
  process.env.JWT_SECRET = "test-secret";
});

beforeEach(() => {
  vi.clearAllMocks();
});

const token = jwt.sign(
  { id: 1, email: "a@b.com", role: "STAFF" },
  "test-secret",
);
const auth = { Authorization: `Bearer ${token}` };
const managerAuth = {
  Authorization: `Bearer ${jwt.sign({ id: 1, email: "m@b.com", role: "MANAGER" }, "test-secret")}`,
};
const adminAuth = {
  Authorization: `Bearer ${jwt.sign({ id: 1, email: "m@b.com", role: "ADMIN" }, "test-secret")}`,
};

const validSale = {
  customerId: 2,
  items: [
    { productId: 1, quantity: 2 },
    { productId: 2, quantity: 1 },
  ],
};

describe("Authentication on every sales route", () => {
  it.each([
    ["post", "/api/sales"],
    ["get", "/api/sales"],
    ["get", "/api/sales/1"],
  ])("%s %s rejects a request with no token", async (method, url) => {
    const res = await request(app)[method](url);

    expect(res.status).toBe(401);
    expect(sales.createSale).not.toHaveBeenCalled();
    expect(sales.getSale).not.toHaveBeenCalled();
    expect(sales.listSales).not.toHaveBeenCalled();
  });
});

describe("POST /api/sales", () => {
  it.each([
    ["missing items", { customerId: 2 }],
    ["an empty items list", { items: [] }],
    ["a quantity of 0", { items: [{ productId: 1, quantity: 0 }] }][
      ("a negative quantity", { items: [{ productId: 1, quantity: -3 }] })
    ],
    [("a fractional quantity", { items: [{ productId: 1, quantity: 1.5 }] })],
    ["invalid product id", { items: [{ productId: "abc", quantity: 3 }] }],
    [
      "the same product twice",
      {
        items: [
          { productId: 1, quantity: 2 },
          { productId: 1, quantity: 2 },
        ],
      },
    ],
    ["an invalid customer id", { ...validSale, customerId: -3 }],
  ])("rejects %s", async (_, body) => {
    const res = await request(app).post("/api/sales").set(auth).send(body);

    expect(res.status).toBe(400);
    expect(sales.createSale).not.toHaveBeenCalled();
  });
  it("creates a sale", async () => {
    const res = await request(app).post("/api/sales").set(auth).send(validSale);

    expect(res.status).toBe(201);
    expect(sales.createSale).toHaveBeenCalledTimes(1);
    expect(sales.createSale.mock.calls[0][0].body).toEqual(validSale);
  });

  it("allows a walk-in sale with no customer", async () => {
    const res = await request(app)
      .post("/api/sales")
      .set(auth)
      .send({ items: validSale.items });

    expect(res.status).toBe(201);
    expect(sales.createSale).toHaveBeenCalledTimes(1);
  });
});

describe("GET /api/sales", () => {
  it("Does not reach listSales", async () => {
    const res = await request(app).get("/api/sales").set(auth);

    expect(res.status).toBe(403);
    expect(sales.listSales).not.toHaveBeenCalled();
  });

  it("reaches listSales", async () => {
    const res = await request(app).get("/api/sales").set(adminAuth);

    expect(res.status).toBe(200);
    expect(sales.listSales).toHaveBeenCalledTimes(1);
  });
});

describe("GET /api/sales/:id", () => {
  it("rejects an invalid id", async () => {
    const res = await request(app).get("/api/sales/abc").set(auth);

    expect(res.status).toBe(400);
    expect(sales.getSale).not.toHaveBeenCalled();
  });

  it("passes the id to the controller as a number", async () => {
    await request(app).get("/api/sales/5").set(auth);

    expect(sales.getSale.mock.calls[0][0].params.id).toBe(5);
  });
});
