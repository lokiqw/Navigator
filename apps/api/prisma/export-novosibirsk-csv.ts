import { writeFileSync } from 'node:fs';
import { NOVOSIBIRSK_PROGRAMS } from './novosibirsk-dataset';

const headers = [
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

const rows = NOVOSIBIRSK_PROGRAMS.map((item) => [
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

const csv = [headers, ...rows].map((row) => row.map(escape).join(';')).join('\r\n');
const path = process.argv[2] ?? 'novosibirsk-vuzy-reestr.csv';
writeFileSync(path, `\uFEFF${csv}`, 'utf8');
console.log(`Записано ${rows.length} строк: ${path}`);
