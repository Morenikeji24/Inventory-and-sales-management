import bcrypt from "bcryptjs";
import { prisma } from "../../lib/prisma.js";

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
  res.status(201).json({ user: publicUser(user) });
};

export const registerCustomer = async (req, res) => {
  const { firstName, middleName, lastName, email, password, phone, birthDate } =
    req.body;
  const createdBy = Number(req.params.id);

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
  const validPassword = await bcrypt.compare(password, user.password);
  if (!user || !validPassword) {
    return res.status(401).json({ error: "Invalid Email or Password" });
  }
  res.json({ user: publicUser(user) });
};

export const currentUser = async (req, res) => {
  const user = await prisma.staff.findUnique({
    where: { id: Number(req.params.id) },
  });
  if (!user) return res.status(401).json({ error: "User no longer exists" });
  res.json({ user: publicUser(user) });
};
