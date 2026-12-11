import { z } from 'zod';

export const TEST_ACHIEVEMENTS = {
  spark: { title: 'Искра', description: 'Первый шаг в IT — тест «Твоё место в IT»' },
  radar: { title: 'На радаре', description: 'Тест «Медицина и живые системы»' },
  compass: { title: 'Компас включён', description: 'Тест «Куда мне двигаться?»' },
  path: { title: 'Путь проложен', description: 'Тест «Инженерия и технологии»' },
  gathering: { title: 'Точка сбора', description: 'Тест «Бизнес, право и люди»' },
  in_game: { title: 'В игре', description: 'Первый пройденный профтест' },
  skill_boost: { title: 'Буст навыка', description: 'Три пройденных профтеста' },
  door_open: { title: 'Дверь открыта', description: 'Тест «Творчество, медиа и сервис»' },
} as const;

export type TestAchievementKey = keyof typeof TEST_ACHIEVEMENTS;

export const TEST_ACHIEVEMENT_ORDER: TestAchievementKey[] = [
  'spark',
  'radar',
  'compass',
  'path',
  'gathering',
  'in_game',
  'skill_boost',
  'door_open',
];

export const TEST_ACHIEVEMENT_FOR_TEST = {
  general: 'compass',
  it: 'spark',
  engineering: 'path',
  bio: 'radar',
  society: 'gathering',
  creative: 'door_open',
} as const;

export type CareerTestId = keyof typeof TEST_ACHIEVEMENT_FOR_TEST;

export const TEST_FOR_ACHIEVEMENT: Record<TestAchievementKey, CareerTestId | null> = {
  spark: 'it',
  radar: 'bio',
  compass: 'general',
  path: 'engineering',
  gathering: 'society',
  in_game: null,
  skill_boost: null,
  door_open: 'creative',
};

export const TestAchievementSchema = z.object({
  testId: z.enum(['general', 'it', 'engineering', 'bio', 'society', 'creative']),
  testTitle: z.string().min(1),
  result: z.string().min(1),
  subjectArea: z.string().optional(),
});

export type TestAchievementInput = z.infer<typeof TestAchievementSchema>;

export function achievementKeyByTitle(title: string): TestAchievementKey | null {
  const entry = Object.entries(TEST_ACHIEVEMENTS).find(([, value]) => value.title === title);
  return (entry?.[0] as TestAchievementKey | undefined) ?? null;
}
