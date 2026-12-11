import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  X,
  Calendar as CalendarIcon,
  Clock,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Loader2,
  MapPin,
} from 'lucide-react';
import { api } from '../api';
import { DoctorAvatar } from './DoctorAvatar';
import { formatINR, type Appointment, type AuthUser, type AvailabilitySlot, type Doctor } from '../types';

function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function BookingModal({
  doctor,
  user,
  token,
  onClose,
  onBooked,
  onRequestAuth,
  onNotify,
}: {
  doctor: Doctor | null;
  user: AuthUser | null;
  token: string | null;
  onClose: () => void;
  onBooked: (appointment: Appointment) => void;
  onRequestAuth: (mode: 'login' | 'register') => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}) {
  const todayIso = useMemo(() => toIsoDate(new Date()), []);
  const tomorrowIso = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return toIsoDate(d);
  }, []);

  const [calendarMonth, setCalendarMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState<string>(tomorrowIso);
  const [allSlots, setAllSlots] = useState<AvailabilitySlot[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<AvailabilitySlot | null>(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmedAppt, setConfirmedAppt] = useState<Appointment | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!doctor) return;
    setConfirmedAppt(null);
    setSelectedSlot(null);
    setReason('');
    setError(null);
    setSelectedDate(tomorrowIso);
    setLoadingSlots(true);
    api
      .getDoctorSlots(doctor.id)
      .then((res) => setAllSlots(res.slots))
      .catch((err) => setError(err instanceof Error ? err.message : 'Unable to load schedule.'))
      .finally(() => setLoadingSlots(false));
  }, [doctor, tomorrowIso]);

  const openDatesSet = useMemo(() => {
    const set = new Set<string>();
    for (const s of allSlots) {
      if (s.available) set.add(s.availableDate);
    }
    return set;
  }, [allSlots]);

  const slotsForSelectedDate = useMemo(
    () => allSlots.filter((s) => s.availableDate === selectedDate),
    [allSlots, selectedDate]
  );

  const monthDays = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();
    const cells: Array<{ iso: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < firstWeekday; i++) cells.push({ iso: null, dayNum: null });
    for (let d = 1; d <= totalDays; d++) {
      cells.push({
        iso: toIsoDate(new Date(year, month, d)),
        dayNum: d,
      });
    }
    return cells;
  }, [calendarMonth]);

  if (!doctor) return null;

  async function handleConfirmBooking(e: FormEvent) {
    e.preventDefault();
    if (!doctor || !selectedSlot) return;
    if (!token || !user || user.role !== 'PATIENT') {
      onRequestAuth('register');
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      const res = await api.bookAppointment(doctor.id, selectedSlot.id, reason, token);
      setConfirmedAppt(res.appointment);
      setAllSlots((prev) =>
        prev.map((s) => (s.id === selectedSlot.id ? { ...s, available: false } : s))
      );
      onNotify('success', `Appointment ${res.appointment.appointmentCode} confirmed.`);
      onBooked(res.appointment);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not complete booking.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Schedule with ${doctor.fullName}`}
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div className="relative w-full max-w-3xl rounded-2xl bg-white border border-slate-200 shadow-2xl overflow-hidden my-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close booking dialog"
          className="absolute right-4 top-4 p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors z-10"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Doctor & Mandya Taluk Location Header */}
        <div className="flex flex-wrap items-center gap-4 px-6 py-5 bg-slate-50 border-b border-slate-200">
          <DoctorAvatar name={doctor.fullName} avatarUrl={doctor.avatarUrl} size="md" />
          <div className="min-w-0 flex-1 pr-8">
            <h2 className="text-xl font-display font-bold text-slate-900 truncate">{doctor.fullName}</h2>
            <p className="text-sm text-slate-600">
              <span>{doctor.specialization}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="tabular-nums">{doctor.experienceYears} yrs experience</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="tabular-nums font-semibold text-slate-900">
                {formatINR(doctor.consultationFee)} consultation fee
              </span>
            </p>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
              <MapPin className="w-3.5 h-3.5 text-teal-700 shrink-0" />
              <span className="truncate">
                {doctor.clinicName} · {doctor.clinicAddress} ({doctor.taluk} Taluk, Mandya)
              </span>
            </p>
          </div>
        </div>

        {confirmedAppt ? (
          <div className="p-8 text-center max-w-md mx-auto">
            <div className="w-12 h-12 rounded-full bg-teal-50 text-teal-700 flex items-center justify-center mx-auto mb-4">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-2xl font-display font-bold text-slate-900">Appointment Confirmed</h3>
            <p className="mt-2 text-sm text-slate-600">
              Your consultation with <span className="font-semibold text-slate-900">{confirmedAppt.doctorName}</span> is reserved.
            </p>

            <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-left space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Appointment ID</span>
                <span className="font-mono font-semibold text-sky-800">{confirmedAppt.appointmentCode}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Clinic & Taluk</span>
                <span className="font-medium text-slate-900 text-right">
                  {confirmedAppt.clinicName} ({confirmedAppt.taluk})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Date</span>
                <span className="font-medium tabular-nums text-slate-900">{confirmedAppt.appointmentDate}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Time</span>
                <span className="font-mono font-medium tabular-nums text-slate-900">{confirmedAppt.slotTime}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Consultation Fee</span>
                <span className="font-semibold tabular-nums text-slate-900">
                  {formatINR(confirmedAppt.consultationFee)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Status</span>
                <span className="font-medium text-teal-700">{confirmedAppt.status}</span>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="mt-6 w-full rounded-lg bg-sky-700 hover:bg-sky-800 text-white py-2.5 px-4 text-sm font-semibold transition-colors"
            >
              Done
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-slate-200">
            <div className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <CalendarIcon className="w-4 h-4 text-sky-700" />
                  <span>
                    {calendarMonth.toLocaleString('en-US', { month: 'long', year: 'numeric' })}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Previous month"
                    onClick={() =>
                      setCalendarMonth(
                        (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                      )
                    }
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Next month"
                    onClick={() =>
                      setCalendarMonth(
                        (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                      )
                    }
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-500 mb-2">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d} className="py-1">
                    {d}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1">
                {monthDays.map((cell, idx) => {
                  if (!cell.iso || cell.dayNum === null) {
                    return <div key={`empty-${idx}`} className="h-10" />;
                  }
                  const isPast = cell.iso < todayIso;
                  const isSelected = cell.iso === selectedDate;
                  const hasOpen = openDatesSet.has(cell.iso);

                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      disabled={isPast}
                      onClick={() => {
                        setSelectedDate(cell.iso!);
                        setSelectedSlot(null);
                        setError(null);
                      }}
                      className={`relative h-10 rounded-lg text-sm tabular-nums font-medium transition-colors flex flex-col items-center justify-center ${
                        isPast
                          ? 'text-slate-300 cursor-not-allowed'
                          : isSelected
                            ? 'bg-sky-700 text-white'
                            : hasOpen
                              ? 'bg-teal-50/70 text-slate-900 hover:bg-teal-100 border border-teal-200/80'
                              : 'text-slate-600 hover:bg-slate-100'
                      }`}
                    >
                      <span>{cell.dayNum}</span>
                      {hasOpen && !isSelected && !isPast && (
                        <span className="text-[9px] leading-none text-teal-700 font-semibold">open</span>
                      )}
                    </button>
                  );
                })}
              </div>

              <p className="mt-4 text-xs text-slate-500">
                Past dates are disabled automatically. Highlighted dates have open consultation slots.
              </p>
            </div>

            <form onSubmit={handleConfirmBooking} className="p-6 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                    <Clock className="w-4 h-4 text-sky-700" />
                    <span>Time Slots for {selectedDate}</span>
                  </div>
                </div>

                {loadingSlots ? (
                  <div className="grid grid-cols-2 gap-2">
                    {[1, 2, 3, 4].map((n) => (
                      <div key={n} className="h-10 rounded-lg bg-slate-100 animate-pulse" />
                    ))}
                  </div>
                ) : slotsForSelectedDate.length === 0 ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
                    No consultation slots published for {selectedDate}. Select another highlighted date on the calendar.
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-2">
                    {slotsForSelectedDate.map((slot) => {
                      const isChosen = selectedSlot?.id === slot.id;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          disabled={!slot.available}
                          onClick={() => {
                            setSelectedSlot(slot);
                            setError(null);
                          }}
                          className={`rounded-lg border px-3 py-2.5 text-left transition-colors ${
                            !slot.available
                              ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                              : isChosen
                                ? 'border-sky-700 bg-sky-700 text-white'
                                : 'border-slate-200 bg-white text-slate-800 hover:border-sky-400 hover:bg-sky-50/50'
                          }`}
                        >
                          <div className="font-mono text-xs font-semibold tabular-nums">
                            {slot.slotTime}
                          </div>
                          <div
                            className={`text-[11px] mt-0.5 ${
                              !slot.available
                                ? 'text-slate-400'
                                : isChosen
                                  ? 'text-sky-100'
                                  : 'text-teal-700'
                            }`}
                          >
                            {slot.available ? 'Available' : 'Booked'}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="mt-4">
                  <label className="block text-sm font-medium text-slate-700 mb-1">
                    Reason for Consultation
                  </label>
                  <textarea
                    rows={2}
                    required
                    minLength={3}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Briefly describe symptoms or visit purpose"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
                  />
                </div>
              </div>

              {error && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {error}
                </div>
              )}

              <div className="pt-2 border-t border-slate-200">
                {!user || user.role !== 'PATIENT' ? (
                  <div className="space-y-2">
                    <p className="text-xs text-slate-600">
                      {user
                        ? `Signed in as ${user.role}. Switch to a Patient account to book a visit.`
                        : 'Sign in or create a free patient account to confirm your booking.'}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => onRequestAuth('login')}
                        className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 py-2.5 px-3 text-sm font-medium transition-colors"
                      >
                        Patient Sign In
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestAuth('register')}
                        className="rounded-lg bg-sky-700 hover:bg-sky-800 text-white py-2.5 px-3 text-sm font-semibold transition-colors"
                      >
                        Register & Book
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="submit"
                    disabled={!selectedSlot || submitting}
                    className="w-full flex items-center justify-center gap-2 rounded-lg bg-sky-700 hover:bg-sky-800 text-white py-2.5 px-4 text-sm font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    <span>
                      {selectedSlot
                        ? `Confirm Booking · ${selectedSlot.slotTime} · ${formatINR(doctor.consultationFee)}`
                        : 'Select an Available Slot'}
                    </span>
                  </button>
                )}
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
