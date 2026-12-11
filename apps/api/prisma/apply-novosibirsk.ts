import { PrismaClient } from '@prisma/client';
import { NOVOSIBIRSK_PROGRAMS } from './novosibirsk-dataset';

const prisma = new PrismaClient();
const now = new Date();
const deadline = new Date('2027-07-25T00:00:00.000Z');
const start = new Date('2027-09-01T00:00:00.000Z');

async function main() {
  const organizations = new Map<string, string>();

  for (const entry of NOVOSIBIRSK_PROGRAMS) {
    if (organizations.has(entry.university)) continue;
    const existing = await prisma.organization.findFirst({
      where: { name: entry.university },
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

  for (const entry of NOVOSIBIRSK_PROGRAMS) {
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

    if (existing) {
      await prisma.$transaction([
        prisma.opportunity.update({ where: { id: existing.id }, data }),
        prisma.opportunityRequirement.deleteMany({
          where: { opportunityId: existing.id, type: { in: ['EXAM', 'EDUCATION_LEVEL'] } },
        }),
        prisma.opportunityRequirement.createMany({
          data: [
            { opportunityId: existing.id, importance: 'MANDATORY', type: 'EDUCATION_LEVEL', value: '11 класс' },
            ...entry.exams.map((exam) => ({
              opportunityId: existing.id,
              importance: 'MANDATORY' as const,
              type: 'EXAM' as const,
              value: exam,
            })),
          ],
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
          requirements: {
            create: [
              { importance: 'MANDATORY', type: 'EDUCATION_LEVEL', value: '11 класс' },
              ...entry.exams.map((exam) => ({
                importance: 'MANDATORY' as const,
                type: 'EXAM' as const,
                value: exam,
              })),
            ],
          },
        },
      });
      created += 1;
    }
  }

  console.log(`Организаций: ${organizations.size}`);
  console.log(`Создано программ: ${created}, обновлено: ${updated}`);
  console.log(
    `Без балла: ${NOVOSIBIRSK_PROGRAMS.filter((item) => item.passingScore === null).length}`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
