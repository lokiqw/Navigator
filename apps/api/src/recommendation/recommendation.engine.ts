import { ageFromBirthDate } from '@tvia/contracts';

export interface ProfileSnapshot {
  birthDate: Date;
  educationLevel?: string | null;
  interests: string[];
  skills: Array<{ name: string; normalizedName: string; level: number }>;
  exams: Array<{ subject: string; score: number; maxScore: number }>;
}

export interface RequirementSnapshot {
  id: string;
  importance: 'MANDATORY' | 'DESIRABLE' | 'ADVANTAGE';
  type: 'AGE_MIN' | 'AGE_MAX' | 'EDUCATION_LEVEL' | 'SKILL' | 'EXAM' | 'INTEREST';
  value: string;
  skillName?: string | null;
  minLevel?: number | null;
}

export interface OpportunitySnapshot {
  id: string;
  title: string;
  type: string;
  category: string;
  subjectArea?: string | null;
  format: string;
  cost: number;
  region?: string | null;
  ageMin?: number | null;
  ageMax?: number | null;
  educationLevel?: string | null;
  registrationDeadline?: Date | null;
  organization?: { name: string } | null;
  requirements: RequirementSnapshot[];
}

export interface GoalSnapshot {
  id: string;
  title: string;
  type: string;
  targetOpportunityId?: string | null;
  isPrimary: boolean;
}

export type RecommendationStatus =
  | 'ELIGIBLE'
  | 'CONDITIONAL'
  | 'INSUFFICIENT_DATA'
  | 'INELIGIBLE';

export interface RecommendationResult {
  opportunity: OpportunitySnapshot;
  status: RecommendationStatus;
  score: number;
  met: string[];
  gaps: string[];
  advantages: string[];
  reasons: string[];
  goalTitle?: string;
  deadlineDays?: number;
}

interface RequirementResult {
  status: 'MET' | 'UNMET' | 'UNKNOWN';
  label: string;
}

const normalize = (value: string) =>
  value.trim().toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ');

export function evaluateOpportunity(
  profile: ProfileSnapshot,
  goals: GoalSnapshot[],
  opportunity: OpportunitySnapshot,
): RecommendationResult {
  const age = ageFromBirthDate(profile.birthDate);
  const met: string[] = [];
  const gaps: string[] = [];
  const advantages: string[] = [];
  const reasons: string[] = [];

  if (opportunity.registrationDeadline && opportunity.registrationDeadline < new Date()) {
    return {
      opportunity,
      status: 'INELIGIBLE',
      score: 0,
      met,
      gaps: ['Срок регистрации истёк'],
      advantages,
      reasons: ['Возможность больше неактуальна'],
    };
  }

  if (opportunity.ageMin != null && age < opportunity.ageMin) {
    return {
      opportunity,
      status: 'INELIGIBLE',
      score: 0,
      met,
      gaps: [`Минимальный возраст — ${opportunity.ageMin} лет`],
      advantages,
      reasons: ['Возраст не соответствует условиям'],
    };
  }
  if (opportunity.ageMax != null && age > opportunity.ageMax) {
    return {
      opportunity,
      status: 'INELIGIBLE',
      score: 0,
      met,
      gaps: [`Максимальный возраст — ${opportunity.ageMax} лет`],
      advantages,
      reasons: ['Возраст не соответствует условиям'],
    };
  }

  let mandatoryUnmet = 0;
  let mandatoryUnknown = 0;
  let desirableMet = 0;
  let desirableTotal = 0;
  let advantageMet = 0;

  for (const requirement of opportunity.requirements) {
    const result = evaluateRequirement(profile, requirement);
    const label = result.label;
    if (result.status === 'MET') {
      met.push(label);
      if (requirement.importance === 'DESIRABLE') desirableMet += 1;
      if (requirement.importance === 'ADVANTAGE') advantageMet += 1;
    } else if (result.status === 'UNMET') {
      if (requirement.importance === 'MANDATORY') mandatoryUnmet += 1;
      if (requirement.importance === 'ADVANTAGE') advantages.push(label);
      else gaps.push(label);
    } else {
      if (requirement.importance === 'MANDATORY') mandatoryUnknown += 1;
      gaps.push(label);
    }
    if (requirement.importance === 'DESIRABLE') desirableTotal += 1;
  }

  const goal = findGoal(goals, opportunity);
  let goalScore = 0;
  if (goal) {
    if (goal.targetOpportunityId === opportunity.id) goalScore = 10;
    else if (
      (goal.type === 'ADMISSION' && opportunity.type === 'PROGRAM') ||
      (goal.type === 'INTERNSHIP' && opportunity.type === 'INTERNSHIP') ||
      (goal.type === 'COMPETENCE' && opportunity.type === 'COURSE')
    ) {
      goalScore = 5;
    }
    reasons.push(`Связано с целью «${goal.title}»`);
  }

  const interestMatch = opportunity.subjectArea
    ? profile.interests.some((i) => normalize(i) === normalize(opportunity.subjectArea!))
    : false;
  if (interestMatch) reasons.push('Совпадает с вашими интересами');

  const desirableScore = desirableTotal > 0 ? (desirableMet / desirableTotal) * 20 : 10;
  const advantageScore = Math.min(10, advantageMet * 5);
  const interestScore = interestMatch ? 10 : 0;

  let status: RecommendationStatus = 'ELIGIBLE';
  if (mandatoryUnknown > 0) status = 'INSUFFICIENT_DATA';
  else if (mandatoryUnmet > 0) status = 'CONDITIONAL';

  if (status === 'ELIGIBLE') reasons.unshift('Все обязательные требования выполнены');
  if (status === 'CONDITIONAL') reasons.unshift(`Не выполнено обязательных требований: ${mandatoryUnmet}`);
  if (status === 'INSUFFICIENT_DATA') reasons.unshift('Недостаточно данных профиля для полной проверки');

  const score = Math.round(
    Math.max(
      5,
      Math.min(
        99,
        45 +
          (mandatoryUnmet === 0 && mandatoryUnknown === 0 ? 20 : 0) +
          desirableScore +
          advantageScore +
          interestScore +
          goalScore,
      ),
    ),
  );

  const deadlineDays = opportunity.registrationDeadline
    ? Math.ceil((opportunity.registrationDeadline.getTime() - Date.now()) / 86_400_000)
    : undefined;

  return {
    opportunity,
    status,
    score,
    met,
    gaps,
    advantages,
    reasons,
    goalTitle: goal?.title,
    deadlineDays,
  };
}

