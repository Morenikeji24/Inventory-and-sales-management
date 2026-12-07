import request from "supertest";
import jwt from "jsonwebtoken";
import app from "../../src/app.js";
import {
  currentUser,
  loginStaff,
  registerCustomer,
  registerStaff,
} from "../../src/controllers/auth.controller.js";
import { expect, it, describe, vi, beforeEach, beforeAll } from "vitest";

vi.mock("../../src/controllers/auth.controller.js", () => ({
  registerStaff: vi.fn((req, res) =>
    res.status(201).json({ user: { id: 1 }, token: "fake-token" }),
  ),
  registerCustomer: vi.fn((req, res) => {
    res.status(201).json({ message: "Customer successfully registered" });
  }),
  loginStaff: vi.fn((req, res) => {
    res.json({ user: { id: 1 }, token: "fake-token" });
  }),
  currentUser: vi.fn((req, res) => {
    res.json({ user: { id: 1 } });
  }),
}));

beforeEach(() => {
  vi.clearAllMocks();
});

beforeAll(() => {
  process.env.JWT_SECRET = "test-secret";
});

const token = jwt.sign(
  { id: 1, email: "a@b.com", role: "ADMIN" },
  "test-secret",
);
const authHeader = { Authorization: `Bearer ${token}` };

const customerBody = {
  firstName: "John",
  middleName: "Paul",
  lastName: "Doe",
  email: "John@gmail.com",
  phone: "+1555555555",
  password: "12345678",
  birthDate: "2020-01-01",
};

describe("POST /api/auth/staff/register", () => {
  it("Rejects an invalid email", async () => {
    const res = await request(app).post("/api/auth/staff/register").send({
      firstName: "John",
      middleName: "Paul",
      lastName: "Doe",
      email: "not-an-email",
      phone: "+1555555555",
      password: "12345678",
    });

    expect(res.status).toBe(400);
    expect(registerStaff).not.toHaveBeenCalled();
  });

  it("Rejects an invalid password", async () => {
    const res = await request(app).post("/api/auth/staff/register").send({
      firstName: "John",
      middleName: "Paul",
      lastName: "Doe",
      email: "John@gmail.com",
      phone: "+1555555555",
      password: "12345",
    });

    expect(res.status).toBe(400);
    expect(registerStaff).not.toHaveBeenCalled();
  });

  it("Rejects an invalid phone number", async () => {
    const res = await request(app).post("/api/auth/staff/register").send({
      firstName: "John",
      middleName: "Paul",
      lastName: "Doe",
      email: "John@gmail.com",
      phone: "123456789",
      password: "12345678",
    });

    expect(res.status).toBe(400);
    expect(registerStaff).not.toHaveBeenCalled();
  });

  it("Registers a new staff member", async () => {
    const res = await request(app).post("/api/auth/staff/register").send({
      firstName: "John",
      middleName: "Paul",
      lastName: "Doe",
      email: "John@gmail.com",
      phone: "+1555555555",
      password: "12345678",
    });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty("user");
    expect(res.body).toHaveProperty("token");
    expect(registerStaff).toHaveBeenCalledTimes(1);
  });
});

describe("POST /api/auth/customer/register", () => {
  it("Rejects a request with no token", async () => {
    const res = await request(app)
      .post("/api/auth/customer/register")
      .send(customerBody);

    expect(res.status).toBe(401);
    expect(registerCustomer).not.toHaveBeenCalled();
  });

  it.each([
    ["an invalid email", { email: "not-an-email" }],
    ["a short password", { password: "12345" }],
    ["an invalid phone number", { phone: "123456" }],
    ["an invalid birth date", { birthDate: "2020/01/01" }],
  ])("Rejects %s", async (_, change) => {
    const res = await request(app)
      .post("/api/auth/customer/register")
      .set(authHeader)
      .send({ ...customerBody, ...change });

    expect(res.status).toBe(400);
    expect(registerCustomer).not.toHaveBeenCalled();
  });

  it("Registers a new customer", async () => {
    const res = await request(app)
      .post("/api/auth/customer/register")
      .set(authHeader)
      .send(customerBody);

    expect(res.status).toBe(201);
    expect(registerCustomer).toHaveBeenCalledTimes(1);
    expect(res.body.message).toEqual("Customer successfully registered");
  });
});

describe("POST /api/auth/staff/login", () => {
  it("Rejects an invalid email", async () => {
    const res = await request(app).post("/api/auth/staff/login").send({
      email: "not-an-email",
      password: "1234567",
    });
    expect(res.status).toBe(400);
    expect(loginStaff).not.toHaveBeenCalled();
  });

  it("Rejects an empty password", async () => {
    const res = await request(app).post("/api/auth/staff/login").send({
      email: "John@gmail.com",
      password: "",
    });
    expect(res.status).toBe(400);
    expect(loginStaff).not.toHaveBeenCalled();
  });

  it("Logs in a staff member", async () => {
    const res = await request(app).post("/api/auth/staff/login").send({
      email: "John@gmail.com",
      password: "12345678",
    });
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("user");
    expect(res.body).toHaveProperty("token");
    expect(res.body).not.toHaveProperty("password");
    expect(loginStaff).toHaveBeenCalledTimes(1);
  });
});
