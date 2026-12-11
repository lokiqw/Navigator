import { PrismaClient } from '@prisma/client';
import { UNIVERSITY_ADMISSIONS } from './admissions-dataset';

const prisma = new PrismaClient();

async function main() {
  let updated = 0;
  const missing: string[] = [];

  for (const entry of UNIVERSITY_ADMISSIONS) {
    const organization = await prisma.organization.findFirst({
      where: { name: entry.university },
      select: { id: true },
    });
    if (!organization) {
      missing.push(`${entry.university} — ${entry.program} (нет организации)`);
      continue;
    }

    const opportunity = await prisma.opportunity.findFirst({
      where: {
        organizationId: organization.id,
        type: 'PROGRAM',
        title: { startsWith: `${entry.program} —` },
      },
      select: { id: true },
    });
    if (!opportunity) {
      missing.push(`${entry.university} — ${entry.program} (нет карточки)`);
      continue;
    }

    await prisma.$transaction([
      prisma.opportunityRequirement.deleteMany({
        where: { opportunityId: opportunity.id, type: 'EXAM' },
      }),
      prisma.opportunityRequirement.createMany({
        data: entry.exams.map((exam) => ({
          opportunityId: opportunity.id,
          importance: 'MANDATORY' as const,
          type: 'EXAM' as const,
          value: exam,
          weight: 1,
        })),
      }),
      prisma.opportunity.update({
        where: { id: opportunity.id },
        data: {
          passingScore: entry.passingScore,
          passingScoreYear: entry.year,
          passingScoreNote: entry.note ?? null,
          sourceUrl: entry.sourceUrl,
        },
      }),
    ]);
    updated += 1;
  }

  console.log(`Обновлено вузовских программ: ${updated} из ${UNIVERSITY_ADMISSIONS.length}`);
  if (missing.length) console.log(`Не найдено:\n${missing.map((line) => ` - ${line}`).join('\n')}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
