import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Plus,
  Search,
  Trash2,
  KeyRound,
  Pencil,
  CheckCircle2,
  Clock,
  XCircle,
  Loader2,
  X,
  Building2,
} from 'lucide-react';
import { api } from '../api';
import { DoctorAvatar } from './DoctorAvatar';
import {
  FACILITY_TYPES,
  MANDYA_TALUKS,
  formatINR,
  type AdminOverviewData,
  type Appointment,
  type AppointmentStatus,
  type Doctor,
  type FacilityType,
  type HospitalClinic,
  type MandyaTaluk,
} from '../types';

export function AdminDashboard({
  token,
  onNotify,
  onDirectoryChanged,
}: {
  token: string;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onDirectoryChanged: () => void;
}) {
  const [tab, setTab] = useState<'doctors' | 'hospitals' | 'patients' | 'appointments' | 'activity'>('doctors');
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  const [doctorTalukFilter, setDoctorTalukFilter] = useState<string>('All');
  const [doctorQuery, setDoctorQuery] = useState('');
  const [hospitalTalukFilter, setHospitalTalukFilter] = useState<string>('All');
  const [patientQuery, setPatientQuery] = useState('');
  const [apptCodeQuery, setApptCodeQuery] = useState('');
  const [apptDoctorQuery, setApptDoctorQuery] = useState('');
  const [apptPatientQuery, setApptPatientQuery] = useState('');
  const [apptStatusFilter, setApptStatusFilter] = useState('ALL');

  const [showAddDoctor, setShowAddDoctor] = useState(false);
  const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null);
  const [credDoctor, setCredDoctor] = useState<Doctor | null>(null);
  const [credPassword, setCredPassword] = useState('');

  const [dName, setDName] = useState('');
  const [dEmail, setDEmail] = useState('');
  const [dPhone, setDPhone] = useState('');
  const [dSpec, setDSpec] = useState('General Medicine');
  const [dTaluk, setDTaluk] = useState<MandyaTaluk>('Mandya');
  const [dClinicName, setDClinicName] = useState('');
  const [dClinicAddress, setDClinicAddress] = useState('');
  const [dExp, setDExp] = useState('8');
  const [dFee, setDFee] = useState('500');
  const [dQual, setDQual] = useState('MBBS, MD');
  const [dBio, setDBio] = useState('');
  const [dPassword, setDPassword] = useState('');
  const [savingDoctor, setSavingDoctor] = useState(false);

  const [showAddHospital, setShowAddHospital] = useState(false);
  const [hName, setHName] = useState('');
  const [hType, setHType] = useState<FacilityType>('Specialty Clinic');
  const [hTaluk, setHTaluk] = useState<MandyaTaluk>('Mandya');
  const [hAddress, setHAddress] = useState('');
  const [hLandmark, setHLandmark] = useState('');
  const [hPincode, setHPincode] = useState('571401');
  const [hPhone, setHPhone] = useState('');
  const [hTimings, setHTimings] = useState('Mon–Sat · 09:00 AM – 07:30 PM');
  const [hEmergency, setHEmergency] = useState(false);
  const [hDepartments, setHDepartments] = useState('');
  const [hFee, setHFee] = useState('300');
  const [savingHospital, setSavingHospital] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ov, appts] = await Promise.all([
        api.getAdminOverview(token),
        api.searchAppointments(
          {
            appointmentCode: apptCodeQuery,
            doctorName: apptDoctorQuery,
            patientName: apptPatientQuery,
            status: apptStatusFilter,
          },
          token
        ),
      ]);
      setOverview(ov);
      setAppointments(appts.appointments);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load admin overview.');
    } finally {
      setLoading(false);
    }
  }, [token, apptCodeQuery, apptDoctorQuery, apptPatientQuery, apptStatusFilter, onNotify]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  function openEditModal(doc: Doctor) {
    setEditingDoctor(doc);
    setDName(doc.fullName);
    setDPhone(doc.phone || '');
    setDSpec(doc.specialization);
    setDTaluk(doc.taluk || 'Mandya');
    setDClinicName(doc.clinicName || '');
    setDClinicAddress(doc.clinicAddress || '');
    setDExp(String(doc.experienceYears));
    setDFee(String(doc.consultationFee));
    setDQual(doc.qualification);
    setDBio(doc.bio);
  }

  function openAddModal() {
    setShowAddDoctor(true);
    setDName('');
    setDEmail('');
    setDPhone('');
    setDSpec('General Medicine');
    setDTaluk('Mandya');
    setDClinicName('');
    setDClinicAddress('');
    setDExp('8');
    setDFee('500');
    setDQual('MBBS, MD');
    setDBio('');
    setDPassword('');
  }

  async function handleSaveNewDoctor(e: FormEvent) {
    e.preventDefault();
    setSavingDoctor(true);
    try {
      await api.adminAddDoctor(
        {
          fullName: dName,
          email: dEmail,
          phone: dPhone,
          specialization: dSpec,
          taluk: dTaluk,
          clinicName: dClinicName,
          clinicAddress: dClinicAddress,
          experienceYears: Number(dExp),
          consultationFee: Number(dFee),
          qualification: dQual,
          bio: dBio,
          password: dPassword,
        },
        token
      );
      onNotify('success', `Doctor ${dName} added to ${dTaluk} Taluk directory.`);
      setShowAddDoctor(false);
      await loadAll();
      onDirectoryChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to add doctor.');
    } finally {
      setSavingDoctor(false);
    }
  }

  async function handleUpdateDoctor(e: FormEvent) {
    e.preventDefault();
    if (!editingDoctor) return;
    setSavingDoctor(true);
    try {
      await api.updateDoctorProfile(
        editingDoctor.id,
        {
          fullName: dName,
          phone: dPhone,
          specialization: dSpec,
          taluk: dTaluk,
          clinicName: dClinicName,
          clinicAddress: dClinicAddress,
          experienceYears: Number(dExp),
          consultationFee: Number(dFee),
          qualification: dQual,
          bio: dBio,
        },
        token
      );
      onNotify('success', `Updated ${dName}.`);
      setEditingDoctor(null);
      await loadAll();
      onDirectoryChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to update doctor.');
    } finally {
      setSavingDoctor(false);
    }
  }

  async function handleSetDoctorCredentials(e: FormEvent) {
    e.preventDefault();
    if (!credDoctor) return;
    try {
      const res = await api.adminSetDoctorPassword(credDoctor.id, credPassword, token);
      onNotify('success', res.message);
      setCredDoctor(null);
      setCredPassword('');
      await loadAll();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to set credentials.');
    }
  }

  async function handleDeleteDoctor(doc: Doctor) {
    try {
      await api.adminDeleteDoctor(doc.id, token);
      onNotify('success', `Removed ${doc.fullName}.`);
      await loadAll();
      onDirectoryChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Delete failed.');
    }
  }

  function openAddHospitalModal() {
    setShowAddHospital(true);
    setHName('');
    setHType('Specialty Clinic');
    setHTaluk('Mandya');
    setHAddress('');
    setHLandmark('');
    setHPincode('571401');
    setHPhone('');
    setHTimings('Mon–Sat · 09:00 AM – 07:30 PM');
    setHEmergency(false);
    setHDepartments('');
    setHFee('300');
  }

  async function handleSaveHospital(e: FormEvent) {
    e.preventDefault();
    setSavingHospital(true);
    try {
      await api.adminAddHospital(
        {
          name: hName,
          facilityType: hType,
          taluk: hTaluk,
          address: hAddress,
          landmark: hLandmark,
          pincode: hPincode,
          phone: hPhone,
          timings: hTimings,
          emergencyAvailable: hEmergency,
          departments: hDepartments,
          opdFee: Number(hFee),
        },
        token
      );
      onNotify('success', `Added ${hName} (${hTaluk} Taluk) to surrounding hospitals directory.`);
      setShowAddHospital(false);
      await loadAll();
      onDirectoryChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to add hospital or clinic.');
    } finally {
      setSavingHospital(false);
    }
  }

  async function handleDeleteHospital(hosp: HospitalClinic) {
    try {
      await api.adminDeleteHospital(hosp.id, token);
      onNotify('success', `Removed ${hosp.name}.`);
      await loadAll();
      onDirectoryChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to remove facility.');
    }
  }

  async function handleAppointmentStatus(code: string, status: AppointmentStatus) {
    try {
      await api.updateAppointmentStatus(code, status, '', token);
      onNotify('success', `Appointment ${code} updated to ${status}.`);
      await loadAll();
      onDirectoryChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Update failed.');
    }
  }

  const filteredDoctors = (overview?.doctors || []).filter((d) => {
    const matchesTaluk = doctorTalukFilter === 'All' || d.taluk === doctorTalukFilter;
    const q = doctorQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      d.fullName.toLowerCase().includes(q) ||
      d.doctorCode.toLowerCase().includes(q) ||
      d.specialization.toLowerCase().includes(q) ||
      (d.email || '').toLowerCase().includes(q) ||
      (d.phone || '').toLowerCase().includes(q) ||
      d.clinicName.toLowerCase().includes(q);
    return matchesTaluk && matchesQuery;
  });

  const filteredHospitals = (overview?.hospitals || []).filter(
    (h) => hospitalTalukFilter === 'All' || h.taluk === hospitalTalukFilter
  );

  const filteredPatients = (overview?.patients || []).filter((p) => {
    const q = patientQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      p.fullName.toLowerCase().includes(q) ||
      p.patientCode.toLowerCase().includes(q) ||
      p.email.toLowerCase().includes(q) ||
      p.phone.toLowerCase().includes(q)
    );
  });

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-sky-700">
            Mandya District Clinic Administration · 7 Taluks
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-display font-bold tracking-tight text-slate-900">
            Operations & Taluk Directory Control
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage specialists across Mandya’s 7 taluks, inspect patient registrations, and monitor bookings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
          <button
            type="button"
            onClick={openAddHospitalModal}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Building2 className="w-4 h-4 text-sky-700" />
            <span>Add Hospital / Clinic</span>
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-700 hover:bg-sky-800 text-white px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Add Mandya Doctor</span>
          </button>
        </div>
      </div>

      {overview && (
        <div className="mt-6 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {[
            { label: 'Doctors (7 Taluks)', value: overview.stats.totalDoctors },
            { label: 'Hospitals & Clinics', value: overview.stats.totalHospitals },
            { label: 'Patients', value: overview.stats.totalPatients },
            { label: 'Active Bookings', value: overview.stats.activeAppointments },
            { label: 'Completed Visits', value: overview.stats.completedAppointments },
            { label: 'Open Slots', value: overview.stats.openSlots },
          ].map((kpi) => (
            <div key={kpi.label} className="rounded-xl border border-slate-200 bg-white px-4 py-3.5">
              <div className="text-xs text-slate-500 font-medium">{kpi.label}</div>
              <div className="mt-1 text-2xl font-display font-bold tabular-nums text-slate-900">
                {kpi.value}
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="mt-6 inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl">
        {(
          [
            { key: 'doctors', label: 'Doctors' },
            { key: 'hospitals', label: 'Hospitals & Clinics' },
            { key: 'patients', label: 'Patients' },
            { key: 'appointments', label: 'All Appointments' },
            { key: 'activity', label: 'System Activity' },
          ] as const
        ).map((item) => (
          <button
            key={item.key}
            type="button"
            onClick={() => setTab(item.key)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              tab === item.key
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading && !overview ? (
        <div className="mt-6 space-y-3">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-16 rounded-xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : null}

      {tab === 'doctors' && overview && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
              {(['All', ...MANDYA_TALUKS] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setDoctorTalukFilter(t)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    doctorTalukFilter === t
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {t === 'All' ? 'All 7 Taluks' : t}
                </button>
              ))}
            </div>

            <div className="relative w-full lg:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={doctorQuery}
                onChange={(e) => setDoctorQuery(e.target.value)}
                placeholder="Find doctor by name, ID, phone..."
                className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Specialist</th>
                    <th className="py-3 px-4">Taluk & Clinic</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4 text-right">Exp / Fee</th>
                    <th className="py-3 px-4">Portal Login</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredDoctors.map((doc) => (
                    <tr key={doc.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <DoctorAvatar name={doc.fullName} avatarUrl={doc.avatarUrl} size="sm" />
                          <div>
                            <div className="font-semibold text-slate-900">{doc.fullName}</div>
                            <div className="text-xs text-slate-500">
                              {doc.specialization} · <span className="font-mono">{doc.doctorCode}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">{doc.taluk} Taluk</div>
                        <div className="text-xs text-slate-500">{doc.clinicName}</div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        <div>{doc.email}</div>
                        <div className="mt-0.5 text-slate-500 tabular-nums">{doc.phone}</div>
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums whitespace-nowrap">
                        <div className="font-medium text-slate-900">{doc.experienceYears} yrs</div>
                        <div className="text-xs font-semibold text-sky-800">
                          {formatINR(doc.consultationFee)}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-xs">
                        {doc.hasPortalAccount ? (
                          <span className="text-teal-700 font-medium">Enabled</span>
                        ) : (
                          <span className="text-amber-700 font-medium">Not Configured</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(doc)}
                            title="Edit Doctor"
                            className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setCredDoctor(doc);
                              setCredPassword('');
                            }}
                            title="Set Portal Password"
                            className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-sky-50 hover:text-sky-700"
                          >
                            <KeyRound className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteDoctor(doc)}
                            title="Remove Doctor"
                            className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'hospitals' && overview && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit">
            {(['All', ...MANDYA_TALUKS] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setHospitalTalukFilter(t)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  hospitalTalukFilter === t
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t === 'All' ? 'All 7 Taluks' : t}
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Facility</th>
                    <th className="py-3 px-4">Taluk & Location</th>
                    <th className="py-3 px-4">Departments</th>
                    <th className="py-3 px-4">Timings & Phone</th>
                    <th className="py-3 px-4 text-right">OPD Fee</th>
                    <th className="py-3 px-4 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredHospitals.map((h) => (
                    <tr key={h.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900">{h.name}</div>
                        <div className="text-xs text-slate-500">
                          {h.facilityType} · <span className="font-mono">{h.facilityCode}</span>
                          {h.emergencyAvailable ? ' · 24×7 Emergency' : ''}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">{h.taluk} Taluk</div>
                        <div className="text-xs text-slate-500 tabular-nums">
                          {h.landmark} · PIN {h.pincode}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600 max-w-xs">
                        {h.departments}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        <div>{h.timings}</div>
                        <div className="mt-0.5 text-slate-500 tabular-nums">{h.phone}</div>
                      </td>
                      <td className="py-3.5 px-4 text-right tabular-nums font-semibold text-sky-800 whitespace-nowrap">
                        {h.opdFee === 0 ? 'Free' : formatINR(h.opdFee)}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleDeleteHospital(h)}
                          title="Remove Hospital or Clinic"
                          className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'patients' && overview && (
        <div className="mt-5">
          <div className="relative max-w-sm mb-4">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={patientQuery}
              onChange={(e) => setPatientQuery(e.target.value)}
              placeholder="Find patient by name, PAT-ID, email, or phone"
              className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
            />
          </div>
          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">Patient ID</th>
                    <th className="py-3 px-4">Full Name</th>
                    <th className="py-3 px-4">Demographics</th>
                    <th className="py-3 px-4">Email</th>
                    <th className="py-3 px-4">Phone</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredPatients.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-sky-800">
                        {p.patientCode}
                      </td>
                      <td className="py-3.5 px-4 font-medium text-slate-900">{p.fullName}</td>
                      <td className="py-3.5 px-4 text-slate-600 tabular-nums">
                        {p.age} yrs · {p.gender}
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">{p.email}</td>
                      <td className="py-3.5 px-4 text-slate-600 tabular-nums">{p.phone}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'appointments' && (
        <div className="mt-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
            <input
              type="text"
              value={apptCodeQuery}
              onChange={(e) => setApptCodeQuery(e.target.value)}
              placeholder="Search Appointment ID"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
            />
            <input
              type="text"
              value={apptDoctorQuery}
              onChange={(e) => setApptDoctorQuery(e.target.value)}
              placeholder="Filter by doctor name"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
            />
            <input
              type="text"
              value={apptPatientQuery}
              onChange={(e) => setApptPatientQuery(e.target.value)}
              placeholder="Filter by patient name"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
            />
            <select
              value={apptStatusFilter}
              onChange={(e) => setApptStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
            >
              <option value="ALL">All Statuses</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Patient</th>
                    <th className="py-3 px-4">Doctor & Taluk</th>
                    <th className="py-3 px-4">Date & Time</th>
                    <th className="py-3 px-4">Fee</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Manage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {appointments.map((appt) => (
                    <tr key={appt.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4 font-mono text-xs font-semibold text-sky-800 whitespace-nowrap">
                        {appt.appointmentCode}
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">{appt.patientName}</div>
                        <div className="text-xs text-slate-500">{appt.patientCode}</div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="font-medium text-slate-900">{appt.doctorName}</div>
                        <div className="text-xs text-slate-500">
                          {appt.specialization} · {appt.taluk} Taluk
                        </div>
                      </td>
                      <td className="py-3.5 px-4 tabular-nums whitespace-nowrap">
                        <div>{appt.appointmentDate}</div>
                        <div className="font-mono text-xs text-slate-500">{appt.slotTime}</div>
                      </td>
                      <td className="py-3.5 px-4 tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {formatINR(appt.consultationFee)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {appt.status === 'CONFIRMED' && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-sky-800">
                            <Clock className="w-3.5 h-3.5" /> Confirmed
                          </span>
                        )}
                        {appt.status === 'COMPLETED' && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-teal-700">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                          </span>
                        )}
                        {appt.status === 'CANCELLED' && (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700">
                            <XCircle className="w-3.5 h-3.5" /> Cancelled
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        {appt.status === 'CONFIRMED' ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleAppointmentStatus(appt.appointmentCode, 'COMPLETED')}
                              className="rounded-md bg-teal-700 hover:bg-teal-800 text-white px-2.5 py-1 text-xs font-medium"
                            >
                              Complete
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAppointmentStatus(appt.appointmentCode, 'CANCELLED')}
                              className="rounded-md border border-slate-300 hover:border-rose-300 hover:text-rose-700 px-2.5 py-1 text-xs font-medium"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'activity' && overview && (
        <div className="mt-5 rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Actor Role</th>
                  <th className="py-3 px-4">Event</th>
                  <th className="py-3 px-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {overview.activity.map((entry) => (
                  <tr key={entry.id}>
                    <td className="py-3 px-4 font-mono text-xs text-slate-500 whitespace-nowrap tabular-nums">
                      {entry.createdAt}
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-slate-700 whitespace-nowrap">
                      {entry.actorRole}
                    </td>
                    <td className="py-3 px-4 font-mono text-xs text-sky-800 whitespace-nowrap">
                      {entry.action}
                    </td>
                    <td className="py-3 px-4 text-slate-700">{entry.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {(showAddDoctor || editingDoctor) && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto"
        >
          <div className="relative w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 shadow-2xl my-auto">
            <button
              type="button"
              onClick={() => {
                setShowAddDoctor(false);
                setEditingDoctor(null);
              }}
              className="absolute right-4 top-4 p-2 rounded-lg text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-xl font-display font-bold text-slate-900 mb-4">
              {editingDoctor ? `Edit ${editingDoctor.fullName}` : 'Add Mandya District Specialist'}
            </h2>
            <form
              onSubmit={editingDoctor ? handleUpdateDoctor : handleSaveNewDoctor}
              className="space-y-3"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={dName}
                    onChange={(e) => setDName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Specialization</label>
                  <input
                    type="text"
                    required
                    value={dSpec}
                    onChange={(e) => setDSpec(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Mandya District Taluk
                  </label>
                  <select
                    value={dTaluk}
                    onChange={(e) => setDTaluk(e.target.value as MandyaTaluk)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {MANDYA_TALUKS.map((t) => (
                      <option key={t} value={t}>
                        {t} Taluk
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Clinic / Hospital</label>
                  <input
                    type="text"
                    required
                    value={dClinicName}
                    onChange={(e) => setDClinicName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Clinic Address</label>
                <input
                  type="text"
                  required
                  value={dClinicAddress}
                  onChange={(e) => setDClinicAddress(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              {!editingDoctor && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={dEmail}
                    onChange={(e) => setDEmail(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                  <input
                    type="tel"
                    required
                    value={dPhone}
                    onChange={(e) => setDPhone(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Experience</label>
                  <input
                    type="number"
                    required
                    min={0}
                    max={70}
                    value={dExp}
                    onChange={(e) => setDExp(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Fee (₹ INR)</label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={dFee}
                    onChange={(e) => setDFee(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Qualification</label>
                <input
                  type="text"
                  value={dQual}
                  onChange={(e) => setDQual(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Clinical Bio</label>
                <textarea
                  rows={2}
                  value={dBio}
                  onChange={(e) => setDBio(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              {!editingDoctor && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Portal Password (min 6 chars)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={dPassword}
                    onChange={(e) => setDPassword(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              )}
              <button
                type="submit"
                disabled={savingDoctor}
                className="w-full flex items-center justify-center gap-2 rounded-lg bg-sky-700 hover:bg-sky-800 text-white py-2.5 px-4 text-sm font-semibold"
              >
                {savingDoctor && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>{editingDoctor ? 'Save Changes' : 'Create Doctor'}</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {credDoctor && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
        >
          <div className="relative w-full max-w-md rounded-2xl bg-white border border-slate-200 p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setCredDoctor(null)}
              className="absolute right-4 top-4 p-2 rounded-lg text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-lg font-display font-bold text-slate-900">Enable Portal Login</h2>
            <p className="mt-1 text-sm text-slate-600">
              Set a sign-in password for <span className="font-semibold">{credDoctor.fullName}</span> ({credDoctor.email}).
            </p>
            <form onSubmit={handleSetDoctorCredentials} className="mt-4 space-y-4">
              <input
                type="password"
                required
                minLength={6}
                value={credPassword}
                onChange={(e) => setCredPassword(e.target.value)}
                placeholder="New portal password (min 6 chars)"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm"
              />
              <button
                type="submit"
                className="w-full rounded-lg bg-sky-700 hover:bg-sky-800 text-white py-2.5 text-sm font-semibold"
              >
                Save Doctor Password
              </button>
            </form>
          </div>
        </div>
      )}
      {showAddHospital && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto"
        >
          <div className="relative w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 shadow-2xl my-auto">
            <button
              type="button"
              onClick={() => setShowAddHospital(false)}
              className="absolute right-4 top-4 p-2 rounded-lg text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>
            <h2 className="text-xl font-display font-bold text-slate-900 mb-4">
              Add Mandya District Hospital or Clinic
            </h2>
            <form onSubmit={handleSaveHospital} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Hospital / Clinic Name
                </label>
                <input
                  type="text"
                  required
                  value={hName}
                  onChange={(e) => setHName(e.target.value)}
                  placeholder="e.g. Cauvery Taluk Nursing Home"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Facility Type
                  </label>
                  <select
                    value={hType}
                    onChange={(e) => setHType(e.target.value as FacilityType)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {FACILITY_TYPES.map((type) => (
                      <option key={type} value={type}>
                        {type}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Mandya District Taluk
                  </label>
                  <select
                    value={hTaluk}
                    onChange={(e) => setHTaluk(e.target.value as MandyaTaluk)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {MANDYA_TALUKS.map((t) => (
                      <option key={t} value={t}>
                        {t} Taluk
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Street Address
                </label>
                <input
                  type="text"
                  required
                  value={hAddress}
                  onChange={(e) => setHAddress(e.target.value)}
                  placeholder="e.g. Main MC Road, Mandya"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nearby Landmark
                  </label>
                  <input
                    type="text"
                    required
                    value={hLandmark}
                    onChange={(e) => setHLandmark(e.target.value)}
                    placeholder="e.g. Near KSRTC Bus Stand"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    PIN Code (6 digits)
                  </label>
                  <input
                    type="text"
                    required
                    pattern="\d{6}"
                    value={hPincode}
                    onChange={(e) => setHPincode(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Phone</label>
                  <input
                    type="tel"
                    required
                    value={hPhone}
                    onChange={(e) => setHPhone(e.target.value)}
                    placeholder="+91 8232 224500"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">Timings</label>
                  <input
                    type="text"
                    required
                    value={hTimings}
                    onChange={(e) => setHTimings(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Departments Covered
                  </label>
                  <input
                    type="text"
                    required
                    value={hDepartments}
                    onChange={(e) => setHDepartments(e.target.value)}
                    placeholder="General Medicine, Pediatrics, Lab"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    OPD Fee (₹ INR)
                  </label>
                  <input
                    type="number"
                    required
                    min={0}
                    value={hFee}
                    onChange={(e) => setHFee(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-xs font-medium text-slate-700 pt-1">
                <input
                  type="checkbox"
                  checked={hEmergency}
                  onChange={(e) => setHEmergency(e.target.checked)}
                  className="rounded border-slate-300 text-sky-700"
                />
                <span>24×7 Emergency & Trauma Care Available</span>
              </label>
              <button
                type="submit"
                disabled={savingHospital}
                className="w-full flex items-center justify-center gap-2 rounded-lg bg-sky-700 hover:bg-sky-800 text-white py-2.5 px-4 text-sm font-semibold"
              >
                {savingHospital && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Save Hospital / Clinic</span>
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
