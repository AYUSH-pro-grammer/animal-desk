-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_MentorApplication" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "headline" TEXT NOT NULL DEFAULT 'Mentor',
    "bio" TEXT NOT NULL,
    "expertise" TEXT NOT NULL,
    "experience" TEXT,
    "website" TEXT,
    "linkedin" TEXT,
    "motivation" TEXT,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "reviewNote" TEXT,
    "reviewedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MentorApplication_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_MentorApplication" ("bio", "createdAt", "experience", "expertise", "id", "linkedin", "motivation", "reviewNote", "reviewedAt", "status", "userId", "website") SELECT "bio", "createdAt", "experience", "expertise", "id", "linkedin", "motivation", "reviewNote", "reviewedAt", "status", "userId", "website" FROM "MentorApplication";
DROP TABLE "MentorApplication";
ALTER TABLE "new_MentorApplication" RENAME TO "MentorApplication";
CREATE UNIQUE INDEX "MentorApplication_userId_key" ON "MentorApplication"("userId");
CREATE INDEX "MentorApplication_status_idx" ON "MentorApplication"("status");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
