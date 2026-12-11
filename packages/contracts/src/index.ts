import { z } from 'zod';

export const RoleSchema = z.enum(['SCHOOLCHILD', 'STUDENT', 'PARTNER', 'ADMIN']);
export type Role = z.infer<typeof RoleSchema>;

export const FundingTypeSchema = z.enum(['FREE', 'PAID', 'BOTH']);
export type FundingType = z.infer<typeof FundingTypeSchema>;

export const ExamTypeSchema = z.enum(['EGE', 'OGE', 'INTERNAL']);
export type ExamType = z.infer<typeof ExamTypeSchema>;

export const MobilitySchema = z.enum([
  'ONLY_LOCAL',
  'NEARBY',
  'RELOCATE',
  'ANY_REGION',
  'REMOTE_PREFERRED',
]);
export type Mobility = z.infer<typeof MobilitySchema>;

export const TargetEducationLevelSchema = z.enum([
  'UNIVERSITY',
  'COLLEGE',
  'BOTH',
  'UNDECIDED',
  'NOT_PLANNING',
]);
export type TargetEducationLevel = z.infer<typeof TargetEducationLevelSchema>;

export const StudyFormSchema = z.enum(['FULL_TIME', 'PART_TIME', 'EXTRAMURAL', 'DISTANCE', 'MIXED']);
export type StudyForm = z.infer<typeof StudyFormSchema>;

export const OpportunityTypeSchema = z.enum([
  'OLYMPIAD',
  'CONTEST',
  'HACKATHON',
  'COURSE',
  'PROGRAM',
  'INTERNSHIP',
  'EVENT',
  'JOB',
]);
export type OpportunityType = z.infer<typeof OpportunityTypeSchema>;

export const OpportunityStatusSchema = z.enum(['DRAFT', 'PUBLISHED', 'ARCHIVED']);
export type OpportunityStatus = z.infer<typeof OpportunityStatusSchema>;

export const RequirementImportanceSchema = z.enum(['MANDATORY', 'DESIRABLE', 'ADVANTAGE']);
export type RequirementImportance = z.infer<typeof RequirementImportanceSchema>;

export const RequirementTypeSchema = z.enum([
  'AGE_MIN',
  'AGE_MAX',
  'EDUCATION_LEVEL',
  'SKILL',
  'EXAM',
  'INTEREST',
]);
export type RequirementType = z.infer<typeof RequirementTypeSchema>;

export const GoalTypeSchema = z.enum(['ADMISSION', 'INTERNSHIP', 'COMPETENCE', 'OTHER']);
export type GoalType = z.infer<typeof GoalTypeSchema>;

export const TaskStatusSchema = z.enum(['PLANNED', 'IN_PROGRESS', 'DONE', 'SKIPPED']);
export type TaskStatus = z.infer<typeof TaskStatusSchema>;

export const SourceTypeSchema = z.enum(['CSV', 'JSON', 'RSS']);
export type SourceType = z.infer<typeof SourceTypeSchema>;

export const RegisterSchema = z.object({
  email: z.string().email('Некорректный email'),
  password: z.string().min(8, 'Минимум 8 символов'),
  firstName: z.string().min(1, 'Укажите имя'),
  lastName: z.string().min(1, 'Укажите фамилию'),
  birthDate: z.string().optional(),
  region: z.string().min(1, 'Укажите регион'),
  role: z.enum(['SCHOOLCHILD', 'STUDENT', 'PARTNER']),
  organizationName: z.string().optional(),
  organizationType: z.enum(['UNIVERSITY', 'COLLEGE', 'COMPANY', 'PLATFORM']).optional(),
  policyAccepted: z
    .boolean()
    .refine((value) => value === true, 'Необходимо принять Политику информационной безопасности и Политику пользования'),
  guardianConsent: z.boolean().optional(),
  guardianName: z.string().optional(),
});
export type RegisterInput = z.infer<typeof RegisterSchema>;

