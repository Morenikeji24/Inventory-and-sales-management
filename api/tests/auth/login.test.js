import request from "supertest";
import app from "../../src/app.js";
import { prisma } from "../../lib/prisma.js";
import bcrypt from "bcryptjs";
import { expect, it, describe, vi, beforeEach, beforeAll } from "vitest";
import { signToken } from "../../src/controllers/auth.controller.js";
import jwt from "jsonwebtoken";

const adminToken = jwt.sign(
  { id: 7, email: "admin@example.com", role: "ADMIN" },
  "test-secret",
);

vi.mock("../../lib/prisma.js", () => ({
  prisma: {
    staff: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
    customers: { create: vi.fn() },
  },
}));

beforeAll(() => {
  process.env.JWT_SECRET = "test-secret";
});

beforeEach(() => {
  vi.clearAllMocks();
});

const staffBody = {
  firstName: "John",
  middleName: "Paul",
  lastName: "Doe",
  email: "John@gmail.com",
  phone: "+1555555555",
  password: "12345678",
};

describe("POST /api/auth/staff/login (controller)", () => {
  it("Rejects a staff that doesn't exist", async () => {
    prisma.staff.findUnique.mockResolvedValue(null);

    const res = await request(app).post("/api/auth/staff/login").send({
      email: "Jane@gmail.com",
      password: "12345678",
    });

    expect(res.status).toBe(401);
    expect(res.body.error).toEqual("Invalid Email or Password");
  });

  it("Rejects a wrong password", async () => {
    prisma.staff.findUnique.mockResolvedValue({
      id: 1,
      email: "John@gmail.com",
      password: await bcrypt.hash("correct-passsword", 10),
    });

    const res = await request(app).post("/api/auth/staff/login").send({
      email: "John@gmail.com",
      password: "wrong-password",
    });

    expect(res.status).toBe(401);
    expect(res.body.error).toEqual("Invalid Email or Password");
  });

  it("Successfully logs in", async () => {
    prisma.staff.findUnique.mockResolvedValue({
      id: 1,
      firstName: "John",
      lastName: "Doe",
      email: "John@gmail.com",
      password: await bcrypt.hash("correct-password", 10),
    });

    const res = await request(app).post("/api/auth/staff/login").send({
      email: "John@gmail.com",
      password: "correct-password",
    });

    expect(res.status).toBe(200);
    expect(typeof res.body.token).toBe("string");
    expect(res.body.user).not.toHaveProperty("password");
  });
});

describe("GET /api/auth/user (controller)", () => {
  it("Rejects a request with no token", async () => {
    const res = await request(app).get("/api/auth/user");

    expect(res.status).toBe(401);
    expect(res.body.error).toEqual("Missing bearer token");
    expect(prisma.staff.findUnique).not.toHaveBeenCalled();
  });

  it("Rejects an invalid token", async () => {
    const res = await request(app)
      .get("/api/auth/user")
      .set("Authorization", "Bearer Garbage");

    expect(res.status).toBe(401);
    expect(res.body.error).toEqual("Invalid or expired token");
    expect(prisma.staff.findUnique).not.toHaveBeenCalled();
  });

  it("Rejects a token for a user that no longer exists", async () => {
    const token = signToken({ id: 99, email: "gone@gmail.com" });
    prisma.staff.findUnique.mockResolvedValue(null);

    const res = await request(app)
      .get("/api/auth/user")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(401);
    expect(res.body.error).toEqual("User no longer exists");
  });

  it("Returns the user without the password", async () => {
    const token = signToken({ id: 1, email: "John@gmail.com" });
    prisma.staff.findUnique.mockResolvedValue({
      id: 1,
      firstName: "John",
      lastName: "Doe",
      email: "John@gmail.com",
      password: "hashed-password",
    });

    const res = await request(app)
      .get("/api/auth/user")
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.user.email).toEqual("John@gmail.com");
    expect(res.body.user).not.toHaveProperty("password");
    expect(prisma.staff.findUnique).toHaveBeenCalledWith({ where: { id: 1 } });
  });
});

describe("register (real controllers)", () => {
  it("registers staff, hashes the password and hides it", async () => {
    prisma.staff.create.mockImplementation(async ({ data }) => ({
      id: 1,
      ...data,
    }));

    const res = await request(app)
      .post("/api/auth/staff/register")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(staffBody);

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty("token");
    expect(res.body.user).not.toHaveProperty("password");

    const saved = prisma.staff.create.mock.calls[0][0].data;
    expect(saved.password).not.toBe("12345678");
    expect(await bcrypt.compare("12345678", saved.password)).toBe(true);
  });

  it("returns 409 for a duplicate email", async () => {
    prisma.staff.create.mockRejectedValue({ code: "P2002" });

    const res = await request(app)
      .post("/api/auth/staff/register")
      .set("Authorization", `Bearer ${adminToken}`)
      .send(staffBody);

    expect(res.status).toBe(409);
    expect(res.body.error).toEqual("Already exists");
  });

  it("registers a customer with a hashed password", async () => {
    prisma.customers.create.mockImplementation(async ({ data }) => ({
      id: 1,
      ...data,
    }));

    const res = await request(app)
      .post("/api/auth/customer/register")
      .set("Authorization", `Bearer ${adminToken}`)
      .send({ ...staffBody, birthDate: "2000-01-01" });

    expect(res.status).toBe(201);
    expect(res.body.message).toEqual("Customer successfully registered");

    const saved = prisma.customers.create.mock.calls[0][0].data;
    expect(saved.password).not.toBe("12345678");
    expect(saved.createdBy).toBe(7);
    expect(saved.birthDate).toBeInstanceOf(Date);
  });
});
