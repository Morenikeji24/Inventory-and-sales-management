import request from "supertest";
import app from "../../src/app.js";
import {
  currentUser,
  loginStaff,
  registerCustomer,
  registerStaff,
} from "../../src/controllers/auth.controller.js";
import { expect, it, describe, vi, beforeEach } from "vitest";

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

describe("POST /api/auth/customer/register/:id", () => {
  it("Rejects an invalid email", async () => {
    const res = await request(app).post("/api/auth/customer/register/1").send({
      firstName: "John",
      middleName: "Paul",
      lastName: "Doe",
      email: "not-an-email",
      phone: "+1555555555",
      password: "12345678",
      birthDate: "2020-01-01",
    });

    expect(res.status).toBe(400);
    expect(registerCustomer).not.toHaveBeenCalled();
  });

  it("Rejects an ivalid password", async () => {
    const res = await request(app).post("/api/auth/customer/register/1").send({
      firstName: "John",
      middleName: "Paul",
      lastName: "Doe",
      email: "John@gmail.com",
      phone: "+1555555555",
      password: "12345",
      birthDate: "2020-01-01",
    });
    expect(res.status).toBe(400);
    expect(registerCustomer).not.toHaveBeenCalled();
  });

  it("Rejects an invalid phone number", async () => {
    const res = await request(app).post("/api/auth/customer/register/1").send({
      firstName: "John",
      middleName: "Paul",
      lastName: "Doe",
      email: "John@gmail.com",
      phone: "123456",
      password: "12345678",
      birthDate: "2020-01-01",
    });

    expect(res.status).toBe(400);
    expect(registerCustomer).not.toHaveBeenCalled();
  });

  it("Rejects an invalid birth date", async () => {
    const res = await request(app).post("/api/auth/customer/register/1").send({
      firstName: "John",
      middleName: "Paul",
      lastName: "Doe",
      email: "John@gmail.com",
      phone: "+1555555555",
      password: "12345678",
      birthDate: "2020/01/01",
    });

    expect(res.status).toBe(400);
    expect(registerCustomer).not.toHaveBeenCalled();
  });

  it("Rejects an invalid staff id", async () => {
    const res = await request(app)
      .post("/api/auth/customer/register/abc")
      .send({
        firstName: "John",
        middleName: "Paul",
        lastName: "Doe",
        email: "John@gmail.com",
        phone: "+1555555555",
        password: "12345678",
        birthDate: "2020-01-01",
      });

    expect(res.status).toBe(400);
    expect(registerCustomer).not.toHaveBeenCalled();
  });

  it("Registers a new customer", async () => {
    const res = await request(app).post("/api/auth/customer/register/1").send({
      firstName: "John",
      middleName: "Paul",
      lastName: "Doe",
      email: "John@gmail.com",
      phone: "+1555555555",
      password: "12345678",
      birthDate: "2020-01-01",
    });

    expect(res.status).toBe(201);
    expect(registerCustomer).toHaveBeenCalled();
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
