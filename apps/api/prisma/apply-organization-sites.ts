import { PrismaClient } from '@prisma/client';
import { ORGANIZATION_SITES } from './organization-sites';

const prisma = new PrismaClient();

async function main() {
  let updated = 0;
  const missing: string[] = [];

  for (const [name, website] of Object.entries(ORGANIZATION_SITES)) {
    const result = await prisma.organization.updateMany({
      where: { name, OR: [{ website: null }, { website: { not: website } }] },
      data: { website },
    });
    if (result.count === 0) {
      const exists = await prisma.organization.findFirst({ where: { name }, select: { id: true } });
      if (!exists) missing.push(name);
      continue;
    }
    updated += result.count;
  }

  const withoutSite = await prisma.organization.findMany({
    where: { website: null, opportunities: { some: { status: 'PUBLISHED' } } },
    select: { name: true },
    orderBy: { name: 'asc' },
  });

  console.log(`Обновлено организаций: ${updated}`);
  if (missing.length) console.log(`Нет в базе (пропущены): ${missing.join(', ')}`);
  console.log(
    withoutSite.length
      ? `Без сайта остались: ${withoutSite.map((item) => item.name).join(', ')}`
      : 'Без сайта не осталось ни одной организации с опубликованными карточками',
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
