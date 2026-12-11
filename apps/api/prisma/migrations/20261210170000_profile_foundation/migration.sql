CREATE TYPE "ExamType" AS ENUM ('EGE', 'OGE', 'INTERNAL');
CREATE TYPE "Mobility" AS ENUM ('ONLY_LOCAL', 'NEARBY', 'RELOCATE', 'ANY_REGION', 'REMOTE_PREFERRED');
CREATE TYPE "TargetEducationLevel" AS ENUM ('UNIVERSITY', 'COLLEGE', 'BOTH', 'UNDECIDED', 'NOT_PLANNING');
CREATE TYPE "StudyForm" AS ENUM ('FULL_TIME', 'PART_TIME', 'EXTRAMURAL', 'DISTANCE', 'MIXED');

ALTER TABLE "ExamResult"
ADD COLUMN "type" "ExamType" NOT NULL DEFAULT 'EGE';

ALTER TABLE "Profile"
ADD COLUMN "mobility" "Mobility",
ADD COLUMN "targetEducationLevel" "TargetEducationLevel",
ADD COLUMN "preferredStudyForm" "StudyForm",
ADD COLUMN "onboardingCompleted" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "onboardingCompletedAt" TIMESTAMP(3);
