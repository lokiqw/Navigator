export type FundingPreference = 'FREE' | 'PAID' | 'BOTH' | null;

export function budgetToFunding(value?: string | null): FundingPreference {
  const normalized = (value ?? '').trim().toLowerCase();
  if (normalized === 'free' || normalized === 'бесплатно' || normalized === 'бюджет') return 'FREE';
  if (normalized === 'paid' || normalized === 'платно') return 'PAID';
  if (normalized === 'both' || normalized === 'бюджет и платно' || normalized === 'не важно') return 'BOTH';
  return null;
}

export function allowedFormats(value?: string | null): string[] | null {
  const normalized = (value ?? '').trim().toUpperCase();
  if (normalized === 'ONLINE') return ['ONLINE'];
  if (normalized === 'OFFLINE') return ['OFFLINE'];
  return null;
}
