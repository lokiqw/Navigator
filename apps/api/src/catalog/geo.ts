import { canonicalRegion } from '../recommendation/regions';

export interface CityGeo {
  name: string;
  region: string;
  lat: number;
  lng: number;
}

export interface CityDistance {
  name: string;
  region: string;
  distanceKm: number;
}

const CITIES: CityGeo[] = [
  { name: 'Москва', region: 'Москва', lat: 55.7558, lng: 37.6173 },
  { name: 'Санкт-Петербург', region: 'Санкт-Петербург', lat: 59.9343, lng: 30.3351 },
  { name: 'Новосибирск', region: 'Новосибирская область', lat: 55.0084, lng: 82.9357 },
  { name: 'Екатеринбург', region: 'Свердловская область', lat: 56.8389, lng: 60.6057 },
  { name: 'Казань', region: 'Республика Татарстан', lat: 55.7963, lng: 49.1088 },
  { name: 'Нижний Новгород', region: 'Нижегородская область', lat: 56.3269, lng: 44.0059 },
  { name: 'Челябинск', region: 'Челябинская область', lat: 55.1644, lng: 61.4368 },
  { name: 'Самара', region: 'Самарская область', lat: 53.1959, lng: 50.1002 },
  { name: 'Омск', region: 'Омская область', lat: 54.9885, lng: 73.3242 },
  { name: 'Ростов-на-Дону', region: 'Ростовская область', lat: 47.2357, lng: 39.7015 },
  { name: 'Уфа', region: 'Республика Башкортостан', lat: 54.7388, lng: 55.9721 },
  { name: 'Красноярск', region: 'Красноярский край', lat: 56.0153, lng: 92.8932 },
  { name: 'Воронеж', region: 'Воронежская область', lat: 51.6608, lng: 39.2003 },
  { name: 'Пермь', region: 'Пермский край', lat: 58.0105, lng: 56.2502 },
  { name: 'Волгоград', region: 'Волгоградская область', lat: 48.708, lng: 44.5133 },
  { name: 'Краснодар', region: 'Краснодарский край', lat: 45.0355, lng: 38.9753 },
  { name: 'Саратов', region: 'Саратовская область', lat: 51.5336, lng: 46.0343 },
  { name: 'Тюмень', region: 'Тюменская область', lat: 57.1522, lng: 65.5272 },
  { name: 'Томск', region: 'Томская область', lat: 56.4846, lng: 84.9476 },
  { name: 'Барнаул', region: 'Алтайский край', lat: 53.3481, lng: 83.7798 },
  { name: 'Иркутск', region: 'Иркутская область', lat: 52.287, lng: 104.305 },
  { name: 'Хабаровск', region: 'Хабаровский край', lat: 48.4827, lng: 135.0838 },
  { name: 'Владивосток', region: 'Приморский край', lat: 43.1155, lng: 131.8855 },
  { name: 'Ярославль', region: 'Ярославская область', lat: 57.6261, lng: 39.8845 },
  { name: 'Кемерово', region: 'Кемеровская область', lat: 55.3547, lng: 86.0873 },
  { name: 'Новокузнецк', region: 'Кемеровская область', lat: 53.7557, lng: 87.1099 },
  { name: 'Тула', region: 'Тульская область', lat: 54.1961, lng: 37.6182 },
  { name: 'Калуга', region: 'Калужская область', lat: 54.5138, lng: 36.2612 },
  { name: 'Рязань', region: 'Рязанская область', lat: 54.6269, lng: 39.6916 },
  { name: 'Владимир', region: 'Владимирская область', lat: 56.129, lng: 40.407 },
  { name: 'Тверь', region: 'Тверская область', lat: 56.8587, lng: 35.9176 },
  { name: 'Смоленск', region: 'Смоленская область', lat: 54.7818, lng: 32.0401 },
  { name: 'Сочи', region: 'Краснодарский край', lat: 43.5855, lng: 39.7231 },
  { name: 'Ставрополь', region: 'Ставропольский край', lat: 45.0428, lng: 41.9734 },
  { name: 'Ульяновск', region: 'Ульяновская область', lat: 54.3142, lng: 48.4031 },
  { name: 'Ижевск', region: 'Удмуртская Республика', lat: 56.8527, lng: 53.2115 },
  { name: 'Оренбург', region: 'Оренбургская область', lat: 51.7682, lng: 55.0969 },
  { name: 'Киров', region: 'Кировская область', lat: 58.6036, lng: 49.668 },
  { name: 'Чебоксары', region: 'Чувашская Республика', lat: 56.1463, lng: 47.2519 },
  { name: 'Йошкар-Ола', region: 'Республика Марий Эл', lat: 56.6384, lng: 47.8908 },
  { name: 'Саранск', region: 'Республика Мордовия', lat: 54.1838, lng: 45.1749 },
  { name: 'Пенза', region: 'Пензенская область', lat: 53.1959, lng: 45.0183 },
  { name: 'Липецк', region: 'Липецкая область', lat: 52.6031, lng: 39.5708 },
  { name: 'Курск', region: 'Курская область', lat: 51.7304, lng: 36.1926 },
  { name: 'Белгород', region: 'Белгородская область', lat: 50.5977, lng: 36.5858 },
  { name: 'Якутск', region: 'Республика Саха (Якутия)', lat: 62.0355, lng: 129.6755 },
  { name: 'Сургут', region: 'Ханты-Мансийский автономный округ — Югра', lat: 61.254, lng: 73.3962 },
  { name: 'Долгопрудный', region: 'Московская область', lat: 55.9333, lng: 37.5 },
  { name: 'Химки', region: 'Московская область', lat: 55.897, lng: 37.4297 },
  { name: 'Мытищи', region: 'Московская область', lat: 55.9116, lng: 37.7308 },
  { name: 'Королёв', region: 'Московская область', lat: 55.9142, lng: 37.8255 },
  { name: 'Одинцово', region: 'Московская область', lat: 55.6789, lng: 37.2639 },
  { name: 'Пушкино', region: 'Московская область', lat: 56.0106, lng: 37.8474 },
  { name: 'Истра', region: 'Московская область', lat: 55.9194, lng: 36.8686 },
  { name: 'Гатчина', region: 'Ленинградская область', lat: 59.5652, lng: 30.1282 },
  { name: 'Иннополис', region: 'Республика Татарстан', lat: 55.7522, lng: 48.7406 },
  { name: 'Обнинск', region: 'Калужская область', lat: 55.0968, lng: 36.6103 },
];

