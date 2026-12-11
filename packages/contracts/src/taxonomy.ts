export interface DomainDefinition {
  subject: string;
  keywords: string[];
  searchAliases: string[];
  related?: Record<string, number>;
}

export const DOMAIN_DEFINITIONS: DomainDefinition[] = [
  {
    subject: 'IT и данные',
    keywords: [
      'программ', 'разработ', 'код', 'python', 'питон', 'java', 'javascript', 'sql', 'данн',
      'аналитик', 'алгоритм', 'информат', 'компьютер', 'ит', 'айти', 'искусственн', 'нейросет',
      'машинн', 'обучен', 'веб', 'сайт', 'приложен', 'тестир', 'devops', 'кибербез', 'безопасн',
      'робот', 'баз', 'frontend', 'backend', 'мобильн', 'интерфейс',
    ],
    searchAliases: ['программирование', 'информатика', 'анализ данных', 'искусственный интеллект', 'разработка', 'IT'],
    related: {
      'Инженерия и строительство': 0.4,
      'Наука и математика': 0.5,
      'Дизайн и медиа': 0.3,
      'Бизнес и продажи': 0.3,
    },
  },
  {
    subject: 'Инженерия и строительство',
    keywords: [
      'инженер', 'строит', 'конструк', 'механ', 'машин', 'авиа', 'космос', 'ракет', 'электрон',
      'радио', 'схем', 'робот', 'автоматиз', 'производ', 'технолог', 'материал', 'свар', 'металл',
      'архитект', 'прочност', 'bim', 'cad', 'черчен', 'деталей', 'судостро', 'корабл', 'двигател',
      'турбин', 'насос', 'гидравл', 'пневмат',
    ],
    searchAliases: ['инженерия', 'строительство', 'машиностроение', 'авиастроение', 'робототехника', 'электроника'],
    related: {
      'Энергетика': 0.6,
      'Наука и математика': 0.5,
      'Транспорт и логистика': 0.4,
    },
  },
  {
    subject: 'Медицина и здоровье',
    keywords: [
      'медиц', 'врач', 'здоров', 'клиник', 'лечен', 'пациент', 'фармац', 'медсестр', 'педиатр',
      'хирург', 'стоматолог', 'диагност', 'реабилит', 'санитар', 'эпидем', 'вакцин', 'иммун',
      'терап', 'кардио', 'невро', 'онко', 'акушер', 'гигиен', 'сестрин',
    ],
    searchAliases: ['медицина', 'здравоохранение', 'клиническая медицина', 'педиатрия', 'стоматология', 'фармация'],
    related: {
      'Биология и экология': 0.6,
      'Педагогика и психология': 0.4,
      'Пищевые технологии': 0.2,
    },
  },
  {
    subject: 'Биология и экология',
    keywords: [
      'биолог', 'ботаник', 'зоолог', 'эколог', 'генетик', 'микробиолог', 'физиолог', 'анатом',
      'биохим', 'биотех', 'природ', 'растен', 'животн', 'экосистем', 'флор', 'фаун', 'лес', 'почв',
      'энтомолог', 'орнитолог', 'ихтиолог', 'вирусолог', 'клетк', 'днк', 'рнк', 'селекц', 'гриб',
      'моллюск', 'насеком', 'птиц', 'рыб', 'млекопит', 'организм', 'популяц', 'биосфер',
    ],
    searchAliases: ['биология', 'экология', 'ботаника', 'зоология', 'генетика', 'биотехнологии', 'природа'],
    related: {
      'Сельское хозяйство': 0.7,
      'Медицина и здоровье': 0.5,
      'Наука и математика': 0.4,
      'Пищевые технологии': 0.3,
    },
  },
  {
    subject: 'Экономика и финансы',
    keywords: [
      'эконом', 'финанс', 'банк', 'бухгал', 'аудит', 'налог', 'бюджет', 'инвест', 'рынок',
      'страхов', 'кредит', 'трейдинг', 'ценообраз', 'отчетн', 'учет',
    ],
    searchAliases: ['экономика', 'финансы', 'бухгалтерия', 'аудит', 'банковское дело', 'инвестиции'],
    related: {
      'Бизнес и продажи': 0.7,
      'Право и управление': 0.3,
      'IT и данные': 0.3,
    },
  },
  {
    subject: 'Право и управление',
    keywords: [
      'прав', 'юрист', 'юриспруд', 'закон', 'суд', 'адвокат', 'нотар', 'договор', 'госуд',
      'политик', 'международн', 'таможен', 'криминал', 'конституц', 'гражданск', 'уголовн',
    ],
    searchAliases: ['право', 'юриспруденция', 'государственное управление', 'юридическая практика'],
    related: {
      'Экономика и финансы': 0.3,
      'Бизнес и продажи': 0.2,
    },
  },
  {
    subject: 'Педагогика и психология',
    keywords: [
      'педагог', 'учител', 'препода', 'образован', 'методик', 'психолог', 'воспитан', 'дет',
      'школ', 'репетитор', 'логопед', 'дефектолог', 'тьютор', 'наставник', 'развит', 'обучен',
    ],
    searchAliases: ['педагогика', 'психология', 'образование', 'методика преподавания', 'воспитание'],
    related: {
      'Наука и математика': 0.3,
      'Медицина и здоровье': 0.3,
      'Бизнес и продажи': 0.2,
    },
  },
  {
    subject: 'Дизайн и медиа',
    keywords: [
      'дизайн', 'график', 'худож', 'рисун', 'иллюстра', 'ui', 'ux', 'медиа', 'видео', 'монтаж',
      'фото', 'контент', 'копирайт', 'журналист', 'реклам', 'бренд', 'анимац', '3d', 'верстк',
    ],
    searchAliases: ['дизайн', 'графический дизайн', 'медиа', 'журналистика', 'видеопроизводство', 'маркетинг'],
    related: {
      'IT и данные': 0.5,
      'Бизнес и продажи': 0.4,
      'Педагогика и психология': 0.2,
    },
  },
  {
    subject: 'Транспорт и логистика',
    keywords: [
      'транспорт', 'логист', 'перевоз', 'груз', 'склад', 'доставк', 'маршрут', 'авиац',
      'железнодорож', 'автомоб', 'судоход', 'порт', 'таможн', 'цепочк', 'диспетчер', 'билет',
    ],
    searchAliases: ['транспорт', 'логистика', 'перевозки', 'авиация', 'железные дороги', 'складская логистика'],
    related: {
      'Инженерия и строительство': 0.5,
      'Экономика и финансы': 0.4,
      'IT и данные': 0.3,
    },
  },
  {
    subject: 'Энергетика',
    keywords: [
      'энерг', 'электр', 'нефт', 'газ', 'бурен', 'скважин', 'тепло', 'атом', 'реактор', 'сет',
      'подстанц', 'геолог', 'уголь', 'добыч', 'переработ', 'солнечн', 'ветро', 'гидро', 'топлив',
      'моторн',
    ],
    searchAliases: ['энергетика', 'электроэнергетика', 'нефтегазовое дело', 'нефтехимия', 'атомная энергетика'],
    related: {
      'Инженерия и строительство': 0.6,
      'Наука и математика': 0.4,
      'Биология и экология': 0.3,
    },
  },
  {
    subject: 'Сельское хозяйство',
    keywords: [
      'агро', 'сельск', 'растениевод', 'животновод', 'зоотех', 'агроном', 'почв', 'урожай',
      'ферм', 'ветеринар', 'селекц', 'семен', 'удобрен', 'теплиц', 'садовод', 'пчеловод',
      'птицевод', 'скотовод', 'механизац',
    ],
    searchAliases: ['сельское хозяйство', 'агрономия', 'животноводство', 'растениеводство', 'ветеринария'],
    related: {
      'Биология и экология': 0.8,
      'Пищевые технологии': 0.5,
      'Экономика и финансы': 0.2,
    },
  },
  {
    subject: 'Туризм и сервис',
    keywords: [
      'туризм', 'гостиниц', 'сервис', 'ресторан', 'отель', 'путешеств', 'экскурс', 'клиентск',
      'hospitality', 'событийн', 'ивент', 'курорт', 'хостел',
    ],
    searchAliases: ['туризм', 'гостиничное дело', 'сервис', 'гостеприимство', 'организация мероприятий'],
    related: {
      'Бизнес и продажи': 0.5,
      'Педагогика и психология': 0.2,
      'Дизайн и медиа': 0.2,
    },
  },
  {
    subject: 'Пищевые технологии',
    keywords: [
      'пищев', 'продукт', 'питани', 'кулинар', 'повар', 'кондитер', 'мясо', 'молок', 'хлеб',
      'напитк', 'качеств', 'упаковк', 'технолог', 'рецепт', 'сыр', 'консерв',
    ],
    searchAliases: ['пищевые технологии', 'технология продуктов питания', 'кулинария', 'пищевое производство'],
    related: {
      'Сельское хозяйство': 0.6,
      'Биология и экология': 0.4,
      'Медицина и здоровье': 0.3,
    },
  },
  {
    subject: 'Бизнес и продажи',
    keywords: [
      'бизнес', 'продаж', 'клиент', 'маркетинг', 'реклам', 'управлен', 'проект', 'предпринимат',
      'стартап', 'стратег', 'hr', 'персонал', 'рекрут', 'подбор', 'коммуникац', 'переговор',
      'менеджмент', 'клиентск',
    ],
    searchAliases: ['бизнес', 'продажи', 'маркетинг', 'управление проектами', 'предпринимательство', 'клиентский сервис'],
    related: {
      'Экономика и финансы': 0.7,
      'Право и управление': 0.2,
      'Дизайн и медиа': 0.3,
    },
  },
];

