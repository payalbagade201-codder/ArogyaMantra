import { User as FirebaseUser } from 'firebase/auth';

export type Language = 'English' | 'Hindi' | 'Marathi';
export type Role = 'Patient' | 'HealthWorker' | 'admin';
export type Page = 
  | 'language' 
  | 'role'
  | 'auth'
  | 'registration' 
  | 'dashboard' 
  | 'symptoms' 
  | 'map' 
  | 'report-analyzer' 
  | 'notifications' 
  | 'monthly-report' 
  | 'ayurvedic'
  | 'chatbot'
  | 'local-data'
  | 'camp-registration'
  | 'worker-dashboard'
  | 'worker-registration'
  | 'patient-registration'
  | 'guidance';

export interface UserProfile {
  uid: string;
  name: string;
  village: string;
  role: Role;
  language: Language;
  mobile?: string;
  age?: number;
  gender?: string;
  createdAt?: string;
}

export interface Patient {
  id: string;
  name: string;
  age: number;
  gender: string;
  mobile?: string;
  village: string;
  healthWorkerUid: string;
  createdAt: string;
}

export interface SymptomCheck {
  id: string;
  patientUid: string;
  healthWorkerUid: string;
  symptoms: string[];
  manualInput?: string;
  result: any;
  timestamp: string;
}

export interface Report {
  id: string;
  healthWorkerUid: string;
  month: string;
  year: number;
  totalPatients: number;
  commonSymptoms: string[];
  timestamp: string;
}

export interface Vaccination {
  id: string;
  patientId: string;
  patientName: string;
  vaccineName: string;
  status: 'Pending' | 'Completed';
  dueDate?: string;
  administeredDate?: string;
  village: string;
  healthWorkerUid: string;
}

export interface HealthCamp {
  id: string;
  title: string;
  date: string;
  location: string;
  type: string;
  description: string;
}

export interface Toast {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}
