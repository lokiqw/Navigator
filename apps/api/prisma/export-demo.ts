import { mkdirSync, writeFileSync } from 'node:fs';
import { PrismaClient } from '@prisma/client';
import { listCities, listRegions, listSubjects } from './demo-geo';

const prisma = new PrismaClient();

async function main() {
  const opportunities = await prisma.opportunity.findMany({
    where: { status: 'PUBLISHED' },
    orderBy: { title: 'asc' },
    include: {
      organization: { select: { id: true, name: true, type: true, city: true, website: true } },
      requirements: true,
    },
  });

  const cards = opportunities.map((item) => ({
    id: item.id,
    title: item.title,
    description: item.description,
    type: item.type,
    status: item.status,
    category: item.category,
    subjectArea: item.subjectArea,
    format: item.format,
    funding: item.funding,
    cost: item.cost,
    region: item.region,
    ageMin: item.ageMin,
    ageMax: item.ageMax,
    educationLevel: item.educationLevel,
    startDate: item.startDate,
    endDate: item.endDate,
    registrationDeadline: item.registrationDeadline,
    duration: item.duration,
    results: item.results,
    sourceUrl: item.sourceUrl,
    passingScore: item.passingScore,
    passingScoreYear: item.passingScoreYear,
    passingScoreNote: item.passingScoreNote,
    lastVerifiedAt: item.lastVerifiedAt,
    createdAt: item.createdAt,
    organization: item.organization,
    requirements: item.requirements.map((requirement) => ({
      id: requirement.id,
      importance: requirement.importance,
      type: requirement.type,
      value: requirement.value,
      skillName: requirement.skillName,
      minLevel: requirement.minLevel,
    })),
  }));

  const geo = {
    cities: listCities(),
    regions: listRegions(),
    subjects: listSubjects(),
    defaultRadiusKm: 100,
  };

  const dataDir = process.argv[2] ?? 'apps/web/public/data';
  mkdirSync(dataDir, { recursive: true });
  writeFileSync(`${dataDir}/catalog.json`, JSON.stringify({ generatedAt: new Date().toISOString(), items: cards }, null, 0), 'utf8');
  writeFileSync(`${dataDir}/geo.json`, JSON.stringify(geo, null, 0), 'utf8');
  console.log(`catalog.json: ${cards.length} карточек`);
  console.log(`geo.json: ${geo.cities.length} городов, ${geo.regions.length} регионов, ${geo.subjects.length} направлений`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
