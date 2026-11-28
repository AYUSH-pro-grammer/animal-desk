-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Species" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "dexNumber" INTEGER NOT NULL,
    "slug" TEXT NOT NULL,
    "commonName" TEXT NOT NULL,
    "scientificName" TEXT NOT NULL,
    "kingdom" TEXT NOT NULL DEFAULT 'Animalia',
    "phylum" TEXT,
    "class" TEXT,
    "order" TEXT,
    "family" TEXT,
    "primaryType" TEXT NOT NULL,
    "secondaryType" TEXT,
    "diet" TEXT NOT NULL,
    "conservation" TEXT NOT NULL DEFAULT 'DD',
    "statSize" INTEGER NOT NULL DEFAULT 50,
    "statWeight" INTEGER NOT NULL DEFAULT 50,
    "statSpeed" INTEGER NOT NULL DEFAULT 50,
    "statLifespan" INTEGER NOT NULL DEFAULT 50,
    "statIntellect" INTEGER NOT NULL DEFAULT 50,
    "statRarity" INTEGER NOT NULL DEFAULT 50,
    "lengthCm" REAL,
    "weightKg" REAL,
    "lifespanYears" REAL,
    "topSpeedKph" REAL,
    "summary" TEXT NOT NULL,
    "description" TEXT,
    "funFact" TEXT,
    "callToAction" TEXT,
    "heroImageUrl" TEXT,
    "heroMediaId" TEXT,
    "accentColor" TEXT,
    "habitatId" TEXT,
    "ecosystemId" TEXT,
    "authorId" TEXT,
    "published" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "Species_heroMediaId_fkey" FOREIGN KEY ("heroMediaId") REFERENCES "SpeciesMedia" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Species_habitatId_fkey" FOREIGN KEY ("habitatId") REFERENCES "Habitat" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Species_ecosystemId_fkey" FOREIGN KEY ("ecosystemId") REFERENCES "Ecosystem" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Species_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Species" ("accentColor", "authorId", "callToAction", "class", "commonName", "conservation", "createdAt", "description", "dexNumber", "diet", "ecosystemId", "family", "funFact", "habitatId", "heroImageUrl", "id", "kingdom", "lengthCm", "lifespanYears", "order", "phylum", "primaryType", "published", "scientificName", "secondaryType", "slug", "statIntellect", "statLifespan", "statRarity", "statSize", "statSpeed", "statWeight", "summary", "topSpeedKph", "updatedAt", "weightKg") SELECT "accentColor", "authorId", "callToAction", "class", "commonName", "conservation", "createdAt", "description", "dexNumber", "diet", "ecosystemId", "family", "funFact", "habitatId", "heroImageUrl", "id", "kingdom", "lengthCm", "lifespanYears", "order", "phylum", "primaryType", "published", "scientificName", "secondaryType", "slug", "statIntellect", "statLifespan", "statRarity", "statSize", "statSpeed", "statWeight", "summary", "topSpeedKph", "updatedAt", "weightKg" FROM "Species";
DROP TABLE "Species";
ALTER TABLE "new_Species" RENAME TO "Species";
CREATE UNIQUE INDEX "Species_dexNumber_key" ON "Species"("dexNumber");
CREATE UNIQUE INDEX "Species_slug_key" ON "Species"("slug");
CREATE UNIQUE INDEX "Species_heroMediaId_key" ON "Species"("heroMediaId");
CREATE INDEX "Species_primaryType_idx" ON "Species"("primaryType");
CREATE INDEX "Species_conservation_idx" ON "Species"("conservation");
CREATE INDEX "Species_habitatId_idx" ON "Species"("habitatId");
CREATE INDEX "Species_published_dexNumber_idx" ON "Species"("published", "dexNumber");
CREATE TABLE "new_SpeciesMedia" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "speciesId" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'IMAGE',
    "url" TEXT NOT NULL,
    "caption" TEXT,
    "credit" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "uploaderId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "provider" TEXT NOT NULL DEFAULT 'upload',
    "creator" TEXT,
    "workTitle" TEXT,
    "licenseName" TEXT,
    "licenseUrl" TEXT,
    "sourcePage" TEXT,
    "modificationNote" TEXT,
    "width" INTEGER,
    "height" INTEGER,
    CONSTRAINT "SpeciesMedia_speciesId_fkey" FOREIGN KEY ("speciesId") REFERENCES "Species" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "SpeciesMedia_uploaderId_fkey" FOREIGN KEY ("uploaderId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_SpeciesMedia" ("caption", "createdAt", "credit", "id", "kind", "speciesId", "status", "uploaderId", "url") SELECT "caption", "createdAt", "credit", "id", "kind", "speciesId", "status", "uploaderId", "url" FROM "SpeciesMedia";
DROP TABLE "SpeciesMedia";
ALTER TABLE "new_SpeciesMedia" RENAME TO "SpeciesMedia";
CREATE INDEX "SpeciesMedia_speciesId_status_idx" ON "SpeciesMedia"("speciesId", "status");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
