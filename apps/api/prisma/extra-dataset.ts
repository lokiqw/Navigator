import { EXTRA_JOB_OPPORTUNITIES } from './extra-opportunities-jobs';
import { EXTRA_EDUCATION_OPPORTUNITIES } from './extra-opportunities-education';
import { UNIVERSITY_ORGANIZATIONS, UNIVERSITY_PROGRAMS } from './organization-programs';
import {
  ExtraOrganization,
  ExtraOpportunity,
  NormalizedExtraOpportunity,
  normalizeExtraOpportunity,
} from './extra-types';

export type { ExtraOrganization, ExtraOpportunity, NormalizedExtraOpportunity } from './extra-types';

export const EXTRA_ORGANIZATIONS: ExtraOrganization[] = [
  { name: '2ГИС', type: 'COMPANY', city: 'Новосибирск', website: 'https://team.2gis.ru/' },
  { name: 'ЦФТ', type: 'COMPANY', city: 'Новосибирск', website: 'https://cft.ru/' },
  { name: 'СКБ Контур', type: 'COMPANY', city: 'Екатеринбург', website: 'https://kontur.ru/' },
  { name: 'НЛМК', type: 'COMPANY', city: 'Липецк', website: 'https://nlmk.com/ru/career/' },
  { name: 'Мечел', type: 'COMPANY', city: 'Челябинск', website: 'https://mechel.ru/' },
  { name: 'Башнефть', type: 'COMPANY', city: 'Уфа', website: 'https://www.bashneft.ru/' },
  { name: 'Сургутнефтегаз', type: 'COMPANY', city: 'Сургут', website: 'https://www.surgutneftegas.ru/' },
  { name: 'Иркутская нефтяная компания', type: 'COMPANY', city: 'Иркутск', website: 'https://irkutskoil.ru/' },
  { name: 'Полюс', type: 'COMPANY', city: 'Красноярск', website: 'https://polyus.com/ru/' },
  { name: 'РКК «Энергия»', type: 'COMPANY', city: 'Королёв', website: 'https://www.energia.ru/' },
  { name: 'ПИЯФ', type: 'GOVERNMENT', city: 'Гатчина', website: 'https://pnpi.nrcki.ru/' },
  { name: 'ЛУКОЙЛ-ПЕРМЬ', type: 'COMPANY', city: 'Пермь', website: 'https://lukoil.ru/' },
  { name: 'S7 Airlines', type: 'COMPANY', city: 'Новосибирск', website: 'https://www.s7.ru/' },
  { name: 'Газпром нефть', type: 'COMPANY', city: 'Санкт-Петербург', website: 'https://job.gazprom-neft.ru/' },
  { name: 'НГУ', type: 'UNIVERSITY', city: 'Новосибирск', website: 'https://www.nsu.ru/' },
  { name: 'ТПУ', type: 'UNIVERSITY', city: 'Томск', website: 'https://tpu.ru/' },
  { name: 'УрФУ', type: 'UNIVERSITY', city: 'Екатеринбург', website: 'https://urfu.ru/' },
  { name: 'КФУ', type: 'UNIVERSITY', city: 'Казань', website: 'https://kpfu.ru/' },
  { name: 'ДВФУ', type: 'UNIVERSITY', city: 'Владивосток', website: 'https://www.dvfu.ru/' },
  { name: 'СФУ', type: 'UNIVERSITY', city: 'Красноярск', website: 'https://admission.sfu-kras.ru/' },
  { name: 'ЮУрГУ', type: 'UNIVERSITY', city: 'Челябинск', website: 'https://www.susu.ru/' },
  { name: 'ВГУ', type: 'UNIVERSITY', city: 'Воронеж', website: 'https://www.vsu.ru/' },
  { name: 'Университет Иннополис', type: 'UNIVERSITY', city: 'Иннополис', website: 'https://innopolis.university/' },
  { name: 'ТюмГУ', type: 'UNIVERSITY', city: 'Тюмень', website: 'https://www.utmn.ru/' },
  { name: 'Яндекс Практикум', type: 'PLATFORM', city: 'Москва', website: 'https://practicum.yandex.ru/' },
  { name: 'Skillbox', type: 'PLATFORM', city: 'Москва', website: 'https://skillbox.ru/' },
  { name: 'Нетология', type: 'PLATFORM', city: 'Москва', website: 'https://netology.ru/' },
  { name: 'HTML Academy', type: 'PLATFORM', city: 'Москва', website: 'https://htmlacademy.ru/' },
  { name: 'Фоксфорд', type: 'PLATFORM', city: 'Москва', website: 'https://foxford.ru/' },
  { name: 'Алгоритмика', type: 'PLATFORM', city: 'Москва', website: 'https://algoritmika.org/' },
  { name: 'Stepik', type: 'PLATFORM', city: 'Москва', website: 'https://stepik.org/' },
  { name: 'Открытое образование', type: 'PLATFORM', city: 'Москва', website: 'https://openedu.ru/' },
  { name: 'СберУниверситет', type: 'PLATFORM', city: 'Москва', website: 'https://sberuniversity.ru/' },
  { name: 'Цифровой прорыв', type: 'PLATFORM', city: 'Москва', website: 'https://hackathon.leaders.ru/' },
  { name: 'Т-Банк', type: 'COMPANY', city: 'Москва', website: 'https://education.tbank.ru/' },
  { name: 'AI Journey', type: 'COMPANY', city: 'Москва', website: 'https://ai-journey.ru/' },
  { name: 'Олимпиада НТИ', type: 'GOVERNMENT', city: 'Москва', website: 'https://ntcontest.ru/' },
  { name: '«Я — профессионал»', type: 'GOVERNMENT', city: 'Москва', website: 'https://yandex.ru/profi/' },
  { name: 'Проектория', type: 'GOVERNMENT', city: 'Москва', website: 'https://proektoria.online/' },
  {
    name: 'Всероссийский конкурс «Большая перемена»',
    type: 'GOVERNMENT',
    city: 'Москва',
    website: 'https://bolshayaperemena.online/',
  },
  ...UNIVERSITY_ORGANIZATIONS,
];

export const EXTRA_OPPORTUNITIES: ExtraOpportunity[] = [
  ...EXTRA_JOB_OPPORTUNITIES,
  ...EXTRA_EDUCATION_OPPORTUNITIES,
  ...UNIVERSITY_PROGRAMS,
];

export function buildExtraOpportunities(): NormalizedExtraOpportunity[] {
  return EXTRA_OPPORTUNITIES.map(normalizeExtraOpportunity);
}
