import {
  PrismaClient,
  OpportunityType,
  RequirementImportance,
  RequirementType,
  FundingType,
} from '@prisma/client';
import argon2 from 'argon2';
import { tbankOpportunities } from './data/tbank';
import { SPO_COLLEGES, SPO_PROGRAMS, SPO_SOURCES } from './spo-dataset';
import { UNIVERSITIES, UNIVERSITY_PROGRAMS, EMPLOYERS, INTERNSHIPS } from './career-dataset';
import { UNIVERSITY_ADMISSIONS } from './admissions-dataset';
import { ORGANIZATION_SITES } from './organization-sites';

const prisma = new PrismaClient();
const now = new Date();
const days = (n: number) => new Date(now.getTime() + n * 24 * 60 * 60 * 1000);
const at = (value: string) => new Date(value);

type Req = {
  importance: RequirementImportance;
  type: RequirementType;
  value: string;
  skillName?: string;
  minLevel?: number;
  weight?: number;
};

type Opp = {
  title: string;
  description: string;
  type: OpportunityType;
  organizationId: string;
  category: string;
  subjectArea?: string;
  format?: string;
  funding?: FundingType;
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
  sourceUrl?: string;
  passingScore?: number;
  passingScoreYear?: number;
  passingScoreNote?: string;
  requirements: Req[];
};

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
  await prisma.achievement.deleteMany();
  await prisma.opportunityRequirement.deleteMany();
  await prisma.opportunity.deleteMany();
  await prisma.organization.deleteMany();
  await prisma.project.deleteMany();
  await prisma.examResult.deleteMany();
  await prisma.userSkill.deleteMany();
  await prisma.profile.deleteMany();
  await prisma.consent.deleteMany();
  await prisma.user.deleteMany();
  await prisma.catalogState.deleteMany();

  const schoolchildPassword = await argon2.hash('schoolchild12345');
  const studentPassword = await argon2.hash('student12345');
  const adminPassword = await argon2.hash('admin12345');
  const partnerPassword = await argon2.hash('partner12345');

  const admin = await prisma.user.create({
    data: { email: 'admin@tvia.local', passwordHash: adminPassword, role: 'ADMIN' },
  });

  const partnerOrg = await prisma.organization.create({
    data: {
      name: 'Технопарк «Вектор» (демо-партнёр)',
      type: 'PLATFORM',
      city: 'Москва',
    },
  });

  const partner = await prisma.user.create({
    data: {
      email: 'partner@tvia.local',
      passwordHash: partnerPassword,
      role: 'PARTNER',
      organizationId: partnerOrg.id,
      profile: {
        create: {
          firstName: 'Алексей',
          lastName: 'Смирнов',
          birthDate: null,
          region: 'Москва',
          interests: [],
          onboardingCompleted: true,
          onboardingCompletedAt: now,
        },
      },
      consents: { create: { version: '1.0', policyAccepted: true, guardianConsent: false } },
    },
  });

  const schoolchild = await prisma.user.create({
    data: {
      email: 'schoolchild@tvia.local',
      passwordHash: schoolchildPassword,
      role: 'SCHOOLCHILD',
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
          mobility: 'ANY_REGION',
          targetEducationLevel: 'UNIVERSITY',
          preferredStudyForm: 'FULL_TIME',
          onboardingCompleted: true,
          onboardingCompletedAt: now,
        },
      },
      consents: {
        create: {
          version: '1.0',
          policyAccepted: true,
          guardianConsent: true,
          guardianName: 'Петрова А. И.',
        },
      },
    },
    include: { profile: true },
  });

  const student = await prisma.user.create({
    data: {
      email: 'student@tvia.local',
      passwordHash: studentPassword,
      role: 'STUDENT',
      profile: {
        create: {
          firstName: 'Мария',
          lastName: 'Соколова',
          birthDate: at('2005-03-12'),
          region: 'Новосибирск',
          educationLevel: 'Вуз',
          institution: 'НГУ',
          specialty: 'Прикладная информатика',
          course: '2',
          interests: ['анализ данных', 'Python', 'стажировки'],
          budget: 'бесплатно',
          weeklyHours: 12,
          preferredFormat: 'HYBRID',
          mobility: 'NEARBY',
          targetEducationLevel: 'UNIVERSITY',
          preferredStudyForm: 'FULL_TIME',
          onboardingCompleted: true,
          onboardingCompletedAt: now,
        },
      },
      consents: { create: { version: '1.0', policyAccepted: true, guardianConsent: false } },
    },
    include: { profile: true },
  });

  const studentProfileId = student.profile!.id;

  await prisma.userSkill.createMany({
    data: [
      { profileId: studentProfileId, name: 'Python', normalizedName: 'python', level: 4 },
      { profileId: studentProfileId, name: 'SQL', normalizedName: 'sql', level: 3 },
      { profileId: studentProfileId, name: 'Excel', normalizedName: 'excel', level: 3 },
    ],
  });

  await prisma.project.create({
    data: {
      profileId: studentProfileId,
      title: 'Анализ открытых данных о вакансиях',
      description: 'Собрала и визуализировала данные по IT-вакансиям Новосибирска.',
      technologies: ['Python', 'pandas', 'SQL'],
    },
  });

  await prisma.achievement.create({
    data: {
      profileId: studentProfileId,
      title: 'Стипендиальная программа вуза',
      type: 'Стипендия',
      year: 2026,
      result: 'Получатель',
      subjectArea: 'Анализ данных',
      source: 'USER',
    },
  });

  const profileId = schoolchild.profile!.id;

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
      { profileId, subject: 'Математика', type: 'EGE', score: 85, maxScore: 100, year: 2026 },
      { profileId, subject: 'Информатика', type: 'EGE', score: 88, maxScore: 100, year: 2026 },
      { profileId, subject: 'Русский язык', type: 'EGE', score: 76, maxScore: 100, year: 2026 },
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
    prisma.organization.create({ data: { name: 'МГУ имени М.В. Ломоносова', type: 'UNIVERSITY', city: 'Москва', website: 'https://www.msu.ru/' } }),
    prisma.organization.create({ data: { name: 'НИУ «Высшая школа экономики»', type: 'UNIVERSITY', city: 'Москва', website: 'https://www.hse.ru/' } }),
    prisma.organization.create({ data: { name: 'МФТИ', type: 'UNIVERSITY', city: 'Долгопрудный', website: 'https://mipt.ru/' } }),
    prisma.organization.create({ data: { name: 'Университет ИТМО', type: 'UNIVERSITY', city: 'Санкт-Петербург', website: 'https://itmo.ru/' } }),
    prisma.organization.create({ data: { name: 'СПбГУ', type: 'UNIVERSITY', city: 'Санкт-Петербург', website: 'https://spbu.ru/' } }),
    prisma.organization.create({ data: { name: 'МГТУ им. Н.Э. Баумана', type: 'UNIVERSITY', city: 'Москва', website: 'https://bmstu.ru/' } }),
    prisma.organization.create({ data: { name: 'РАНХиГС', type: 'UNIVERSITY', city: 'Москва', website: 'https://www.ranepa.ru/' } }),
    prisma.organization.create({ data: { name: 'Колледж связи № 54 им. П.М. Вострухина', type: 'COLLEGE', city: 'Москва', website: 'https://www.ks54.ru/' } }),
    prisma.organization.create({ data: { name: 'Всероссийская олимпиада школьников', type: 'GOVERNMENT', city: 'Москва', website: 'https://vos.olimpiada.ru/' } }),
    prisma.organization.create({ data: { name: 'Олимпиада «Высшая проба»', type: 'UNIVERSITY', city: 'Москва', website: 'https://olymp.hse.ru/mmo' } }),
    prisma.organization.create({ data: { name: 'Олимпиада «Физтех»', type: 'UNIVERSITY', city: 'Долгопрудный', website: 'https://olymp.mipt.ru/' } }),
    prisma.organization.create({ data: { name: 'Олимпиада «Ломоносов»', type: 'UNIVERSITY', city: 'Москва', website: 'https://olymp.msu.ru/' } }),
    prisma.organization.create({ data: { name: 'Всероссийский конкурс «Большая перемена»', type: 'GOVERNMENT', city: 'Москва', website: 'https://bolshayaperemena.online/' } }),
    prisma.organization.create({ data: { name: 'Цифровой прорыв', type: 'PLATFORM', city: 'Москва', website: 'https://hackathon.leaders.ru/' } }),
    prisma.organization.create({ data: { name: 'AI Journey', type: 'COMPANY', city: 'Москва', website: 'https://ai-journey.ru/' } }),
    prisma.organization.create({ data: { name: 'Stepik', type: 'PLATFORM', city: 'Москва', website: 'https://stepik.org/' } }),
    prisma.organization.create({ data: { name: 'СберУниверситет', type: 'PLATFORM', city: 'Москва', website: 'https://sberuniversity.ru/' } }),
    prisma.organization.create({ data: { name: 'Открытое образование', type: 'PLATFORM', city: 'Москва', website: 'https://openedu.ru/' } }),
    prisma.organization.create({ data: { name: 'Яндекс', type: 'COMPANY', city: 'Москва', website: 'https://yandex.ru/jobs/' } }),
    prisma.organization.create({ data: { name: 'Сбер', type: 'COMPANY', city: 'Москва', website: 'https://student.sber.ru/' } }),
    prisma.organization.create({ data: { name: 'Т-Банк', type: 'COMPANY', city: 'Москва', website: 'https://education.tbank.ru/' } }),
    prisma.organization.create({ data: { name: 'VK', type: 'COMPANY', city: 'Москва', website: 'https://vk.company/ru/career/' } }),
    prisma.organization.create({ data: { name: 'Ozon', type: 'COMPANY', city: 'Москва', website: 'https://job.ozon.ru/' } }),
  ]);

  const [
    msu, hse, mipt, itmo, spbu, bmstu, ranepa, ks54, vosh, vysshayaProba,
    fizteh, lomonosov, bolshayaPeremena, digitalBreakthrough, aiJourney, stepik,
    sberUniversity, openedu, yandex, sber, tbank, vk, ozon,
  ] = orgs;

  const spoCollegeRecords = await Promise.all(
    SPO_COLLEGES.map((college) =>
      prisma.organization.create({ data: { name: college.name, type: 'COLLEGE', city: college.city } }),
    ),
  );

  const spoRequirements: Req[] = [
    { importance: 'MANDATORY', type: 'EDUCATION_LEVEL', value: '9 класс' },
    { importance: 'DESIRABLE', type: 'EXAM', value: 'Математика' },
    { importance: 'ADVANTAGE', type: 'SKILL', value: 'Python', skillName: 'Python', minLevel: 1 },
  ];

  const spoPrograms: Opp[] = SPO_PROGRAMS.map((item): Opp => {
    const collegeIndex = SPO_COLLEGES.findIndex((college) => college.name === item.college);
    const college = spoCollegeRecords[collegeIndex];
    return {
      title: `${item.program} — ${item.college}`,
      description: `Программа среднего профессионального образования «${item.program}» в ${SPO_COLLEGES[collegeIndex].city}. ${item.description} Бюджетные и платные места, сроки приёма уточняйте на сайте колледжа.`,
      type: 'PROGRAM',
      organizationId: college.id,
      category: 'Образование',
      subjectArea: item.subjectArea,
      format: 'OFFLINE',
      funding: 'BOTH',
      cost: 0,
      region: item.region,
      ageMin: 15,
      ageMax: 25,
      educationLevel: '9 класс / СПО',
      registrationDeadline: at('2027-08-15'),
      startDate: at('2027-09-01'),
      duration: item.duration,
      results: 'Диплом о среднем профессиональном образовании',
      requirements: spoRequirements,
    };
  });

  const universityRecords = await Promise.all(
    UNIVERSITIES.map((university) =>
      prisma.organization.create({
        data: { name: university.name, type: 'UNIVERSITY', city: university.city },
      }),
    ),
  );

  const universityPrograms: Opp[] = UNIVERSITY_PROGRAMS.map((item): Opp => {
    const index = UNIVERSITIES.findIndex((university) => university.name === item.university);
    const admission = UNIVERSITY_ADMISSIONS.find(
      (entry) => entry.university === item.university && entry.program === item.program,
    );
    const requirements: Req[] = [
      { importance: 'MANDATORY', type: 'EDUCATION_LEVEL', value: '11 класс' },
      ...(admission?.exams ?? []).map((exam): Req => ({ importance: 'MANDATORY', type: 'EXAM', value: exam })),
    ];
    return {
      title: `${item.program} — ${item.university}`,
      description: `Программа высшего образования «${item.program}». ${item.description} Условия приёма и проходные баллы уточняйте на сайте вуза.`,
      type: 'PROGRAM',
      organizationId: universityRecords[index].id,
      category: 'Образование',
      subjectArea: item.subjectArea,
      format: 'OFFLINE',
      funding: 'BOTH',
      cost: 0,
      region: item.region,
      ageMin: 17,
      ageMax: 30,
      educationLevel: '11 класс',
      registrationDeadline: at('2027-07-25'),
      startDate: at('2027-09-01'),
      duration: item.duration,
      results: 'Диплом бакалавра или специалиста',
      sourceUrl: admission?.sourceUrl,
      passingScore: admission?.passingScore ?? undefined,
      passingScoreYear: admission?.year ?? undefined,
      passingScoreNote: admission?.note,
      requirements,
    };
  });

  const employerRecords = await Promise.all(
    EMPLOYERS.map((employer) =>
      prisma.organization.create({
        data: { name: employer.name, type: 'COMPANY', city: employer.city },
      }),
    ),
  );

  const internshipRequirements: Req[] = [
    { importance: 'MANDATORY', type: 'AGE_MIN', value: '18' },
    { importance: 'DESIRABLE', type: 'EDUCATION_LEVEL', value: 'Вуз' },
  ];

  const internships: Opp[] = INTERNSHIPS.map((item): Opp => {
    const index = EMPLOYERS.findIndex((employer) => employer.name === item.employer);
    const formatLabel = item.format === 'OFFLINE' ? 'офлайн' : item.format === 'ONLINE' ? 'онлайн' : 'гибрид';
    return {
      title: item.title,
      description: `${item.description} Формат: ${formatLabel}. Условия и сроки отбора уточняйте на карьерном сайте компании.`,
      type: 'INTERNSHIP',
      organizationId: employerRecords[index].id,
      category: 'Стажировки',
      subjectArea: item.subjectArea,
      format: item.format,
      funding: 'FREE',
      cost: 0,
      region: item.region,
      ageMin: 18,
      ageMax: 30,
      educationLevel: 'Вуз',
      registrationDeadline: at('2027-02-01'),
      startDate: at('2027-03-01'),
      duration: item.duration,
      results: 'Опыт работы, наставник, возможность оффера',
      requirements: internshipRequirements,
    };
  });
  const commonProgramRequirements: Req[] = [
    { importance: 'MANDATORY', type: 'EDUCATION_LEVEL', value: '11 класс / СПО' },
    { importance: 'MANDATORY', type: 'EXAM', value: 'Математика' },
    { importance: 'DESIRABLE', type: 'EXAM', value: 'Информатика' },
    { importance: 'ADVANTAGE', type: 'SKILL', value: 'Python', skillName: 'Python', minLevel: 2 },
  ];

  const opportunities: Opp[] = [
    {
      title: 'Прикладная математика и информатика — МГУ',
      description: 'Бакалавриат ВМК МГУ. Фундаментальная математика, алгоритмы, программирование и информационные технологии. Условия приёма и сроки уточняйте на официальном сайте.',
      type: 'PROGRAM',
      organizationId: msu.id,
      category: 'Образование',
      subjectArea: 'Математика и IT',
      format: 'OFFLINE',
      funding: 'BOTH',
      cost: 0,
      region: 'Москва',
      ageMin: 17,
      educationLevel: '11 класс / СПО',
      registrationDeadline: at('2027-06-20'),
      startDate: at('2027-09-01'),
      duration: '4 года',
      results: 'Диплом бакалавра',
      sourceUrl: 'https://cs.msu.ru/education/bachelors',
      requirements: commonProgramRequirements,
    },
    {
      title: 'Прикладная математика и информатика — ВШЭ',
      description: 'Программа Факультета компьютерных наук НИУ ВШЭ. Бюджетные и платные места, математика, программирование, анализ данных. Сроки и правила приёма — на сайте ВШЭ.',
      type: 'PROGRAM',
      organizationId: hse.id,
      category: 'Образование',
      subjectArea: 'Математика и IT',
      format: 'OFFLINE',
      funding: 'BOTH',
      cost: 0,
      region: 'Москва',
      ageMin: 17,
      educationLevel: '11 класс / СПО',
      registrationDeadline: at('2027-06-20'),
      startDate: at('2027-09-01'),
      duration: '4 года',
      results: 'Диплом бакалавра',
      sourceUrl: 'https://www.hse.ru/ba/ami',
      requirements: commonProgramRequirements,
    },
    {
      title: 'Прикладная математика и информатика — МФТИ',
      description: 'Базовая программа МФТИ по прикладной математике и информатике. Бюджетные места, математика, информатика, современные IT-направления.',
      type: 'PROGRAM',
      organizationId: mipt.id,
      category: 'Образование',
      subjectArea: 'Математика и IT',
      format: 'OFFLINE',
      funding: 'BOTH',
      cost: 0,
      region: 'Долгопрудный',
      ageMin: 17,
      educationLevel: '11 класс / СПО',
      registrationDeadline: at('2027-06-20'),
      startDate: at('2027-09-01'),
      duration: '4 года',
      results: 'Диплом бакалавра',
      sourceUrl: 'https://mipt.ru/education/programs/prikladnaya-matematika-i-informatika',
      requirements: commonProgramRequirements,
    },
    {
      title: 'Прикладная математика и информатика — СПбГУ',
      description: 'Образовательная программа СПбГУ по прикладной математике и информатике. Условия поступления и стоимость — на официальном сайте.',
      type: 'PROGRAM',
      organizationId: spbu.id,
      category: 'Образование',
      subjectArea: 'Математика и IT',
      format: 'OFFLINE',
      funding: 'BOTH',
      cost: 0,
      region: 'Санкт-Петербург',
      ageMin: 17,
      educationLevel: '11 класс / СПО',
      registrationDeadline: at('2027-06-20'),
      startDate: at('2027-09-01'),
      duration: '4 года',
      results: 'Диплом бакалавра',
      sourceUrl: 'https://spbu.ru/',
      requirements: commonProgramRequirements,
    },
    {
      title: 'Программная инженерия — ИТМО',
      description: 'Программа Университета ИТМО по разработке программного обеспечения: архитектура, тестирование, командные проекты. Бюджет и платные места.',
      type: 'PROGRAM',
      organizationId: itmo.id,
      category: 'Образование',
      subjectArea: 'Программирование',
      format: 'OFFLINE',
      funding: 'BOTH',
      cost: 0,
      region: 'Санкт-Петербург',
      ageMin: 17,
      educationLevel: '11 класс / СПО',
      registrationDeadline: at('2027-06-20'),
      startDate: at('2027-09-01'),
      duration: '4 года',
      results: 'Диплом бакалавра',
      sourceUrl: 'https://itmo.ru/',
      requirements: commonProgramRequirements,
    },
    {
      title: 'Программная инженерия — МГТУ им. Баумана',
      description: 'Направление подготовки по программной инженерии в МГТУ им. Н.Э. Баумана. Условия приёма, бюджетные и платные места — на сайте университета.',
      type: 'PROGRAM',
      organizationId: bmstu.id,
      category: 'Образование',
      subjectArea: 'Программирование',
      format: 'OFFLINE',
      funding: 'BOTH',
      cost: 0,
      region: 'Москва',
      ageMin: 17,
      educationLevel: '11 класс / СПО',
      registrationDeadline: at('2027-06-20'),
      startDate: at('2027-09-01'),
      duration: '4 года',
      results: 'Диплом бакалавра',
      sourceUrl: 'https://bmstu.ru/',
      requirements: commonProgramRequirements,
    },
    {
      title: 'Экономика — РАНХиГС',
      description: 'Бакалавриат по экономике с математической и аналитической подготовкой. Бюджетные и платные места, условия приёма — на сайте РАНХиГС.',
      type: 'PROGRAM',
      organizationId: ranepa.id,
      category: 'Образование',
      subjectArea: 'Экономика и данные',
      format: 'OFFLINE',
      funding: 'BOTH',
      cost: 0,
      region: 'Москва',
      ageMin: 17,
      educationLevel: '11 класс / СПО',
      registrationDeadline: at('2027-06-20'),
      startDate: at('2027-09-01'),
      duration: '4 года',
      results: 'Диплом бакалавра',
      sourceUrl: 'https://www.ranepa.ru/',
      requirements: [
        { importance: 'MANDATORY', type: 'EDUCATION_LEVEL', value: '11 класс / СПО' },
        { importance: 'MANDATORY', type: 'EXAM', value: 'Математика' },
        { importance: 'DESIRABLE', type: 'EXAM', value: 'Обществознание' },
        { importance: 'ADVANTAGE', type: 'INTEREST', value: 'анализ данных' },
      ],
    },
    {
      title: 'Информационные системы и программирование — Колледж связи № 54',
      description: 'Специальность СПО 09.02.07. Подготовка программистов и разработчиков веб-приложений. Бюджетные и платные места, условия приёма — на сайте колледжа.',
      type: 'PROGRAM',
      organizationId: ks54.id,
      category: 'Образование',
      subjectArea: 'Программирование',
      format: 'OFFLINE',
      funding: 'BOTH',
      cost: 0,
      region: 'Москва',
      ageMin: 15,
      educationLevel: '9 класс / 11 класс',
      registrationDeadline: at('2027-08-15'),
      startDate: at('2027-09-01'),
      duration: '3 года 10 месяцев',
      results: 'Диплом СПО',
      sourceUrl: 'https://www.ks54.ru/09-02-07',
      requirements: [
        { importance: 'MANDATORY', type: 'EDUCATION_LEVEL', value: '9 класс / 11 класс' },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'Python', skillName: 'Python', minLevel: 1 },
        { importance: 'ADVANTAGE', type: 'INTEREST', value: 'программирование' },
      ],
    },
    {
      title: 'Всероссийская олимпиада школьников',
      description: 'Главная школьная олимпиада России по 24 предметам. Школьный, муниципальный, региональный и заключительный этапы. Расписание и регистрация — на официальном портале.',
      type: 'OLYMPIAD',
      organizationId: vosh.id,
      category: 'Образование',
      subjectArea: 'Математика',
      format: 'OFFLINE',
      funding: 'FREE',
      cost: 0,
      ageMin: 12,
      ageMax: 18,
      educationLevel: '5-11 класс',
      duration: 'учебный год',
      results: 'Дипломы, льготы при поступлении по правилам вузов',
      sourceUrl: 'https://vos.olimpiada.ru/',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '12' },
        { importance: 'MANDATORY', type: 'AGE_MAX', value: '18' },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'Математика', skillName: 'Математика', minLevel: 3 },
        { importance: 'ADVANTAGE', type: 'INTEREST', value: 'математика' },
      ],
    },
    {
      title: 'Олимпиада «Высшая проба»',
      description: 'Олимпиада школьников НИУ ВШЭ по профилям, связанным с математикой, IT, экономикой и дизайном. Регистрация и сроки — на сайте олимпиады.',
      type: 'OLYMPIAD',
      organizationId: vysshayaProba.id,
      category: 'Образование',
      subjectArea: 'Математика и IT',
      format: 'ONLINE',
      funding: 'FREE',
      cost: 0,
      ageMin: 14,
      ageMax: 18,
      educationLevel: '8-11 класс',
      duration: 'октябрь — февраль',
      results: 'Дипломы, льготы при поступлении в вузы',
      sourceUrl: 'https://olymp.hse.ru/mmo',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '14' },
        { importance: 'MANDATORY', type: 'AGE_MAX', value: '18' },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'Математика', skillName: 'Математика', minLevel: 3 },
        { importance: 'ADVANTAGE', type: 'INTEREST', value: 'программирование' },
      ],
    },
    {
      title: 'Олимпиада «Физтех»',
      description: 'Олимпиада МФТИ по математике, физике, информатике и другим предметам. Этапы, регистрация и правила — на официальном сайте.',
      type: 'OLYMPIAD',
      organizationId: fizteh.id,
      category: 'Образование',
      subjectArea: 'Математика',
      format: 'ONLINE',
      funding: 'FREE',
      cost: 0,
      ageMin: 14,
      ageMax: 18,
      educationLevel: '8-11 класс',
      duration: 'октябрь — март',
      results: 'Дипломы, льготы при поступлении',
      sourceUrl: 'https://olymp.mipt.ru/',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '14' },
        { importance: 'MANDATORY', type: 'AGE_MAX', value: '18' },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'Математика', skillName: 'Математика', minLevel: 3 },
      ],
    },
    {
      title: 'Олимпиада «Ломоносов»',
      description: 'Олимпиада МГУ для школьников по математике, информатике, физике и другим направлениям. Условия участия — на сайте олимпиады.',
      type: 'OLYMPIAD',
      organizationId: lomonosov.id,
      category: 'Образование',
      subjectArea: 'Математика и IT',
      format: 'ONLINE',
      funding: 'FREE',
      cost: 0,
      ageMin: 14,
      ageMax: 18,
      educationLevel: '8-11 класс',
      duration: 'ноябрь — март',
      results: 'Дипломы, льготы при поступлении',
      sourceUrl: 'https://olymp.msu.ru/',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '14' },
        { importance: 'MANDATORY', type: 'AGE_MAX', value: '18' },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'Математика', skillName: 'Математика', minLevel: 3 },
      ],
    },
    {
      title: 'Всероссийский конкурс «Большая перемена»',
      description: 'Всероссийский конкурс для школьников: проекты, команды, наставники, образовательные мероприятия. Регистрация и этапы — на официальной платформе.',
      type: 'CONTEST',
      organizationId: bolshayaPeremena.id,
      category: 'Образование',
      subjectArea: 'Проектная деятельность',
      format: 'ONLINE',
      funding: 'FREE',
      cost: 0,
      ageMin: 14,
      ageMax: 18,
      educationLevel: '5-10 класс',
      duration: 'учебный год',
      results: 'Призы, образовательные поездки, портфолио',
      sourceUrl: 'https://bolshayaperemena.online/',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '14' },
        { importance: 'MANDATORY', type: 'AGE_MAX', value: '18' },
        { importance: 'ADVANTAGE', type: 'INTEREST', value: 'проектная деятельность' },
      ],
    },
    {
      title: 'Всероссийский хакатон «Цифровой прорыв»',
      description: 'Хакатоны и IT-соревнования для разработчиков, аналитиков и дизайнеров. Командное участие, реальные задачи, менторы. Актуальные события — на сайте проекта.',
      type: 'HACKATHON',
      organizationId: digitalBreakthrough.id,
      category: 'Образование',
      subjectArea: 'Программирование',
      format: 'HYBRID',
      funding: 'FREE',
      cost: 0,
      ageMin: 16,
      ageMax: 35,
      educationLevel: '10-11 класс, СПО, вуз',
      duration: '48 часов',
      results: 'Призы, стажировки, менторство',
      sourceUrl: 'https://hackathon.leaders.ru/',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '16' },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'Python', skillName: 'Python', minLevel: 2 },
        { importance: 'ADVANTAGE', type: 'INTEREST', value: 'программирование' },
      ],
    },
    {
      title: 'AI Journey Contest',
      description: 'Соревнования и хакатоны по искусственному интеллекту и анализу данных. Задачи, датасеты, менторы. Актуальные треки — на сайте AI Journey.',
      type: 'HACKATHON',
      organizationId: aiJourney.id,
      category: 'Образование',
      subjectArea: 'Искусственный интеллект',
      format: 'ONLINE',
      funding: 'FREE',
      cost: 0,
      ageMin: 16,
      educationLevel: '10-11 класс, СПО, вуз',
      duration: 'от 2 недель',
      results: 'Призы, стажировки, публикации',
      sourceUrl: 'https://ai-journey.ru/',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '16' },
        { importance: 'MANDATORY', type: 'SKILL', value: 'Python', skillName: 'Python', minLevel: 2 },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'Математика', skillName: 'Математика', minLevel: 3 },
      ],
    },
    {
      title: 'Курс «Поколение Python» — Stepik',
      description: 'Бесплатный курс по основам Python: типы данных, конструкции языка, структурное программирование и более 500 задач с автопроверкой.',
      type: 'COURSE',
      organizationId: stepik.id,
      category: 'Образование',
      subjectArea: 'Программирование',
      format: 'ONLINE',
      funding: 'FREE',
      cost: 0,
      ageMin: 14,
      duration: 'самостоятельно',
      results: 'Сертификат, практические навыки',
      sourceUrl: 'https://stepik.org/course/58852/promo',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '14' },
        { importance: 'ADVANTAGE', type: 'INTEREST', value: 'программирование' },
      ],
    },
    {
      title: 'Python — каталог курсов Stepik',
      description: 'Подборка курсов по Python для начинающих и продолжающих: синтаксис, алгоритмы, веб-разработка и анализ данных.',
      type: 'COURSE',
      organizationId: stepik.id,
      category: 'Образование',
      subjectArea: 'Программирование',
      format: 'ONLINE',
      funding: 'FREE',
      cost: 0,
      ageMin: 14,
      duration: 'зависит от курса',
      results: 'Сертификаты, практика',
      sourceUrl: 'https://stepik.org/catalog/306',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '14' },
        { importance: 'ADVANTAGE', type: 'INTEREST', value: 'программирование' },
      ],
    },
    {
      title: 'Аналитик данных — СберУниверситет',
      description: 'Интенсивная образовательная программа по анализу данных, машинному обучению и работе с реальными бизнес-задачами. Условия и стоимость — на сайте СберУниверситета.',
      type: 'COURSE',
      organizationId: sberUniversity.id,
      category: 'Образование',
      subjectArea: 'Анализ данных',
      format: 'ONLINE',
      funding: 'PAID',
      cost: 0,
      ageMin: 18,
      duration: 'около 6 месяцев',
      results: 'Практические проекты, портфолио',
      sourceUrl: 'https://sberuniversity.ru/learning/programmes/iskusstvennyy-intellekt-/analitik-dannykh',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '18' },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'Python', skillName: 'Python', minLevel: 2 },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'Математика', skillName: 'Математика', minLevel: 2 },
      ],
    },
    {
      title: 'Курсы Открытого образования',
      description: 'Онлайн-курсы российских университетов по математике, программированию, экономике и анализу данных. Выбор курса — на платформе.',
      type: 'COURSE',
      organizationId: openedu.id,
      category: 'Образование',
      subjectArea: 'Математика и IT',
      format: 'ONLINE',
      funding: 'FREE',
      cost: 0,
      ageMin: 16,
      duration: 'зависит от курса',
      results: 'Сертификаты университетов',
      sourceUrl: 'https://openedu.ru/',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '16' },
        { importance: 'ADVANTAGE', type: 'INTEREST', value: 'анализ данных' },
      ],
    },
    {
      title: 'Стажировка в Яндексе',
      description: 'Стажировки в продуктовых и инфраструктурных командах Яндекса: разработка, аналитика, дизайн, менеджмент. Актуальные направления — на сайте.',
      type: 'INTERNSHIP',
      organizationId: yandex.id,
      category: 'Стажировки',
      subjectArea: 'Программирование',
      format: 'HYBRID',
      cost: 0,
      region: 'Москва',
      ageMin: 18,
      educationLevel: 'Вуз',
      registrationDeadline: days(45),
      startDate: days(60),
      endDate: days(150),
      duration: '3 месяца',
      results: 'Опыт, ментор, возможность оффера',
      sourceUrl: 'https://yandex.ru/jobs/services/b2btech/internship',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '18' },
        { importance: 'MANDATORY', type: 'EDUCATION_LEVEL', value: 'Вуз' },
        { importance: 'MANDATORY', type: 'SKILL', value: 'Python', skillName: 'Python', minLevel: 3 },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'SQL', skillName: 'SQL', minLevel: 2 },
        { importance: 'ADVANTAGE', type: 'INTEREST', value: 'программирование' },
      ],
    },
    {
      title: 'Стажировка в Сбере',
      description: 'Оплачиваемые стажировки для студентов очной формы обучения: разработка, аналитика, data science, дизайн. Направления и сроки — на молодёжном портале Сбера.',
      type: 'INTERNSHIP',
      organizationId: sber.id,
      category: 'Стажировки',
      subjectArea: 'Анализ данных',
      format: 'HYBRID',
      cost: 0,
      region: 'Москва',
      ageMin: 18,
      educationLevel: 'Вуз',
      registrationDeadline: days(40),
      startDate: days(55),
      endDate: days(145),
      duration: '3 месяца',
      results: 'Опыт, ментор, возможность оффера',
      sourceUrl: 'https://student.sber.ru/internship',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '18' },
        { importance: 'MANDATORY', type: 'EDUCATION_LEVEL', value: 'Вуз' },
        { importance: 'MANDATORY', type: 'SKILL', value: 'SQL', skillName: 'SQL', minLevel: 2 },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'Python', skillName: 'Python', minLevel: 2 },
      ],
    },
    {
      title: 'Стажировка VK',
      description: 'Стажировки в VK для студентов и начинающих специалистов: разработка, аналитика, дизайн, продуктовые направления. Актуальные вакансии — на карьерном сайте.',
      type: 'INTERNSHIP',
      organizationId: vk.id,
      category: 'Стажировки',
      subjectArea: 'Программирование',
      format: 'HYBRID',
      cost: 0,
      region: 'Москва',
      ageMin: 18,
      educationLevel: 'Вуз',
      registrationDeadline: days(35),
      startDate: days(55),
      endDate: days(145),
      duration: '3 месяца',
      results: 'Опыт, ментор, возможность оффера',
      sourceUrl: 'https://vk.company/ru/career/',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '18' },
        { importance: 'MANDATORY', type: 'EDUCATION_LEVEL', value: 'Вуз' },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'Python', skillName: 'Python', minLevel: 2 },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'SQL', skillName: 'SQL', minLevel: 2 },
      ],
    },
    {
      title: 'Стажировка Ozon',
      description: 'Стажировки в Ozon: backend, frontend, аналитика, data science, продукт и дизайн. Условия и направления — на карьерном сайте.',
      type: 'INTERNSHIP',
      organizationId: ozon.id,
      category: 'Стажировки',
      subjectArea: 'Программирование',
      format: 'HYBRID',
      cost: 0,
      region: 'Москва',
      ageMin: 18,
      educationLevel: 'Вуз',
      registrationDeadline: days(42),
      startDate: days(60),
      endDate: days(150),
      duration: '3 месяца',
      results: 'Опыт, ментор, возможность оффера',
      sourceUrl: 'https://job.ozon.ru/',
      requirements: [
        { importance: 'MANDATORY', type: 'AGE_MIN', value: '18' },
        { importance: 'MANDATORY', type: 'EDUCATION_LEVEL', value: 'Вуз' },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'Python', skillName: 'Python', minLevel: 2 },
        { importance: 'DESIRABLE', type: 'SKILL', value: 'SQL', skillName: 'SQL', minLevel: 2 },
      ],
    },
    ...tbankOpportunities.map((item) => ({
      ...item,
      organizationId: tbank.id,
      registrationDeadline:
        item.registrationDeadline ?? (item.type === 'EVENT' ? item.startDate : undefined),
    })),
  ];

  opportunities.push(...spoPrograms, ...universityPrograms, ...internships);

  const created: Record<string, string> = {};
  for (const item of opportunities) {
    const opportunity = await prisma.opportunity.create({
      data: {
        title: item.title,
        description: item.description,
        type: item.type,
        status: 'PUBLISHED',
        funding: item.funding,
        organizationId: item.organizationId,
        category: item.category,
        subjectArea: item.subjectArea,
        format: item.format ?? 'ONLINE',
        cost: item.cost ?? 0,
        region: item.region,
        ageMin: item.ageMin,
        ageMax: item.ageMax,
        educationLevel: item.educationLevel,
        registrationDeadline: item.registrationDeadline,
        startDate: item.startDate,
        endDate: item.endDate,
        duration: item.duration,
        results: item.results,
        sourceUrl: item.sourceUrl,
        passingScore: item.passingScore,
        passingScoreYear: item.passingScoreYear,
        passingScoreNote: item.passingScoreNote,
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
      userId: schoolchild.id,
      type: 'ADMISSION',
      title: 'Поступить на «Прикладную математику и информатику» в ВШЭ',
      targetOpportunityId: created['Прикладная математика и информатика — ВШЭ'],
      deadline: at('2027-06-20'),
      priority: 1,
      isPrimary: true,
    },
  });

  await prisma.goal.create({
    data: {
      userId: schoolchild.id,
      type: 'INTERNSHIP',
      title: 'Получить стажировку в Яндексе',
      targetOpportunityId: created['Стажировка в Яндексе'],
      deadline: days(60),
      priority: 2,
    },
  });

  await prisma.goal.create({
    data: {
      userId: schoolchild.id,
      type: 'COMPETENCE',
      title: 'Углубить анализ данных',
      deadline: days(120),
      priority: 3,
    },
  });

  const roadmap = await prisma.roadmap.create({
    data: {
      userId: schoolchild.id,
      goalId: admissionGoal.id,
      title: 'Траектория поступления в ВШЭ',
      status: 'ACTIVE',
    },
  });

  const task1 = await prisma.roadmapTask.create({
    data: {
      roadmapId: roadmap.id,
      title: 'Изучить требования программы ВШЭ',
      description: 'Проверить перечень экзаменов, минимальные баллы и сроки приёма на официальном сайте.',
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
      title: 'Участвовать в олимпиаде «Высшая проба»',
      description: 'Зарегистрироваться и пройти отборочный этап.',
      dueDate: days(25),
      status: 'PLANNED',
      order: 3,
      opportunityId: created['Олимпиада «Высшая проба»'],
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
      userId: schoolchild.id,
      title: 'День открытых дверей в НИУ ВШЭ',
      date: days(10),
      type: 'CUSTOM',
    },
  });

  await prisma.reminder.create({
    data: {
      userId: schoolchild.id,
      title: 'Проверить сроки приёма и олимпиад',
      remindAt: days(2),
    },
  });

  const sources: Array<{ name: string; type: 'CSV' | 'JSON' | 'RSS'; url: string; schedule: string; isActive: boolean }> = [
    { name: 'Демо-источник (CSV, технический пример)', type: 'CSV', url: 'sample://opportunities', schedule: 'manual', isActive: true },
    ...SPO_SOURCES,
  ];

  await prisma.source.createMany({ data: sources });

  await prisma.catalogState.create({ data: { id: 'singleton', version: 1 } });

  for (const [name, website] of Object.entries(ORGANIZATION_SITES)) {
    await prisma.organization.updateMany({ where: { name }, data: { website } });
  }

  console.log('Seed complete.');
  console.log('Admin: admin@tvia.local / admin12345');
  console.log('Schoolchild: schoolchild@tvia.local / schoolchild12345');
  console.log('Student: student@tvia.local / student12345');
  console.log('Partner: partner@tvia.local / partner12345');
  console.log(`Schoolchild id: ${schoolchild.id}`);
  console.log(`Student id: ${student.id}`);
  console.log(`Admin id: ${admin.id}`);
  console.log(`Partner id: ${partner.id}`);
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



