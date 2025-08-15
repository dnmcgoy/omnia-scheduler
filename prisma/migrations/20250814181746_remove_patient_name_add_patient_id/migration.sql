/*
  Warnings:

  - You are about to drop the column `patientName` on the `visits` table. All the data in the column will be lost.
  - Added the required column `patientId` to the `visits` table without a default value. This is not possible if the table is not empty.

*/
-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_visits" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientId" TEXT NOT NULL,
    "patientAddress" TEXT NOT NULL,
    "patientLatitude" REAL NOT NULL,
    "patientLongitude" REAL NOT NULL,
    "visitDate" DATETIME NOT NULL,
    "visitTime" TEXT NOT NULL,
    "recommendedTime" TEXT,
    "visitType" TEXT NOT NULL DEFAULT 'revisit',
    "isNewAdmit" BOOLEAN NOT NULL DEFAULT false,
    "points" INTEGER NOT NULL DEFAULT 1,
    "assignedNurseId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'scheduled',
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "visits_assignedNurseId_fkey" FOREIGN KEY ("assignedNurseId") REFERENCES "nurses" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_visits" ("assignedNurseId", "createdAt", "id", "isNewAdmit", "notes", "patientAddress", "patientLatitude", "patientLongitude", "points", "recommendedTime", "status", "updatedAt", "visitDate", "visitTime", "visitType", "patientId") SELECT "assignedNurseId", "createdAt", "id", "isNewAdmit", "notes", "patientAddress", "patientLatitude", "patientLongitude", "points", "recommendedTime", "status", "updatedAt", "visitDate", "visitTime", "visitType", CASE 
    WHEN "patientName" = 'Patient Henderson East' THEN 'P001'
    WHEN "patientName" = 'Patient Summerlin' THEN 'P002'
    WHEN "patientName" = 'Patient Centennial Hills' THEN 'P003'
    WHEN "patientName" = 'Patient Green Valley' THEN 'P004'
    WHEN "patientName" = 'Patient Downtown' THEN 'P005'
    WHEN "patientName" = 'Patient Strip' THEN 'P006'
    WHEN "patientName" = 'Patient Boulder City' THEN 'P007'
    WHEN "patientName" = 'Patient Anthem' THEN 'P008'
    WHEN "patientName" = 'Patient Seven Hills' THEN 'P009'
    WHEN "patientName" = 'Patient Mountains Edge' THEN 'P010'
    WHEN "patientName" = 'Patient Rhodes Ranch' THEN 'P011'
    WHEN "patientName" = 'Patient Silverado Ranch' THEN 'P012'
    WHEN "patientName" = 'Patient Enterprise' THEN 'P013'
    WHEN "patientName" = 'Patient Paradise' THEN 'P014'
    WHEN "patientName" = 'Patient Winchester' THEN 'P015'
    ELSE 'P' || substr(hex(randomblob(4)), 1, 6)
END FROM "visits";
DROP TABLE "visits";
ALTER TABLE "new_visits" RENAME TO "visits";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
