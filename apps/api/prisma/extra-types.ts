import {
  FundingType,
  OpportunityType,
  RequirementImportance,
  RequirementType,
} from '@prisma/client';

export type ExtraOrganizationType = 'UNIVERSITY' | 'COLLEGE' | 'COMPANY' | 'PLATFORM' | 'GOVERNMENT';

export interface ExtraOrganization {
  name: string;
  type: ExtraOrganizationType;
  city: string;
  website?: string;
}

export interface ExtraRequirement {
  importance: RequirementImportance;
  type: RequirementType;
  value: string;
  skillName?: string;
  minLevel?: number;
  weight?: number;
}

export interface ExtraOpportunity {
  organization: string;
  title: string;
  description: string;
  type: OpportunityType;
  subjectArea?: string;
  category?: string;
  format?: string;
  funding?: FundingType;
  cost?: number;
  region: string;
  ageMin?: number;
  ageMax?: number;
  educationLevel?: string;
  registrationDeadline?: string;
  startDate?: string;
  endDate?: string;
  duration?: string;
  results?: string;
  sourceUrl: string;
  requirements: ExtraRequirement[];
}

export interface NormalizedExtraOpportunity {
  organization: string;
  title: string;
  description: string;
  type: OpportunityType;
  category: string;
  subjectArea?: string;
  format: string;
  funding?: FundingType;
  cost: number;
  region: string;
  ageMin?: number;
  ageMax?: number;
  educationLevel?: string;
  registrationDeadline?: Date;
  startDate?: Date;
  endDate?: Date;
  duration?: string;
  results?: string;
  sourceUrl: string;
  requirements: ExtraRequirement[];
}

export const jobReqs = (skills: Array<[string, number]> = []): ExtraRequirement[] => [
  { importance: 'MANDATORY', type: 'AGE_MIN', value: '18' },
  { importance: 'DESIRABLE', type: 'EDUCATION_LEVEL', value: 'Вуз' },
  ...skills.map(([name, level]) => ({
    importance: 'DESIRABLE' as const,
    type: 'SKILL' as const,
    value: name,
    skillName: name,
    minLevel: level,
  })),
];

export const internshipReqs = (skills: Array<[string, number]> = []): ExtraRequirement[] => [
  { importance: 'MANDATORY', type: 'AGE_MIN', value: '18' },
  { importance: 'MANDATORY', type: 'EDUCATION_LEVEL', value: 'Вуз' },
  ...skills.map(([name, level]) => ({
    importance: 'DESIRABLE' as const,
    type: 'SKILL' as const,
    value: name,
    skillName: name,
    minLevel: level,
  })),
];

export const courseReqs = (ageMin: number, interest?: string): ExtraRequirement[] => [
  { importance: 'MANDATORY', type: 'AGE_MIN', value: String(ageMin) },
  ...(interest
    ? [{ importance: 'ADVANTAGE' as const, type: 'INTEREST' as const, value: interest }]
    : []),
];

export const programReqs = (exam = 'Математика'): ExtraRequirement[] => [
  { importance: 'MANDATORY', type: 'EDUCATION_LEVEL', value: '11 класс' },
  { importance: 'DESIRABLE', type: 'EXAM', value: exam },
];

export const eventReqs = (ageMin: number, interest?: string): ExtraRequirement[] => [
  { importance: 'MANDATORY', type: 'AGE_MIN', value: String(ageMin) },
  ...(interest
    ? [{ importance: 'ADVANTAGE' as const, type: 'INTEREST' as const, value: interest }]
    : []),
];

const DEFAULTS: Record<OpportunityType, Partial<ExtraOpportunity>> = {
  JOB: { category: 'Работа', format: 'OFFLINE', cost: 0 },
  INTERNSHIP: {
    category: 'Стажировки',
    format: 'OFFLINE',
    funding: 'FREE',
    cost: 0,
    ageMin: 18,
    educationLevel: 'Вуз',
    duration: '6 месяцев',
    results: 'Опыт работы, наставник, возможность оффера',
  },
  COURSE: { category: 'Курсы', format: 'ONLINE', cost: 0, results: 'Сертификат' },
  PROGRAM: { category: 'Образование', format: 'OFFLINE', funding: 'BOTH', cost: 0 },
  EVENT: { category: 'Мероприятия', format: 'OFFLINE', funding: 'FREE', cost: 0 },
  OLYMPIAD: { category: 'Мероприятия', format: 'ONLINE', funding: 'FREE', cost: 0 },
  HACKATHON: { category: 'Мероприятия', format: 'ONLINE', funding: 'FREE', cost: 0 },
  CONTEST: { category: 'Мероприятия', format: 'ONLINE', funding: 'FREE', cost: 0 },
};

export function normalizeExtraOpportunity(item: ExtraOpportunity): NormalizedExtraOpportunity {
  const defaults = DEFAULTS[item.type];
  return {
    organization: item.organization,
    title: item.title,
    description: item.description,
    type: item.type,
    category: item.category ?? defaults.category ?? 'Другое',
    subjectArea: item.subjectArea,
    format: item.format ?? defaults.format ?? 'ONLINE',
    funding: item.funding ?? defaults.funding,
    cost: item.cost ?? defaults.cost ?? 0,
    region: item.region,
    ageMin: item.ageMin ?? defaults.ageMin,
    ageMax: item.ageMax ?? defaults.ageMax,
    educationLevel: item.educationLevel ?? defaults.educationLevel,
    registrationDeadline: item.registrationDeadline ? new Date(item.registrationDeadline) : undefined,
    startDate: item.startDate ? new Date(item.startDate) : undefined,
    endDate: item.endDate ? new Date(item.endDate) : undefined,
    duration: item.duration ?? defaults.duration,
    results: item.results ?? defaults.results,
    sourceUrl: item.sourceUrl,
    requirements: item.requirements,
  };
}
