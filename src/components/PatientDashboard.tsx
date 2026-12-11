import { useCallback, useEffect, useState } from 'react';
import { Calendar, Search, XCircle, CheckCircle2, Clock, ArrowRight } from 'lucide-react';
import { api } from '../api';
import type { Appointment, AuthUser } from '../types';

export function PatientDashboard({
  user,
  token,
  refreshTrigger,
  onBrowseDoctors,
  onNotify,
  onDataChanged,
}: {
  user: AuthUser;
  token: string;
  refreshTrigger: number;
  onBrowseDoctors: () => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
  onDataChanged: () => void;
}) {
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);

  const [searchCode, setSearchCode] = useState('');
  const [searchDoctor, setSearchDoctor] = useState('');
  const [filterDate, setFilterDate] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [cancellingCode, setCancellingCode] = useState<string | null>(null);
  const [confirmCancelCode, setConfirmCancelCode] = useState<string | null>(null);

  const loadAppointments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.searchAppointments(
        {
          appointmentCode: searchCode,
          doctorName: searchDoctor,
          date: filterDate,
          status: filterStatus,
        },
        token
      );
      setAppointments(res.appointments);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Failed to load appointments.');
    } finally {
      setLoading(false);
    }
  }, [searchCode, searchDoctor, filterDate, filterStatus, token, onNotify]);

  useEffect(() => {
    loadAppointments();
  }, [loadAppointments, refreshTrigger]);

  async function handleCancel(code: string) {
    setCancellingCode(code);
    try {
      await api.cancelAppointment(code, token);
      onNotify('success', `Appointment ${code} cancelled and time slot released.`);
      setConfirmCancelCode(null);
      await loadAppointments();
      onDataChanged();
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Cancellation failed.');
    } finally {
      setCancellingCode(null);
    }
  }

  return (
    <section className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-sky-700">
            Patient Portal <span aria-hidden="true">·</span>{' '}
            <span className="font-mono">{user.patientCode || 'PAT'}</span>
          </p>
          <h1 className="mt-1 text-2xl sm:text-3xl font-display font-bold tracking-tight text-slate-900">
            {user.fullName}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            <span>{user.email}</span>
            {user.phone && (
              <>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span>{user.phone}</span>
              </>
            )}
            {typeof user.age === 'number' && (
              <>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span className="tabular-nums">{user.age} yrs, {user.gender}</span>
              </>
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={onBrowseDoctors}
          className="inline-flex items-center gap-2 rounded-lg bg-sky-700 hover:bg-sky-800 text-white px-4 py-2.5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <span>Book New Appointment</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Appointment Search & Filters */}
      <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchCode}
            onChange={(e) => setSearchCode(e.target.value)}
            placeholder="Search Appointment ID (APT-...)"
            className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
          />
        </div>
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchDoctor}
            onChange={(e) => setSearchDoctor(e.target.value)}
            placeholder="Filter by doctor name"
            className="w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
          />
        </div>
        <input
          type="date"
          value={filterDate}
          onChange={(e) => setFilterDate(e.target.value)}
          aria-label="Filter by appointment date"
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

      {/* Appointments Table */}
      <div className="mt-6 rounded-xl border border-slate-200 bg-white overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((row) => (
              <div key={row} className="h-12 rounded-lg bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : appointments.length === 0 ? (
          <div className="p-12 text-center">
            <Calendar className="w-8 h-8 text-slate-300 mx-auto mb-3" />
            <h2 className="text-base font-display font-semibold text-slate-900">
              No appointments match your filter
            </h2>
            <p className="mt-1 text-sm text-slate-500 max-w-md mx-auto">
              Book a specialist consultation or clear your search filters to view all scheduled visits.
            </p>
            <div className="mt-5 flex items-center justify-center gap-3">
              {(searchCode || searchDoctor || filterDate || filterStatus !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchCode('');
                    setSearchDoctor('');
                    setFilterDate('');
                    setFilterStatus('ALL');
                  }}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Reset Filters
                </button>
              )}
              <button
                type="button"
                onClick={onBrowseDoctors}
                className="rounded-lg bg-sky-700 hover:bg-sky-800 text-white px-4 py-2 text-sm font-semibold"
              >
                Find a Specialist
              </button>
            </div>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Appointment ID</th>
                  <th className="py-3 px-4">Specialist</th>
                  <th className="py-3 px-4">Date & Time</th>
                  <th className="py-3 px-4">Reason</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {appointments.map((appt) => (
                  <tr key={appt.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-3.5 px-4 font-mono text-xs font-semibold text-sky-800 whitespace-nowrap">
                      {appt.appointmentCode}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-slate-900">{appt.doctorName}</div>
                      <div className="text-xs text-slate-500">
                        {appt.specialization} · {appt.taluk} Taluk · ₹{appt.consultationFee}
                      </div>
                      <div className="text-xs text-slate-400">{appt.clinicName}</div>
                    </td>
                    <td className="py-3.5 px-4 tabular-nums whitespace-nowrap">
                      <div className="text-slate-900 font-medium">{appt.appointmentDate}</div>
                      <div className="font-mono text-xs text-slate-500">{appt.slotTime}</div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-600 max-w-xs">
                      <p className="line-clamp-2">{appt.reason}</p>
                      {appt.clinicalNotes && (
                        <p className="mt-1 text-xs text-slate-500">Note: {appt.clinicalNotes}</p>
                      )}
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      {appt.status === 'CONFIRMED' && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-800">
                          <Clock className="w-3.5 h-3.5" />
                          Confirmed
                        </span>
                      )}
                      {appt.status === 'COMPLETED' && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Completed
                        </span>
                      )}
                      {appt.status === 'CANCELLED' && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700">
                          <XCircle className="w-3.5 h-3.5" />
                          Cancelled
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {appt.status === 'CONFIRMED' ? (
                        confirmCancelCode === appt.appointmentCode ? (
                          <div className="inline-flex items-center gap-2">
                            <button
                              type="button"
                              disabled={cancellingCode === appt.appointmentCode}
                              onClick={() => handleCancel(appt.appointmentCode)}
                              className="rounded-md bg-rose-600 hover:bg-rose-700 text-white px-2.5 py-1 text-xs font-semibold"
                            >
                              {cancellingCode === appt.appointmentCode ? 'Cancelling...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelCode(null)}
                              className="rounded-md border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                            >
                              Keep
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmCancelCode(appt.appointmentCode)}
                            className="rounded-lg border border-slate-300 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 text-slate-700 px-3 py-1.5 text-xs font-medium transition-colors"
                          >
                            Cancel Visit
                          </button>
                        )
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
    </section>
  );
}
