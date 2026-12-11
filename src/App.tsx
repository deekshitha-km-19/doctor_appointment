import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Search,
  Calendar,
  ArrowRight,
  Stethoscope,
  MapPin,
  Phone,
  Clock,
  Building2,
  X,
  Award,
  UserRound,
} from 'lucide-react';
import { api } from './api';
import { DoctorAvatar } from './components/DoctorAvatar';
import { AuthModal } from './components/AuthModal';
import { BookingModal } from './components/BookingModal';
import { PatientDashboard } from './components/PatientDashboard';
import { DoctorDashboard } from './components/DoctorDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { ToastStack, type ToastMessage } from './components/Toast';
import {
  FACILITY_TYPES,
  MANDYA_TALUKS,
  formatINR,
  type AuthUser,
  type Doctor,
  type HospitalClinic,
  type UserRole,
} from './types';

type ActiveView = 'home' | 'portal';

export default function App() {
  const [view, setView] = useState<ActiveView>('home');
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  const [allDoctors, setAllDoctors] = useState<Doctor[]>([]);
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loadingDoctors, setLoadingDoctors] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTaluk, setSelectedTaluk] = useState('All');
  const [selectedSpec, setSelectedSpec] = useState('All');

  const [allHospitals, setAllHospitals] = useState<HospitalClinic[]>([]);
  const [hospitals, setHospitals] = useState<HospitalClinic[]>([]);
  const [loadingHospitals, setLoadingHospitals] = useState(true);
  const [hospitalQuery, setHospitalQuery] = useState('');
  const [hospitalTaluk, setHospitalTaluk] = useState('All');
  const [hospitalType, setHospitalType] = useState('All');

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialRole, setAuthInitialRole] = useState<UserRole>('PATIENT');
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('login');
  const [bookingDoctor, setBookingDoctor] = useState<Doctor | null>(null);
  const [detailDoctor, setDetailDoctor] = useState<Doctor | null>(null);
  const [heroPersonQuery, setHeroPersonQuery] = useState('');
  const [portalRefreshTick, setPortalRefreshTick] = useState(0);

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((type: 'success' | 'error', text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const fetchAllSummary = useCallback(async () => {
    try {
      const [docRes, hospRes] = await Promise.all([
        api.listDoctors('', 'All', 'All'),
        api.listHospitals('', 'All', 'All'),
      ]);
      setAllDoctors(docRes.doctors);
      setAllHospitals(hospRes.hospitals);
    } catch {
      // handled in primary fetch
    }
  }, []);

  const fetchDoctors = useCallback(async () => {
    setLoadingDoctors(true);
    try {
      const res = await api.listDoctors(searchQuery, selectedSpec, selectedTaluk);
      setDoctors(res.doctors);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to load specialists.');
    } finally {
      setLoadingDoctors(false);
    }
  }, [searchQuery, selectedSpec, selectedTaluk, notify]);

  const fetchHospitals = useCallback(async () => {
    setLoadingHospitals(true);
    try {
      const res = await api.listHospitals(hospitalQuery, hospitalTaluk, hospitalType);
      setHospitals(res.hospitals);
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'Unable to load surrounding hospitals.');
    } finally {
      setLoadingHospitals(false);
    }
  }, [hospitalQuery, hospitalTaluk, hospitalType, notify]);

  useEffect(() => {
    fetchAllSummary();
  }, [fetchAllSummary]);

  useEffect(() => {
    fetchDoctors();
  }, [fetchDoctors]);

  useEffect(() => {
    fetchHospitals();
  }, [fetchHospitals]);

  const specializations = useMemo(() => {
    const set = new Set<string>([
      'All',
      'Cardiology',
      'General Medicine',
      'Obstetrics & Gynecology',
      'Dermatology',
      'Pediatrics',
      'Neurology',
      'Orthopedics',
      'ENT & Head-Neck',
    ]);
    for (const d of allDoctors) {
      if (d.specialization) set.add(d.specialization);
    }
    return Array.from(set);
  }, [allDoctors]);

  const talukStats = useMemo(() => {
    return MANDYA_TALUKS.map((t) => {
      const matchingDocs = allDoctors.filter((d) => d.taluk === t);
      const matchingHosp = allHospitals.filter((h) => h.taluk === t);
      const openSlots = matchingDocs.reduce((sum, d) => sum + (d.openSlotsCount || 0), 0);
      return {
        taluk: t,
        doctorCount: matchingDocs.length,
        hospitalCount: matchingHosp.length,
        openSlots,
      };
    });
  }, [allDoctors, allHospitals]);

  function handleViewDoctorsForHospital(hospital: HospitalClinic) {
    const normalized = hospital.name.toLowerCase();
    const directMatch = allDoctors.find(
      (d) =>
        d.taluk === hospital.taluk &&
        (normalized.includes(d.clinicName.toLowerCase()) ||
          d.clinicName.toLowerCase().includes(normalized))
    );
    setSelectedTaluk(hospital.taluk);
    setSelectedSpec('All');
    setSearchQuery(directMatch ? directMatch.clinicName : '');
    scrollToSection('specialists');
  }

  function openAuth(role: UserRole = 'PATIENT', mode: 'login' | 'register' = 'login') {
    setAuthInitialRole(role);
    setAuthInitialMode(mode);
    setAuthModalOpen(true);
  }

  function handleAuthSuccess(newToken: string, loggedUser: AuthUser) {
    setToken(newToken);
    setUser(loggedUser);
    if (!bookingDoctor) {
      setView('portal');
    }
  }

  function handleSignOut() {
    setToken(null);
    setUser(null);
    setView('home');
    notify('success', 'Signed out cleanly.');
  }

  function scrollToSection(id: string) {
    setView('home');
    requestAnimationFrame(() => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    });
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Three-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand wordmark only */}
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setView('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            MedVista
          </a>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <button
              type="button"
              onClick={() => scrollToSection('specialists')}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Mandya Doctors
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('hospitals-clinics')}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Hospitals & Clinics
            </button>
            <button
              type="button"
              onClick={() => {
                if (user) {
                  setView('portal');
                } else {
                  openAuth('PATIENT', 'login');
                }
              }}
              className={`hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 ${
                view === 'portal' && user ? 'text-sky-700 font-semibold' : ''
              }`}
            >
              {user
                ? `${user.role === 'ADMIN' ? 'Admin' : user.role === 'DOCTOR' ? 'Doctor' : 'My'} Portal`
                : 'My Appointments'}
            </button>
            <button
              type="button"
              onClick={() => {
                if (user?.role === 'ADMIN') {
                  setView('portal');
                } else {
                  openAuth('ADMIN', 'login');
                }
              }}
              className="hover:text-slate-900 hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Admin Access
            </button>
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center shrink-0">
            {user ? (
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-900 px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Sign Out
              </button>
            ) : (
              <button
                type="button"
                onClick={() => openAuth('PATIENT', 'login')}
                className="rounded-lg bg-sky-700 hover:bg-sky-800 text-white px-4 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile compact nav */}
      <div className="md:hidden bg-white border-b border-slate-200 px-4 py-2 flex items-center justify-between gap-3 text-xs font-medium text-slate-600 overflow-x-auto">
        <button
          type="button"
          onClick={() => scrollToSection('specialists')}
          className="whitespace-nowrap shrink-0 py-1"
        >
          Mandya Doctors
        </button>
        <button
          type="button"
          onClick={() => scrollToSection('hospitals-clinics')}
          className="whitespace-nowrap shrink-0 py-1"
        >
          Hospitals & Clinics
        </button>
        <button
          type="button"
          onClick={() => (user ? setView('portal') : openAuth('PATIENT', 'login'))}
          className="whitespace-nowrap shrink-0 py-1"
        >
          {user ? 'My Portal' : 'My Appointments'}
        </button>
        <button
          type="button"
          onClick={() => (user?.role === 'ADMIN' ? setView('portal') : openAuth('ADMIN', 'login'))}
          className="whitespace-nowrap shrink-0 py-1"
        >
          Admin
        </button>
      </div>

      {/* Main Content */}
      <main id="top" className="flex-1">
        {view === 'portal' && user && token ? (
          <>
            <div className="bg-white border-b border-slate-200">
              <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center justify-between text-xs text-slate-500">
                <div>
                  <button
                    type="button"
                    onClick={() => setView('home')}
                    className="hover:text-slate-900 underline underline-offset-2"
                  >
                    Mandya Directory
                  </button>
                  <span className="mx-2">/</span>
                  <span className="text-slate-900 font-medium">
                    {user.role === 'ADMIN'
                      ? 'Admin Console'
                      : user.role === 'DOCTOR'
                        ? 'Doctor Schedule'
                        : 'Patient Appointments'}
                  </span>
                </div>
                <span className="tabular-nums">{user.email}</span>
              </div>
            </div>

            {user.role === 'PATIENT' && (
              <PatientDashboard
                user={user}
                token={token}
                refreshTrigger={portalRefreshTick}
                onBrowseDoctors={() => scrollToSection('specialists')}
                onNotify={notify}
                onDataChanged={() => {
                  fetchDoctors();
                  fetchAllSummary();
                }}
              />
            )}
            {user.role === 'DOCTOR' && (
              <DoctorDashboard
                user={user}
                token={token}
                onNotify={notify}
                onProfileUpdated={() => {
                  fetchDoctors();
                  fetchAllSummary();
                  api.getMe(token).then((res) => setUser(res.user)).catch(() => {});
                }}
              />
            )}
            {user.role === 'ADMIN' && (
              <AdminDashboard
                token={token}
                onNotify={notify}
                onDirectoryChanged={() => {
                  fetchDoctors();
                  fetchHospitals();
                  fetchAllSummary();
                }}
              />
            )}
          </>
        ) : (
          <>
            {/* Hero Section */}
            <section className="bg-white border-b border-slate-200">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 lg:py-16">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
                  <div className="lg:col-span-6 flex flex-col justify-center">
                    <p className="text-sm font-medium text-teal-700">
                      Mandya District, Karnataka · Exclusively Serving All 7 Taluks
                    </p>
                    <h1 className="mt-3 font-display text-[clamp(2.25rem,4vw,3.5rem)] font-bold leading-[1.1] tracking-tight text-slate-900 text-balance">
                      Specialist care across Mandya’s 7 taluks, booked in seconds.
                    </h1>
                    <p className="mt-4 text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                      Discover verified doctors across Mandya, Maddur, Malavalli, Pandavapura, Srirangapatna, Krishnarajapet, and Nagamangala with transparent consultation fees in Indian Rupees (₹) and instant slot confirmation.
                    </p>

                    <div className="mt-7 flex flex-wrap items-center gap-4">
                      <button
                        type="button"
                        onClick={() => scrollToSection('specialists')}
                        className="inline-flex items-center gap-2 rounded-lg bg-sky-700 hover:bg-sky-800 text-white px-5 py-3 text-sm font-semibold transition-colors whitespace-nowrap"
                      >
                        <span>Find Mandya Doctors</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openAuth('PATIENT', 'register')}
                        className="text-sm font-semibold text-slate-700 hover:text-sky-700 underline underline-offset-4 transition-colors whitespace-nowrap"
                      >
                        Register as Patient
                      </button>
                    </div>
                  </div>

                  <div className="lg:col-span-6">
                    <div className="h-full rounded-2xl border border-slate-200 bg-slate-50/70 p-6 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-xs font-semibold text-sky-800">
                            <Stethoscope className="w-4 h-4 text-sky-700" />
                            <span>Find Person & Doctor Details</span>
                          </div>
                          <span className="text-xs text-slate-500 tabular-nums">
                            {allDoctors.length} Doctors · {allHospitals.length} Facilities
                          </span>
                        </div>
                        <h2 className="mt-2 font-display text-lg font-bold text-slate-900">
                          Look up any verified Mandya specialist or clinic
                        </h2>
                        <div className="mt-3 relative">
                          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={heroPersonQuery}
                            onChange={(e) => setHeroPersonQuery(e.target.value)}
                            placeholder="Search by doctor name, DOC-ID, phone, or taluk..."
                            className="w-full rounded-lg border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
                          />
                        </div>

                        <div className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white overflow-hidden">
                          {allDoctors
                            .filter((d) => {
                              const q = heroPersonQuery.trim().toLowerCase();
                              if (!q) return true;
                              return (
                                d.fullName.toLowerCase().includes(q) ||
                                d.doctorCode.toLowerCase().includes(q) ||
                                d.specialization.toLowerCase().includes(q) ||
                                d.taluk.toLowerCase().includes(q) ||
                                d.clinicName.toLowerCase().includes(q) ||
                                (d.phone || '').toLowerCase().includes(q)
                              );
                            })
                            .slice(0, 3)
                            .map((doc) => (
                              <div
                                key={doc.id}
                                className="p-3.5 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <DoctorAvatar name={doc.fullName} avatarUrl={doc.avatarUrl} size="sm" />
                                  <div className="min-w-0">
                                    <div className="text-sm font-semibold text-slate-900 truncate">
                                      {doc.fullName}
                                    </div>
                                    <div className="text-xs text-slate-600 truncate">
                                      {doc.specialization} · {doc.taluk} Taluk ·{' '}
                                      <span className="font-mono text-slate-500">{doc.doctorCode}</span>
                                    </div>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => setDetailDoctor(doc)}
                                  className="rounded-lg border border-slate-200 bg-white hover:bg-sky-50 hover:border-sky-300 text-sky-800 px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0"
                                >
                                  View Details
                                </button>
                              </div>
                            ))}
                          {allDoctors.filter((d) => {
                            const q = heroPersonQuery.trim().toLowerCase();
                            if (!q) return true;
                            return (
                              d.fullName.toLowerCase().includes(q) ||
                              d.doctorCode.toLowerCase().includes(q) ||
                              d.specialization.toLowerCase().includes(q) ||
                              d.taluk.toLowerCase().includes(q) ||
                              d.clinicName.toLowerCase().includes(q) ||
                              (d.phone || '').toLowerCase().includes(q)
                            );
                          }).length === 0 && (
                            <div className="p-4 text-xs text-slate-500 text-center">
                              No matching doctor found. Try another name, taluk, or specialty.
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-slate-200 flex items-center justify-between text-xs text-slate-600">
                        <span>No unverified photos — verified initials & clinic IDs only</span>
                        <button
                          type="button"
                          onClick={() => {
                            setSearchQuery(heroPersonQuery);
                            scrollToSection('specialists');
                          }}
                          className="font-semibold text-sky-700 hover:underline underline-offset-4 whitespace-nowrap"
                        >
                          View All Results →
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Full-Width 4-Column District Summary Strip */}
                <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
                  <div>
                    <div className="font-display text-2xl font-bold tabular-nums text-slate-900">
                      {allHospitals.length} Hospitals & Clinics
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Govt hospitals, MIMS, AIMS & taluk specialty clinics
                    </p>
                  </div>
                  <div>
                    <div className="font-display text-2xl font-bold tabular-nums text-slate-900">
                      {allDoctors.length} Verified Doctors
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Serving all 7 Mandya District taluks
                    </p>
                  </div>
                  <div>
                    <div className="font-display text-2xl font-bold tabular-nums text-slate-900">
                      ₹20 – ₹800 Fees
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Transparent Govt OPD & specialist fees in INR
                    </p>
                  </div>
                  <div>
                    <div className="font-display text-2xl font-bold tabular-nums text-slate-900">
                      Zero Double Booking
                    </div>
                    <p className="mt-1 text-xs text-slate-600">
                      Live slot locking and instant cancellation release
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Doctor Directory Section */}
            <section id="specialists" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
              <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                    Mandya District Specialists
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Filter by Mandya District taluk, medical department, or clinic name to reserve a time slot.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
                  <div className="relative w-full sm:w-72">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Find doctor by name, ID, phone, clinic..."
                      className="w-full rounded-lg border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
                    />
                  </div>
                  <select
                    aria-label="Filter by specialization"
                    value={selectedSpec}
                    onChange={(e) => setSelectedSpec(e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:border-sky-600 focus:outline-none"
                  >
                    {specializations.map((spec) => (
                      <option key={spec} value={spec}>
                        {spec === 'All' ? 'All Specializations' : spec}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 7 Taluk Interactive Segmented Filter */}
              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit max-w-full mb-8">
                {(['All', ...MANDYA_TALUKS] as const).map((taluk) => (
                  <button
                    key={taluk}
                    type="button"
                    onClick={() => setSelectedTaluk(taluk)}
                    className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                      selectedTaluk === taluk
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {taluk === 'All' ? 'All 7 Taluks' : taluk}
                  </button>
                ))}
              </div>

              {/* Doctor Profile Cards */}
              {loadingDoctors ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[1, 2, 3].map((n) => (
                    <div
                      key={n}
                      className="h-72 rounded-2xl border border-slate-200 bg-white p-6 animate-pulse"
                    />
                  ))}
                </div>
              ) : doctors.length === 0 ? (
                <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
                  <p className="font-display text-lg font-semibold text-slate-900">
                    No specialists found for this Mandya taluk filter
                  </p>
                  <p className="mt-1 text-sm text-slate-600">
                    Try clearing your search or switching back to All 7 Taluks.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSelectedSpec('All');
                      setSelectedTaluk('All');
                    }}
                    className="mt-4 rounded-lg bg-sky-700 hover:bg-sky-800 text-white px-4 py-2 text-sm font-semibold"
                  >
                    Show All Mandya Doctors
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {doctors.map((doc) => (
                    <article
                      key={doc.id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 transition-transform duration-150 hover:-translate-y-0.5"
                    >
                      <div>
                        <div className="flex items-start gap-4">
                          <DoctorAvatar name={doc.fullName} avatarUrl={doc.avatarUrl} size="md" />
                          <div className="min-w-0">
                            <h3 className="font-display text-lg font-bold text-slate-900 truncate">
                              {doc.fullName}
                            </h3>
                            <p className="mt-0.5 text-xs font-medium text-sky-800">
                              <span>{doc.specialization}</span>
                              <span className="mx-1.5 text-slate-400" aria-hidden="true">·</span>
                              <span className="tabular-nums text-slate-600">
                                {doc.experienceYears} yrs exp
                              </span>
                            </p>
                            <p className="mt-1 text-xs text-slate-500 truncate">
                              {doc.qualification}
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 pt-3 border-t border-slate-100 flex items-start gap-2 text-xs text-slate-600">
                          <MapPin className="w-3.5 h-3.5 text-teal-700 shrink-0 mt-0.5" />
                          <div className="min-w-0">
                            <span className="font-semibold text-slate-900">{doc.taluk} Taluk</span>
                            <span className="mx-1" aria-hidden="true">·</span>
                            <span>{doc.clinicName}</span>
                            <p className="text-slate-500 truncate mt-0.5">{doc.clinicAddress}</p>
                          </div>
                        </div>

                        <p className="mt-3 text-sm text-slate-600 leading-relaxed line-clamp-2">
                          {doc.bio}
                        </p>
                      </div>

                      <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between gap-2">
                        <div className="text-xs text-slate-600 tabular-nums">
                          <span className="font-display text-sm font-bold text-slate-900">
                            {formatINR(doc.consultationFee)}
                          </span>
                          <span className="mx-1.5" aria-hidden="true">·</span>
                          <span className={doc.openSlotsCount ? 'text-teal-700 font-medium' : 'text-slate-500'}>
                            {doc.openSlotsCount ?? 0} slots open
                          </span>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => setDetailDoctor(doc)}
                            className="rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 px-2.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
                          >
                            Details
                          </button>
                          <button
                            type="button"
                            onClick={() => setBookingDoctor(doc)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap"
                          >
                            <Calendar className="w-3.5 h-3.5" />
                            <span>Book Slot</span>
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>

            {/* Surrounding Hospitals & Clinics Directory */}
            <section id="hospitals-clinics" className="bg-white border-t border-slate-200">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
                <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-6">
                  <div>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                      Surrounding Hospitals & Clinics
                    </h2>
                    <p className="mt-1 text-sm text-slate-600">
                      Government Hospitals, Medical College Teaching Hospitals (MIMS & AIMS), Multispeciality Centres, and Specialty Clinics across Mandya’s 7 taluks.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
                    <div className="relative w-full sm:w-72">
                      <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={hospitalQuery}
                        onChange={(e) => setHospitalQuery(e.target.value)}
                        placeholder="Search hospital, landmark, or dept..."
                        className="w-full rounded-lg border border-slate-200 bg-white pl-10 pr-4 py-2.5 text-sm focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
                      />
                    </div>
                    <select
                      aria-label="Filter by facility type"
                      value={hospitalType}
                      onChange={(e) => setHospitalType(e.target.value)}
                      className="rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-800 focus:border-sky-600 focus:outline-none"
                    >
                      <option value="All">All Facility Types</option>
                      {FACILITY_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {type}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* 7-Taluk Hospital Filter */}
                <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-xl w-fit max-w-full mb-8">
                  {(['All', ...MANDYA_TALUKS] as const).map((taluk) => (
                    <button
                      key={taluk}
                      type="button"
                      onClick={() => setHospitalTaluk(taluk)}
                      className={`px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                        hospitalTaluk === taluk
                          ? 'bg-white text-slate-900 shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {taluk === 'All' ? 'All 7 Taluks' : taluk}
                    </button>
                  ))}
                </div>

                {loadingHospitals ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {[1, 2, 3].map((n) => (
                      <div
                        key={n}
                        className="h-64 rounded-2xl border border-slate-200 bg-slate-50 p-6 animate-pulse"
                      />
                    ))}
                  </div>
                ) : hospitals.length === 0 ? (
                  <div className="rounded-2xl border border-slate-200 bg-slate-50 p-12 text-center">
                    <p className="font-display text-lg font-semibold text-slate-900">
                      No hospitals or clinics match this filter
                    </p>
                    <p className="mt-1 text-sm text-slate-600">
                      Clear your search query or switch back to All 7 Taluks.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setHospitalQuery('');
                        setHospitalTaluk('All');
                        setHospitalType('All');
                      }}
                      className="mt-4 rounded-lg bg-sky-700 hover:bg-sky-800 text-white px-4 py-2 text-sm font-semibold"
                    >
                      Show All Mandya Facilities
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {hospitals.map((h) => (
                      <article
                        key={h.id}
                        className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 transition-transform duration-150 hover:-translate-y-0.5"
                      >
                        <div>
                          <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-xl bg-sky-50 border border-sky-100 flex items-center justify-center shrink-0">
                              <Building2 className="w-5 h-5 text-sky-700" />
                            </div>
                            <div className="min-w-0">
                              <h3 className="font-display text-base font-bold text-slate-900 leading-snug">
                                {h.name}
                              </h3>
                              <p className="mt-1 text-xs font-medium text-sky-800">
                                <span>{h.facilityType}</span>
                                <span className="mx-1.5 text-slate-400" aria-hidden="true">·</span>
                                <span className="text-slate-700">{h.taluk} Taluk</span>
                                {h.emergencyAvailable && (
                                  <>
                                    <span className="mx-1.5 text-slate-400" aria-hidden="true">·</span>
                                    <span className="text-teal-700 font-semibold">24×7 Emergency</span>
                                  </>
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="mt-4 pt-3 border-t border-slate-100 space-y-2 text-xs text-slate-600">
                            <div className="flex items-start gap-2">
                              <MapPin className="w-3.5 h-3.5 text-teal-700 shrink-0 mt-0.5" />
                              <div>
                                <p className="text-slate-800 font-medium">{h.address}</p>
                                <p className="text-slate-500 tabular-nums mt-0.5">
                                  {h.landmark} · PIN {h.pincode}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2 tabular-nums">
                              <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>{h.phone}</span>
                            </div>
                            <div className="flex items-center gap-2">
                              <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>{h.timings}</span>
                            </div>
                          </div>

                          <p className="mt-3 text-xs text-slate-600 leading-relaxed">
                            <span className="font-semibold text-slate-800">Departments:</span>{' '}
                            {h.departments}
                          </p>
                        </div>

                        <div className="mt-5 pt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                          <div className="text-xs text-slate-600 tabular-nums">
                            <span className="font-display text-sm font-bold text-slate-900">
                              {h.opdFee === 0 ? 'Free OPD' : formatINR(h.opdFee)}
                            </span>
                            <span className="ml-1 text-slate-500">OPD Reg</span>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleViewDoctorsForHospital(h)}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 hover:bg-sky-100 text-sky-800 px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                          >
                            <span>View Taluk Doctors</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* 7-Taluk Coverage Matrix Section */}
            <section id="taluk-coverage" className="bg-slate-50 border-t border-slate-200">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
                <div className="max-w-2xl mb-8">
                  <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                    Mandya District 7-Taluk Clinic Network
                  </h2>
                  <p className="mt-2 text-sm text-slate-600">
                    Select any taluk below to jump directly to verified doctors, surrounding hospitals, and open appointment slots in your area.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {talukStats.map((item) => (
                    <button
                      key={item.taluk}
                      type="button"
                      onClick={() => {
                        setSelectedTaluk(item.taluk);
                        setHospitalTaluk(item.taluk);
                        scrollToSection('specialists');
                      }}
                      className="text-left rounded-xl border border-slate-200 bg-white hover:bg-sky-50/50 hover:border-sky-300 p-4 transition-colors"
                    >
                      <div className="font-display text-base font-bold text-slate-900">
                        {item.taluk} Taluk
                      </div>
                      <div className="mt-1 text-xs text-slate-600 tabular-nums">
                        <span>{item.hospitalCount} Facilities</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span>{item.doctorCount} {item.doctorCount === 1 ? 'Doctor' : 'Doctors'}</span>
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="text-teal-700 font-medium">{item.openSlots} open slots</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-slate-500">
          <div className="flex flex-wrap items-center gap-4">
            <span className="font-display font-bold text-sm text-slate-900">MedVista</span>
            <span>Mandya District 7-Taluk Appointment Booking System · INR (₹)</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => openAuth('DOCTOR', 'login')}
              className="hover:text-slate-900 transition-colors"
            >
              Doctor Sign In
            </button>
            <button
              type="button"
              onClick={() => openAuth('ADMIN', 'login')}
              className="hover:text-slate-900 transition-colors"
            >
              Clinic Admin
            </button>
            <span>Mon–Sat · 08:30 AM – 07:30 PM IST</span>
          </div>
        </div>
      </footer>

      {detailDoctor && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto"
        >
          <div className="relative w-full max-w-lg rounded-2xl bg-white border border-slate-200 p-6 shadow-2xl my-auto">
            <button
              type="button"
              onClick={() => setDetailDoctor(null)}
              className="absolute right-4 top-4 p-2 rounded-lg text-slate-400 hover:text-slate-700"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-start gap-4 pr-8">
              <DoctorAvatar name={detailDoctor.fullName} avatarUrl={detailDoctor.avatarUrl} size="lg" />
              <div>
                <p className="font-mono text-xs font-semibold text-sky-800">
                  {detailDoctor.doctorCode}
                </p>
                <h2 className="mt-0.5 font-display text-xl font-bold text-slate-900">
                  {detailDoctor.fullName}
                </h2>
                <p className="mt-0.5 text-sm font-medium text-sky-800">
                  {detailDoctor.specialization} · {detailDoctor.experienceYears} years experience
                </p>
                <p className="mt-1 text-xs text-slate-600">{detailDoctor.qualification}</p>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-100 space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <Building2 className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
                <div>
                  <div className="font-semibold text-slate-900">
                    {detailDoctor.clinicName} ({detailDoctor.taluk} Taluk)
                  </div>
                  <div className="text-xs text-slate-600 mt-0.5">{detailDoctor.clinicAddress}</div>
                </div>
              </div>
              {detailDoctor.phone && (
                <div className="flex items-center gap-2.5 text-slate-700 tabular-nums">
                  <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                  <span>Clinic Contact: {detailDoctor.phone}</span>
                </div>
              )}
              <div className="flex items-center gap-2.5 text-slate-700 tabular-nums">
                <Award className="w-4 h-4 text-slate-400 shrink-0" />
                <span>Consultation Fee: {formatINR(detailDoctor.consultationFee)}</span>
              </div>
              <div className="flex items-start gap-2.5 text-slate-600">
                <UserRound className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                <p className="text-xs leading-relaxed">{detailDoctor.bio}</p>
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDetailDoctor(null)}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const chosen = detailDoctor;
                  setDetailDoctor(null);
                  setBookingDoctor(chosen);
                }}
                className="inline-flex items-center gap-2 rounded-lg bg-sky-700 hover:bg-sky-800 text-white px-4 py-2 text-sm font-semibold"
              >
                <Calendar className="w-4 h-4" />
                <span>Book Appointment</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <BookingModal
        doctor={bookingDoctor}
        user={user}
        token={token}
        onClose={() => setBookingDoctor(null)}
        onBooked={() => {
          fetchDoctors();
          fetchAllSummary();
          setPortalRefreshTick((n) => n + 1);
        }}
        onRequestAuth={(mode) => openAuth('PATIENT', mode)}
        onNotify={notify}
      />

      <AuthModal
        isOpen={authModalOpen}
        initialRole={authInitialRole}
        initialMode={authInitialMode}
        onClose={() => setAuthModalOpen(false)}
        onSuccess={handleAuthSuccess}
        onNotify={notify}
      />

      <ToastStack
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}
