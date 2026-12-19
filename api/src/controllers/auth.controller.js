import bcrypt from "bcryptjs";
import { prisma } from "../../lib/prisma.js";
import jwt from "jsonwebtoken";
import "dotenv/config";

export const signToken = (user) => {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || "1d" },
  );
};

const publicUser = ({ id, firstName, lastName, email, role }) => ({
  id,
  firstName,
  lastName,
  email,
  role: role ?? null,
});

export const registerStaff = async (req, res) => {
  const { firstName, middleName, lastName, email, password, phone } = req.body;
  const user = await prisma.staff.create({
    data: {
      firstName,
      middleName,
      lastName,
      email,
      phone,
      password: await bcrypt.hash(password, 10),
    },
  });
  res.status(201).json({ user: publicUser(user), token: signToken(user) });
};

export const registerCustomer = async (req, res) => {
  const { firstName, middleName, lastName, email, password, phone, birthDate } =
    req.body;
  const createdBy = Number(req.user.id);

  const customer = await prisma.customers.create({
    data: {
      firstName,
      middleName,
      lastName,
      email,
      phone,
      password: await bcrypt.hash(password, 10),
      birthDate: new Date(birthDate),
      createdBy,
    },
  });
  res.status(201).json({ message: "Customer successfully registered" });
};

export const loginStaff = async (req, res) => {
  const { email, password } = req.body;
  const user = await prisma.staff.findUnique({ where: { email } });
  const valid = user && (await bcrypt.compare(password, user.password));
  if (!valid) {
    return res.status(401).json({ error: "Invalid Email or Password" });
  }
  res.json({ user: publicUser(user), token: signToken(user) });
};

export const currentUser = async (req, res) => {
  const user = await prisma.staff.findUnique({
    where: { id: Number(req.user.id) },
  });
  if (!user) return res.status(401).json({ error: "User no longer exists" });
  res.json({ user: publicUser(user) });
};
