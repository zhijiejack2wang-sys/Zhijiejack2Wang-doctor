
export interface HealthRecord {
  id: string;
  date: string;
  type: 'blood_sugar' | 'thyroid' | 'other';
  value: string;
  notes: string;
}

export interface UserProfile {
  name: string;
  age: number;
  gender: string;
  history: string;
}

export enum AppTab {
  CONSULT = 'consult',
  REPORT = 'report',
  PROFILE = 'profile'
}
