export interface RegionProgram {
  university: string;
  universityFullName: string;
  city: string;
  website: string;
  program: string;
  subjectArea: string;
  duration: string;
  exams: string[];
  passingScore: number | null;
  year: number | null;
  note?: string;
  sourceUrl: string;
  description: string;
}
