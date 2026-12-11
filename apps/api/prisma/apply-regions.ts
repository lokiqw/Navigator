import { PrismaClient } from '@prisma/client';
import { NOVOSIBIRSK_PROGRAMS } from './novosibirsk-dataset';
import { TOMSK_PROGRAMS } from './tomsk-dataset';
import { EKATERINBURG_PROGRAMS } from './ekaterinburg-dataset';
import { KAZAN_PROGRAMS } from './kazan-dataset';
import { KRASNODAR_PROGRAMS } from './krasnodar-dataset';
import { NIZHNY_PROGRAMS } from './nizhny-dataset';
import type { RegionProgram } from './region-program';

const prisma = new PrismaClient();
const now = new Date();
const deadline = new Date('2027-07-25T00:00:00.000Z');
const start = new Date('2027-09-01T00:00:00.000Z');

const allPrograms: RegionProgram[] = [
  ...NOVOSIBIRSK_PROGRAMS,
  ...TOMSK_PROGRAMS,
  ...EKATERINBURG_PROGRAMS,
  ...KAZAN_PROGRAMS,
  ...KRASNODAR_PROGRAMS,
  ...NIZHNY_PROGRAMS,
];

async function main() {
  const organizations = new Map<string, string>();

  for (const entry of allPrograms) {
    if (organizations.has(entry.university)) continue;
    const existing = await prisma.organization.findFirst({
      where: { name: entry.university, city: entry.city },
      select: { id: true },
    });
    const organization = existing
      ? await prisma.organization.update({
          where: { id: existing.id },
          data: { website: entry.website, city: entry.city, type: 'UNIVERSITY' },
        })
      : await prisma.organization.create({
          data: {
            name: entry.university,
            type: 'UNIVERSITY',
            city: entry.city,
            website: entry.website,
          },
        });
    organizations.set(entry.university, organization.id);
  }

  let created = 0;
  let updated = 0;

  for (const entry of allPrograms) {
    const organizationId = organizations.get(entry.university)!;
    const title = `${entry.program} — ${entry.university}`;
    const existing = await prisma.opportunity.findFirst({
      where: { organizationId, type: 'PROGRAM', title },
      select: { id: true },
    });

    const data = {
      description: `${entry.description} Условия приёма и проходные баллы уточняйте на сайте вуза.`,
      status: 'PUBLISHED' as const,
      category: 'Образование',
      subjectArea: entry.subjectArea,
      format: 'OFFLINE',
      funding: 'BOTH' as const,
      cost: 0,
      region: entry.city,
      ageMin: 17,
      ageMax: 30,
      educationLevel: '11 класс',
      registrationDeadline: deadline,
      startDate: start,
      duration: entry.duration,
      results: 'Диплом бакалавра или специалиста',
      sourceUrl: entry.sourceUrl,
      passingScore: entry.passingScore,
      passingScoreYear: entry.year,
      passingScoreNote: entry.note ?? null,
      lastVerifiedAt: now,
      validUntil: deadline,
    };

    const requirements = [
      { importance: 'MANDATORY' as const, type: 'EDUCATION_LEVEL' as const, value: '11 класс' },
      ...entry.exams.map((exam) => ({
        importance: 'MANDATORY' as const,
        type: 'EXAM' as const,
        value: exam,
      })),
    ];

    if (existing) {
      await prisma.$transaction([
        prisma.opportunity.update({ where: { id: existing.id }, data }),
        prisma.opportunityRequirement.deleteMany({
          where: { opportunityId: existing.id, type: { in: ['EXAM', 'EDUCATION_LEVEL'] } },
        }),
        prisma.opportunityRequirement.createMany({
          data: requirements.map((requirement) => ({ ...requirement, opportunityId: existing.id })),
        }),
      ]);
      updated += 1;
    } else {
      await prisma.opportunity.create({
        data: {
          ...data,
          title,
          type: 'PROGRAM',
          organizationId,
          requirements: { create: requirements },
        },
      });
      created += 1;
    }
  }

  const regions = new Map<string, number>();
  for (const entry of allPrograms) {
    regions.set(entry.city, (regions.get(entry.city) ?? 0) + 1);
  }

  console.log(`Организаций: ${organizations.size}`);
  console.log(`Создано программ: ${created}, обновлено: ${updated}`);
  console.log(
    `Регионы: ${[...regions.entries()].map(([city, count]) => `${city} — ${count}`).join(', ')}`,
  );
  console.log(
    `Без проходного балла: ${allPrograms.filter((item) => item.passingScore === null).length}`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
