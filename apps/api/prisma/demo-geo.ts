import { listCities, listRegions } from '../src/catalog/geo';
import { SUBJECTS } from '../src/catalog/subjects';

export { listCities, listRegions };
export { resolveCity, citiesInRegion, cityNamesFor } from '../src/catalog/geo';

export function listSubjects(): string[] {
  return SUBJECTS;
}
