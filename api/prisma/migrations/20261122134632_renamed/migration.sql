/*
  Warnings:

  - You are about to drop the column `createdAt` on the `Staff` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Customers" ALTER COLUMN "registrationDate" SET DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "Staff" DROP COLUMN "createdAt",
ADD COLUMN     "registrationDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
