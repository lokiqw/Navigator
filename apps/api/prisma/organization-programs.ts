import { ExtraOpportunity, ExtraOrganization, programReqs } from './extra-types';

interface SpecialtySeed {
  program: string;
  subjectArea: string;
  exam: string;
  duration?: string;
  results?: string;
  description: string;
}

interface UniversitySeed {
  name: string;
  city: string;
  website: string;
  admissionUrl: string;
  specialties: SpecialtySeed[];
}

const UNIVERSITIES: UniversitySeed[] = [
  {
    name: 'КНИТУ-КАИ',
    city: 'Казань',
    website: 'https://kai.ru/',
    admissionUrl: 'https://kai.ru/',
    specialties: [
      {
        program: 'Авиастроение',
        subjectArea: 'Инженерия',
        exam: 'Физика',
        duration: '5 лет',
        description: 'Проектирование и производство летательных аппаратов, конструкции, прочность и технологии сборки.',
      },
      {
        program: 'Радиотехника',
        subjectArea: 'Инженерия',
        exam: 'Физика',
        description: 'Радиоэлектронные системы, сигналы, антенны и схемотехника.',
      },
      {
        program: 'Информатика и вычислительная техника',
        subjectArea: 'Программирование',
        exam: 'Информатика',
        description: 'Программирование, базы данных, вычислительные системы и IT-инфраструктура.',
      },
      {
        program: 'Машиностроение',
        subjectArea: 'Инженерия',
        exam: 'Физика',
        description: 'Технологии машиностроения, оборудование и автоматизация производства.',
      },
    ],
  },
  {
    name: 'НГТУ им. Р.Е. Алексеева',
    city: 'Нижний Новгород',
    website: 'https://www.nntu.ru/',
    admissionUrl: 'https://www.nntu.ru/',
    specialties: [
      {
        program: 'Электроэнергетика и электротехника',
        subjectArea: 'Энергетика',
        exam: 'Физика',
        description: 'Электрические станции, сети, релейная защита и энергосистемы.',
      },
      {
        program: 'Информатика и вычислительная техника',
        subjectArea: 'Программирование',
        exam: 'Информатика',
        description: 'Разработка ПО, алгоритмы, базы данных и вычислительные сети.',
      },
      {
        program: 'Автоматизация технологических процессов',
        subjectArea: 'Инженерия',
        exam: 'Физика',
        description: 'Автоматические системы управления, датчики и промышленная автоматика.',
      },
      {
        program: 'Кораблестроение',
        subjectArea: 'Инженерия',
        exam: 'Физика',
        duration: '5 лет',
        description: 'Проектирование судов, конструкции корпуса и судовые энергетические установки.',
      },
    ],
  },
  {
    name: 'Самарский университет им. С.П. Королёва',
    city: 'Самара',
    website: 'https://ssau.ru/',
    admissionUrl: 'https://ssau.ru/',
    specialties: [
      {
        program: 'Авиастроение',
        subjectArea: 'Инженерия',
        exam: 'Физика',
        duration: '5 лет',
        description: 'Конструкция и производство авиационной техники, прочность и сертификация.',
      },
      {
        program: 'Двигатели летательных аппаратов',
        subjectArea: 'Инженерия',
        exam: 'Физика',
        duration: '5 лет',
        description: 'Авиационные двигатели, термодинамика и испытания силовых установок.',
      },
      {
        program: 'Информатика и вычислительная техника',
        subjectArea: 'Программирование',
        exam: 'Информатика',
        description: 'Программирование, анализ данных и вычислительные системы.',
      },
      {
        program: 'Электроника и наноэлектроника',
        subjectArea: 'Инженерия',
        exam: 'Физика',
        description: 'Микроэлектроника, схемотехника и электронные устройства.',
      },
    ],
  },
  {
    name: 'СГУ им. Н.Г. Чернышевского',
    city: 'Саратов',
    website: 'https://www.sgu.ru/',
    admissionUrl: 'https://www.sgu.ru/',
    specialties: [
      {
        program: 'Прикладная математика и информатика',
        subjectArea: 'Математика и IT',
        exam: 'Математика',
        description: 'Математическое моделирование, алгоритмы и программная разработка.',
      },
      {
        program: 'Физика',
        subjectArea: 'Наука и математика',
        exam: 'Физика',
        description: 'Физика конденсированного состояния, оптика и экспериментальные методы.',
      },
      {
        program: 'Химия',
        subjectArea: 'Наука и математика',
        exam: 'Химия',
        description: 'Органическая и неорганическая химия, лабораторные исследования.',
      },
      {
        program: 'Биология',
        subjectArea: 'Биология',
        exam: 'Биология',
        description: 'Генетика, экология, физиология и лабораторная биология.',
      },
    ],
  },
  {
    name: 'ПНИПУ',
    city: 'Пермь',
    website: 'https://pstu.ru/',
    admissionUrl: 'https://pstu.ru/',
    specialties: [
      {
        program: 'Нефтегазовое дело',
        subjectArea: 'Энергетика',
        exam: 'Физика',
        duration: '5 лет',
        description: 'Разработка месторождений, бурение и нефтегазовое оборудование.',
      },
      {
        program: 'Информатика и вычислительная техника',
        subjectArea: 'Программирование',
        exam: 'Информатика',
        description: 'Программирование, базы данных и цифровые системы.',
      },
      {
        program: 'Строительство',
        subjectArea: 'Инженерия',
        exam: 'Математика',
        description: 'Проектирование зданий, конструкции и технологии строительства.',
      },
      {
        program: 'Химическая технология',
        subjectArea: 'Наука и математика',
        exam: 'Химия',
        description: 'Химические процессы, материалы и промышленные технологии.',
      },
    ],
  },
  {
    name: 'УУНиТ',
    city: 'Уфа',
    website: 'https://uunit.ru/',
    admissionUrl: 'https://uunit.ru/',
    specialties: [
      {
        program: 'Информатика и вычислительная техника',
        subjectArea: 'Программирование',
        exam: 'Информатика',
        description: 'Разработка ПО, алгоритмы и вычислительные системы.',
      },
      {
        program: 'Электроэнергетика',
        subjectArea: 'Энергетика',
        exam: 'Физика',
        description: 'Электрические сети, оборудование и энергоснабжение.',
      },
      {
        program: 'Нефтегазовое дело',
        subjectArea: 'Энергетика',
        exam: 'Физика',
        duration: '5 лет',
        description: 'Добыча и подготовка нефти и газа, промысловое оборудование.',
      },
      {
        program: 'Экономика',
        subjectArea: 'Экономика',
        exam: 'Математика',
        description: 'Экономика предприятий, финансы и анализ данных.',
      },
    ],
  },
  {
    name: 'ТулГУ',
    city: 'Тула',
    website: 'https://tsu.tula.ru/',
    admissionUrl: 'https://tsu.tula.ru/',
    specialties: [
      {
        program: 'Машиностроение',
        subjectArea: 'Инженерия',
        exam: 'Физика',
        description: 'Технологии машиностроения, оборудование и автоматизация.',
      },
      {
        program: 'Информатика и вычислительная техника',
        subjectArea: 'Программирование',
        exam: 'Информатика',
        description: 'Программирование, базы данных и вычислительные сети.',
      },
      {
        program: 'Строительство',
        subjectArea: 'Инженерия',
        exam: 'Математика',
        description: 'Проектирование зданий и сооружений, конструкции и стройтехнологии.',
      },
      {
        program: 'Электроэнергетика',
        subjectArea: 'Энергетика',
        exam: 'Физика',
        description: 'Электрические станции, сети и релейная защита.',
      },
    ],
  },
  {
    name: 'ВГТУ',
    city: 'Воронеж',
    website: 'https://cchgeu.ru/',
    admissionUrl: 'https://cchgeu.ru/',
    specialties: [
      {
        program: 'Строительство',
        subjectArea: 'Инженерия',
        exam: 'Математика',
        description: 'Промышленное и гражданское строительство, конструкции и проектирование.',
      },
      {
        program: 'Информатика и вычислительная техника',
        subjectArea: 'Программирование',
        exam: 'Информатика',
        description: 'Разработка ПО, базы данных и вычислительные системы.',
      },
      {
        program: 'Радиотехника',
        subjectArea: 'Инженерия',
        exam: 'Физика',
        description: 'Радиоэлектронные устройства, сигналы и схемотехника.',
      },
      {
        program: 'Машиностроение',
        subjectArea: 'Инженерия',
        exam: 'Физика',
        description: 'Машиностроительные технологии и автоматизация производства.',
      },
    ],
  },
  {
    name: 'ОмГТУ',
    city: 'Омск',
    website: 'https://omgtu.ru/',
    admissionUrl: 'https://omgtu.ru/',
    specialties: [
      {
        program: 'Химическая технология',
        subjectArea: 'Наука и математика',
        exam: 'Химия',
        description: 'Химические процессы, нефтехимия и промышленные материалы.',
      },
      {
        program: 'Информатика и вычислительная техника',
        subjectArea: 'Программирование',
        exam: 'Информатика',
        description: 'Программирование, базы данных и цифровые системы.',
      },
      {
        program: 'Машиностроение',
        subjectArea: 'Инженерия',
        exam: 'Физика',
        description: 'Технологии машиностроения, оборудование и производственные системы.',
      },
      {
        program: 'Электроэнергетика',
        subjectArea: 'Энергетика',
        exam: 'Физика',
        description: 'Электрические станции, сети и энергетическое оборудование.',
      },
    ],
  },
  {
    name: 'АлтГУ',
    city: 'Барнаул',
    website: 'https://www.asu.ru/',
    admissionUrl: 'https://www.asu.ru/',
    specialties: [
      {
        program: 'Прикладная математика и информатика',
        subjectArea: 'Математика и IT',
        exam: 'Математика',
        description: 'Математические методы, программирование и анализ данных.',
      },
      {
        program: 'Биология',
        subjectArea: 'Биология',
        exam: 'Биология',
        description: 'Ботаника, зоология, экология и лабораторные исследования.',
      },
      {
        program: 'Экономика',
        subjectArea: 'Экономика',
        exam: 'Математика',
        description: 'Экономическая теория, финансы и анализ хозяйственной деятельности.',
      },
      {
        program: 'Химия',
        subjectArea: 'Наука и математика',
        exam: 'Химия',
        description: 'Химия веществ и материалов, аналитические методы.',
      },
    ],
  },
  {
    name: 'ТОГУ',
    city: 'Хабаровск',
    website: 'https://pnu.edu.ru/',
    admissionUrl: 'https://pnu.edu.ru/',
    specialties: [
      {
        program: 'Строительство',
        subjectArea: 'Инженерия',
        exam: 'Математика',
        description: 'Строительные конструкции, проектирование и технологии возведения.',
      },
      {
        program: 'Информатика и вычислительная техника',
        subjectArea: 'Программирование',
        exam: 'Информатика',
        description: 'Программирование, базы данных и IT-инфраструктура.',
      },
      {
        program: 'Транспортные процессы',
        subjectArea: 'Транспорт',
        exam: 'Математика',
        description: 'Организация перевозок, транспортная логистика и инфраструктура.',
      },
      {
        program: 'Экономика',
        subjectArea: 'Экономика',
        exam: 'Математика',
        description: 'Экономика организаций, финансы и управление.',
      },
    ],
  },
  {
    name: 'СВФУ им. М.К. Аммосова',
    city: 'Якутск',
    website: 'https://www.s-vfu.ru/',
    admissionUrl: 'https://www.s-vfu.ru/',
    specialties: [
      {
        program: 'Лечебное дело',
        subjectArea: 'Медицина',
        exam: 'Биология',
        duration: '6 лет',
        results: 'Диплом специалиста',
        description: 'Клиническая медицина, диагностика и практика в медицинских учреждениях.',
      },
      {
        program: 'Информатика и вычислительная техника',
        subjectArea: 'Программирование',
        exam: 'Информатика',
        description: 'Программирование, базы данных и цифровые системы.',
      },
      {
        program: 'Педагогическое образование',
        subjectArea: 'Педагогика',
        exam: 'Математика',
        description: 'Педагогика, методики преподавания и психология обучения.',
      },
      {
        program: 'Геология',
        subjectArea: 'Наука и математика',
        exam: 'Физика',
        description: 'Геология месторождений, минералогия и полевые исследования.',
      },
    ],
  },
  {
    name: 'Казанский ГМУ',
    city: 'Казань',
    website: 'https://kazangmu.ru/',
    admissionUrl: 'https://kazangmu.ru/',
    specialties: [
      {
        program: 'Лечебное дело',
        subjectArea: 'Медицина',
        exam: 'Биология',
        duration: '6 лет',
        results: 'Диплом специалиста',
        description: 'Клиническая медицина, диагностика и работа в медицинских учреждениях.',
      },
      {
        program: 'Педиатрия',
        subjectArea: 'Медицина',
        exam: 'Биология',
        duration: '6 лет',
        results: 'Диплом специалиста',
        description: 'Детские болезни, неонатология и профилактическая педиатрия.',
      },
      {
        program: 'Стоматология',
        subjectArea: 'Медицина',
        exam: 'Биология',
        duration: '5 лет',
        results: 'Диплом специалиста',
        description: 'Терапевтическая, хирургическая и ортопедическая стоматология.',
      },
    ],
  },
  {
    name: 'УГМУ',
    city: 'Екатеринбург',
    website: 'https://usmu.ru/',
    admissionUrl: 'https://usmu.ru/',
    specialties: [
      {
        program: 'Лечебное дело',
        subjectArea: 'Медицина',
        exam: 'Биология',
        duration: '6 лет',
        results: 'Диплом специалиста',
        description: 'Клиническая медицина, диагностика и практика в клиниках.',
      },
      {
        program: 'Педиатрия',
        subjectArea: 'Медицина',
        exam: 'Биология',
        duration: '6 лет',
        results: 'Диплом специалиста',
        description: 'Педиатрия, детские болезни и профилактика.',
      },
      {
        program: 'Медицинская биохимия',
        subjectArea: 'Медицина',
        exam: 'Химия',
        duration: '6 лет',
        results: 'Диплом специалиста',
        description: 'Биохимия, лабораторная диагностика и клинические исследования.',
      },
    ],
  },
  {
    name: 'СибГМУ',
    city: 'Томск',
    website: 'https://ssmu.ru/',
    admissionUrl: 'https://ssmu.ru/',
    specialties: [
      {
        program: 'Лечебное дело',
        subjectArea: 'Медицина',
        exam: 'Биология',
        duration: '6 лет',
        results: 'Диплом специалиста',
        description: 'Клиническая медицина, диагностика и работа в медицинских учреждениях.',
      },
      {
        program: 'Фармация',
        subjectArea: 'Медицина',
        exam: 'Химия',
        duration: '5 лет',
        results: 'Диплом специалиста',
        description: 'Фармацевтическая химия, технология лекарств и аптечная практика.',
      },
      {
        program: 'Медицинская кибернетика',
        subjectArea: 'Медицина',
        exam: 'Математика',
        duration: '6 лет',
        results: 'Диплом специалиста',
        description: 'Медицинская информатика, данные и моделирование в здравоохранении.',
      },
    ],
  },
];

export const UNIVERSITY_ORGANIZATIONS: ExtraOrganization[] = UNIVERSITIES.map((university) => ({
  name: university.name,
  type: 'UNIVERSITY',
  city: university.city,
  website: university.website,
}));

export const UNIVERSITY_PROGRAMS: ExtraOpportunity[] = UNIVERSITIES.flatMap((university) =>
  university.specialties.map((specialty) => ({
    organization: university.name,
    title: `${specialty.program} — ${university.name}`,
    description: `${specialty.description} Условия приёма и проходные баллы уточняйте на сайте вуза.`,
    type: 'PROGRAM',
    subjectArea: specialty.subjectArea,
    region: university.city,
    ageMin: 17,
    educationLevel: '11 класс',
    registrationDeadline: '2027-07-25',
    startDate: '2027-09-01',
    duration: specialty.duration ?? '4 года',
    results: specialty.results ?? 'Диплом бакалавра',
    sourceUrl: university.admissionUrl,
    requirements: programReqs(specialty.exam),
  })),
);
