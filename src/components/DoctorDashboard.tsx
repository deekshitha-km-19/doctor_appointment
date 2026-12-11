import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Calendar, Plus, Search, Trash2, CheckCircle2, XCircle, Loader2, Clock } from 'lucide-react';
import { api } from '../api';
import {
  MANDYA_TALUKS,
  formatINR,
  type Appointment,
  type AppointmentStatus,
  type AuthUser,
  type AvailabilitySlot,
  type MandyaTaluk,
} from '../types';

const PRESET_TIMES = [
  '09:30 AM',
  '10:30 AM',
  '11:30 AM',
  '04:00 PM',
  '05:30 PM',
  '06:30 PM',
  '07:30 PM',
  '08:30 AM',
];

function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function DoctorDashboard({
  user,
  token,
  onNotify,
  onProfileUpdated,
}: {
  user: AuthUser;
  token: string;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onProfileUpdated: () => void;
}) {
  const [tab, setTab] = useState<'schedule' | 'availability' | 'profile'>('schedule');

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loadingAppts, setLoadingAppts] = useState(true);
  const [searchCode, setSearchCode] = useState('');
  const [searchPatient, setSearchPatient] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const minDate = useMemo(() => todayIso(), []);
  const [slotDate, setSlotDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  });
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [customTime, setCustomTime] = useState('05:00 PM');
  const [addingSlot, setAddingSlot] = useState(false);

  const [fullName, setFullName] = useState(user.fullName || '');
  const [phone, setPhone] = useState(user.phone || '');
  const [specialization, setSpecialization] = useState(user.specialization || 'General Medicine');
  const [taluk, setTaluk] = useState<MandyaTaluk>(user.taluk || 'Mandya');
  const [clinicName, setClinicName] = useState(user.clinicName || '');
  const [clinicAddress, setClinicAddress] = useState(user.clinicAddress || '');
  const [experienceYears, setExperienceYears] = useState(String(user.experienceYears ?? 5));
  const [consultationFee, setConsultationFee] = useState(String(user.consultationFee ?? 500));
  const [qualification, setQualification] = useState(user.qualification || 'MBBS, MD');
  const [bio, setBio] = useState(user.bio || '');
  const [savingProfile, setSavingProfile] = useState(false);

  const loadSchedule = useCallback(async () => {
    setLoadingAppts(true);
    try {
      const res = await api.searchAppointments(
        {
          appointmentCode: searchCode,
          patientName: searchPatient,
          date: filterDate,
          status: filterStatus,
        },
        token
      );
      setAppointments(res.appointments);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load schedule.');
    } finally {
      setLoadingAppts(false);
    }
  }, [searchCode, searchPatient, filterDate, filterStatus, token, onNotify]);

  const loadSlots = useCallback(async () => {
    if (!user.doctorId) return;
    setLoadingSlots(true);
    try {
      const res = await api.getDoctorSlots(user.doctorId, slotDate);
      setSlots(res.slots);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Unable to load availability.');
    } finally {
      setLoadingSlots(false);
    }
  }, [user.doctorId, slotDate, onNotify]);

  useEffect(() => {
    loadSchedule();
  }, [loadSchedule]);

  useEffect(() => {
    if (tab === 'availability') {
      loadSlots();
    }
  }, [tab, loadSlots]);

  async function handleStatusChange(code: string, status: AppointmentStatus) {
    try {
      await api.updateAppointmentStatus(code, status, noteDrafts[code] || '', token);
      onNotify('success', `Appointment ${code} marked ${status.toLowerCase()}.`);
      await loadSchedule();
      if (tab === 'availability') await loadSlots();
      onProfileUpdated();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Status update failed.');
    }
  }

  async function handleAddSlot(timeStr: string) {
    if (!user.doctorId) return;
    setAddingSlot(true);
    try {
      await api.addDoctorSlot(user.doctorId, slotDate, timeStr, token);
      onNotify('success', `Added ${timeStr} on ${slotDate}.`);
      await loadSlots();
      onProfileUpdated();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not add slot.');
    } finally {
      setAddingSlot(false);
    }
  }

  async function handleDeleteSlot(slotId: number) {
    if (!user.doctorId) return;
    try {
      await api.deleteDoctorSlot(user.doctorId, slotId, token);
      onNotify('success', 'Slot removed from schedule.');
      await loadSlots();
      onProfileUpdated();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Could not remove slot.');
    }
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    if (!user.doctorId) return;
    setSavingProfile(true);
    try {
      await api.updateDoctorProfile(
        user.doctorId,
        {
          fullName,
          phone,
          specialization,
          taluk,
          clinicName,
          clinicAddress,
          experienceYears: Number(experienceYears),
          consultationFee: Number(consultationFee),
          qualification,
          bio,
        },
        token
      );
      onNotify('success', 'Doctor profile saved.');
      onProfileUpdated();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Profile update failed.');
    } finally {
      setSavingProfile(false);
    }
  }

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-sky-700">
            Doctor Workspace <span aria-hidden="true">·</span>{' '}
            <span className="font-mono">{user.doctorCode || 'DOC'}</span>
            <span aria-hidden="true"> · </span>
            <span>{user.taluk || 'Mandya'} Taluk, Mandya District</span>
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-display font-bold tracking-tight text-slate-900">
            {user.fullName}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            <span>{user.specialization}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>{user.clinicName}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span className="tabular-nums">{formatINR(user.consultationFee)} fee</span>
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl self-start">
          {(
            [
              { key: 'schedule', label: 'Appointments' },
              { key: 'availability', label: 'Manage Slots' },
              { key: 'profile', label: 'My Profile' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setTab(item.key)}
              className={`px-3.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                tab === item.key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {tab === 'schedule' && (
        <div className="mt-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchCode}
                onChange={(e) => setSearchCode(e.target.value)}
                placeholder="Search Appointment ID"
                className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchPatient}
                onChange={(e) => setSearchPatient(e.target.value)}
                placeholder="Search patient name"
                className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
              />
            </div>
            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums focus:border-sky-600 focus:outline-none"
            />
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['ALL', 'CONFIRMED', 'COMPLETED', 'CANCELLED'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterStatus(st)}
                  className={`flex-1 py-1.5 px-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    filterStatus === st
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {st === 'ALL' ? 'All' : st[0] + st.slice(1).toLowerCase()}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            {loadingAppts ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3].map((r) => (
                  <div key={r} className="h-12 rounded-lg bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : appointments.length === 0 ? (
              <div className="p-12 text-center">
                <Calendar className="w-8 h-8 text-slate-300 mx-auto mb-3" />
                <p className="text-base font-display font-semibold text-slate-900">
                  No appointments scheduled yet
                </p>
                <p className="mt-1 text-sm text-slate-500">
                  Publish open consultation slots in Manage Slots so patients can book with you.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="py-3 px-4">ID</th>
                      <th className="py-3 px-4">Patient</th>
                      <th className="py-3 px-4">Date & Time</th>
                      <th className="py-3 px-4">Reason & Clinical Notes</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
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
                          <div className="text-xs text-slate-500 tabular-nums">
                            {appt.patientCode} · {appt.patientAge} yrs · {appt.patientGender}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 tabular-nums whitespace-nowrap">
                          <div className="text-slate-900 font-medium">{appt.appointmentDate}</div>
                          <div className="font-mono text-xs text-slate-500">{appt.slotTime}</div>
                        </td>
                        <td className="py-3.5 px-4 max-w-xs">
                          <p className="text-slate-700">{appt.reason}</p>
                          {appt.status === 'CONFIRMED' ? (
                            <input
                              type="text"
                              value={noteDrafts[appt.appointmentCode] ?? appt.clinicalNotes}
                              onChange={(e) =>
                                setNoteDrafts((prev) => ({
                                  ...prev,
                                  [appt.appointmentCode]: e.target.value,
                                }))
                              }
                              placeholder="Add visit note..."
                              className="mt-1.5 w-full rounded border border-slate-200 px-2.5 py-1 text-xs focus:border-sky-600 focus:outline-none"
                            />
                          ) : (
                            appt.clinicalNotes && (
                              <p className="mt-1 text-xs text-slate-500">Note: {appt.clinicalNotes}</p>
                            )
                          )}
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
                                onClick={() => handleStatusChange(appt.appointmentCode, 'COMPLETED')}
                                className="rounded-lg bg-teal-700 hover:bg-teal-800 text-white px-2.5 py-1.5 text-xs font-medium transition-colors"
                              >
                                Complete
                              </button>
                              <button
                                type="button"
                                onClick={() => handleStatusChange(appt.appointmentCode, 'CANCELLED')}
                                className="rounded-lg border border-slate-300 hover:border-rose-300 hover:text-rose-700 text-slate-700 px-2.5 py-1.5 text-xs font-medium transition-colors"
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
            )}
          </div>
        </div>
      )}

      {tab === 'availability' && (
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 rounded-xl border border-slate-200 bg-white p-6">
            <h2 className="text-lg font-display font-semibold text-slate-900">
              Publish Availability Slots
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Select a date and publish time slots for patients to book. Past dates are prevented.
            </p>

            <div className="mt-4">
              <label className="block text-sm font-medium text-slate-700 mb-1">Select Date</label>
              <input
                type="date"
                min={minDate}
                value={slotDate}
                onChange={(e) => setSlotDate(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm tabular-nums focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div className="mt-5">
              <p className="text-xs font-semibold text-slate-600 mb-2">Quick-Add Standard Slots</p>
              <div className="grid grid-cols-2 gap-2">
                {PRESET_TIMES.map((time) => (
                  <button
                    key={time}
                    type="button"
                    disabled={addingSlot}
                    onClick={() => handleAddSlot(time)}
                    className="flex items-center justify-between rounded-lg border border-slate-200 hover:border-sky-400 hover:bg-sky-50 px-3 py-2 text-xs font-mono font-medium text-slate-800 transition-colors"
                  >
                    <span>{time}</span>
                    <Plus className="w-3.5 h-3.5 text-sky-700" />
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-200">
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Custom Time Slot
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customTime}
                  onChange={(e) => setCustomTime(e.target.value)}
                  placeholder="e.g. 05:15 PM"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono focus:border-sky-600 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={addingSlot || !customTime.trim()}
                  onClick={() => handleAddSlot(customTime)}
                  className="rounded-lg bg-sky-700 hover:bg-sky-800 text-white px-4 py-2 text-sm font-semibold transition-colors whitespace-nowrap"
                >
                  Add Slot
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 bg-white p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-lg font-display font-semibold text-slate-900">
                  Slots on {slotDate}
                </h2>
                <p className="text-xs text-slate-500">
                  Open slots can be removed; booked slots are locked until cancelled.
                </p>
              </div>
            </div>

            {loadingSlots ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-14 rounded-lg bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : slots.length === 0 ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-8 text-center text-sm text-slate-600">
                No time slots published for {slotDate}. Use the quick-add panel to open consultation hours.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                {slots.map((slot) => (
                  <div
                    key={slot.id}
                    className={`flex items-center justify-between rounded-xl border px-3.5 py-3 ${
                      slot.available
                        ? 'border-teal-200 bg-teal-50/40'
                        : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div>
                      <div className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                        {slot.slotTime}
                      </div>
                      <div className={`text-xs ${slot.available ? 'text-teal-700' : 'text-slate-500'}`}>
                        {slot.available ? 'Available' : 'Booked'}
                      </div>
                    </div>
                    {slot.available && (
                      <button
                        type="button"
                        aria-label={`Delete ${slot.slotTime}`}
                        onClick={() => handleDeleteSlot(slot.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'profile' && (
        <form
          onSubmit={handleSaveProfile}
          className="mt-6 max-w-2xl rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <h2 className="text-lg font-display font-semibold text-slate-900">
            Clinical Profile & Mandya Taluk Location
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Phone</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Specialization</label>
              <input
                type="text"
                required
                value={specialization}
                onChange={(e) => setSpecialization(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Mandya District Taluk
              </label>
              <select
                value={taluk}
                onChange={(e) => setTaluk(e.target.value as MandyaTaluk)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-sky-600 focus:outline-none"
              >
                {MANDYA_TALUKS.map((t) => (
                  <option key={t} value={t}>
                    {t} Taluk
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Clinic / Hospital</label>
              <input
                type="text"
                required
                value={clinicName}
                onChange={(e) => setClinicName(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Experience (yrs)</label>
                <input
                  type="number"
                  min={0}
                  max={70}
                  required
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm tabular-nums focus:border-sky-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Fee (₹ INR)</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={consultationFee}
                  onChange={(e) => setConsultationFee(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm tabular-nums focus:border-sky-600 focus:outline-none"
                />
              </div>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Clinic Address</label>
            <input
              type="text"
              required
              value={clinicAddress}
              onChange={(e) => setClinicAddress(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-sky-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Qualifications</label>
            <input
              type="text"
              value={qualification}
              onChange={(e) => setQualification(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-sky-600 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Clinical Bio</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-sky-600 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="inline-flex items-center gap-2 rounded-lg bg-sky-700 hover:bg-sky-800 text-white px-5 py-2.5 text-sm font-semibold transition-colors"
          >
            {savingProfile && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>Save Changes</span>
          </button>
        </form>
      )}
    </section>
  );
}
