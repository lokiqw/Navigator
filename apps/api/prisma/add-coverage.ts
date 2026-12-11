import { PrismaClient, Prisma } from '@prisma/client';
import { SPO_COLLEGES, SPO_PROGRAMS, SPO_SOURCES } from './spo-dataset';
import { UNIVERSITIES, UNIVERSITY_PROGRAMS, EMPLOYERS, INTERNSHIPS } from './career-dataset';
import { EXTRA_ORGANIZATIONS, buildExtraOpportunities } from './extra-dataset';

const prisma = new PrismaClient();

const SPO_DEADLINE = new Date('2027-08-15T00:00:00.000Z');
const SPO_START = new Date('2027-09-01T00:00:00.000Z');
const UNIVERSITY_DEADLINE = new Date('2027-07-25T00:00:00.000Z');
const UNIVERSITY_START = new Date('2027-09-01T00:00:00.000Z');
const INTERNSHIP_DEADLINE = new Date('2027-02-01T00:00:00.000Z');
const INTERNSHIP_START = new Date('2027-03-01T00:00:00.000Z');

const counters = { organizations: 0, programs: 0, internships: 0, opportunities: 0, sources: 0 };

async function ensureOrganization(name: string, type: string, city: string, website?: string): Promise<string> {
  const existing = await prisma.organization.findFirst({ where: { name } });
  if (existing) return existing.id;
  const created = await prisma.organization.create({ data: { name, type, city, website } });
  counters.organizations += 1;
  return created.id;
}

async function createOpportunityOnce(data: Prisma.OpportunityCreateInput): Promise<boolean> {
  const existing = await prisma.opportunity.findFirst({ where: { title: data.title } });
  if (existing) return false;
  await prisma.opportunity.create({ data });
  return true;
}

