import { useEffect, useState, type FormEvent } from 'react';
import { X, Loader2, ShieldCheck, UserRound, Stethoscope } from 'lucide-react';
import { api } from '../api';
import { MANDYA_TALUKS, type AuthUser, type MandyaTaluk, type UserRole } from '../types';

const SPECIALIZATIONS = [
  'Cardiology',
  'General Medicine',
  'Obstetrics & Gynecology',
  'Dermatology',
  'Pediatrics',
  'Neurology',
  'Orthopedics',
  'ENT & Head-Neck',
];

export function AuthModal({
  isOpen,
  initialRole = 'PATIENT',
  initialMode = 'login',
  onClose,
  onSuccess,
  onNotify,
}: {
  isOpen: boolean;
  initialRole?: UserRole;
  initialMode?: 'login' | 'register';
  onClose: () => void;
  onSuccess: (token: string, user: AuthUser) => void;
  onNotify: (type: 'success' | 'error', text: string) => void;
}) {
  const [roleTab, setRoleTab] = useState<UserRole>(initialRole);
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [adminStatus, setAdminStatus] = useState<{
    configuredViaEnv: boolean;
    claimed: boolean;
    adminEmailHint: string | null;
  } | null>(null);

  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Patient registration
  const [pName, setPName] = useState('');
  const [pAge, setPAge] = useState('28');
  const [pGender, setPGender] = useState('Female');
  const [pEmail, setPEmail] = useState('');
  const [pPhone, setPPhone] = useState('');
  const [pPassword, setPPassword] = useState('');

  // Doctor registration (Mandya 7 Taluks + INR)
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

  const [adminClaimEmail, setAdminClaimEmail] = useState('admin@medvista-mandya.in');
  const [adminClaimPassword, setAdminClaimPassword] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setRoleTab(initialRole);
    setMode(initialMode);
    setError(null);
    api
      .getAdminStatus()
      .then((status) => {
        setAdminStatus(status);
        if (status.adminEmailHint && initialRole === 'ADMIN') {
          setLoginEmail(status.adminEmailHint);
        }
      })
      .catch(() => {});
  }, [isOpen, initialRole, initialMode]);

  if (!isOpen) return null;

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.login(loginEmail, loginPassword);
      onNotify('success', `Signed in as ${res.user.fullName || res.user.email}`);
      onSuccess(res.token, res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleAdminClaim(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.claimAdmin(adminClaimEmail, adminClaimPassword);
      onNotify('success', 'Mandya District Admin account initialized.');
      onSuccess(res.token, res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin setup failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handlePatientRegister(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.registerPatient({
        fullName: pName,
        age: Number(pAge),
        gender: pGender,
        email: pEmail,
        phone: pPhone,
        password: pPassword,
      });
      onNotify('success', `Welcome ${res.user.fullName}. Patient ID ${res.user.patientCode} created.`);
      onSuccess(res.token, res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Patient registration failed.');
    } finally {
      setLoading(false);
    }
  }

  async function handleDoctorRegister(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await api.registerDoctor({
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
      });
      onNotify('success', `Doctor profile ${res.user.doctorCode} registered in ${dTaluk} Taluk.`);
      onSuccess(res.token, res.user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Doctor registration failed.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Account Access"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-xs p-4 overflow-y-auto"
    >
      <div className="relative w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 sm:p-8 my-auto">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close dialog"
          className="absolute right-5 top-5 p-2 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-6">
          <h2 className="text-2xl font-display font-bold tracking-tight text-slate-900">
            {roleTab === 'ADMIN' && adminStatus && !adminStatus.claimed
              ? 'Initialize Mandya Clinic Admin'
              : mode === 'register' && roleTab !== 'ADMIN'
                ? `Register ${roleTab === 'DOCTOR' ? 'Mandya Specialist' : 'Patient'} Account`
                : 'Sign In to MedVista Mandya'}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Mandya District 7-Taluk Healthcare Network · Consultation & Schedule Portal
          </p>
        </div>

        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl mb-5">
          {(
            [
              { key: 'PATIENT', label: 'Patient', icon: UserRound },
              { key: 'DOCTOR', label: 'Doctor', icon: Stethoscope },
              { key: 'ADMIN', label: 'Admin', icon: ShieldCheck },
            ] as const
          ).map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setRoleTab(key);
                setError(null);
                if (key === 'ADMIN') {
                  setMode('login');
                  if (adminStatus?.adminEmailHint) {
                    setLoginEmail(adminStatus.adminEmailHint);
                  }
                }
              }}
              className={`flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                roleTab === key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{label}</span>
            </button>
          ))}
        </div>

        {roleTab !== 'ADMIN' && (
          <div className="flex items-center gap-4 border-b border-slate-200 mb-5 text-sm font-medium">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`pb-2.5 border-b-2 transition-colors whitespace-nowrap ${
                mode === 'login'
                  ? 'border-sky-700 text-sky-700'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError(null);
              }}
              className={`pb-2.5 border-b-2 transition-colors whitespace-nowrap ${
                mode === 'register'
                  ? 'border-sky-700 text-sky-700'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              Register New {roleTab === 'DOCTOR' ? 'Doctor' : 'Patient'}
            </button>
          </div>
        )}

        {error && (
          <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
            {error}
          </div>
        )}

        {roleTab === 'ADMIN' && adminStatus && !adminStatus.claimed ? (
          <form onSubmit={handleAdminClaim} className="space-y-4">
            <p className="text-xs text-slate-600 bg-sky-50 border border-sky-200 rounded-xl p-3">
              No clinic administrator password is configured yet. Set the initial administrator email and password below to secure the Mandya District Admin Console.
            </p>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Admin Email</label>
              <input
                type="email"
                required
                value={adminClaimEmail}
                onChange={(e) => setAdminClaimEmail(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">
                Create Admin Password (min 6 chars)
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={adminClaimPassword}
                onChange={(e) => setAdminClaimPassword(e.target.value)}
                placeholder="Choose a secure password"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-sky-700 hover:bg-sky-800 text-white py-2.5 px-4 text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Claim Mandya Admin Account</span>
            </button>
          </form>
        ) : mode === 'login' || roleTab === 'ADMIN' ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="name@example.in"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-sm focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-sky-700 hover:bg-sky-800 text-white py-2.5 px-4 text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Sign In</span>
            </button>
          </form>
        ) : roleTab === 'PATIENT' ? (
          <form onSubmit={handlePatientRegister} className="space-y-3.5">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                placeholder="e.g. Rakshith Gowda"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Age</label>
                <input
                  type="number"
                  required
                  min={0}
                  max={130}
                  value={pAge}
                  onChange={(e) => setPAge(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm tabular-nums focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Gender</label>
                <select
                  value={pGender}
                  onChange={(e) => setPGender(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Non-Binary">Non-Binary</option>
                  <option value="Prefer Not to Say">Prefer Not to Say</option>
                </select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={pEmail}
                  onChange={(e) => setPEmail(e.target.value)}
                  placeholder="patient@example.in"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Mobile Number</label>
                <input
                  type="tel"
                  required
                  value={pPhone}
                  onChange={(e) => setPPhone(e.target.value)}
                  placeholder="+91 98450 12345"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Password (min 6 chars)</label>
              <input
                type="password"
                required
                minLength={6}
                value={pPassword}
                onChange={(e) => setPPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-sky-600 focus:outline-none focus:ring-2 focus:ring-sky-600/20"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-sky-700 hover:bg-sky-800 text-white py-2.5 px-4 text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Register Patient Account</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleDoctorRegister} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Doctor Name</label>
                <input
                  type="text"
                  required
                  value={dName}
                  onChange={(e) => setDName(e.target.value)}
                  placeholder="Dr. Vinay Kumar"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-sky-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Specialization</label>
                <select
                  value={dSpec}
                  onChange={(e) => setDSpec(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-sky-600 focus:outline-none"
                >
                  {SPECIALIZATIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Mandya District Taluk
                </label>
                <select
                  value={dTaluk}
                  onChange={(e) => setDTaluk(e.target.value as MandyaTaluk)}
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
                  value={dClinicName}
                  onChange={(e) => setDClinicName(e.target.value)}
                  placeholder="e.g. Cauvery Care Clinic"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-sky-600 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Clinic Address in Mandya District</label>
              <input
                type="text"
                required
                value={dClinicAddress}
                onChange={(e) => setDClinicAddress(e.target.value)}
                placeholder="Street, Landmark, Taluk - PIN"
                className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-sky-600 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={dEmail}
                  onChange={(e) => setDEmail(e.target.value)}
                  placeholder="doctor@medvista-mandya.in"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-sky-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Phone</label>
                <input
                  type="tel"
                  required
                  value={dPhone}
                  onChange={(e) => setDPhone(e.target.value)}
                  placeholder="+91 8232 224100"
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2 text-sm focus:border-sky-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Years Exp.</label>
                <input
                  type="number"
                  required
                  min={0}
                  max={70}
                  value={dExp}
                  onChange={(e) => setDExp(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-sky-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Fee (₹ INR)</label>
                <input
                  type="number"
                  required
                  min={0}
                  value={dFee}
                  onChange={(e) => setDFee(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-sky-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Qualification</label>
                <input
                  type="text"
                  value={dQual}
                  onChange={(e) => setDQual(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
                />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Clinical Bio</label>
              <input
                type="text"
                value={dBio}
                onChange={(e) => setDBio(e.target.value)}
                placeholder="Areas of focus and patient care"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Password (min 6 chars)</label>
              <input
                type="password"
                required
                minLength={6}
                value={dPassword}
                onChange={(e) => setDPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-600 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 rounded-lg bg-sky-700 hover:bg-sky-800 text-white py-2.5 px-4 text-sm font-semibold transition-colors disabled:opacity-60"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Register Mandya Specialist</span>
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
