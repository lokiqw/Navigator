import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ageFromBirthDate } from '@tvia/contracts';
import { PrismaService } from '../prisma/prisma.service';
import { RecommendationService } from '../recommendation/recommendation.service';
import { calculateProfileCompleteness } from '../profile/profile-completeness';

export interface AiHintResponse {
  available: boolean;
  text: string | null;
  cached: boolean;
  elapsedMs: number;
  interests: string[];
  reason?: 'no_interests' | 'unavailable';
  error?: string;
  mode?: 'profile' | 'interests';
  topScore?: number | null;
  profileFields?: number;
  fallbackUsed?: boolean;
}

interface AiServiceResponse {
  text?: string;
  cached?: boolean;
  elapsed_ms?: number;
  error?: string;
  mode?: string;
  top_score?: number | null;
  fallback_used?: boolean;
}

interface AiProfilePayload {
  firstName?: string;
  age?: number;
  role?: string;
  region?: string;
  educationLevel?: string | null;
  institution?: string | null;
  specialty?: string | null;
  course?: string | null;
  interests?: string[];
  budget?: string;
  weeklyHours?: number | null;
  preferredFormat?: string;
  mobility?: string;
  targetEducationLevel?: string;
  preferredStudyForm?: string;
  profileCompleteness?: number;
  skills?: Array<{ name: string; level: number }>;
  exams?: Array<{ subject: string; type: string; score: number; maxScore: number }>;
  achievements?: Array<{
    title: string;
    type: string;
    result: string;
    subjectArea?: string | null;
  }>;
  projects?: Array<{ title: string; technologies: string[]; description?: string | null }>;
}

interface AiRecommendationPayload {
  title: string;
  aiTitle: string;
  type: string;
  score: number;
  status: string;
  reasons: string[];
  gaps: string[];
  deadlineDays?: number | null;
}

const REQUEST_TIMEOUT_MS = 90_000;
const TOP_RECOMMENDATIONS = 5;

const budgetLabels: Record<string, string> = {
  FREE: 'Бесплатно',
  PAID: 'Платно',
  BOTH: 'Бюджет и платно',
};

const formatLabels: Record<string, string> = {
  ONLINE: 'Онлайн',
  OFFLINE: 'Офлайн',
  HYBRID: 'Гибрид',
};

const mobilityLabels: Record<string, string> = {
  ONLY_LOCAL: 'Только мой город или регион',
  NEARBY: 'Готов(а) ездить в соседние города и регионы',
  RELOCATE: 'Готов(а) переехать в другой регион',
  ANY_REGION: 'Рассматриваю любой регион России',
  REMOTE_PREFERRED: 'Предпочитаю дистанционные возможности',
};

const targetEducationLabels: Record<string, string> = {
  UNIVERSITY: 'Вуз',
  COLLEGE: 'СПО — колледж или техникум',
  BOTH: 'Вуз и СПО',
  UNDECIDED: 'Пока не определился(ась)',
  NOT_PLANNING: 'Сейчас не планирую поступать',
};

const studyFormLabels: Record<string, string> = {
  FULL_TIME: 'Очная',
  PART_TIME: 'Очно-заочная',
  EXTRAMURAL: 'Заочная',
  DISTANCE: 'Дистанционная',
  MIXED: 'Смешанная',
};

const examTypeLabels: Record<string, string> = {
  EGE: 'ЕГЭ',
  OGE: 'ОГЭ',
  INTERNAL: 'Внутренний экзамен',
};

const roleLabels: Record<string, string> = {
  ADMIN: 'Администратор',
  SCHOOLCHILD: 'Школьник',
  STUDENT: 'Студент',
  PARTNER: 'Партнёр',
};

const typeLabels: Record<string, string> = {
  OLYMPIAD: 'Олимпиада',
  CONTEST: 'Конкурс',
  HACKATHON: 'Хакатон',
  COURSE: 'Курс',
  PROGRAM: 'Программа',
  INTERNSHIP: 'Стажировка',
  EVENT: 'Мероприятие',
  JOB: 'Работа',
};

const statusLabels: Record<string, string> = {
  ELIGIBLE: 'Подходит',
  CONDITIONAL: 'Нужно выполнить условия',
  INSUFFICIENT_DATA: 'Недостаточно данных',
  INELIGIBLE: 'Не подходит',
};

function label(
  value: string | null | undefined,
  labels: Record<string, string>,
): string | undefined {
  if (!value) return undefined;
  return labels[value] ?? value;
}

function trimText(value: string | null | undefined, limit = 200): string {
  return (value ?? '').trim().slice(0, limit);
}

