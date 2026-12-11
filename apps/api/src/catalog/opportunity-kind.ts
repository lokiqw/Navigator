export type OpportunityKind =
  | 'UNIVERSITY'
  | 'COLLEGE'
  | 'COURSE'
  | 'OLYMPIAD'
  | 'CONTEST'
  | 'HACKATHON'
  | 'EVENT'
  | 'INTERNSHIP'
  | 'JOB'
  | 'PROGRAM';

export const OPPORTUNITY_KINDS: OpportunityKind[] = [
  'UNIVERSITY',
  'COLLEGE',
  'COURSE',
  'OLYMPIAD',
  'CONTEST',
  'HACKATHON',
  'EVENT',
  'INTERNSHIP',
  'JOB',
  'PROGRAM',
];

export function isOpportunityKind(value: string): value is OpportunityKind {
  return (OPPORTUNITY_KINDS as string[]).includes(value);
}

export function opportunityKind(type: string, organizationType?: string | null): OpportunityKind {
  if (type === 'PROGRAM') {
    if (organizationType === 'COLLEGE') return 'COLLEGE';
    if (organizationType === 'UNIVERSITY') return 'UNIVERSITY';
    return 'PROGRAM';
  }
  return type as OpportunityKind;
}

export function kindsForRole(role?: string | null): OpportunityKind[] {
  switch (role) {
    case 'SCHOOLCHILD':
      return ['OLYMPIAD', 'CONTEST', 'HACKATHON', 'COURSE', 'PROGRAM', 'UNIVERSITY', 'COLLEGE', 'EVENT'];
    case 'STUDENT':
      return ['INTERNSHIP', 'COURSE', 'HACKATHON', 'JOB', 'EVENT', 'PROGRAM', 'UNIVERSITY', 'COLLEGE'];
    default:
      return [];
  }
}