export const LoginSchema = z.object({
  email: z.string().email('Некорректный email'),
  password: z.string().min(1, 'Введите пароль'),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const ProfileUpdateSchema = z.object({
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  birthDate: z.string().optional(),
  region: z.string().optional(),
  educationLevel: z.string().optional(),
  institution: z.string().optional(),
  specialty: z.string().optional(),
  course: z.string().optional(),
  interests: z.array(z.string()).optional(),
  budget: z.string().optional(),
  weeklyHours: z.number().int().min(0).max(80).optional(),
  preferredFormat: z.string().optional(),
  mobility: MobilitySchema.optional(),
  targetEducationLevel: TargetEducationLevelSchema.optional(),
  preferredStudyForm: StudyFormSchema.optional(),
});
export type ProfileUpdateInput = z.infer<typeof ProfileUpdateSchema>;

export const SkillInputSchema = z.object({
  name: z.string().min(1, 'Укажите навык'),
  level: z.number().int().min(1).max(5),
});
export type SkillInput = z.infer<typeof SkillInputSchema>;

export const ExamInputSchema = z.object({
  subject: z.string().min(1),
  type: ExamTypeSchema.default('EGE'),
  score: z.number().int().min(0),
  maxScore: z.number().int().min(1).default(100),
  year: z.number().int().min(2000).max(2100),
});
export type ExamInput = z.infer<typeof ExamInputSchema>;

export const AchievementInputSchema = z.object({
  title: z.string().min(1),
  type: z.string().min(1),
  year: z.number().int().min(2000).max(2100),
  result: z.string().min(1),
  subjectArea: z.string().optional(),
  comment: z.string().optional(),
});
export type AchievementInput = z.infer<typeof AchievementInputSchema>;

export const ProjectInputSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  technologies: z.array(z.string()).default([]),
  url: z.string().url().optional().or(z.literal('')),
});
export type ProjectInput = z.infer<typeof ProjectInputSchema>;

export const GoalInputSchema = z.object({
  type: GoalTypeSchema,
  title: z.string().min(1),
  targetOpportunityId: z.string().optional(),
  deadline: z.string().optional(),
  priority: z.number().int().min(1).max(5).default(3),
  isPrimary: z.boolean().default(false),
});
export type GoalInput = z.infer<typeof GoalInputSchema>;

export const TaskUpdateSchema = z.object({
  status: TaskStatusSchema.optional(),
  title: z.string().min(1).optional(),
  dueDate: z.string().optional(),
});
export type TaskUpdateInput = z.infer<typeof TaskUpdateSchema>;

export const OpportunityInputSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  type: OpportunityTypeSchema,
  organizationId: z.string().optional(),
  category: z.string().min(1),
  subjectArea: z.string().optional(),
  format: z.string().default('ONLINE'),
  funding: FundingTypeSchema.optional(),
  cost: z.number().int().min(0).default(0),
  region: z.string().optional(),
  ageMin: z.number().int().min(0).optional(),
  ageMax: z.number().int().min(0).optional(),
  educationLevel: z.string().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
  registrationDeadline: z.string().optional(),
  duration: z.string().optional(),
  results: z.string().optional(),
  sourceUrl: z
    .string()
    .url()
    .refine((value) => /^https?:\/\//i.test(value), 'Ссылка должна начинаться с http:// или https://')
    .optional(),
  lastVerifiedAt: z.string().optional(),
  validUntil: z.string().optional(),
  status: OpportunityStatusSchema.default('DRAFT'),
  requirements: z
    .array(
      z.object({
        importance: RequirementImportanceSchema,
        type: RequirementTypeSchema,
        value: z.string().min(1),
        skillName: z.string().optional(),
        minLevel: z.number().int().min(1).max(5).optional(),
        weight: z.number().min(0).max(10).optional(),
      }),
    )
    .default([]),
});
export type OpportunityInput = z.infer<typeof OpportunityInputSchema>;

export const SourceInputSchema = z.object({
  name: z.string().min(1),
  type: SourceTypeSchema,
  url: z.string().min(1),
  schedule: z.string().default('manual'),
  isActive: z.boolean().default(true),
});
export type SourceInput = z.infer<typeof SourceInputSchema>;

export const CalendarEventInputSchema = z.object({
  title: z.string().min(1),
  date: z.string().min(10),
  type: z.string().default('CUSTOM'),
});
export type CalendarEventInput = z.infer<typeof CalendarEventInputSchema>;

export const AchievementFromOpportunitySchema = z.object({
  opportunityId: z.string().min(1),
  outcome: z.enum(['COMPLETED', 'ADMITTED']),
});
export type AchievementFromOpportunityInput = z.infer<typeof AchievementFromOpportunitySchema>;

export interface AuthUser {
  id: string;
  email: string;
  role: Role;
  organizationId?: string | null;
  firstName?: string;
}

export interface ApiError {
  statusCode: number;
  message: string;
  errors?: unknown;
}

export function ageFromBirthDate(birthDate: string | Date): number {
  const date = typeof birthDate === 'string' ? new Date(birthDate) : birthDate;
  const now = new Date();
  let age = now.getFullYear() - date.getFullYear();
  const month = now.getMonth() - date.getMonth();
  if (month < 0 || (month === 0 && now.getDate() < date.getDate())) age -= 1;
  return age;
}

export * from './taxonomy';
export * from './test-achievements';
