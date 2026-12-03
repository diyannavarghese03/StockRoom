-- CreateEnum
CREATE TYPE "TransferStatus" AS ENUM ('IN_TRANSIT', 'SHORT_OPEN', 'CLOSED');

-- CreateTable
CREATE TABLE "transfer" (
    "id" SERIAL NOT NULL,
    "company_id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "from_site_id" TEXT NOT NULL,
    "to_site_id" TEXT NOT NULL,
    "transit_location_id" TEXT NOT NULL,
    "truck_no" TEXT,
    "driver" TEXT,
    "loaded_by" TEXT,
    "slip_no" TEXT,
    "status" "TransferStatus" NOT NULL DEFAULT 'IN_TRANSIT',
    "weight_out_kg" DECIMAL(14,3),
    "weight_in_kg" DECIMAL(14,3),
    "supervisor_note" TEXT,
    "dispatched_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "transfer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transfer_line" (
    "id" SERIAL NOT NULL,
    "company_id" TEXT NOT NULL,
    "transfer_id" INTEGER NOT NULL,
    "item_id" TEXT NOT NULL,
    "length_mm" INTEGER,
    "qty" DECIMAL(14,3) NOT NULL,
    "pieces" INTEGER,
    "received_qty" DECIMAL(14,3),
    "received_pieces" INTEGER,
    "shortfall_qty" DECIMAL(14,3),
    "short_reason" TEXT,

    CONSTRAINT "transfer_line_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "transfer_transit_location_id_key" ON "transfer"("transit_location_id");

-- CreateIndex
CREATE INDEX "transfer_company_id_status_idx" ON "transfer"("company_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "transfer_id_company_id_key" ON "transfer"("id", "company_id");

-- CreateIndex
CREATE UNIQUE INDEX "transfer_company_id_number_key" ON "transfer"("company_id", "number");

-- CreateIndex
CREATE INDEX "transfer_line_company_id_transfer_id_idx" ON "transfer_line"("company_id", "transfer_id");

-- AddForeignKey
ALTER TABLE "transfer" ADD CONSTRAINT "transfer_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfer" ADD CONSTRAINT "transfer_from_site_id_company_id_fkey" FOREIGN KEY ("from_site_id", "company_id") REFERENCES "site"("id", "company_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfer" ADD CONSTRAINT "transfer_to_site_id_company_id_fkey" FOREIGN KEY ("to_site_id", "company_id") REFERENCES "site"("id", "company_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfer" ADD CONSTRAINT "transfer_transit_location_id_company_id_fkey" FOREIGN KEY ("transit_location_id", "company_id") REFERENCES "location"("id", "company_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfer" ADD CONSTRAINT "transfer_loaded_by_company_id_fkey" FOREIGN KEY ("loaded_by", "company_id") REFERENCES "app_user"("id", "company_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfer_line" ADD CONSTRAINT "transfer_line_company_id_fkey" FOREIGN KEY ("company_id") REFERENCES "Company"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfer_line" ADD CONSTRAINT "transfer_line_transfer_id_company_id_fkey" FOREIGN KEY ("transfer_id", "company_id") REFERENCES "transfer"("id", "company_id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transfer_line" ADD CONSTRAINT "transfer_line_item_id_company_id_fkey" FOREIGN KEY ("item_id", "company_id") REFERENCES "item"("id", "company_id") ON DELETE RESTRICT ON UPDATE CASCADE;