const normalize = (value: string) =>
  value
    .trim()
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/\s+/g, ' ')
    .replace(/^г\.?\s*/, '')
    .replace(/^город\s+/, '');

const INDEX = new Map<string, CityGeo>(CITIES.map((city) => [normalize(city.name), city]));

export function resolveCity(value?: string | null): CityGeo | null {
  if (!value) return null;
  return INDEX.get(normalize(value)) ?? null;
}

export function cityNamesFor(value: string): string[] {
  const city = resolveCity(value);
  const names = city ? [city.name] : [];
  const raw = value.trim();
  if (raw && !names.includes(raw)) names.push(raw);
  return names;
}

export function citiesInRegion(region?: string | null): string[] {
  const target = canonicalRegion(region);
  if (!target) return [];
  return CITIES.filter((city) => canonicalRegion(city.region) === target).map((city) => city.name);
}

export function distanceKm(aLat: number, aLng: number, bLat: number, bLng: number): number {
  const toRad = (value: number) => (value * Math.PI) / 180;
  const earthRadius = 6371;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const lat1 = toRad(aLat);
  const lat2 = toRad(bLat);
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * earthRadius * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function citiesWithin(center: CityGeo, radius: number): CityDistance[] {
  return CITIES.map((city) => ({
    name: city.name,
    region: city.region,
    distanceKm: Math.round(distanceKm(center.lat, center.lng, city.lat, city.lng) * 10) / 10,
  }))
    .filter((city) => city.distanceKm <= radius)
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

export function distanceToCity(center: CityGeo | null, cityName?: string | null): number | null {
  if (!center) return null;
  const city = resolveCity(cityName);
  if (!city) return null;
  return Math.round(distanceKm(center.lat, center.lng, city.lat, city.lng) * 10) / 10;
}

export function listCities(): CityGeo[] {
  return [...CITIES].sort((a, b) => a.name.localeCompare(b.name, 'ru'));
}

export function listRegions(): string[] {
  return [...new Set(CITIES.map((city) => city.region))].sort((a, b) => a.localeCompare(b, 'ru'));
}
