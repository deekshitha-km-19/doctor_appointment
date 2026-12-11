export type UserRole = 'ADMIN' | 'DOCTOR' | 'PATIENT';

export const MANDYA_TALUKS = [
  'Mandya',
  'Maddur',
  'Malavalli',
  'Pandavapura',
  'Srirangapatna',
  'Krishnarajapet',
  'Nagamangala',
] as const;

export type MandyaTaluk = (typeof MANDYA_TALUKS)[number];

export const FACILITY_TYPES = [
  'Government Hospital',
  'Medical College Hospital',
  'Multispeciality Hospital',
  'Specialty Clinic',
] as const;

export type FacilityType = (typeof FACILITY_TYPES)[number];

export interface HospitalClinic {
  id: number;
  facilityCode: string;
  name: string;
  facilityType: FacilityType;
  taluk: MandyaTaluk;
  address: string;
  landmark: string;
  pincode: string;
  phone: string;
  timings: string;
  emergencyAvailable: boolean;
  departments: string;
  opdFee: number;
}

export function formatINR(amount: number | undefined | null): string {
  const num = Number(amount ?? 0);
  return `₹${new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 }).format(num)}`;
}

export interface AuthUser {
  id: number;
  email: string;
  role: UserRole;
  fullName: string;
  patientId?: number;
  patientCode?: string;
  age?: number;
  gender?: string;
  phone?: string;
  doctorId?: number;
  doctorCode?: string;
  specialization?: string;
  taluk?: MandyaTaluk;
  clinicName?: string;
  clinicAddress?: string;
  experienceYears?: number;
  consultationFee?: number;
  qualification?: string;
  bio?: string;
  avatarUrl?: string | null;
}

export interface Doctor {
  id: number;
  doctorCode: string;
  fullName: string;
  email?: string;
  phone?: string;
  specialization: string;
  taluk: MandyaTaluk;
  clinicName: string;
  clinicAddress: string;
  experienceYears: number;
  consultationFee: number;
  qualification: string;
  bio: string;
  avatarUrl: string | null;
  openSlotsCount?: number;
  hasPortalAccount?: boolean;
}

export interface AvailabilitySlot {
  id: number;
  availableDate: string;
  slotTime: string;
  available: boolean;
}

export type AppointmentStatus = 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';

export interface Appointment {
  id: number;
  appointmentCode: string;
  doctorId: number;
  doctorCode: string;
  doctorName: string;
  specialization: string;
  taluk: MandyaTaluk;
  clinicName: string;
  consultationFee: number;
  patientId: number;
  patientCode: string;
  patientName: string;
  patientAge: number;
  patientGender: string;
  appointmentDate: string;
  slotTime: string;
  reason: string;
  status: AppointmentStatus;
  clinicalNotes: string;
  createdAt: string;
}

export interface PatientRecord {
  id: number;
  patientCode: string;
  fullName: string;
  age: number;
  gender: string;
  email: string;
  phone: string;
  createdAt: string;
}

export interface ActivityLogEntry {
  id: number;
  actorRole: string;
  action: string;
  details: string;
  createdAt: string;
}

export interface AdminOverviewData {
  stats: {
    totalDoctors: number;
    totalHospitals: number;
    totalPatients: number;
    activeAppointments: number;
    completedAppointments: number;
    openSlots: number;
  };
  doctors: Doctor[];
  hospitals: HospitalClinic[];
  patients: PatientRecord[];
  activity: ActivityLogEntry[];
}
