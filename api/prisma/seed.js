import bcrypt from "bcryptjs";
import { prisma } from "../lib/prisma.js";

async function main() {
  await prisma.staff.upsert({
    where: { email: "admin@example.com" },
    update: {},
    create: {
      firstName: "Admin",
      middleName: "User",
      lastName: "Account",
      email: "admin@example.com",
      phone: "+23412345678901",
      password: await bcrypt.hash(process.env.SEED_ADMIN_PASSWORD, 10),
    },
  });

  const names = ["Drinks", "Snacks", "Groceries"];
  for (const name of names) {
    await prisma.category.upsert({
      where: { name },
      update: {},
      create: { name },
    });
  }

  const drinks = await prisma.category.findUnique({
    where: { name: "Drinks" },
  });
  const snacks = await prisma.category.findUnique({
    where: { name: "Snacks" },
  });

  await prisma.product.createMany({
    data: [
      {
        name: "Cola 50cl",
        description: "Soft drink",
        producer: "FizzCo",
        price: 200,
        stock: 50,
        categoryId: drinks.id,
      },
      {
        name: "Orange Juice 1L",
        description: "Fruit juice",
        producer: "FreshCo",
        price: 800,
        stock: 30,
        categoryId: drinks.id,
      },
      {
        name: "Plantain Chips",
        description: "Salted chips",
        producer: "CrunchCo",
        price: 500,
        stock: 100,
        categoryId: snacks.id,
      },
    ],
    skipDuplicates: true,
  });
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
