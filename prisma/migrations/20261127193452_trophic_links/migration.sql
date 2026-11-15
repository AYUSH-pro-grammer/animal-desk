-- CreateTable
CREATE TABLE "TrophicLink" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "speciesId" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "taxonName" TEXT NOT NULL,
    "taxonCommonName" TEXT,
    "taxonGroup" TEXT,
    "relatedSpeciesId" TEXT,
    "sourceCount" INTEGER NOT NULL DEFAULT 1,
    "provider" TEXT NOT NULL DEFAULT 'globi',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TrophicLink_speciesId_fkey" FOREIGN KEY ("speciesId") REFERENCES "Species" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "TrophicLink_relatedSpeciesId_fkey" FOREIGN KEY ("relatedSpeciesId") REFERENCES "Species" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

-- CreateIndex
CREATE INDEX "TrophicLink_speciesId_direction_idx" ON "TrophicLink"("speciesId", "direction");

-- CreateIndex
CREATE INDEX "TrophicLink_relatedSpeciesId_idx" ON "TrophicLink"("relatedSpeciesId");

-- CreateIndex
CREATE UNIQUE INDEX "TrophicLink_speciesId_direction_taxonName_key" ON "TrophicLink"("speciesId", "direction", "taxonName");