async function main() {
  const organizationIds = new Map<string, string>();

  for (const college of SPO_COLLEGES) {
    organizationIds.set(college.name, await ensureOrganization(college.name, 'COLLEGE', college.city));
  }
  for (const university of UNIVERSITIES) {
    organizationIds.set(university.name, await ensureOrganization(university.name, 'UNIVERSITY', university.city));
  }
  for (const employer of EMPLOYERS) {
    organizationIds.set(employer.name, await ensureOrganization(employer.name, 'COMPANY', employer.city));
  }

  for (const organization of EXTRA_ORGANIZATIONS) {
    if (organizationIds.has(organization.name)) continue;
    organizationIds.set(
      organization.name,
      await ensureOrganization(organization.name, organization.type, organization.city, organization.website),
    );
  }

  for (const program of SPO_PROGRAMS) {
    const organizationId = organizationIds.get(program.college);
    if (!organizationId) continue;
    const created = await createOpportunityOnce({
      title: `${program.program} — ${program.college}`,
      description: `Программа среднего профессионального образования «${program.program}». ${program.description} Бюджетные и платные места, сроки приёма уточняйте на сайте колледжа.`,
      type: 'PROGRAM',
      status: 'PUBLISHED',
      funding: 'BOTH',
      organization: { connect: { id: organizationId } },
      category: 'Образование',
      subjectArea: program.subjectArea,
      format: 'OFFLINE',
      cost: 0,
      region: program.region,
      ageMin: 15,
      ageMax: 25,
      educationLevel: '9 класс / СПО',
      registrationDeadline: SPO_DEADLINE,
      startDate: SPO_START,
      duration: program.duration,
      results: 'Диплом о среднем профессиональном образовании',
      lastVerifiedAt: new Date(),
      validUntil: SPO_DEADLINE,
      requirements: {
        create: [
          { importance: 'MANDATORY', type: 'EDUCATION_LEVEL', value: '9 класс' },
          { importance: 'DESIRABLE', type: 'EXAM', value: 'Математика' },
        ],
      },
    });
    if (created) counters.programs += 1;
  }

  for (const program of UNIVERSITY_PROGRAMS) {
    const organizationId = organizationIds.get(program.university);
    if (!organizationId) continue;
    const created = await createOpportunityOnce({
      title: `${program.program} — ${program.university}`,
      description: `Программа высшего образования «${program.program}». ${program.description} Условия приёма и проходные баллы уточняйте на сайте вуза.`,
      type: 'PROGRAM',
      status: 'PUBLISHED',
      funding: 'BOTH',
      organization: { connect: { id: organizationId } },
      category: 'Образование',
      subjectArea: program.subjectArea,
      format: 'OFFLINE',
      cost: 0,
      region: program.region,
      ageMin: 17,
      ageMax: 30,
      educationLevel: '11 класс',
      registrationDeadline: UNIVERSITY_DEADLINE,
      startDate: UNIVERSITY_START,
      duration: program.duration,
      results: 'Диплом бакалавра или специалиста',
      lastVerifiedAt: new Date(),
      validUntil: UNIVERSITY_DEADLINE,
      requirements: {
        create: [
          { importance: 'MANDATORY', type: 'EDUCATION_LEVEL', value: '11 класс' },
          { importance: 'DESIRABLE', type: 'EXAM', value: 'Математика' },
        ],
      },
    });
    if (created) counters.programs += 1;
  }

  for (const internship of INTERNSHIPS) {
    const organizationId = organizationIds.get(internship.employer);
    if (!organizationId) continue;
    const created = await createOpportunityOnce({
      title: internship.title,
      description: `${internship.description} Формат: ${internship.format === 'OFFLINE' ? 'офлайн' : internship.format === 'ONLINE' ? 'онлайн' : 'гибрид'}. Условия и сроки отбора уточняйте на карьерном сайте компании.`,
      type: 'INTERNSHIP',
      status: 'PUBLISHED',
      funding: 'FREE',
      organization: { connect: { id: organizationId } },
      category: 'Стажировки',
      subjectArea: internship.subjectArea,
      format: internship.format,
      cost: 0,
      region: internship.region,
      ageMin: 18,
      ageMax: 30,
      educationLevel: 'Вуз',
      registrationDeadline: INTERNSHIP_DEADLINE,
      startDate: INTERNSHIP_START,
      duration: internship.duration,
      results: 'Опыт работы, наставник, возможность оффера',
      lastVerifiedAt: new Date(),
      validUntil: INTERNSHIP_DEADLINE,
      requirements: {
        create: [
          { importance: 'MANDATORY', type: 'AGE_MIN', value: '18' },
          { importance: 'DESIRABLE', type: 'EDUCATION_LEVEL', value: 'Вуз' },
        ],
      },
    });
    if (created) counters.internships += 1;
  }

  for (const item of buildExtraOpportunities()) {
    const organizationId = organizationIds.get(item.organization);
    if (!organizationId) continue;
    const created = await createOpportunityOnce({
      title: item.title,
      description: item.description,
      type: item.type,
      status: 'PUBLISHED',
      funding: item.funding,
      organization: { connect: { id: organizationId } },
      category: item.category,
      subjectArea: item.subjectArea,
      format: item.format,
      cost: item.cost,
      region: item.region,
      ageMin: item.ageMin,
      ageMax: item.ageMax,
      educationLevel: item.educationLevel,
      registrationDeadline: item.registrationDeadline,
      startDate: item.startDate,
      endDate: item.endDate,
      duration: item.duration,
      results: item.results,
      sourceUrl: item.sourceUrl,
      lastVerifiedAt: new Date(),
      validUntil: item.registrationDeadline,
      requirements: {
        create: item.requirements.map((requirement) => ({
          importance: requirement.importance,
          type: requirement.type,
          value: requirement.value,
          skillName: requirement.skillName,
          minLevel: requirement.minLevel,
          weight: requirement.weight ?? 1,
        })),
      },
    });
    if (created) counters.opportunities += 1;
  }

  for (const source of SPO_SOURCES) {
    const existing = await prisma.source.findFirst({ where: { url: source.url } });
    if (existing) continue;
    await prisma.source.create({ data: source });
    counters.sources += 1;
  }

  await prisma.catalogState.upsert({
    where: { id: 'singleton' },
    update: { version: { increment: 1 } },
    create: { id: 'singleton', version: 1 },
  });

  console.log(`Организации: добавлено ${counters.organizations}`);
  console.log(`Программы (СПО + вузы): добавлено ${counters.programs}`);
  console.log(`Стажировки: добавлено ${counters.internships}`);
  console.log(`Возможности (работа, курсы, события): добавлено ${counters.opportunities}`);
  console.log(`Источники: добавлено ${counters.sources}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
