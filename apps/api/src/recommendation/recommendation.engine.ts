import { ageFromBirthDate, subjectSimilarity } from '@tvia/contracts';
import { opportunityKind as resolveOpportunityKind } from '../catalog/opportunity-kind';
import { regionTier } from './regions';

export interface ProfileSnapshot {
  birthDate: Date;
  role?: string | null;
  region?: string | null;
  mobility?: string | null;
  targetEducationLevel?: string | null;
  educationLevel?: string | null;
  interests: string[];
  skills: Array<{ name: string; normalizedName: string; level: number }>;
  exams: Array<{ subject: string; type?: string | null; score: number; maxScore: number }>;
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
  organization?: { name: string; type?: string | null; city?: string | null } | null;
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
  kind: string;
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

const examSubjects = (value: string) =>
  value
    .replace(/[()]/g, ',')
    .split(',')
    .flatMap((part) => part.split(/\s+или\s+/))
    .map((part) => normalize(part.replace(/по выбору/gi, '').replace(/или/gi, '')))
    .filter(Boolean);

const ROLE_TYPE_BOOST: Record<string, Record<string, number>> = {
  SCHOOLCHILD: {
    OLYMPIAD: 8,
    CONTEST: 6,
    PROGRAM: 6,
    COURSE: 5,
    HACKATHON: 5,
    EVENT: 2,
    INTERNSHIP: 0,
    JOB: -12,
  },
  STUDENT: {
    INTERNSHIP: 8,
    COURSE: 6,
    HACKATHON: 5,
    JOB: 5,
    EVENT: 2,
    PROGRAM: 2,
    CONTEST: 2,
    OLYMPIAD: 0,
  },
};

const ROLE_TYPE_REASON: Record<string, Record<string, string>> = {
  SCHOOLCHILD: {
    OLYMPIAD: 'Олимпиада для школьников',
    CONTEST: 'Конкурс для школьников',
    PROGRAM: 'Программа поступления для школьников',
    COURSE: 'Курс для школьников',
    HACKATHON: 'Хакатон для школьников',
  },
  STUDENT: {
    INTERNSHIP: 'Стажировка для студентов',
    JOB: 'Вакансия для студентов и выпускников',
    COURSE: 'Курс для студентов',
    HACKATHON: 'Хакатон для студентов',
    PROGRAM: 'Программа для студентов',
  },
};

export function opportunityKind(opportunity: OpportunitySnapshot): string {
  return resolveOpportunityKind(opportunity.type, opportunity.organization?.type);
}

export function evaluateOpportunity(
  profile: ProfileSnapshot,
  goals: GoalSnapshot[],
  opportunity: OpportunitySnapshot,
): RecommendationResult {
  const age = ageFromBirthDate(profile.birthDate);
  const kind = opportunityKind(opportunity);
  const met: string[] = [];
  const gaps: string[] = [];
  const advantages: string[] = [];
  const specifics: string[] = [];
  const regionReasons: string[] = [];

  const ineligible = (gap: string, reason: string): RecommendationResult => ({
    opportunity,
    kind,
    status: 'INELIGIBLE',
    score: 0,
    met,
    gaps: [gap],
    advantages,
    reasons: [reason],
  });

  if (opportunity.registrationDeadline && opportunity.registrationDeadline < new Date()) {
    return ineligible('Срок регистрации истёк', 'Возможность больше неактуальна');
  }

  if (opportunity.ageMin != null && age < opportunity.ageMin) {
    return ineligible(`Минимальный возраст — ${opportunity.ageMin} лет`, 'Возраст не соответствует условиям');
  }
  if (opportunity.ageMax != null && age > opportunity.ageMax) {
    return ineligible(`Максимальный возраст — ${opportunity.ageMax} лет`, 'Возраст не соответствует условиям');
  }

  const remote = opportunity.format === 'ONLINE';
  const tier = remote ? 'unknown' : regionTier(profile.region, opportunity.region);

  if (profile.mobility === 'ONLY_LOCAL' && (tier === 'far' || tier === 'neighbor')) {
    return ineligible(
      `Другой регион — ${opportunity.region}`,
      'Вы указали, что рассматриваете только свой регион',
    );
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

  let regionScore = 0;
  if (remote) {
    regionScore = 2;
    regionReasons.push('Можно участвовать онлайн');
  } else if (tier === 'same') {
    regionScore = 8;
    regionReasons.push(`Ваш регион — ${opportunity.region}`);
  } else if (tier === 'neighbor') {
    regionScore = 4;
    regionReasons.push(`Соседний регион — ${opportunity.region}`);
  } else if (tier === 'far') {
    if (profile.mobility === 'NEARBY') {
      regionScore = -8;
      gaps.push(`Другой регион — ${opportunity.region}`);
    }
  } else {
    regionReasons.push('Без привязки к региону');
  }

  if (profile.mobility === 'REMOTE_PREFERRED' && remote) {
    regionScore += 3;
    regionReasons.push('Онлайн — как вы предпочитаете');
  }

  const roleBoost = ROLE_TYPE_BOOST[profile.role ?? '']?.[opportunity.type] ?? 0;
  const roleReason = ROLE_TYPE_REASON[profile.role ?? '']?.[opportunity.type];
  if (roleBoost >= 3 && roleReason) specifics.push(roleReason);

  let targetScore = 0;
  const target = profile.targetEducationLevel;
  if (target === 'UNIVERSITY') {
    if (kind === 'UNIVERSITY') {
      targetScore = 8;
      specifics.push('Вы выбираете вуз');
    } else if (kind === 'COLLEGE') {
      targetScore = -12;
    }
  } else if (target === 'COLLEGE') {
    if (kind === 'COLLEGE') {
      targetScore = 8;
      specifics.push('Вы выбираете СПО');
    } else if (kind === 'UNIVERSITY') {
      targetScore = -12;
    }
  } else if (target === 'BOTH' && (kind === 'UNIVERSITY' || kind === 'COLLEGE')) {
    targetScore = 5;
    specifics.push('Подходит и вуз, и СПО');
  } else if (target === 'NOT_PLANNING' && (kind === 'UNIVERSITY' || kind === 'COLLEGE')) {
    targetScore = -15;
  }

  specifics.push(...regionReasons);

  const strongExam = profile.exams.find(
    (exam) =>
      exam.score >= 80 &&
      opportunity.requirements.some(
        (requirement) => requirement.type === 'EXAM' && normalize(requirement.value) === normalize(exam.subject),
      ),
  );
  const examScore = strongExam ? 3 : 0;
  if (strongExam) {
    specifics.push(`Результат экзамена «${strongExam.subject}» — ${strongExam.score} баллов`);
  }

  const goal = findGoal(goals, opportunity);
  let goalScore = 0;
  let goalMatched = false;
  if (goal) {
    if (goal.targetOpportunityId === opportunity.id) {
      goalScore = 10;
      goalMatched = true;
    } else if (
      (goal.type === 'ADMISSION' && opportunity.type === 'PROGRAM') ||
      (goal.type === 'INTERNSHIP' && opportunity.type === 'INTERNSHIP') ||
      (goal.type === 'COMPETENCE' && opportunity.type === 'COURSE')
    ) {
      goalScore = 5;
      goalMatched = true;
    }
    if (goalMatched) specifics.push(`Связано с целью «${goal.title}»`);
  }

  const interestMatch = opportunity.subjectArea
    ? profile.interests.reduce(
        (best, interest) => {
          const similarity = subjectSimilarity(interest, opportunity.subjectArea!);
          return similarity > best.similarity ? { interest, similarity } : best;
        },
        { interest: '', similarity: 0 },
      )
    : { interest: '', similarity: 0 };
  const hasInterestMatch = interestMatch.similarity >= 0.55;
  if (hasInterestMatch) {
    specifics.push(
      interestMatch.similarity >= 0.9
        ? 'Совпадает с вашими интересами'
        : `Связано с интересом «${interestMatch.interest}»`,
    );
  }

  const desirableScore = desirableTotal > 0 ? (desirableMet / desirableTotal) * 15 : 8;
  const advantageScore = Math.min(6, advantageMet * 3);
  const interestScore = hasInterestMatch ? Math.round(10 * interestMatch.similarity) : 0;

  let status: RecommendationStatus = 'ELIGIBLE';
  if (mandatoryUnknown > 0) status = 'INSUFFICIENT_DATA';
  else if (mandatoryUnmet > 0) status = 'CONDITIONAL';

  const statusReason =
    status === 'ELIGIBLE'
      ? 'Все обязательные требования выполнены'
      : status === 'CONDITIONAL'
        ? `Не выполнено обязательных требований: ${mandatoryUnmet}`
        : 'Недостаточно данных профиля для полной проверки';

  const score = Math.round(
    Math.max(
      5,
      Math.min(
        99,
        20 +
          (mandatoryUnmet === 0 && mandatoryUnknown === 0 ? 15 : 0) +
          desirableScore +
          advantageScore +
          interestScore +
          goalScore +
          regionScore +
          roleBoost +
          targetScore +
          examScore,
      ),
    ),
  );

  const deadlineDays = opportunity.registrationDeadline
    ? Math.ceil((opportunity.registrationDeadline.getTime() - Date.now()) / 86_400_000)
    : undefined;

  return {
    opportunity,
    kind,
    status,
    score,
    met,
    gaps,
    advantages,
    reasons: [...specifics, statusReason],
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
      const parts = requirement.value.split(/[,/]/).map((p) => normalize(p));
      const directMatch = parts.some((part) => current.includes(part) || part.includes(current));
      const impliedMatch =
        (current.includes('вуз') && parts.some((part) => part.includes('11 класс') || part.includes('9 класс'))) ||
        (current.includes('спо') && parts.some((part) => part.includes('9 класс'))) ||
        (current.includes('11 класс') && parts.some((part) => part.includes('9 класс')));
      return directMatch || impliedMatch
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
      const subjects = examSubjects(requirement.value);
      const matches = profile.exams.filter((exam) => {
        const name = normalize(exam.subject);
        return subjects.some((subject) => name === subject || name.includes(subject) || subject.includes(name));
      });
      const exam = matches.find((item) => item.type === 'EGE') ?? matches[0];
      if (!exam) {
        return profile.exams.length === 0
          ? { status: 'UNKNOWN', label: `Экзамен «${requirement.value}» не проверен` }
          : { status: 'UNMET', label: `Нет результата экзамена «${requirement.value}»` };
      }
      return { status: 'MET', label: `Экзамен «${requirement.value}» — ${exam.score} баллов` };
    }
    case 'INTEREST': {
      if (profile.interests.length === 0) {
        return { status: 'UNKNOWN', label: `Интерес «${requirement.value}» не проверен` };
      }
      const best = profile.interests.reduce(
        (max, interest) => Math.max(max, subjectSimilarity(interest, requirement.value)),
        0,
      );
      return best >= 0.55
        ? { status: 'MET', label: `Близкий интерес: «${requirement.value}»` }
        : { status: 'UNMET', label: `Нет близкого интереса к «${requirement.value}»` };
    }
    default:
      return { status: 'UNKNOWN', label: 'Неизвестное требование' };
  }
}
