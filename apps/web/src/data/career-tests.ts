export interface TestProfile {
  id: string;
  title: string;
  description: string;
  subject: string;
}

export interface TestOption {
  text: string;
  profile: string;
}

export interface TestQuestion {
  question: string;
  options: TestOption[];
}

export interface CareerTest {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  duration: string;
  tags: string[];
  profiles: TestProfile[];
  questions: TestQuestion[];
}

export const CAREER_TESTS: CareerTest[] = [
  {
    id: 'general',
    title: 'Куда мне двигаться?',
    subtitle: 'Базовый тест на четыре больших направления',
    description:
      'Поможет выбрать между технологиями, инженерией, медициной и бизнесом. Подходит, если пока нет конкретной идеи.',
    duration: '3–4 минуты',
    tags: ['общий', 'для школьников'],
    profiles: [
      {
        id: 'it',
        title: 'Технологии и данные',
        description: 'Вам близки алгоритмы, код, анализ данных и цифровые продукты.',
        subject: 'IT и данные',
      },
      {
        id: 'engineering',
        title: 'Инженерия и технологии',
        description: 'Вам интересно проектировать, строить и разбираться в устройстве техники.',
        subject: 'Инженерия и строительство',
      },
      {
        id: 'medicine',
        title: 'Медицина и живые системы',
        description: 'Вам важно здоровье, биология и помощь людям.',
        subject: 'Медицина и здоровье',
      },
      {
        id: 'business',
        title: 'Бизнес и экономика',
        description: 'Вам нравится считать, организовывать и принимать решения.',
        subject: 'Экономика и финансы',
      },
    ],
    questions: [
      {
        question: 'Какую задачу вам интереснее решить в свободный вечер?',
        options: [
          { text: 'Собрать небольшой сайт или автоматизировать рутину', profile: 'it' },
          { text: 'Разобрать механизм или починить устройство', profile: 'engineering' },
          { text: 'Разобраться, как работает организм и здоровье', profile: 'medicine' },
          { text: 'Посчитать бюджет или придумать, как заработать', profile: 'business' },
        ],
      },
      {
        question: 'Что вам ближе на уроке или в проекте?',
        options: [
          { text: 'Формулы, алгоритмы и логика', profile: 'it' },
          { text: 'Чертежи, схемы и модели', profile: 'engineering' },
          { text: 'Эксперименты с живыми системами', profile: 'medicine' },
          { text: 'Кейсы, рынки и переговоры', profile: 'business' },
        ],
      },
      {
        question: 'Какая новость зацепит вас сильнее?',
        options: [
          { text: 'Новый язык программирования или ИИ-сервис', profile: 'it' },
          { text: 'Запуск спутника или моста', profile: 'engineering' },
          { text: 'Прорыв в лечении или вакцине', profile: 'medicine' },
          { text: 'Изменение ставки или рынка', profile: 'business' },
        ],
      },
      {
        question: 'В какой среде вам комфортнее?',
        options: [
          { text: 'За компьютером с кодом и данными', profile: 'it' },
          { text: 'На производстве или стройке', profile: 'engineering' },
          { text: 'В клинике или лаборатории', profile: 'medicine' },
          { text: 'В офисе, на встречах и презентациях', profile: 'business' },
        ],
      },
      {
        question: 'Что бы вы выбрали в качестве школьного проекта?',
        options: [
          { text: 'Приложение или телеграм-бот', profile: 'it' },
          { text: 'Модель робота или макет здания', profile: 'engineering' },
          { text: 'Исследование сна, питания или иммунитета', profile: 'medicine' },
          { text: 'Мини-бизнес или исследование спроса', profile: 'business' },
        ],
      },
      {
        question: 'Какая похвала приятнее?',
        options: [
          { text: '«У тебя хорошо получается разбираться в сложных системах»', profile: 'it' },
          { text: '«Ты умеешь доводить технические проекты до результата»', profile: 'engineering' },
          { text: '«Ты внимателен к людям и их здоровью»', profile: 'medicine' },
          { text: '«Ты умеешь убеждать и организовывать»', profile: 'business' },
        ],
      },
      {
        question: 'Что вам интереснее читать?',
        options: [
          { text: 'Про технологии и IT', profile: 'it' },
          { text: 'Про устройство машин и сооружений', profile: 'engineering' },
          { text: 'Про медицину и биологию', profile: 'medicine' },
          { text: 'Про экономику и бизнес', profile: 'business' },
        ],
      },
      {
        question: 'Какой результат работы вдохновляет?',
        options: [
          { text: 'Работающий сервис, которым пользуются люди', profile: 'it' },
          { text: 'Надёжная конструкция или механизм', profile: 'engineering' },
          { text: 'Помощь пациенту или научное открытие', profile: 'medicine' },
          { text: 'Рост прибыли или успешная сделка', profile: 'business' },
        ],
      },
    ],
  },
  {
    id: 'it',
    title: 'Твоё место в IT',
    subtitle: 'Разработка, данные, инфраструктура или продукт',
    description:
      'Поможет понять, какая роль в цифровых продуктах ближе: писать код, работать с данными, защищать системы или делать интерфейсы.',
    duration: '3–4 минуты',
    tags: ['IT', 'цифровые профессии'],
    profiles: [
      {
        id: 'backend',
        title: 'Разработка и алгоритмы',
        description: 'Логика, код, архитектура сервисов и решение сложных задач.',
        subject: 'IT и данные',
      },
      {
        id: 'data',
        title: 'Данные и искусственный интеллект',
        description: 'Анализ, статистика, машинное обучение и работа с большими данными.',
        subject: 'IT и данные',
      },
      {
        id: 'infra',
        title: 'Инфраструктура и безопасность',
        description: 'Серверы, сети, DevOps и защита информации.',
        subject: 'IT и данные',
      },
      {
        id: 'product',
        title: 'Продукт и интерфейсы',
        description: 'Исследования пользователей, UX, дизайн и развитие продукта.',
        subject: 'Дизайн и медиа',
      },
    ],
    questions: [
      {
        question: 'Что вам интереснее в IT-проекте?',
        options: [
          { text: 'Продумать логику и структуру кода', profile: 'backend' },
          { text: 'Найти закономерности в данных', profile: 'data' },
          { text: 'Настроить серверы и защиту', profile: 'infra' },
          { text: 'Сделать интерфейс удобным', profile: 'product' },
        ],
      },
      {
        question: 'Какая задача звучит привлекательнее?',
        options: [
          { text: 'Написать API для сервиса', profile: 'backend' },
          { text: 'Построить модель прогноза', profile: 'data' },
          { text: 'Настроить CI/CD и мониторинг', profile: 'infra' },
          { text: 'Провести исследование пользователей', profile: 'product' },
        ],
      },
      {
        question: 'Что вам ближе?',
        options: [
          { text: 'Алгоритмы и структуры данных', profile: 'backend' },
          { text: 'Статистика и машинное обучение', profile: 'data' },
          { text: 'Сети, Linux и безопасность', profile: 'infra' },
          { text: 'Прототипы, макеты и сценарии', profile: 'product' },
        ],
      },
      {
        question: 'Какую ошибку интереснее искать?',
        options: [
          { text: 'В коде и архитектуре', profile: 'backend' },
          { text: 'В данных и метриках', profile: 'data' },
          { text: 'В доступах и уязвимостях', profile: 'infra' },
          { text: 'В пользовательском пути', profile: 'product' },
        ],
      },
      {
        question: 'Какой инструмент хочется освоить?',
        options: [
          { text: 'Python, Java и фреймворки', profile: 'backend' },
          { text: 'SQL, pandas и ML-библиотеки', profile: 'data' },
          { text: 'Docker, Kubernetes и сети', profile: 'infra' },
          { text: 'Figma, аналитика и UX-исследования', profile: 'product' },
        ],
      },
      {
        question: 'Что приносит больше удовольствия?',
        options: [
          { text: 'Чистый и быстрый код', profile: 'backend' },
          { text: 'Точный прогноз или инсайт', profile: 'data' },
          { text: 'Стабильная и защищённая система', profile: 'infra' },
          { text: 'Продукт, которым удобно пользоваться', profile: 'product' },
        ],
      },
      {
        question: 'В какой команде вам интереснее?',
        options: [
          { text: 'Backend-разработка', profile: 'backend' },
          { text: 'Data и AI', profile: 'data' },
          { text: 'DevOps и безопасность', profile: 'infra' },
          { text: 'Продукт и дизайн', profile: 'product' },
        ],
      },
      {
        question: 'Какая цель ближе?',
        options: [
          { text: 'Сделать сложную систему надёжной', profile: 'backend' },
          { text: 'Научить модель приносить пользу', profile: 'data' },
          { text: 'Защитить данные и сервисы', profile: 'infra' },
          { text: 'Сделать продукт понятным с первого экрана', profile: 'product' },
        ],
      },
    ],
  },
  {
    id: 'engineering',
    title: 'Инженерия и технологии',
    subtitle: 'Машины, энергия, транспорт или наука',
    description:
      'Поможет выбрать между проектированием техники, энергетикой, транспортом и исследованиями.',
    duration: '3–4 минуты',
    tags: ['инженерия', 'техника'],
    profiles: [
      {
        id: 'mech',
        title: 'Машины и конструкции',
        description: 'Механика, прочность, производство и проектирование.',
        subject: 'Инженерия и строительство',
      },
      {
        id: 'energy',
        title: 'Энергетика',
        description: 'Электричество, тепло, энергосистемы и оборудование.',
        subject: 'Энергетика',
      },
      {
        id: 'transport',
        title: 'Транспорт и логистика',
        description: 'Перевозки, маршруты, склады и цепочки поставок.',
        subject: 'Транспорт и логистика',
      },
      {
        id: 'science',
        title: 'Наука и исследования',
        description: 'Эксперименты, расчёты, материалы и открытия.',
        subject: 'Наука и математика',
      },
    ],
    questions: [
      {
        question: 'Что интереснее спроектировать?',
        options: [
          { text: 'Машину или конструкцию', profile: 'mech' },
          { text: 'Электростанцию или энергосеть', profile: 'energy' },
          { text: 'Транспортный маршрут или логистический центр', profile: 'transport' },
          { text: 'Эксперимент или исследовательскую установку', profile: 'science' },
        ],
      },
      {
        question: 'Какой предмет ближе?',
        options: [
          { text: 'Физика и механика', profile: 'mech' },
          { text: 'Электротехника и теплотехника', profile: 'energy' },
          { text: 'Логистика и организация перевозок', profile: 'transport' },
          { text: 'Математика и естественные науки', profile: 'science' },
        ],
      },
      {
        question: 'Где вам интереснее работать?',
        options: [
          { text: 'На производстве или стройке', profile: 'mech' },
          { text: 'На энергетическом объекте', profile: 'energy' },
          { text: 'В транспортной компании или аэропорту', profile: 'transport' },
          { text: 'В лаборатории или НИИ', profile: 'science' },
        ],
      },
      {
        question: 'Какая задача увлекает?',
        options: [
          { text: 'Рассчитать прочность детали', profile: 'mech' },
          { text: 'Оптимизировать энергопотребление', profile: 'energy' },
          { text: 'Сократить время доставки', profile: 'transport' },
          { text: 'Проверить гипотезу экспериментом', profile: 'science' },
        ],
      },
      {
        question: 'Что вам ближе?',
        options: [
          { text: 'Чертежи и 3D-модели', profile: 'mech' },
          { text: 'Схемы и режимы оборудования', profile: 'energy' },
          { text: 'Карты, расписания и потоки', profile: 'transport' },
          { text: 'Формулы, данные и статьи', profile: 'science' },
        ],
      },
      {
        question: 'Какой результат важнее?',
        options: [
          { text: 'Надёжный механизм', profile: 'mech' },
          { text: 'Бесперебойная энергия', profile: 'energy' },
          { text: 'Вовремя доставленный груз', profile: 'transport' },
          { text: 'Новое знание или открытие', profile: 'science' },
        ],
      },
      {
        question: 'Какую тему вы бы выбрали для проекта?',
        options: [
          { text: 'Робот или дрон', profile: 'mech' },
          { text: 'Солнечная панель или турбина', profile: 'energy' },
          { text: 'Умная парковка или логистика склада', profile: 'transport' },
          { text: 'Исследование материалов или климата', profile: 'science' },
        ],
      },
      {
        question: 'Что вам интереснее изучать?',
        options: [
          { text: 'Устройство машин', profile: 'mech' },
          { text: 'Энергосистемы', profile: 'energy' },
          { text: 'Транспортные системы', profile: 'transport' },
          { text: 'Фундаментальные законы природы', profile: 'science' },
        ],
      },
    ],
  },
  {
    id: 'bio',
    title: 'Медицина и живые системы',
    subtitle: 'Клиника, биология, сельское хозяйство или еда',
    description:
      'Поможет понять, что ближе: лечить людей, изучать природу, работать с растениями и животными или создавать продукты питания.',
    duration: '3–4 минуты',
    tags: ['медицина', 'биология'],
    profiles: [
      {
        id: 'med',
        title: 'Клиническая медицина',
        description: 'Диагностика, лечение, профилактика и здоровье людей.',
        subject: 'Медицина и здоровье',
      },
      {
        id: 'bio',
        title: 'Биология и экология',
        description: 'Живые системы, природа, экология и лабораторные исследования.',
        subject: 'Биология и экология',
      },
      {
        id: 'agro',
        title: 'Сельское хозяйство',
        description: 'Растения, животные, агротехнологии и производство.',
        subject: 'Сельское хозяйство',
      },
      {
        id: 'food',
        title: 'Пищевые технологии',
        description: 'Продукты, качество, рецептуры и пищевое производство.',
        subject: 'Пищевые технологии',
      },
    ],
    questions: [
      {
        question: 'Что вам интереснее?',
        options: [
          { text: 'Помогать людям и лечить', profile: 'med' },
          { text: 'Изучать живые организмы и экосистемы', profile: 'bio' },
          { text: 'Выращивать растения и работать с животными', profile: 'agro' },
          { text: 'Создавать продукты питания', profile: 'food' },
        ],
      },
      {
        question: 'Какой школьный предмет ближе?',
        options: [
          { text: 'Биология и химия', profile: 'med' },
          { text: 'Биология и экология', profile: 'bio' },
          { text: 'Биология и география', profile: 'agro' },
          { text: 'Химия и технология', profile: 'food' },
        ],
      },
      {
        question: 'Где бы вы хотели практиковаться?',
        options: [
          { text: 'В клинике', profile: 'med' },
          { text: 'В лаборатории или заповеднике', profile: 'bio' },
          { text: 'На ферме или в теплице', profile: 'agro' },
          { text: 'На пищевом производстве', profile: 'food' },
        ],
      },
      {
        question: 'Какая задача увлекает?',
        options: [
          { text: 'Поставить диагноз', profile: 'med' },
          { text: 'Исследовать экосистему', profile: 'bio' },
          { text: 'Повысить урожайность', profile: 'agro' },
          { text: 'Улучшить рецептуру продукта', profile: 'food' },
        ],
      },
      {
        question: 'Что вам ближе?',
        options: [
          { text: 'Анатомия и физиология', profile: 'med' },
          { text: 'Генетика и экология', profile: 'bio' },
          { text: 'Агрономия и зоотехния', profile: 'agro' },
          { text: 'Технология продуктов', profile: 'food' },
        ],
      },
      {
        question: 'Какой результат важен?',
        options: [
          { text: 'Здоровье пациента', profile: 'med' },
          { text: 'Сохранение природы', profile: 'bio' },
          { text: 'Качественный урожай', profile: 'agro' },
          { text: 'Безопасная еда', profile: 'food' },
        ],
      },
      {
        question: 'Какая тема для проекта?',
        options: [
          { text: 'Профилактика заболеваний', profile: 'med' },
          { text: 'Биоразнообразие и климат', profile: 'bio' },
          { text: 'Умная теплица', profile: 'agro' },
          { text: 'Полезный продукт', profile: 'food' },
        ],
      },
      {
        question: 'Что вам интереснее читать?',
        options: [
          { text: 'Медицина и здоровье', profile: 'med' },
          { text: 'Природа и экология', profile: 'bio' },
          { text: 'Сельское хозяйство', profile: 'agro' },
          { text: 'Еда и технологии', profile: 'food' },
        ],
      },
    ],
  },
  {
    id: 'society',
    title: 'Бизнес, право и люди',
    subtitle: 'Финансы, продажи, право или педагогика',
    description:
      'Поможет выбрать между экономикой, бизнесом, юридической сферой и работой с людьми.',
    duration: '3–4 минуты',
    tags: ['экономика', 'общество'],
    profiles: [
      {
        id: 'finance',
        title: 'Экономика и финансы',
        description: 'Бюджеты, инвестиции, анализ и финансовая отчётность.',
        subject: 'Экономика и финансы',
      },
      {
        id: 'business',
        title: 'Бизнес и продажи',
        description: 'Клиенты, рынки, переговоры и развитие продукта.',
        subject: 'Бизнес и продажи',
      },
      {
        id: 'law',
        title: 'Право и управление',
        description: 'Правила, договоры, споры и организационные решения.',
        subject: 'Право и управление',
      },
      {
        id: 'pedagogy',
        title: 'Педагогика и психология',
        description: 'Обучение, развитие, поддержка и работа с людьми.',
        subject: 'Педагогика и психология',
      },
    ],
    questions: [
      {
        question: 'Что вам ближе?',
        options: [
          { text: 'Считать, анализировать, планировать', profile: 'finance' },
          { text: 'Продавать, договариваться, продвигать', profile: 'business' },
          { text: 'Разбирать правила и защищать интересы', profile: 'law' },
          { text: 'Объяснять, помогать, обучать', profile: 'pedagogy' },
        ],
      },
      {
        question: 'Какая задача интереснее?',
        options: [
          { text: 'Собрать бюджет и оценить риски', profile: 'finance' },
          { text: 'Запустить продукт и найти клиентов', profile: 'business' },
          { text: 'Разобрать договор или спор', profile: 'law' },
          { text: 'Подготовить урок или тренинг', profile: 'pedagogy' },
        ],
      },
      {
        question: 'Где комфортнее?',
        options: [
          { text: 'В банке или финансовой службе', profile: 'finance' },
          { text: 'В компании или агентстве', profile: 'business' },
          { text: 'В юридической фирме или госоргане', profile: 'law' },
          { text: 'В школе, вузе или центре развития', profile: 'pedagogy' },
        ],
      },
      {
        question: 'Что вам интереснее?',
        options: [
          { text: 'Таблицы, метрики и прогнозы', profile: 'finance' },
          { text: 'Переговоры и презентации', profile: 'business' },
          { text: 'Законы и аргументы', profile: 'law' },
          { text: 'Психология и методики обучения', profile: 'pedagogy' },
        ],
      },
      {
        question: 'Какой результат важнее?',
        options: [
          { text: 'Устойчивый бюджет', profile: 'finance' },
          { text: 'Рост прибыли', profile: 'business' },
          { text: 'Справедливое решение', profile: 'law' },
          { text: 'Прогресс ученика', profile: 'pedagogy' },
        ],
      },
      {
        question: 'Какая тема для проекта?',
        options: [
          { text: 'Анализ расходов', profile: 'finance' },
          { text: 'Мини-бизнес', profile: 'business' },
          { text: 'Правовой разбор', profile: 'law' },
          { text: 'Образовательный курс', profile: 'pedagogy' },
        ],
      },
      {
        question: 'Что вам легче?',
        options: [
          { text: 'Работать с числами', profile: 'finance' },
          { text: 'Убеждать людей', profile: 'business' },
          { text: 'Работать с текстами и правилами', profile: 'law' },
          { text: 'Слушать и поддерживать', profile: 'pedagogy' },
        ],
      },
      {
        question: 'Какая роль вам ближе?',
        options: [
          { text: 'Аналитик или финансист', profile: 'finance' },
          { text: 'Менеджер или предприниматель', profile: 'business' },
          { text: 'Юрист или управленец', profile: 'law' },
          { text: 'Педагог или психолог', profile: 'pedagogy' },
        ],
      },
    ],
  },
  {
    id: 'creative',
    title: 'Творчество, медиа и сервис',
    subtitle: 'Дизайн, контент, маркетинг или туризм',
    description:
      'Поможет выбрать между визуальным дизайном, медиа, маркетингом и сферой гостеприимства.',
    duration: '3–4 минуты',
    tags: ['креатив', 'коммуникации'],
    profiles: [
      {
        id: 'design',
        title: 'Дизайн',
        description: 'Визуал, интерфейсы, графика и продуктовый дизайн.',
        subject: 'Дизайн и медиа',
      },
      {
        id: 'media',
        title: 'Медиа и контент',
        description: 'Видео, тексты, подкасты и истории.',
        subject: 'Дизайн и медиа',
      },
      {
        id: 'marketing',
        title: 'Маркетинг',
        description: 'Аудитория, реклама, коммуникации и продвижение.',
        subject: 'Бизнес и продажи',
      },
      {
        id: 'tourism',
        title: 'Туризм и сервис',
        description: 'События, гостеприимство, поездки и впечатления.',
        subject: 'Туризм и сервис',
      },
    ],
    questions: [
      {
        question: 'Что вам интереснее?',
        options: [
          { text: 'Придумывать визуал и интерфейсы', profile: 'design' },
          { text: 'Снимать, писать, монтировать', profile: 'media' },
          { text: 'Продвигать и исследовать аудиторию', profile: 'marketing' },
          { text: 'Организовывать события и сервис', profile: 'tourism' },
        ],
      },
      {
        question: 'Какой инструмент хочется освоить?',
        options: [
          { text: 'Figma и графику', profile: 'design' },
          { text: 'Камеру, монтаж, тексты', profile: 'media' },
          { text: 'Аналитику, рекламу, соцсети', profile: 'marketing' },
          { text: 'Бронирование, туры, сервис', profile: 'tourism' },
        ],
      },
      {
        question: 'Что вам ближе?',
        options: [
          { text: 'Цвет, форма, композиция', profile: 'design' },
          { text: 'История, кадр, звук', profile: 'media' },
          { text: 'Аудитория, спрос, коммуникация', profile: 'marketing' },
          { text: 'Люди, впечатления, поездки', profile: 'tourism' },
        ],
      },
      {
        question: 'Какая задача увлекает?',
        options: [
          { text: 'Сделать удобный интерфейс', profile: 'design' },
          { text: 'Выпустить ролик или статью', profile: 'media' },
          { text: 'Запустить рекламную кампанию', profile: 'marketing' },
          { text: 'Провести мероприятие или тур', profile: 'tourism' },
        ],
      },
      {
        question: 'Что важнее в результате?',
        options: [
          { text: 'Красивый и понятный продукт', profile: 'design' },
          { text: 'Сильный контент', profile: 'media' },
          { text: 'Рост аудитории и продаж', profile: 'marketing' },
          { text: 'Довольный клиент или гость', profile: 'tourism' },
        ],
      },
      {
        question: 'Где комфортнее?',
        options: [
          { text: 'В студии или продуктовой команде', profile: 'design' },
          { text: 'В редакции или на съёмках', profile: 'media' },
          { text: 'В агентстве или отделе маркетинга', profile: 'marketing' },
          { text: 'В отеле, турагентстве, на событии', profile: 'tourism' },
        ],
      },
      {
        question: 'Какая тема для проекта?',
        options: [
          { text: 'Айдентика или макет', profile: 'design' },
          { text: 'Видео или подкаст', profile: 'media' },
          { text: 'Кампания в соцсетях', profile: 'marketing' },
          { text: 'Экскурсия или ивент', profile: 'tourism' },
        ],
      },
      {
        question: 'Что вам легче?',
        options: [
          { text: 'Замечать детали и делать красиво', profile: 'design' },
          { text: 'Рассказывать истории', profile: 'media' },
          { text: 'Понимать, что нужно людям', profile: 'marketing' },
          { text: 'Заботиться о комфорте гостей', profile: 'tourism' },
        ],
      },
    ],
  },
];

export function scoreTest(test: CareerTest, answers: string[]) {
  const counts = new Map<string, number>();
  for (const profile of answers) {
    counts.set(profile, (counts.get(profile) ?? 0) + 1);
  }
  return test.profiles
    .map((profile) => ({ profile, score: counts.get(profile.id) ?? 0 }))
    .sort((a, b) => b.score - a.score);
}

export function profilePercent(score: number, total: number): number {
  if (total <= 0) return 0;
  return Math.round((score / total) * 100);
}