const DOMAIN_BY_SUBJECT = new Map(DOMAIN_DEFINITIONS.map((domain) => [domain.subject, domain]));

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^a-zа-я0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

function matchDomain(text: string, domain: DomainDefinition): number {
  const normalized = normalizeText(text);
  if (!normalized) return 0;
  const tokens = normalized.split(' ').filter(Boolean);
  let hits = 0;

  for (const keyword of domain.keywords) {
    const key = normalizeText(keyword);
    if (!key) continue;
    if (key.includes(' ')) {
      if (normalized.includes(key)) hits += 1;
      continue;
    }
    if (key.length <= 3) {
      if (tokens.includes(key)) hits += 1;
    } else if (tokens.some((token) => token.startsWith(key))) {
      hits += 1;
    }
  }

  return hits;
}

function normalizeWeights(weights: Record<string, number>): Record<string, number> {
  const values = Object.values(weights);
  const max = Math.max(0, ...values);
  if (max === 0) return {};
  return Object.fromEntries(Object.entries(weights).map(([key, value]) => [key, value / max]));
}

export function domainScores(text: string): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const domain of DOMAIN_DEFINITIONS) {
    const hits = matchDomain(text, domain);
    if (hits > 0) scores[domain.subject] = hits;
  }
  return normalizeWeights(scores);
}

