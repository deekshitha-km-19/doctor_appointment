import type {
  AdminOverviewData,
  Appointment,
  AppointmentStatus,
  AuthUser,
  AvailabilitySlot,
  Doctor,
  FacilityType,
  HospitalClinic,
  MandyaTaluk,
} from './types';

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(path, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data as T;
}

export const api = {
  getAdminStatus: () =>
    request<{ configuredViaEnv: boolean; claimed: boolean; adminEmailHint: string | null }>(
      '/api/auth/admin/status'
    ),

  claimAdmin: (email: string, password: string) =>
    request<{ token: string; user: AuthUser }>('/api/auth/admin/claim', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  login: (email: string, password: string) =>
    request<{ token: string; user: AuthUser }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  getMe: (token: string) => request<{ user: AuthUser }>('/api/auth/me', {}, token),

  registerPatient: (payload: {
    fullName: string;
    age: number;
    gender: string;
    email: string;
    phone: string;
    password: string;
  }) =>
    request<{ token: string; user: AuthUser }>('/api/auth/register/patient', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  registerDoctor: (payload: {
    fullName: string;
    email: string;
    phone: string;
    specialization: string;
    taluk: MandyaTaluk;
    clinicName: string;
    clinicAddress: string;
    experienceYears: number;
    consultationFee: number;
    qualification: string;
    bio: string;
    password: string;
  }) =>
    request<{ token: string; user: AuthUser }>('/api/auth/register/doctor', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  listDoctors: (query = '', specialization = 'All', taluk = 'All') => {
    const params = new URLSearchParams();
    if (query.trim()) params.set('query', query.trim());
    if (specialization && specialization !== 'All') params.set('specialization', specialization);
    if (taluk && taluk !== 'All') params.set('taluk', taluk);
    const qs = params.toString();
    return request<{ taluks: string[]; doctors: Doctor[] }>(`/api/doctors${qs ? `?${qs}` : ''}`);
  },

  listHospitals: (query = '', taluk = 'All', facilityType = 'All') => {
    const params = new URLSearchParams();
    if (query.trim()) params.set('query', query.trim());
    if (taluk && taluk !== 'All') params.set('taluk', taluk);
    if (facilityType && facilityType !== 'All') params.set('facilityType', facilityType);
    const qs = params.toString();
    return request<{
      taluks: string[];
      facilityTypes: string[];
      hospitals: HospitalClinic[];
    }>(`/api/hospitals${qs ? `?${qs}` : ''}`);
  },

  getDoctorSlots: (doctorId: number, date?: string) => {
    const qs = date ? `?date=${encodeURIComponent(date)}` : '';
    return request<{ isPastDate: boolean; slots: AvailabilitySlot[] }>(
      `/api/doctors/${doctorId}/slots${qs}`
    );
  },

  updateDoctorProfile: (
    doctorId: number,
    payload: {
      fullName: string;
      phone: string;
      specialization: string;
      taluk: MandyaTaluk;
      clinicName: string;
      clinicAddress: string;
      experienceYears: number;
      consultationFee: number;
      qualification: string;
      bio: string;
    },
    token: string
  ) =>
    request<{ message: string }>(
      `/api/doctors/${doctorId}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  addDoctorSlot: (doctorId: number, availableDate: string, slotTime: string, token: string) =>
    request<AvailabilitySlot>(
      `/api/doctors/${doctorId}/slots`,
      { method: 'POST', body: JSON.stringify({ availableDate, slotTime }) },
      token
    ),

  deleteDoctorSlot: (doctorId: number, slotId: number, token: string) =>
    request<{ message: string }>(
      `/api/doctors/${doctorId}/slots/${slotId}`,
      { method: 'DELETE' },
      token
    ),

  bookAppointment: (doctorId: number, availabilityId: number, reason: string, token: string) =>
    request<{ appointment: Appointment }>(
      '/api/appointments',
      { method: 'POST', body: JSON.stringify({ doctorId, availabilityId, reason }) },
      token
    ),

  searchAppointments: (
    filters: {
      appointmentCode?: string;
      doctorName?: string;
      patientName?: string;
      date?: string;
      status?: string;
    },
    token: string
  ) => {
    const params = new URLSearchParams();
    if (filters.appointmentCode?.trim()) params.set('appointmentCode', filters.appointmentCode.trim());
    if (filters.doctorName?.trim()) params.set('doctorName', filters.doctorName.trim());
    if (filters.patientName?.trim()) params.set('patientName', filters.patientName.trim());
    if (filters.date?.trim()) params.set('date', filters.date.trim());
    if (filters.status && filters.status !== 'ALL') params.set('status', filters.status);
    const qs = params.toString();
    return request<{ appointments: Appointment[] }>(
      `/api/appointments/search${qs ? `?${qs}` : ''}`,
      {},
      token
    );
  },

  cancelAppointment: (appointmentCode: string, token: string) =>
    request<{ message: string; appointmentCode: string }>(
      `/api/appointments/${encodeURIComponent(appointmentCode)}/cancel`,
      { method: 'POST' },
      token
    ),

  updateAppointmentStatus: (
    appointmentCode: string,
    status: AppointmentStatus,
    clinicalNotes: string,
    token: string
  ) =>
    request<{ message: string; status: AppointmentStatus }>(
      `/api/appointments/${encodeURIComponent(appointmentCode)}/status`,
      { method: 'PATCH', body: JSON.stringify({ status, clinicalNotes }) },
      token
    ),

  getAdminOverview: (token: string) =>
    request<AdminOverviewData>('/api/admin/overview', {}, token),

  adminAddDoctor: (
    payload: {
      fullName: string;
      email: string;
      phone: string;
      specialization: string;
      taluk: MandyaTaluk;
      clinicName: string;
      clinicAddress: string;
      experienceYears: number;
      consultationFee: number;
      qualification: string;
      bio: string;
      password: string;
    },
    token: string
  ) =>
    request<{ id: number; doctorCode: string; fullName: string }>(
      '/api/admin/doctors',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  adminSetDoctorPassword: (doctorId: number, password: string, token: string) =>
    request<{ message: string }>(
      `/api/admin/doctors/${doctorId}/portal-credentials`,
      { method: 'POST', body: JSON.stringify({ password }) },
      token
    ),

  adminDeleteDoctor: (doctorId: number, token: string) =>
    request<{ message: string }>(
      `/api/admin/doctors/${doctorId}`,
      { method: 'DELETE' },
      token
    ),

  adminAddHospital: (
    payload: {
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
    },
    token: string
  ) =>
    request<{ hospital: HospitalClinic }>(
      '/api/admin/hospitals',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  adminDeleteHospital: (hospitalId: number, token: string) =>
    request<{ message: string }>(
      `/api/admin/hospitals/${hospitalId}`,
      { method: 'DELETE' },
      token
    ),
};
