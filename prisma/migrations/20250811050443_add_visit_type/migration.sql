-- CreateTable
CREATE TABLE "nurses" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "homeAddress" TEXT NOT NULL,
    "homeLatitude" REAL NOT NULL,
    "homeLongitude" REAL NOT NULL,
    "isFullTime" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "visits" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "patientName" TEXT NOT NULL,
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

-- CreateTable
CREATE TABLE "schedules" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nurseId" TEXT NOT NULL,
    "date" DATETIME NOT NULL,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "startTime" TEXT,
    "endTime" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "schedules_nurseId_fkey" FOREIGN KEY ("nurseId") REFERENCES "nurses" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "points" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "nurseId" TEXT NOT NULL,
    "visitId" TEXT NOT NULL,
    "points" INTEGER NOT NULL,
    "date" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "points_nurseId_fkey" FOREIGN KEY ("nurseId") REFERENCES "nurses" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "points_visitId_fkey" FOREIGN KEY ("visitId") REFERENCES "visits" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "nurses_email_key" ON "nurses"("email");

-- CreateIndex
CREATE UNIQUE INDEX "schedules_nurseId_date_key" ON "schedules"("nurseId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "points_nurseId_visitId_key" ON "points"("nurseId", "visitId");
