import { PrismaClient, OpportunityType, RequirementImportance, RequirementType } from '@prisma/client';
import argon2 from 'argon2';

const prisma = new PrismaClient();
const now = new Date();
const days = (n: number) => new Date(now.getTime() + n * 24 * 60 * 60 * 1000);
const at = (value: string) => new Date(value);

async function main() {
  await prisma.taskDependency.deleteMany();
  await prisma.roadmapTask.deleteMany();
  await prisma.roadmap.deleteMany();
  await prisma.goal.deleteMany();
  await prisma.recommendationSnapshot.deleteMany();
  await prisma.calendarEvent.deleteMany();
  await prisma.reminder.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.stagedOpportunity.deleteMany();
  await prisma.importRun.deleteMany();
  await prisma.source.deleteMany();
  await prisma.opportunityRequirement.deleteMany();
  await prisma.opportunity.deleteMany();
  await prisma.organization.deleteMany();
  await prisma.project.deleteMany();
  await prisma.achievement.deleteMany();
  await prisma.examResult.deleteMany();
  await prisma.userSkill.deleteMany();
  await prisma.profile.deleteMany();
  await prisma.consent.deleteMany();
  await prisma.user.deleteMany();
  await prisma.catalogState.deleteMany();

  const password = await argon2.hash('student12345');
  const adminPassword = await argon2.hash('admin12345');

  const admin = await prisma.user.create({
    data: {
      email: 'admin@tvia.local',
      passwordHash: adminPassword,
      role: 'ADMIN',
    },
  });

  const student = await prisma.user.create({
    data: {
      email: 'student@tvia.local',
      passwordHash: password,
      role: 'STUDENT',
      profile: {
        create: {
          firstName: 'Иван',
          lastName: 'Петров',
          birthDate: at('2008-05-15'),
          region: 'Москва',
          educationLevel: '11 класс',
          institution: 'Школа № 123',
          specialty: 'Физико-математический профиль',
          course: '11',
          interests: ['программирование', 'математика', 'анализ данных'],
          budget: 'бесплатно',
          weeklyHours: 10,
          preferredFormat: 'ONLINE',
        },
      },
      consents: {
        create: {
          version: '2026-12-09',
          guardianConsent: true,
          guardianName: 'Петрова А. И.',
        },
      },
    },
    include: { profile: true },
  });

  const profileId = student.profile!.id;

  await prisma.userSkill.createMany({
    data: [
      { profileId, name: 'Python', normalizedName: 'python', level: 3 },
      { profileId, name: 'SQL', normalizedName: 'sql', level: 2 },
      { profileId, name: 'Git', normalizedName: 'git', level: 2 },
      { profileId, name: 'Математика', normalizedName: 'математика', level: 4 },
      { profileId, name: 'HTML/CSS', normalizedName: 'html/css', level: 3 },
      { profileId, name: 'React', normalizedName: 'react', level: 2 },
    ],
  });

  await prisma.examResult.createMany({
    data: [
      { profileId, subject: 'Математика', score: 85, maxScore: 100, year: 2026 },
      { profileId, subject: 'Информатика', score: 88, maxScore: 100, year: 2026 },
      { profileId, subject: 'Русский язык', score: 76, maxScore: 100, year: 2026 },
    ],
  });

  await prisma.achievement.createMany({
    data: [
      {
        profileId,
        title: 'Олимпиада «Пифагор»',
        type: 'Олимпиада',
        year: 2026,
        result: 'Призёр',
        subjectArea: 'Математика',
        comment: 'Диплом 2 степени, заявлено пользователем',
      },
      {
        profileId,
        title: 'Хакатон EcoTech',
        type: 'Хакатон',
        year: 2026,
        result: 'Финалист',
        subjectArea: 'Программирование',
      },
    ],
  });

  await prisma.project.createMany({
    data: [
      {
        profileId,
        title: 'Бот для расписания',
        description: 'Telegram-бот, который собирает расписание и напоминает о занятиях.',
        technologies: ['Python', 'Telegram Bot API', 'SQLite'],
        url: 'https://example.com/projects/schedule-bot',
      },
      {
        profileId,
        title: 'Дашборд успеваемости',
        description: 'Веб-дашборд с визуализацией оценок и прогресса.',
        technologies: ['React', 'TypeScript', 'SQL'],
        url: 'https://example.com/projects/progress-dashboard',
      },
    ],
  });

  const orgs = await Promise.all([
    prisma.organization.create({ data: { name: 'Университет цифровых технологий', type: 'UNIVERSITY', city: 'Москва', website: 'https://example.edu' } }),
    prisma.organization.create({ data: { name: 'Национальный политехнический университет', type: 'UNIVERSITY', city: 'Санкт-Петербург', website: 'https://example.edu/spb' } }),
    prisma.organization.create({ data: { name: 'Образовательная платформа «Вектор»', type: 'PLATFORM', city: 'Онлайн', website: 'https://example.com/vector' } }),
    prisma.organization.create({ data: { name: 'Компания «Альфа-Код»', type: 'COMPANY', city: 'Москва', website: 'https://example.com/alfa' } }),
    prisma.organization.create({ data: { name: 'Центр олимпиадной подготовки «Эрудит»', type: 'PLATFORM', city: 'Казань', website: 'https://example.com/erudit' } }),
  ]);

  const [uniDigital, uniPoly, vector, alfa, erudit] = orgs;

  const opportunities: Array<{
    title: string;
    description: string;
    type: OpportunityType;
    organizationId: string;
    category: string;
    subjectArea?: string;
    format?: string;
    cost?: number;
    region?: string;
    ageMin?: number;
    ageMax?: number;
    educationLevel?: string;
    registrationDeadline?: Date;
    startDate?: Date;
    endDate?: Date;
    duration?: string;
    results?: string;
    requirements: Array<{
      importance: RequirementImportance;
      type: RequirementType;
      value: string;
      skillName?: string;
      minLevel?: number;
      weight?: number;
    }>;
  }> = [
    {
      title: 'Олимпиада «Цифровой прорыв»',
      description: 'Олимпиада по программированию и алгоритмам для школьников. Индивидуальный зачёт, онлайн-этап и финал.',
      type: 'OLYMPIAD',
      organizationId: erudit.id,
      category: 'Олимпиады',
      subjectArea: 'Информатика',
      format: 'ONLINE',
      cost: 0,
      ageMin: 14,
      ageMax: 18,
      educationLevel: '9-11 класс',
      registrationDeadline: days(25),
      startDate: days(32),
      endDate: days(33),
      duration: '2 дня',
      results: 'Дипломы, льготы при поступлении по правилам вузов',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '14' },
        { importance: 'MANDATORY', type: 'AGE_MAX', value: '18' },
        { importance: 'MANDATORY', type: 'SKILL', value: 'Python', skillName: 'Python', minLevel: 2 },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'Математика', skillName: 'Математика', minLevel: 3 },
        { importance: 'ADVANTAGE', type: 'INTEREST', value: 'программирование' },
      ],
    },
    {
      title: 'Олимпиада по математике «Пифагор»',
      description: 'Классическая математическая олимпиада с задачами повышенной сложности.',
      type: 'OLYMPIAD',
      organizationId: erudit.id,
      category: 'Олимпиады',
      subjectArea: 'Математика',
      format: 'OFFLINE',
      cost: 0,
      region: 'Москва',
      ageMin: 14,
      ageMax: 18,
      educationLevel: '9-11 класс',
      registrationDeadline: days(18),
      startDate: days(40),
      duration: '1 день',
      results: 'Дипломы, приглашение в сборную',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '14' },
        { importance: 'MANDATORY', type: 'SKILL', value: 'Математика', skillName: 'Математика', minLevel: 3 },
        { importance: 'DESIRABLE', type: 'EXAM', value: 'Математика', weight: 2 },
      ],
    },
    {
      title: 'Хакатон «AI Future»',
      description: 'Командный хакатон по машинному обучению и генеративному ИИ. Нужна команда 2–4 человека.',
      type: 'HACKATHON',
      organizationId: vector.id,
      category: 'Хакатоны',
      subjectArea: 'Искусственный интеллект',
      format: 'HYBRID',
      cost: 0,
      ageMin: 16,
      ageMax: 25,
      educationLevel: '10-11 класс, СПО, вуз',
      registrationDeadline: days(12),
      startDate: days(20),
      endDate: days(22),
      duration: '48 часов',
      results: 'Призы, стажировки, менторство',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '16' },
        { importance: 'MANDATORY', type: 'SKILL', value: 'Python', skillName: 'Python', minLevel: 2 },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'Математика', skillName: 'Математика', minLevel: 3 },
        { importance: 'ADVANTAGE', type: 'INTEREST', value: 'анализ данных' },
      ],
    },
    {
      title: 'Курс «Основы Python»',
      description: 'Бесплатный вводный курс по Python: синтаксис, алгоритмы, первые проекты.',
      type: 'COURSE',
      organizationId: vector.id,
      category: 'Курсы',
      subjectArea: 'Программирование',
      format: 'ONLINE',
      cost: 0,
      ageMin: 14,
      registrationDeadline: days(45),
      startDate: days(50),
      duration: '6 недель',
      results: 'Сертификат, портфолио',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '14' },
        { importance: 'ADVANTAGE', type: 'INTEREST', value: 'программирование' },
      ],
    },
    {
      title: 'Курс «Анализ данных для школьников»',
      description: 'Практический курс по работе с данными, Excel, SQL и визуализации.',
      type: 'COURSE',
      organizationId: vector.id,
      category: 'Курсы',
      subjectArea: 'Анализ данных',
      format: 'ONLINE',
      cost: 0,
      ageMin: 15,
      registrationDeadline: days(30),
      startDate: days(35),
      duration: '8 недель',
      results: 'Сертификат, учебный проект',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '15' },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'Математика', skillName: 'Математика', minLevel: 2 },
        { importance: 'ADVANTAGE', type: 'INTEREST', value: 'анализ данных' },
      ],
    },
    {
      title: 'Стажировка Junior Backend Developer',
      description: 'Стажировка в продуктовой команде: Python, API, базы данных, code review.',
      type: 'INTERNSHIP',
      organizationId: alfa.id,
      category: 'Стажировки',
      subjectArea: 'Backend-разработка',
      format: 'OFFLINE',
      cost: 0,
      region: 'Москва',
      ageMin: 18,
      educationLevel: 'Вуз',
      registrationDeadline: days(21),
      startDate: days(45),
      endDate: days(135),
      duration: '3 месяца',
      results: 'Опыт, ментор, возможность оффера',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '18' },
        { importance: 'MANDATORY', type: 'SKILL', value: 'Python', skillName: 'Python', minLevel: 3 },
        { importance: 'MANDATORY', type: 'SKILL', value: 'SQL', skillName: 'SQL', minLevel: 2 },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'Git', skillName: 'Git', minLevel: 2 },
        { importance: 'ADVANTAGE', type: 'EXAM', value: 'Информатика' },
      ],
    },
    {
      title: 'Стажировка «Аналитик данных»',
      description: 'Стажировка в аналитическом центре: SQL, дашборды, продуктовые метрики.',
      type: 'INTERNSHIP',
      organizationId: alfa.id,
      category: 'Стажировки',
      subjectArea: 'Анализ данных',
      format: 'HYBRID',
      cost: 0,
      region: 'Москва',
      ageMin: 18,
      educationLevel: 'Вуз',
      registrationDeadline: days(28),
      startDate: days(50),
      endDate: days(140),
      duration: '3 месяца',
      results: 'Опыт, ментор, проект в портфолио',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '18' },
        { importance: 'MANDATORY', type: 'SKILL', value: 'SQL', skillName: 'SQL', minLevel: 2 },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'Python', skillName: 'Python', minLevel: 2 },
        { importance: 'ADVANTAGE', type: 'INTEREST', value: 'анализ данных' },
      ],
    },
    {
      title: 'Программа «Прикладная математика и информатика»',
      description: 'Бакалавриат: алгоритмы, машинное обучение, прикладная математика. Приём 2027 года.',
      type: 'PROGRAM',
      organizationId: uniDigital.id,
      category: 'Образовательные программы',
      subjectArea: 'Математика и IT',
      format: 'OFFLINE',
      cost: 0,
      region: 'Москва',
      ageMin: 17,
      educationLevel: '11 класс, СПО',
      registrationDeadline: at('2027-06-20'),
      startDate: at('2027-09-01'),
      duration: '4 года',
      results: 'Диплом бакалавра',
      requirements: [
        { importance: 'MANDATORY', type: 'EDUCATION_LEVEL', value: '11 класс, СПО' },
        { importance: 'MANDATORY', type: 'EXAM', value: 'Математика', weight: 3 },
        { importance: 'MANDATORY', type: 'EXAM', value: 'Информатика', weight: 3 },
        { importance: 'DESIRABLE', type: 'EXAM', value: 'Русский язык', weight: 1 },
        { importance: 'ADVANTAGE', type: 'SKILL', value: 'Python', skillName: 'Python', minLevel: 2 },
      ],
    },
    {
      title: 'Программа «Программная инженерия»',
      description: 'Бакалавриат по разработке ПО: архитектура, тестирование, командные проекты.',
      type: 'PROGRAM',
      organizationId: uniPoly.id,
      category: 'Образовательные программы',
      subjectArea: 'Программирование',
      format: 'OFFLINE',
      cost: 0,
      region: 'Санкт-Петербург',
      ageMin: 17,
      educationLevel: '11 класс, СПО',
      registrationDeadline: at('2027-06-20'),
      startDate: at('2027-09-01'),
      duration: '4 года',
      results: 'Диплом бакалавра',
      requirements: [
        { importance: 'MANDATORY', type: 'EDUCATION_LEVEL', value: '11 класс, СПО' },
        { importance: 'MANDATORY', type: 'EXAM', value: 'Математика', weight: 3 },
        { importance: 'MANDATORY', type: 'EXAM', value: 'Информатика', weight: 3 },
        { importance: 'ADVANTAGE', type: 'SKILL', value: 'Git', skillName: 'Git', minLevel: 2 },
      ],
    },
    {
      title: 'Программа «Экономика и анализ данных»',
      description: 'Бакалавриат на стыке экономики, статистики и анализа данных.',
      type: 'PROGRAM',
      organizationId: uniDigital.id,
      category: 'Образовательные программы',
      subjectArea: 'Экономика и данные',
      format: 'OFFLINE',
      cost: 0,
      region: 'Москва',
      ageMin: 17,
      educationLevel: '11 класс, СПО',
      registrationDeadline: at('2027-06-20'),
      startDate: at('2027-09-01'),
      duration: '4 года',
      results: 'Диплом бакалавра',
      requirements: [
        { importance: 'MANDATORY', type: 'EDUCATION_LEVEL', value: '11 класс, СПО' },
        { importance: 'MANDATORY', type: 'EXAM', value: 'Математика', weight: 3 },
        { importance: 'DESIRABLE', type: 'EXAM', value: 'Обществознание', weight: 2 },
        { importance: 'ADVANTAGE', type: 'INTEREST', value: 'анализ данных' },
      ],
    },
    {
      title: 'Конкурс проектов «Техностарт»',
      description: 'Конкурс школьных инженерных и IT-проектов с защитой перед экспертами.',
      type: 'CONTEST',
      organizationId: vector.id,
      category: 'Конкурсы',
      subjectArea: 'Проектная деятельность',
      format: 'ONLINE',
      cost: 0,
      ageMin: 14,
      ageMax: 18,
      educationLevel: '8-11 класс',
      registrationDeadline: days(35),
      startDate: days(50),
      duration: '1 месяц',
      results: 'Дипломы, менторство, призы',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '14' },
        { importance: 'MANDATORY', type: 'AGE_MAX', value: '18' },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'Python', skillName: 'Python', minLevel: 2 },
        { importance: 'ADVANTAGE', type: 'INTEREST', value: 'программирование' },
      ],
    },
    {
      title: 'Олимпиада «Информационная безопасность»',
      description: 'Олимпиада по основам кибербезопасности, криптографии и анализа уязвимостей.',
      type: 'OLYMPIAD',
      organizationId: uniPoly.id,
      category: 'Олимпиады',
      subjectArea: 'Информационная безопасность',
      format: 'ONLINE',
      cost: 0,
      ageMin: 16,
      ageMax: 18,
      educationLevel: '10-11 класс',
      registrationDeadline: days(22),
      startDate: days(38),
      duration: '2 дня',
      results: 'Дипломы, стажировки',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '16' },
        { importance: 'MANDATORY', type: 'SKILL', value: 'Python', skillName: 'Python', minLevel: 2 },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'Математика', skillName: 'Математика', minLevel: 3 },
      ],
    },
    {
      title: 'Курс «Веб-разработка с нуля»',
      description: 'HTML, CSS, JavaScript и первый React-проект.',
      type: 'COURSE',
      organizationId: vector.id,
      category: 'Курсы',
      subjectArea: 'Веб-разработка',
      format: 'ONLINE',
      cost: 0,
      ageMin: 14,
      registrationDeadline: days(40),
      startDate: days(48),
      duration: '10 недель',
      results: 'Сертификат, проект в портфолио',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '14' },
        { importance: 'ADVANTAGE', type: 'INTEREST', value: 'программирование' },
      ],
    },
    {
      title: 'Хакатон «EcoTech»',
      description: 'Хакатон по технологиям устойчивого развития: данные, IoT, веб-сервисы.',
      type: 'HACKATHON',
      organizationId: uniDigital.id,
      category: 'Хакатоны',
      subjectArea: 'Экология и технологии',
      format: 'HYBRID',
      cost: 0,
      ageMin: 14,
      ageMax: 22,
      registrationDeadline: days(16),
      startDate: days(26),
      endDate: days(28),
      duration: '48 часов',
      results: 'Призы, менторство',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '14' },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'Python', skillName: 'Python', minLevel: 2 },
        { importance: 'ADVANTAGE', type: 'INTEREST', value: 'программирование' },
      ],
    },
    {
      title: 'Стажировка «Продуктовый дизайн»',
      description: 'Стажировка для дизайнеров интерфейсов: исследования, прототипы, дизайн-система.',
      type: 'INTERNSHIP',
      organizationId: alfa.id,
      category: 'Стажировки',
      subjectArea: 'Дизайн',
      format: 'HYBRID',
      cost: 0,
      region: 'Москва',
      ageMin: 18,
      educationLevel: 'Вуз',
      registrationDeadline: days(30),
      startDate: days(55),
      endDate: days(145),
      duration: '3 месяца',
      results: 'Опыт, портфолио, ментор',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '18' },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'Figma', skillName: 'Figma', minLevel: 2 },
        { importance: 'ADVANTAGE', type: 'INTEREST', value: 'дизайн' },
      ],
    },
    {
      title: 'Программа «Дизайн и технологии»',
      description: 'Бакалавриат по продуктовому дизайну и цифровым технологиям.',
      type: 'PROGRAM',
      organizationId: uniPoly.id,
      category: 'Образовательные программы',
      subjectArea: 'Дизайн',
      format: 'OFFLINE',
      cost: 0,
      region: 'Санкт-Петербург',
      ageMin: 17,
      educationLevel: '11 класс, СПО',
      registrationDeadline: at('2027-06-20'),
      startDate: at('2027-09-01'),
      duration: '4 года',
      results: 'Диплом бакалавра',
      requirements: [
        { importance: 'MANDATORY', type: 'EDUCATION_LEVEL', value: '11 класс, СПО' },
        { importance: 'DESIRABLE', type: 'EXAM', value: 'Математика', weight: 2 },
        { importance: 'ADVANTAGE', type: 'INTEREST', value: 'дизайн' },
      ],
    },
    {
      title: 'Конкурс эссе «Будущее образования»',
      description: 'Конкурс авторских эссе о технологиях и образовании. Объём — до 5000 знаков.',
      type: 'CONTEST',
      organizationId: vector.id,
      category: 'Конкурсы',
      subjectArea: 'Гуманитарные науки',
      format: 'ONLINE',
      cost: 0,
      ageMin: 14,
      ageMax: 18,
      registrationDeadline: days(20),
      startDate: days(20),
      endDate: days(45),
      duration: '3 недели',
      results: 'Дипломы, публикация',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '14' },
        { importance: 'MANDATORY', type: 'AGE_MAX', value: '18' },
        { importance: 'ADVANTAGE', type: 'INTEREST', value: 'образование' },
      ],
    },
    {
      title: 'Олимпиада «Физика+»',
      description: 'Олимпиада по физике с экспериментальным туром.',
      type: 'OLYMPIAD',
      organizationId: uniPoly.id,
      category: 'Олимпиады',
      subjectArea: 'Физика',
      format: 'OFFLINE',
      cost: 0,
      region: 'Санкт-Петербург',
      ageMin: 14,
      ageMax: 18,
      educationLevel: '9-11 класс',
      registrationDeadline: days(27),
      startDate: days(44),
      duration: '2 дня',
      results: 'Дипломы, льготы по правилам вузов',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '14' },
        { importance: 'MANDATORY', type: 'SKILL', value: 'Физика', skillName: 'Физика', minLevel: 3 },
        { importance: 'DESIRABLE', type: 'EXAM', value: 'Математика' },
      ],
    },
    {
      title: 'Курс «Математика для олимпиад»',
      description: 'Разбор олимпиадных задач, теория чисел, комбинаторика, геометрия.',
      type: 'COURSE',
      organizationId: erudit.id,
      category: 'Курсы',
      subjectArea: 'Математика',
      format: 'ONLINE',
      cost: 0,
      ageMin: 14,
      registrationDeadline: days(38),
      startDate: days(46),
      duration: '12 недель',
      results: 'Сертификат, подготовка к олимпиадам',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '14' },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'Математика', skillName: 'Математика', minLevel: 3 },
      ],
    },
    {
      title: 'Стажировка Data Science',
      description: 'Стажировка в команде ML: подготовка данных, модели, эксперименты.',
      type: 'INTERNSHIP',
      organizationId: alfa.id,
      category: 'Стажировки',
      subjectArea: 'Data Science',
      format: 'HYBRID',
      cost: 0,
      region: 'Москва',
      ageMin: 18,
      educationLevel: 'Вуз',
      registrationDeadline: days(24),
      startDate: days(60),
      endDate: days(150),
      duration: '3 месяца',
      results: 'Опыт, ментор, оффер по результатам',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '18' },
        { importance: 'MANDATORY', type: 'SKILL', value: 'Python', skillName: 'Python', minLevel: 3 },
        { importance: 'MANDATORY', type: 'SKILL', value: 'Математика', skillName: 'Математика', minLevel: 3 },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'SQL', skillName: 'SQL', minLevel: 2 },
      ],
    },
  ];

  const created: Record<string, string> = {};
  for (const item of opportunities) {
    const opportunity = await prisma.opportunity.create({
      data: {
        title: item.title,
        description: item.description,
        type: item.type,
        status: 'PUBLISHED',
        organizationId: item.organizationId,
        category: item.category,
        subjectArea: item.subjectArea,
        format: item.format ?? 'ONLINE',
        cost: item.cost ?? 0,
        region: item.region,
        ageMin: item.ageMin,
        ageMax: item.ageMax,
        educationLevel: item.educationLevel,
        startDate: item.startDate,
        endDate: item.endDate,
        registrationDeadline: item.registrationDeadline,
        duration: item.duration,
        results: item.results,
        sourceUrl: 'https://example.com/opportunities',
        lastVerifiedAt: now,
        validUntil: item.registrationDeadline,
        requirements: {
          create: item.requirements.map((r) => ({
            importance: r.importance,
            type: r.type,
            value: r.value,
            skillName: r.skillName,
            minLevel: r.minLevel,
            weight: r.weight ?? 1,
          })),
        },
      },
    });
    created[item.title] = opportunity.id;
  }

  const admissionGoal = await prisma.goal.create({
    data: {
      userId: student.id,
      type: 'ADMISSION',
      title: 'Поступить на «Прикладную математику и информатику»',
      targetOpportunityId: created['Программа «Прикладная математика и информатика»'],
      deadline: at('2027-06-20'),
      priority: 1,
      isPrimary: true,
    },
  });

  await prisma.goal.create({
    data: {
      userId: student.id,
      type: 'INTERNSHIP',
      title: 'Получить стажировку Junior Backend',
      targetOpportunityId: created['Стажировка Junior Backend Developer'],
      deadline: days(60),
      priority: 2,
    },
  });

  await prisma.goal.create({
    data: {
      userId: student.id,
      type: 'COMPETENCE',
      title: 'Углубить анализ данных',
      deadline: days(120),
      priority: 3,
    },
  });

  const roadmap = await prisma.roadmap.create({
    data: {
      userId: student.id,
      goalId: admissionGoal.id,
      title: 'Траектория поступления',
      status: 'ACTIVE',
    },
  });

  const task1 = await prisma.roadmapTask.create({
    data: {
      roadmapId: roadmap.id,
      title: 'Изучить требования программы',
      description: 'Проверить перечень экзаменов, минимальные баллы и сроки приёма.',
      dueDate: days(7),
      status: 'DONE',
      order: 1,
      opportunityId: admissionGoal.targetOpportunityId,
    },
  });

  await prisma.roadmapTask.create({
    data: {
      roadmapId: roadmap.id,
      title: 'Подготовиться к ЕГЭ по информатике',
      description: 'Разобрать темы и пройти пробный экзамен.',
      dueDate: days(70),
      status: 'IN_PROGRESS',
      order: 2,
    },
  });

  await prisma.roadmapTask.create({
    data: {
      roadmapId: roadmap.id,
      title: 'Участвовать в олимпиаде «Цифровой прорыв»',
      description: 'Зарегистрироваться и пройти отборочный этап.',
      dueDate: days(25),
      status: 'PLANNED',
      order: 3,
      opportunityId: created['Олимпиада «Цифровой прорыв»'],
    },
  });

  await prisma.roadmapTask.create({
    data: {
      roadmapId: roadmap.id,
      title: 'Подготовить портфолио проектов',
      description: 'Оформить 2–3 проекта с описанием технологий и результата.',
      dueDate: days(45),
      status: 'PLANNED',
      order: 4,
    },
  });

  await prisma.calendarEvent.create({
    data: {
      userId: student.id,
      title: 'День открытых дверей в Университете цифровых технологий',
      date: days(10),
      type: 'CUSTOM',
    },
  });

  await prisma.reminder.create({
    data: {
      userId: student.id,
      title: 'Проверить дедлайны олимпиад',
      remindAt: days(2),
    },
  });

  await prisma.source.create({
    data: {
      name: 'Демо-источник олимпиад (CSV)',
      type: 'CSV',
      url: 'sample://opportunities',
      schedule: 'manual',
      isActive: true,
    },
  });

  await prisma.catalogState.create({ data: { id: 'singleton', version: 1 } });

  console.log('Seed complete.');
  console.log('Admin: admin@tvia.local / admin12345');
  console.log('Student: student@tvia.local / student12345');
  console.log(`Student id: ${student.id}`);
  console.log(`Admin id: ${admin.id}`);
  console.log(`Opportunities: ${opportunities.length}`);
  console.log(`Roadmap tasks: 4, first task: ${task1.id}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
