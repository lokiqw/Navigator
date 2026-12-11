import { mkdirSync, writeFileSync } from 'node:fs';
import { NOVOSIBIRSK_PROGRAMS } from './novosibirsk-dataset';
import { TOMSK_PROGRAMS } from './tomsk-dataset';
import { EKATERINBURG_PROGRAMS } from './ekaterinburg-dataset';
import { KAZAN_PROGRAMS } from './kazan-dataset';
import { KRASNODAR_PROGRAMS } from './krasnodar-dataset';
import { NIZHNY_PROGRAMS } from './nizhny-dataset';
import type { RegionProgram } from './region-program';

const headers = [
  'Регион',
  'Вуз',
  'Полное наименование',
  'Город',
  'Сайт',
  'Программа',
  'Направление',
  'Срок обучения',
  'Вступительные испытания',
  'Проходной балл (бюджет)',
  'Год',
  'Источник',
  'Примечание',
];

const escape = (value: string | number | null | undefined) => {
  const text = value === null || value === undefined ? '' : String(value);
  return `"${text.replace(/"/g, '""')}"`;
};

function toCsv(items: RegionProgram[], region: string) {
  const rows = items.map((item) => [
    region,
    item.university,
    item.universityFullName,
    item.city,
    item.website,
    item.program,
    item.subjectArea,
    item.duration,
    item.exams.join(', '),
    item.passingScore ?? '',
    item.year ?? '',
    item.sourceUrl,
    item.note ?? '',
  ]);
  return [headers, ...rows].map((row) => row.map(escape).join(';')).join('\r\n');
}

const groups: Array<{ region: string; file: string; items: RegionProgram[] }> = [
  { region: 'Новосибирская область', file: 'novosibirsk-vuzy-2026.csv', items: NOVOSIBIRSK_PROGRAMS },
  { region: 'Томская область', file: 'tomsk-vuzy-2026.csv', items: TOMSK_PROGRAMS },
  { region: 'Свердловская область', file: 'ekaterinburg-vuzy-2026.csv', items: EKATERINBURG_PROGRAMS },
  { region: 'Республика Татарстан', file: 'kazan-vuzy-2026.csv', items: KAZAN_PROGRAMS },
  { region: 'Краснодарский край', file: 'krasnodar-vuzy-2026.csv', items: KRASNODAR_PROGRAMS },
  { region: 'Нижегородская область', file: 'nizhny-novgorod-vuzy-2026.csv', items: NIZHNY_PROGRAMS },
];

const outputDir = process.argv[2] ?? 'docs/registry';
mkdirSync(outputDir, { recursive: true });

for (const group of groups) {
  const path = `${outputDir}/${group.file}`;
  writeFileSync(path, `\uFEFF${toCsv(group.items, group.region)}`, 'utf8');
  console.log(`${path}: ${group.items.length} строк`);
}

const combined = groups.flatMap((group) => group.items.map((item) => ({ ...item, region: group.region })));
const combinedRows = combined.map((item) => [
  item.region,
  item.university,
  item.universityFullName,
  item.city,
  item.website,
  item.program,
  item.subjectArea,
  item.duration,
  item.exams.join(', '),
  item.passingScore ?? '',
  item.year ?? '',
  item.sourceUrl,
  item.note ?? '',
]);
const combinedCsv = [headers, ...combinedRows].map((row) => row.map(escape).join(';')).join('\r\n');
const combinedPath = `${outputDir}/vuzy-i-programmy-2026.csv`;
writeFileSync(combinedPath, `\uFEFF${combinedCsv}`, 'utf8');
console.log(`${combinedPath}: ${combinedRows.length} строк`);
