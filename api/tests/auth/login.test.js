import request from "supertest";
import app from "../../src/app.js";
import { prisma } from "../../lib/prisma.js";
import bcrypt from "bcryptjs";
import { expect, it, describe, vi, beforeEach } from "vitest";
import { email } from "zod";

vi.mock("../../lib/prisma.js", () => ({
  prisma: {
    staff: {
      findUnique: vi.fn(),
    },
  },
}));

beforeEach(() => {
  vi.clearAllMocks();
});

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
});

describe("GET /api/auth/user/:id (controller)", () => {
  it("Rejects a user that no longer exists", async () => {
    prisma.staff.findUnique.mockResolvedValue(null);

    const res = await request(app).get("/api/auth/user/1");

    expect(res.status).toBe(401);
    expect(res.body.error).toEqual("User no longer exists");
  });

  it("Rejects an invalid id", async () => {
    const res = await request(app).get("/api/auth/user/abc");

    expect(res.status).toBe(400);
    expect(prisma.staff.findUnique).not.toHaveBeenCalled();
  });

  it("Returns the user without the passsword", async () => {
    prisma.staff.findUnique.mockResolvedValue({
      id: 1,
      firstName: "John",
      lastName: "Doe",
      email: "John@gmail.com",
      password: "hashed-password",
    });

    const res = await request(app).get("/api/auth/user/1");

    expect(res.status).toBe(200);
    expect(res.body.user.email).toEqual("John@gmail.com");
    expect(res.body).not.toHaveProperty("password");
    expect(prisma.staff.findUnique).toHaveBeenCalledWith({ where: { id: 1 } });
  });
});