function shortenTitle(title: string): string {
  const cleaned = title
    .replace(/\s+[—–-]\s+[^—–-]+$/u, '')
    .trim();
  return cleaned.length >= 6 ? cleaned : title.trim();
}

function countFilledFields(profile: AiProfilePayload | undefined): number {
  if (!profile) return 0;
  return Object.values(profile).filter((value) => {
    if (Array.isArray(value)) return value.length > 0;
    return value !== undefined && value !== null && value !== '';
  }).length;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
    private readonly recommendation: RecommendationService,
  ) {}

  async recommendationHint(userId: string, refresh = false): Promise<AiHintResponse> {
    const profile = await this.prisma.profile.findUnique({
      where: { userId },
      include: {
        skills: true,
        exams: true,
        achievements: true,
        projects: true,
        user: { select: { role: true } },
      },
    });
    const interests = (profile?.interests ?? [])
      .map((item) => item.trim())
      .filter(Boolean);

    let recommendations: AiRecommendationPayload[] = [];
    let profileCompleteness = profile
      ? calculateProfileCompleteness(profile).percent
      : 0;
    try {
      const result = await this.recommendation.forUser(userId);
      profileCompleteness = result.profileCompleteness;
      recommendations = result.items
        .slice(0, TOP_RECOMMENDATIONS)
        .map((item) => ({
          title: item.opportunity.title,
          aiTitle: shortenTitle(item.opportunity.title),
          type: typeLabels[item.opportunity.type] ?? item.opportunity.type,
          score: item.score,
          status: statusLabels[item.status] ?? item.status,
          reasons: item.reasons.slice(0, 2).map((reason) => trimText(reason, 160)),
          gaps: item.gaps.slice(0, 1).map((gap) => trimText(gap, 160)),
          deadlineDays: item.deadlineDays ?? null,
        }));
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`Recommendations unavailable for AI context: ${message}`);
    }

    if (interests.length === 0 && recommendations.length === 0) {
      return {
        available: false,
        text: null,
        cached: false,
        elapsedMs: 0,
        interests,
        reason: 'no_interests',
      };
    }

    const profilePayload: AiProfilePayload | undefined = profile
      ? {
          firstName: profile.firstName,
          age: profile.birthDate
            ? ageFromBirthDate(profile.birthDate)
            : undefined,
          role: roleLabels[profile.user.role] ?? profile.user.role,
          region: profile.region,
          educationLevel: profile.educationLevel,
          institution: profile.institution,
          specialty: profile.specialty,
          course: profile.course,
          interests,
          budget: label(profile.budget, budgetLabels),
          weeklyHours: profile.weeklyHours,
          preferredFormat: label(profile.preferredFormat, formatLabels),
          mobility: label(profile.mobility, mobilityLabels),
          targetEducationLevel: label(
            profile.targetEducationLevel,
            targetEducationLabels,
          ),
          preferredStudyForm: label(
            profile.preferredStudyForm,
            studyFormLabels,
          ),
          profileCompleteness,
          skills: profile.skills.map((skill) => ({
            name: skill.name,
            level: skill.level,
          })),
          exams: profile.exams.slice(0, 6).map((exam) => ({
            subject: exam.subject,
            type: examTypeLabels[exam.type] ?? exam.type,
            score: exam.score,
            maxScore: exam.maxScore,
          })),
          achievements: profile.achievements.slice(0, 5).map((item) => ({
            title: item.title,
            type: item.type,
            result: item.result,
            subjectArea: item.subjectArea,
          })),
          projects: profile.projects.slice(0, 3).map((project) => ({
            title: project.title,
            technologies: project.technologies,
            description: project.description,
          })),
        }
      : undefined;

    const baseUrl =
      this.config.get<string>('TVIA_AI_URL') ?? 'http://127.0.0.1:8010';

    try {
      const response = await fetch(`${baseUrl}/recommend`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          interests: interests.join(', '),
          profile: profilePayload,
          recommendations,
          use_cache: !refresh,
        }),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (!response.ok) {
        throw new Error(`AI service returned ${response.status}`);
      }

      const data = (await response.json()) as AiServiceResponse;
      return {
        available: Boolean(data.text),
        text: data.text ?? null,
        cached: Boolean(data.cached),
        elapsedMs: data.elapsed_ms ?? 0,
        interests,
        mode: data.mode === 'profile' ? 'profile' : 'interests',
        topScore: data.top_score ?? recommendations[0]?.score ?? null,
        profileFields: countFilledFields(profilePayload),
        fallbackUsed: Boolean(data.fallback_used),
      };
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.warn(`AI hint unavailable: ${message}`);
      return {
        available: false,
        text: null,
        cached: false,
        elapsedMs: 0,
        interests,
        reason: 'unavailable',
        error: message,
      };
    }
  }
}
