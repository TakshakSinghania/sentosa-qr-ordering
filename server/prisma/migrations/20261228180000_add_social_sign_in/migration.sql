-- AlterTable
ALTER TABLE "Customer" ADD COLUMN     "socialId" TEXT,
ALTER COLUMN "phone" DROP NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Customer_restaurantId_socialId_key" ON "Customer"("restaurantId", "socialId");