function findGoal(goals: GoalSnapshot[], opportunity: OpportunitySnapshot): GoalSnapshot | undefined {
  return (
    goals.find((g) => g.targetOpportunityId === opportunity.id) ??
    goals.find((g) => g.isPrimary) ??
    goals[0]
  );
}

function evaluateRequirement(profile: ProfileSnapshot, requirement: RequirementSnapshot): RequirementResult {
  switch (requirement.type) {
    case 'AGE_MIN': {
      const min = Number(requirement.value);
      const age = ageFromBirthDate(profile.birthDate);
      return age >= min
        ? { status: 'MET', label: `Возраст от ${min} лет` }
        : { status: 'UNMET', label: `Нужен возраст от ${min} лет` };
    }
    case 'AGE_MAX': {
      const max = Number(requirement.value);
      const age = ageFromBirthDate(profile.birthDate);
      return age <= max
        ? { status: 'MET', label: `Возраст до ${max} лет` }
        : { status: 'UNMET', label: `Нужен возраст до ${max} лет` };
    }
    case 'EDUCATION_LEVEL': {
      const current = normalize(profile.educationLevel ?? '');
      if (!current) return { status: 'UNKNOWN', label: 'Не указан уровень образования' };
      const parts = requirement.value.split(',').map((p) => normalize(p));
      const matches = parts.some((part) => current.includes(part) || part.includes(current));
      return matches
        ? { status: 'MET', label: `Образование: ${requirement.value}` }
        : { status: 'UNMET', label: `Требуется образование: ${requirement.value}` };
    }
    case 'SKILL': {
      const target = normalize(requirement.skillName ?? requirement.value);
      const skill = profile.skills.find((s) => normalize(s.name) === target || s.normalizedName === target);
      if (!skill) {
        return profile.skills.length === 0
          ? { status: 'UNKNOWN', label: `Навык «${requirement.value}» не проверен` }
          : { status: 'UNMET', label: `Не хватает навыка «${requirement.value}»` };
      }
      const minLevel = requirement.minLevel ?? 1;
      return skill.level >= minLevel
        ? { status: 'MET', label: `Навык «${requirement.value}» — уровень ${skill.level}` }
        : { status: 'UNMET', label: `Нужен навык «${requirement.value}» уровня ${minLevel}+` };
    }
    case 'EXAM': {
      const subject = normalize(requirement.value);
      const exam = profile.exams.find((e) => normalize(e.subject) === subject);
      if (!exam) {
        return profile.exams.length === 0
          ? { status: 'UNKNOWN', label: `Экзамен «${requirement.value}» не проверен` }
          : { status: 'UNMET', label: `Нет результата экзамена «${requirement.value}»` };
      }
      return { status: 'MET', label: `Экзамен «${requirement.value}» — ${exam.score} баллов` };
    }
    case 'INTEREST': {
      const match = profile.interests.some((i) => normalize(i) === normalize(requirement.value));
      return match
        ? { status: 'MET', label: `Интерес «${requirement.value}»` }
        : { status: 'UNMET', label: `Интерес «${requirement.value}» не указан` };
    }
    default:
      return { status: 'UNKNOWN', label: 'Неизвестное требование' };
  }
}