export function expandDomainScores(text: string): Record<string, number> {
  const direct = domainScores(text);
  const expanded: Record<string, number> = { ...direct };

  for (const [subject, score] of Object.entries(direct)) {
    const domain = DOMAIN_BY_SUBJECT.get(subject);
    if (!domain?.related) continue;
    for (const [relatedSubject, weight] of Object.entries(domain.related)) {
      expanded[relatedSubject] = Math.max(expanded[relatedSubject] ?? 0, score * weight * 0.7);
    }
  }

  return normalizeWeights(expanded);
}

export function subjectSimilarity(interest: string, subject: string): number {
  const left = expandDomainScores(interest);
  const right = expandDomainScores(subject);
  const leftKeys = Object.keys(left);
  const rightKeys = Object.keys(right);

  if (leftKeys.length === 0 || rightKeys.length === 0) {
    return normalizeText(interest) === normalizeText(subject) ? 1 : 0;
  }

  let dot = 0;
  let leftNorm = 0;
  let rightNorm = 0;

  for (const key of leftKeys) {
    const value = left[key];
    leftNorm += value * value;
    if (right[key]) dot += value * right[key];
  }
  for (const key of rightKeys) {
    const value = right[key];
    rightNorm += value * value;
  }

  if (leftNorm === 0 || rightNorm === 0) return 0;
  return dot / (Math.sqrt(leftNorm) * Math.sqrt(rightNorm));
}

export function resolveSubject(interest: string): string | null {
  const scores = domainScores(interest);
  let bestSubject: string | null = null;
  let bestScore = 0;
  for (const [subject, score] of Object.entries(scores)) {
    if (score > bestScore) {
      bestScore = score;
      bestSubject = subject;
    }
  }
  return bestScore >= 0.5 ? bestSubject : null;
}

export function searchTerms(query: string, limit = 8): string[] {
  const scores = domainScores(query);
  const matched = Object.entries(scores)
    .filter(([, score]) => score >= 0.5)
    .map(([subject]) => subject);
  const aliases = matched.flatMap((subject) => DOMAIN_BY_SUBJECT.get(subject)?.searchAliases ?? []);
  const terms = [query.trim(), ...aliases].map((term) => term.trim()).filter(Boolean);
  return [...new Set(terms)].slice(0, limit);
}
