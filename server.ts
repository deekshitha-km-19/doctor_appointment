import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import crypto from 'node:crypto';
import { createServer as createViteServer } from 'vite';
import {
  db,
  FACILITY_TYPES,
  formatIsoDate,
  initializeDatabase,
  isValidFacilityType,
  isValidMandyaTaluk,
  logActivity,
  MANDYA_TALUKS,
} from './server/db.ts';
import {
  hashPassword,
  verifyPassword,
  signToken,
  requireAuth,
  type AuthenticatedRequest,
} from './server/auth.ts';

initializeDatabase();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '1mb' }));

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidIsoDate(dateStr: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateStr);
}

function generateCode(prefix: string): string {
  return `${prefix}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

// ---------- AUTHENTICATION ROUTES ----------

app.get('/api/auth/admin/status', (_req, res) => {
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  const adminRow = db.prepare(`SELECT id, email FROM users WHERE role = 'ADMIN' LIMIT 1`).get() as
    | { id: number; email: string }
    | undefined;

  res.json({
    configuredViaEnv: envPasscode.length > 0,
    claimed: envPasscode.length > 0 || Boolean(adminRow),
    adminEmailHint: envPasscode.length > 0
      ? (process.env.ADMIN_EMAIL || 'admin@medvista-mandya.in')
      : adminRow?.email || null,
  });
});

app.post('/api/auth/admin/claim', (req, res) => {
  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  if (envPasscode.length > 0) {
    res.status(409).json({ error: 'Admin account is already configured via environment secrets.' });
    return;
  }

  const existingAdmin = db.prepare(`SELECT id FROM users WHERE role = 'ADMIN' LIMIT 1`).get();
  if (existingAdmin) {
    res.status(409).json({ error: 'Clinic Admin account has already been claimed. Please sign in.' });
    return;
  }

  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid admin email address.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Admin password must be at least 6 characters.' });
    return;
  }

  const existingEmail = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
  if (existingEmail) {
    res.status(409).json({ error: 'This email is already registered under another account.' });
    return;
  }

  const hash = hashPassword(password);
  const result = db.prepare(`INSERT INTO users (email, password_hash, role) VALUES (?, ?, 'ADMIN')`).run(email, hash);
  const userId = Number(result.lastInsertRowid);
  logActivity(userId, 'ADMIN', 'ADMIN_CLAIMED', `Mandya District Admin account initialized for ${email}`);

  const token = signToken(userId, email, 'ADMIN');
  res.status(201).json({
    token,
    user: { id: userId, email, role: 'ADMIN', fullName: 'Mandya District Administrator' },
  });
});

app.post('/api/auth/login', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
  const envAdminEmail = (process.env.ADMIN_EMAIL || 'admin@medvista-mandya.in').trim().toLowerCase();
  if (envPasscode.length > 0 && email === envAdminEmail) {
    const bufA = Buffer.from(password);
    const bufB = Buffer.from(envPasscode);
    if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
      res.status(401).json({ error: 'Invalid credentials.' });
      return;
    }

    let adminUser = db.prepare(`SELECT id, email FROM users WHERE email = ? AND role = 'ADMIN'`).get(email) as
      | { id: number; email: string }
      | undefined;
    if (!adminUser) {
      const insert = db.prepare(`INSERT INTO users (email, password_hash, role) VALUES (?, ?, 'ADMIN')`).run(
        email,
        hashPassword(envPasscode)
      );
      adminUser = { id: Number(insert.lastInsertRowid), email };
    }
    const token = signToken(adminUser.id, email, 'ADMIN');
    res.json({
      token,
      user: { id: adminUser.id, email, role: 'ADMIN', fullName: 'Mandya District Administrator' },
    });
    return;
  }

  const user = db.prepare(`SELECT id, email, password_hash, role, is_active FROM users WHERE email = ?`).get(email) as
    | { id: number; email: string; password_hash: string; role: 'ADMIN' | 'DOCTOR' | 'PATIENT'; is_active: number }
    | undefined;

  if (!user || !verifyPassword(password, user.password_hash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }
  if (!user.is_active) {
    res.status(403).json({ error: 'This account is inactive.' });
    return;
  }

  let profile: Record<string, unknown> = { id: user.id, email: user.email, role: user.role };
  if (user.role === 'PATIENT') {
    const p = db.prepare(`SELECT id, patient_code, full_name, age, gender, phone FROM patients WHERE user_id = ?`).get(user.id) as
      | Record<string, unknown>
      | undefined;
    if (p) profile = { ...profile, patientId: p.id, patientCode: p.patient_code, fullName: p.full_name, age: p.age, gender: p.gender, phone: p.phone };
  } else if (user.role === 'DOCTOR') {
    const d = db.prepare(`
      SELECT id, doctor_code, full_name, specialization, taluk, clinic_name, clinic_address,
             experience_years, phone, consultation_fee, qualification, bio, avatar_url
      FROM doctors WHERE user_id = ?
    `).get(user.id) as Record<string, unknown> | undefined;
    if (d) {
      profile = {
        ...profile,
        doctorId: d.id,
        doctorCode: d.doctor_code,
        fullName: d.full_name,
        specialization: d.specialization,
        taluk: d.taluk,
        clinicName: d.clinic_name,
        clinicAddress: d.clinic_address,
        experienceYears: d.experience_years,
        phone: d.phone,
        consultationFee: d.consultation_fee,
        qualification: d.qualification,
        bio: d.bio,
        avatarUrl: d.avatar_url,
      };
    }
  } else {
    profile = { ...profile, fullName: 'Mandya District Administrator' };
  }

  const token = signToken(user.id, user.email, user.role);
  res.json({ token, user: profile });
});

app.get('/api/auth/me', requireAuth(), (req: AuthenticatedRequest, res) => {
  const { userId, email, role } = req.auth!;
  let profile: Record<string, unknown> = { id: userId, email, role };
  if (role === 'PATIENT') {
    const p = db.prepare(`SELECT id, patient_code, full_name, age, gender, phone FROM patients WHERE user_id = ?`).get(userId) as
      | Record<string, unknown>
      | undefined;
    if (p) profile = { ...profile, patientId: p.id, patientCode: p.patient_code, fullName: p.full_name, age: p.age, gender: p.gender, phone: p.phone };
  } else if (role === 'DOCTOR') {
    const d = db.prepare(`
      SELECT id, doctor_code, full_name, specialization, taluk, clinic_name, clinic_address,
             experience_years, phone, consultation_fee, qualification, bio, avatar_url
      FROM doctors WHERE user_id = ?
    `).get(userId) as Record<string, unknown> | undefined;
    if (d) {
      profile = {
        ...profile,
        doctorId: d.id,
        doctorCode: d.doctor_code,
        fullName: d.full_name,
        specialization: d.specialization,
        taluk: d.taluk,
        clinicName: d.clinic_name,
        clinicAddress: d.clinic_address,
        experienceYears: d.experience_years,
        phone: d.phone,
        consultationFee: d.consultation_fee,
        qualification: d.qualification,
        bio: d.bio,
        avatarUrl: d.avatar_url,
      };
    }
  } else {
    profile = { ...profile, fullName: 'Mandya District Administrator' };
  }
  res.json({ user: profile });
});

app.post('/api/auth/register/patient', (req, res) => {
  const fullName = String(req.body?.fullName || '').trim();
  const age = Number(req.body?.age);
  const gender = String(req.body?.gender || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const phone = String(req.body?.phone || '').trim();
  const password = String(req.body?.password || '');

  if (fullName.length < 2) {
    res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    return;
  }
  if (!Number.isInteger(age) || age < 0 || age > 130) {
    res.status(400).json({ error: 'Age must be a valid whole number between 0 and 130.' });
    return;
  }
  if (!['Male', 'Female', 'Non-Binary', 'Prefer Not to Say'].includes(gender)) {
    res.status(400).json({ error: 'Please select a valid gender option.' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (phone.length < 7) {
    res.status(400).json({ error: 'Please provide a valid Indian phone number.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }

  const dupUser = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
  const dupPatient = db.prepare(`SELECT id FROM patients WHERE email = ?`).get(email);
  if (dupUser || dupPatient) {
    res.status(409).json({ error: 'DuplicateRegistrationException: An account with this email already exists.' });
    return;
  }

  const patientCode = generateCode('PAT');
  const passwordHash = hashPassword(password);

  db.exec('BEGIN IMMEDIATE');
  try {
    const userRes = db.prepare(`INSERT INTO users (email, password_hash, role) VALUES (?, ?, 'PATIENT')`).run(email, passwordHash);
    const userId = Number(userRes.lastInsertRowid);

    const patRes = db.prepare(`
      INSERT INTO patients (patient_code, user_id, full_name, age, gender, email, phone)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(patientCode, userId, fullName, age, gender, email, phone);
    const patientId = Number(patRes.lastInsertRowid);

    logActivity(userId, 'PATIENT', 'PATIENT_REGISTERED', `Registered patient ${fullName} (${patientCode})`);
    db.exec('COMMIT');

    const token = signToken(userId, email, 'PATIENT');
    res.status(201).json({
      token,
      user: { id: userId, patientId, patientCode, email, role: 'PATIENT', fullName, age, gender, phone },
    });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Registration failed.' });
  }
});

app.post('/api/auth/register/doctor', (req, res) => {
  const fullName = String(req.body?.fullName || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const phone = String(req.body?.phone || '').trim();
  const specialization = String(req.body?.specialization || '').trim();
  const taluk = String(req.body?.taluk || '').trim();
  const clinicName = String(req.body?.clinicName || '').trim();
  const clinicAddress = String(req.body?.clinicAddress || '').trim();
  const experienceYears = Number(req.body?.experienceYears);
  const consultationFee = Number(req.body?.consultationFee || 500);
  const qualification = String(req.body?.qualification || 'MBBS, MD').trim();
  const bio = String(req.body?.bio || '').trim();
  const password = String(req.body?.password || '');

  if (fullName.length < 2 || !specialization || phone.length < 7) {
    res.status(400).json({ error: 'Doctor name, specialization, and valid phone are required.' });
    return;
  }
  if (!isValidMandyaTaluk(taluk)) {
    res.status(400).json({ error: `Taluk must be one of Mandya District's 7 taluks: ${MANDYA_TALUKS.join(', ')}.` });
    return;
  }
  if (clinicName.length < 2 || clinicAddress.length < 4) {
    res.status(400).json({ error: 'Clinic name and Mandya taluk address are required.' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (!Number.isInteger(experienceYears) || experienceYears < 0 || experienceYears > 70) {
    res.status(400).json({ error: 'Experience years must be between 0 and 70.' });
    return;
  }
  if (Number.isNaN(consultationFee) || consultationFee < 0) {
    res.status(400).json({ error: 'Consultation fee in INR must be a positive number.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }

  const dupUser = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
  const dupDoc = db.prepare(`SELECT id FROM doctors WHERE email = ?`).get(email);
  if (dupUser || dupDoc) {
    res.status(409).json({ error: 'DuplicateRegistrationException: A doctor or user with this email already exists.' });
    return;
  }

  const doctorCode = generateCode('DOC');
  const passwordHash = hashPassword(password);
  const normalizedName = fullName.startsWith('Dr.') ? fullName : `Dr. ${fullName}`;

  db.exec('BEGIN IMMEDIATE');
  try {
    const userRes = db.prepare(`INSERT INTO users (email, password_hash, role) VALUES (?, ?, 'DOCTOR')`).run(email, passwordHash);
    const userId = Number(userRes.lastInsertRowid);

    const docRes = db.prepare(`
      INSERT INTO doctors (
        doctor_code, user_id, full_name, email, phone, specialization, taluk,
        clinic_name, clinic_address, experience_years, consultation_fee, qualification, bio
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      doctorCode, userId, normalizedName, email, phone, specialization, taluk,
      clinicName, clinicAddress, experienceYears, consultationFee, qualification, bio
    );
    const doctorId = Number(docRes.lastInsertRowid);

    const insertSlot = db.prepare(`
      INSERT INTO doctor_availability (doctor_id, available_date, slot_time, is_available)
      VALUES (?, ?, ?, 1)
    `);
    for (let offset = 1; offset <= 3; offset++) {
      const dateStr = formatIsoDate(offset);
      for (const slotTime of ['09:30 AM', '11:00 AM', '04:30 PM', '06:00 PM']) {
        insertSlot.run(doctorId, dateStr, slotTime);
      }
    }

    logActivity(userId, 'DOCTOR', 'DOCTOR_REGISTERED', `Registered ${normalizedName} (${specialization}, ${taluk} Taluk, Mandya)`);
    db.exec('COMMIT');

    const token = signToken(userId, email, 'DOCTOR');
    res.status(201).json({
      token,
      user: {
        id: userId,
        doctorId,
        doctorCode,
        email,
        role: 'DOCTOR',
        fullName: normalizedName,
        specialization,
        taluk,
        clinicName,
        clinicAddress,
        experienceYears,
        consultationFee,
        qualification,
        bio,
        phone,
      },
    });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Doctor registration failed.' });
  }
});

// ---------- PUBLIC DOCTOR DISCOVERY & SLOTS ----------

app.get('/api/doctors', (req, res) => {
  const query = String(req.query.query || '').trim().toLowerCase();
  const specialization = String(req.query.specialization || '').trim();
  const taluk = String(req.query.taluk || '').trim();

  const rows = db.prepare(`
    SELECT id, doctor_code, full_name, phone, specialization, taluk, clinic_name, clinic_address,
           experience_years, consultation_fee, qualification, bio, avatar_url,
           (SELECT COUNT(*) FROM doctor_availability da
            WHERE da.doctor_id = doctors.id AND da.available_date >= ? AND da.is_available = 1) AS open_slots_count
    FROM doctors
    ORDER BY id ASC
  `).all(formatIsoDate(0)) as Array<Record<string, unknown>>;

  const filtered = rows.filter((d) => {
    const matchesQuery =
      !query ||
      String(d.full_name).toLowerCase().includes(query) ||
      String(d.specialization).toLowerCase().includes(query) ||
      String(d.taluk).toLowerCase().includes(query) ||
      String(d.clinic_name).toLowerCase().includes(query) ||
      String(d.clinic_address).toLowerCase().includes(query) ||
      String(d.qualification).toLowerCase().includes(query) ||
      String(d.phone).toLowerCase().includes(query) ||
      String(d.doctor_code).toLowerCase().includes(query);
    const matchesSpec =
      !specialization ||
      specialization === 'All' ||
      String(d.specialization).toLowerCase() === specialization.toLowerCase();
    const matchesTaluk =
      !taluk ||
      taluk === 'All' ||
      String(d.taluk).toLowerCase() === taluk.toLowerCase();
    return matchesQuery && matchesSpec && matchesTaluk;
  });

  res.json({
    taluks: MANDYA_TALUKS,
    doctors: filtered.map((d) => ({
      id: d.id,
      doctorCode: d.doctor_code,
      fullName: d.full_name,
      phone: d.phone,
      specialization: d.specialization,
      taluk: d.taluk,
      clinicName: d.clinic_name,
      clinicAddress: d.clinic_address,
      experienceYears: d.experience_years,
      consultationFee: d.consultation_fee,
      qualification: d.qualification,
      bio: d.bio || '',
      avatarUrl: d.avatar_url || null,
      openSlotsCount: Number(d.open_slots_count || 0),
    })),
  });
});

// ---------- PUBLIC HOSPITALS & CLINICS DIRECTORY ----------

app.get('/api/hospitals', (req, res) => {
  const query = String(req.query.query || '').trim().toLowerCase();
  const taluk = String(req.query.taluk || '').trim();
  const facilityType = String(req.query.facilityType || '').trim();

  const rows = db.prepare(`
    SELECT id, facility_code, name, facility_type, taluk, address, landmark,
           pincode, phone, timings, emergency_available, departments, opd_fee
    FROM hospitals_clinics
    ORDER BY taluk ASC, id ASC
  `).all() as Array<Record<string, unknown>>;

  const filtered = rows.filter((h) => {
    const matchesQuery =
      !query ||
      String(h.name).toLowerCase().includes(query) ||
      String(h.landmark).toLowerCase().includes(query) ||
      String(h.address).toLowerCase().includes(query) ||
      String(h.departments).toLowerCase().includes(query) ||
      String(h.taluk).toLowerCase().includes(query) ||
      String(h.facility_code).toLowerCase().includes(query);
    const matchesTaluk =
      !taluk ||
      taluk === 'All' ||
      String(h.taluk).toLowerCase() === taluk.toLowerCase();
    const matchesType =
      !facilityType ||
      facilityType === 'All' ||
      String(h.facility_type).toLowerCase() === facilityType.toLowerCase();
    return matchesQuery && matchesTaluk && matchesType;
  });

  res.json({
    taluks: MANDYA_TALUKS,
    facilityTypes: FACILITY_TYPES,
    hospitals: filtered.map((h) => ({
      id: h.id,
      facilityCode: h.facility_code,
      name: h.name,
      facilityType: h.facility_type,
      taluk: h.taluk,
      address: h.address,
      landmark: h.landmark,
      pincode: h.pincode,
      phone: h.phone,
      timings: h.timings,
      emergencyAvailable: Boolean(h.emergency_available),
      departments: h.departments,
      opdFee: Number(h.opd_fee || 0),
    })),
  });
});

app.get('/api/doctors/:id/slots', (req, res) => {
  const doctorId = Number(req.params.id);
  const dateParam = String(req.query.date || '').trim();

  const doctor = db.prepare(`SELECT id FROM doctors WHERE id = ?`).get(doctorId);
  if (!doctor) {
    res.status(404).json({ error: 'DoctorNotFoundException: Doctor not found.' });
    return;
  }

  const today = formatIsoDate(0);
  if (dateParam) {
    if (!isValidIsoDate(dateParam)) {
      res.status(400).json({ error: 'Invalid date format. Expected YYYY-MM-DD.' });
      return;
    }
    const slots = db.prepare(`
      SELECT id, available_date, slot_time, is_available
      FROM doctor_availability
      WHERE doctor_id = ? AND available_date = ?
      ORDER BY slot_time ASC
    `).all(doctorId, dateParam) as Array<{ id: number; available_date: string; slot_time: string; is_available: number }>;

    res.json({
      isPastDate: dateParam < today,
      slots: slots.map((s) => ({
        id: s.id,
        availableDate: s.available_date,
        slotTime: s.slot_time,
        available: s.is_available === 1 && s.available_date >= today,
      })),
    });
    return;
  }

  const slots = db.prepare(`
    SELECT id, available_date, slot_time, is_available
    FROM doctor_availability
    WHERE doctor_id = ? AND available_date >= ?
    ORDER BY available_date ASC, slot_time ASC
  `).all(doctorId, today) as Array<{ id: number; available_date: string; slot_time: string; is_available: number }>;

  res.json({
    isPastDate: false,
    slots: slots.map((s) => ({
      id: s.id,
      availableDate: s.available_date,
      slotTime: s.slot_time,
      available: s.is_available === 1,
    })),
  });
});

// ---------- DOCTOR PORTAL & AVAILABILITY MANAGEMENT ----------

app.put('/api/doctors/:id', requireAuth(['DOCTOR', 'ADMIN']), (req: AuthenticatedRequest, res) => {
  const doctorId = Number(req.params.id);
  const doctor = db.prepare(`SELECT id, user_id, full_name FROM doctors WHERE id = ?`).get(doctorId) as
    | { id: number; user_id: number | null; full_name: string }
    | undefined;
  if (!doctor) {
    res.status(404).json({ error: 'DoctorNotFoundException: Doctor not found.' });
    return;
  }
  if (req.auth!.role === 'DOCTOR' && doctor.user_id !== req.auth!.userId) {
    res.status(403).json({ error: 'You can only update your own doctor profile.' });
    return;
  }

  const fullName = String(req.body?.fullName || '').trim();
  const phone = String(req.body?.phone || '').trim();
  const specialization = String(req.body?.specialization || '').trim();
  const taluk = String(req.body?.taluk || '').trim();
  const clinicName = String(req.body?.clinicName || '').trim();
  const clinicAddress = String(req.body?.clinicAddress || '').trim();
  const experienceYears = Number(req.body?.experienceYears);
  const consultationFee = Number(req.body?.consultationFee ?? 500);
  const qualification = String(req.body?.qualification || 'MBBS, MD').trim();
  const bio = String(req.body?.bio || '').trim();

  if (fullName.length < 2 || !specialization || phone.length < 7) {
    res.status(400).json({ error: 'Name, specialization, and valid phone number are required.' });
    return;
  }
  if (!isValidMandyaTaluk(taluk)) {
    res.status(400).json({ error: `Taluk must be one of Mandya District's 7 taluks: ${MANDYA_TALUKS.join(', ')}.` });
    return;
  }
  if (clinicName.length < 2 || clinicAddress.length < 4) {
    res.status(400).json({ error: 'Clinic name and Mandya taluk address are required.' });
    return;
  }
  if (!Number.isInteger(experienceYears) || experienceYears < 0 || experienceYears > 70) {
    res.status(400).json({ error: 'Experience years must be between 0 and 70.' });
    return;
  }

  db.prepare(`
    UPDATE doctors
    SET full_name = ?, phone = ?, specialization = ?, taluk = ?, clinic_name = ?, clinic_address = ?,
        experience_years = ?, consultation_fee = ?, qualification = ?, bio = ?
    WHERE id = ?
  `).run(fullName, phone, specialization, taluk, clinicName, clinicAddress, experienceYears, consultationFee, qualification, bio, doctorId);

  logActivity(req.auth!.userId, req.auth!.role, 'DOCTOR_UPDATED', `Updated profile for ${fullName} (${taluk} Taluk)`);
  res.json({ message: 'Doctor profile updated successfully.' });
});

app.post('/api/doctors/:id/slots', requireAuth(['DOCTOR', 'ADMIN']), (req: AuthenticatedRequest, res) => {
  const doctorId = Number(req.params.id);
  const doctor = db.prepare(`SELECT id, user_id, full_name FROM doctors WHERE id = ?`).get(doctorId) as
    | { id: number; user_id: number | null; full_name: string }
    | undefined;
  if (!doctor) {
    res.status(404).json({ error: 'DoctorNotFoundException: Doctor not found.' });
    return;
  }
  if (req.auth!.role === 'DOCTOR' && doctor.user_id !== req.auth!.userId) {
    res.status(403).json({ error: 'You can only manage your own availability slots.' });
    return;
  }

  const availableDate = String(req.body?.availableDate || '').trim();
  const slotTime = String(req.body?.slotTime || '').trim();
  const today = formatIsoDate(0);

  if (!isValidIsoDate(availableDate)) {
    res.status(400).json({ error: 'Please select a valid date (YYYY-MM-DD).' });
    return;
  }
  if (availableDate < today) {
    res.status(400).json({ error: 'SlotNotAvailableException: Cannot add availability on past dates.' });
    return;
  }
  if (!slotTime) {
    res.status(400).json({ error: 'Please provide a valid time slot.' });
    return;
  }

  const existing = db.prepare(`
    SELECT id FROM doctor_availability WHERE doctor_id = ? AND available_date = ? AND slot_time = ?
  `).get(doctorId, availableDate, slotTime);
  if (existing) {
    res.status(409).json({ error: `Slot ${slotTime} on ${availableDate} already exists.` });
    return;
  }

  const inserted = db.prepare(`
    INSERT INTO doctor_availability (doctor_id, available_date, slot_time, is_available)
    VALUES (?, ?, ?, 1)
  `).run(doctorId, availableDate, slotTime);

  logActivity(req.auth!.userId, req.auth!.role, 'SLOT_ADDED', `Added ${slotTime} on ${availableDate} for ${doctor.full_name}`);
  res.status(201).json({
    id: Number(inserted.lastInsertRowid),
    availableDate,
    slotTime,
    available: true,
  });
});

app.delete('/api/doctors/:id/slots/:slotId', requireAuth(['DOCTOR', 'ADMIN']), (req: AuthenticatedRequest, res) => {
  const doctorId = Number(req.params.id);
  const slotId = Number(req.params.slotId);
  const doctor = db.prepare(`SELECT id, user_id FROM doctors WHERE id = ?`).get(doctorId) as
    | { id: number; user_id: number | null }
    | undefined;
  if (!doctor) {
    res.status(404).json({ error: 'Doctor not found.' });
    return;
  }
  if (req.auth!.role === 'DOCTOR' && doctor.user_id !== req.auth!.userId) {
    res.status(403).json({ error: 'Access denied.' });
    return;
  }

  const slot = db.prepare(`SELECT id, is_available FROM doctor_availability WHERE id = ? AND doctor_id = ?`).get(slotId, doctorId) as
    | { id: number; is_available: number }
    | undefined;
  if (!slot) {
    res.status(404).json({ error: 'Slot not found.' });
    return;
  }
  if (slot.is_available === 0) {
    res.status(409).json({ error: 'Cannot delete a slot that currently has an active booking.' });
    return;
  }

  db.prepare(`DELETE FROM doctor_availability WHERE id = ?`).run(slotId);
  res.json({ message: 'Availability slot removed.' });
});

// ---------- APPOINTMENT BOOKING, SEARCH & CANCELLATION ----------

app.post('/api/appointments', requireAuth(['PATIENT']), (req: AuthenticatedRequest, res) => {
  const doctorId = Number(req.body?.doctorId);
  const availabilityId = Number(req.body?.availabilityId);
  const reason = String(req.body?.reason || '').trim();

  if (!doctorId || !availabilityId || reason.length < 3) {
    res.status(400).json({ error: 'Doctor, time slot, and reason for visit (min 3 characters) are required.' });
    return;
  }

  const patient = db.prepare(`SELECT id, full_name FROM patients WHERE user_id = ?`).get(req.auth!.userId) as
    | { id: number; full_name: string }
    | undefined;
  if (!patient) {
    res.status(404).json({ error: 'PatientNotFoundException: Patient profile not found.' });
    return;
  }

  const doctor = db.prepare(`
    SELECT id, full_name, specialization, taluk, clinic_name, consultation_fee
    FROM doctors WHERE id = ?
  `).get(doctorId) as
    | { id: number; full_name: string; specialization: string; taluk: string; clinic_name: string; consultation_fee: number }
    | undefined;
  if (!doctor) {
    res.status(404).json({ error: 'DoctorNotFoundException: Doctor not found.' });
    return;
  }

  const today = formatIsoDate(0);
  const appointmentCode = generateCode('APT');

  db.exec('BEGIN IMMEDIATE');
  try {
    const slot = db.prepare(`
      SELECT id, doctor_id, available_date, slot_time, is_available
      FROM doctor_availability
      WHERE id = ?
    `).get(availabilityId) as
      | { id: number; doctor_id: number; available_date: string; slot_time: string; is_available: number }
      | undefined;

    if (!slot || slot.doctor_id !== doctorId) {
      db.exec('ROLLBACK');
      res.status(409).json({ error: 'SlotNotAvailableException: Selected slot does not match this doctor.' });
      return;
    }
    if (slot.available_date < today) {
      db.exec('ROLLBACK');
      res.status(400).json({ error: 'SlotNotAvailableException: Cannot book appointments on past dates.' });
      return;
    }
    if (slot.is_available !== 1) {
      db.exec('ROLLBACK');
      res.status(409).json({ error: 'SlotNotAvailableException: This time slot is already booked.' });
      return;
    }

    const activeBooking = db.prepare(`
      SELECT id FROM appointments
      WHERE doctor_id = ? AND appointment_date = ? AND slot_time = ? AND status != 'CANCELLED'
    `).get(doctorId, slot.available_date, slot.slot_time);
    if (activeBooking) {
      db.exec('ROLLBACK');
      res.status(409).json({ error: 'SlotNotAvailableException: Double booking prevented for this slot.' });
      return;
    }

    db.prepare(`UPDATE doctor_availability SET is_available = 0 WHERE id = ?`).run(slot.id);
    const inserted = db.prepare(`
      INSERT INTO appointments (appointment_code, doctor_id, patient_id, availability_id, appointment_date, slot_time, reason, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'CONFIRMED')
    `).run(appointmentCode, doctorId, patient.id, slot.id, slot.available_date, slot.slot_time, reason);

    logActivity(
      req.auth!.userId,
      'PATIENT',
      'APPOINTMENT_BOOKED',
      `Booked ${appointmentCode} with ${doctor.full_name} (${doctor.taluk} Taluk) on ${slot.available_date} at ${slot.slot_time}`
    );
    db.exec('COMMIT');

    res.status(201).json({
      appointment: {
        id: Number(inserted.lastInsertRowid),
        appointmentCode,
        doctorId: doctor.id,
        doctorName: doctor.full_name,
        specialization: doctor.specialization,
        taluk: doctor.taluk,
        clinicName: doctor.clinic_name,
        consultationFee: doctor.consultation_fee,
        patientId: patient.id,
        patientName: patient.full_name,
        appointmentDate: slot.available_date,
        slotTime: slot.slot_time,
        reason,
        status: 'CONFIRMED',
      },
    });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to book appointment.' });
  }
});

app.get('/api/appointments/search', requireAuth(), (req: AuthenticatedRequest, res) => {
  const appointmentCode = String(req.query.appointmentCode || '').trim().toLowerCase();
  const doctorName = String(req.query.doctorName || '').trim().toLowerCase();
  const patientName = String(req.query.patientName || '').trim().toLowerCase();
  const date = String(req.query.date || '').trim();
  const status = String(req.query.status || '').trim().toUpperCase();

  let baseSql = `
    SELECT a.id, a.appointment_code, a.doctor_id, a.patient_id, a.availability_id,
           a.appointment_date, a.slot_time, a.reason, a.status, a.clinical_notes, a.created_at,
           d.full_name AS doctor_name, d.specialization, d.doctor_code, d.taluk, d.clinic_name, d.consultation_fee,
           p.full_name AS patient_name, p.patient_code, p.age AS patient_age, p.gender AS patient_gender
    FROM appointments a
    JOIN doctors d ON d.id = a.doctor_id
    JOIN patients p ON p.id = a.patient_id
  `;
  const params: Array<string | number> = [];

  if (req.auth!.role === 'PATIENT') {
    baseSql += ` WHERE p.user_id = ?`;
    params.push(req.auth!.userId);
  } else if (req.auth!.role === 'DOCTOR') {
    baseSql += ` WHERE d.user_id = ?`;
    params.push(req.auth!.userId);
  }

  baseSql += ` ORDER BY a.appointment_date DESC, a.slot_time ASC`;

  const rows = db.prepare(baseSql).all(...params) as Array<Record<string, unknown>>;

  const filtered = rows.filter((r) => {
    const matchCode = !appointmentCode || String(r.appointment_code).toLowerCase().includes(appointmentCode);
    const matchDoc = !doctorName || String(r.doctor_name).toLowerCase().includes(doctorName);
    const matchPat = !patientName || String(r.patient_name).toLowerCase().includes(patientName);
    const matchDate = !date || String(r.appointment_date) === date;
    const matchStatus = !status || status === 'ALL' || String(r.status).toUpperCase() === status;
    return matchCode && matchDoc && matchPat && matchDate && matchStatus;
  });

  res.json({
    appointments: filtered.map((r) => ({
      id: r.id,
      appointmentCode: r.appointment_code,
      doctorId: r.doctor_id,
      doctorCode: r.doctor_code,
      doctorName: r.doctor_name,
      specialization: r.specialization,
      taluk: r.taluk,
      clinicName: r.clinic_name,
      consultationFee: r.consultation_fee,
      patientId: r.patient_id,
      patientCode: r.patient_code,
      patientName: r.patient_name,
      patientAge: r.patient_age,
      patientGender: r.patient_gender,
      appointmentDate: r.appointment_date,
      slotTime: r.slot_time,
      reason: r.reason,
      status: r.status,
      clinicalNotes: r.clinical_notes || '',
      createdAt: r.created_at,
    })),
  });
});

app.post('/api/appointments/:code/cancel', requireAuth(), (req: AuthenticatedRequest, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const appt = db.prepare(`
    SELECT a.id, a.appointment_code, a.availability_id, a.appointment_date, a.slot_time, a.status,
           d.user_id AS doctor_user_id, p.user_id AS patient_user_id
    FROM appointments a
    JOIN doctors d ON d.id = a.doctor_id
    JOIN patients p ON p.id = a.patient_id
    WHERE a.appointment_code = ?
  `).get(code) as
    | {
        id: number;
        appointment_code: string;
        availability_id: number;
        appointment_date: string;
        slot_time: string;
        status: string;
        doctor_user_id: number | null;
        patient_user_id: number | null;
      }
    | undefined;

  if (!appt) {
    res.status(404).json({ error: `AppointmentNotFoundException: Appointment ${code} not found.` });
    return;
  }

  if (req.auth!.role === 'PATIENT' && appt.patient_user_id !== req.auth!.userId) {
    res.status(403).json({ error: 'You can only cancel your own appointments.' });
    return;
  }
  if (req.auth!.role === 'DOCTOR' && appt.doctor_user_id !== req.auth!.userId) {
    res.status(403).json({ error: 'You can only manage appointments on your own schedule.' });
    return;
  }
  if (appt.status === 'CANCELLED') {
    res.status(409).json({ error: 'This appointment is already cancelled.' });
    return;
  }

  const today = formatIsoDate(0);
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`UPDATE appointments SET status = 'CANCELLED', updated_at = datetime('now') WHERE id = ?`).run(appt.id);
    if (appt.appointment_date >= today) {
      db.prepare(`UPDATE doctor_availability SET is_available = 1 WHERE id = ?`).run(appt.availability_id);
    }
    logActivity(
      req.auth!.userId,
      req.auth!.role,
      'APPOINTMENT_CANCELLED',
      `Cancelled ${appt.appointment_code} (${appt.appointment_date} at ${appt.slot_time})`
    );
    db.exec('COMMIT');
    res.json({ message: 'Appointment cancelled and time slot released.', appointmentCode: appt.appointment_code });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Cancellation failed.' });
  }
});

app.patch('/api/appointments/:code/status', requireAuth(['DOCTOR', 'ADMIN']), (req: AuthenticatedRequest, res) => {
  const code = String(req.params.code || '').trim().toUpperCase();
  const status = String(req.body?.status || '').trim().toUpperCase();
  const clinicalNotes = String(req.body?.clinicalNotes || '').trim();

  if (!['CONFIRMED', 'COMPLETED', 'CANCELLED'].includes(status)) {
    res.status(400).json({ error: 'Invalid status. Allowed: CONFIRMED, COMPLETED, CANCELLED.' });
    return;
  }

  const appt = db.prepare(`
    SELECT a.id, a.appointment_code, a.availability_id, a.appointment_date, d.user_id AS doctor_user_id
    FROM appointments a
    JOIN doctors d ON d.id = a.doctor_id
    WHERE a.appointment_code = ?
  `).get(code) as
    | { id: number; appointment_code: string; availability_id: number; appointment_date: string; doctor_user_id: number | null }
    | undefined;

  if (!appt) {
    res.status(404).json({ error: `AppointmentNotFoundException: Appointment ${code} not found.` });
    return;
  }
  if (req.auth!.role === 'DOCTOR' && appt.doctor_user_id !== req.auth!.userId) {
    res.status(403).json({ error: 'You can only update your own appointments.' });
    return;
  }

  const today = formatIsoDate(0);
  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`
      UPDATE appointments SET status = ?, clinical_notes = ?, updated_at = datetime('now') WHERE id = ?
    `).run(status, clinicalNotes, appt.id);

    if (status === 'CANCELLED' && appt.appointment_date >= today) {
      db.prepare(`UPDATE doctor_availability SET is_available = 1 WHERE id = ?`).run(appt.availability_id);
    }

    logActivity(req.auth!.userId, req.auth!.role, 'APPOINTMENT_STATUS_UPDATED', `${code} marked as ${status}`);
    db.exec('COMMIT');
    res.json({ message: 'Appointment status updated.', status });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Status update failed.' });
  }
});

// ---------- ADMIN MANAGEMENT ROUTES ----------

app.get('/api/admin/overview', requireAuth(['ADMIN']), (_req, res) => {
  const doctors = db.prepare(`
    SELECT id, doctor_code, user_id, full_name, email, phone, specialization, taluk,
           clinic_name, clinic_address, experience_years, consultation_fee, qualification, bio, avatar_url
    FROM doctors ORDER BY id ASC
  `).all() as Array<Record<string, unknown>>;

  const patients = db.prepare(`
    SELECT id, patient_code, full_name, age, gender, email, phone, created_at
    FROM patients ORDER BY id DESC
  `).all() as Array<Record<string, unknown>>;

  const hospitals = db.prepare(`
    SELECT id, facility_code, name, facility_type, taluk, address, landmark,
           pincode, phone, timings, emergency_available, departments, opd_fee
    FROM hospitals_clinics ORDER BY taluk ASC, id ASC
  `).all() as Array<Record<string, unknown>>;

  const activity = db.prepare(`
    SELECT id, actor_role, action, details, created_at
    FROM activity_logs ORDER BY id DESC LIMIT 40
  `).all() as Array<Record<string, unknown>>;

  const stats = db.prepare(`
    SELECT
      (SELECT COUNT(*) FROM doctors) AS total_doctors,
      (SELECT COUNT(*) FROM hospitals_clinics) AS total_hospitals,
      (SELECT COUNT(*) FROM patients) AS total_patients,
      (SELECT COUNT(*) FROM appointments WHERE status = 'CONFIRMED') AS active_appointments,
      (SELECT COUNT(*) FROM appointments WHERE status = 'COMPLETED') AS completed_appointments,
      (SELECT COUNT(*) FROM doctor_availability WHERE available_date >= ? AND is_available = 1) AS open_slots
  `).get(formatIsoDate(0)) as Record<string, number>;

  res.json({
    stats: {
      totalDoctors: stats.total_doctors,
      totalHospitals: stats.total_hospitals,
      totalPatients: stats.total_patients,
      activeAppointments: stats.active_appointments,
      completedAppointments: stats.completed_appointments,
      openSlots: stats.open_slots,
    },
    doctors: doctors.map((d) => ({
      id: d.id,
      doctorCode: d.doctor_code,
      hasPortalAccount: Boolean(d.user_id),
      fullName: d.full_name,
      email: d.email,
      phone: d.phone,
      specialization: d.specialization,
      taluk: d.taluk,
      clinicName: d.clinic_name,
      clinicAddress: d.clinic_address,
      experienceYears: d.experience_years,
      consultationFee: d.consultation_fee,
      qualification: d.qualification,
      bio: d.bio || '',
      avatarUrl: d.avatar_url || null,
    })),
    hospitals: hospitals.map((h) => ({
      id: h.id,
      facilityCode: h.facility_code,
      name: h.name,
      facilityType: h.facility_type,
      taluk: h.taluk,
      address: h.address,
      landmark: h.landmark,
      pincode: h.pincode,
      phone: h.phone,
      timings: h.timings,
      emergencyAvailable: Boolean(h.emergency_available),
      departments: h.departments,
      opdFee: Number(h.opd_fee || 0),
    })),
    patients: patients.map((p) => ({
      id: p.id,
      patientCode: p.patient_code,
      fullName: p.full_name,
      age: p.age,
      gender: p.gender,
      email: p.email,
      phone: p.phone,
      createdAt: p.created_at,
    })),
    activity: activity.map((a) => ({
      id: a.id,
      actorRole: a.actor_role,
      action: a.action,
      details: a.details,
      createdAt: a.created_at,
    })),
  });
});

app.post('/api/admin/doctors', requireAuth(['ADMIN']), (req: AuthenticatedRequest, res) => {
  const fullName = String(req.body?.fullName || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const phone = String(req.body?.phone || '').trim();
  const specialization = String(req.body?.specialization || '').trim();
  const taluk = String(req.body?.taluk || '').trim();
  const clinicName = String(req.body?.clinicName || '').trim();
  const clinicAddress = String(req.body?.clinicAddress || '').trim();
  const experienceYears = Number(req.body?.experienceYears);
  const consultationFee = Number(req.body?.consultationFee || 500);
  const qualification = String(req.body?.qualification || 'MBBS, MD').trim();
  const bio = String(req.body?.bio || '').trim();
  const password = String(req.body?.password || '');

  if (fullName.length < 2 || !specialization || phone.length < 7) {
    res.status(400).json({ error: 'Doctor name, specialization, and valid phone are required.' });
    return;
  }
  if (!isValidMandyaTaluk(taluk)) {
    res.status(400).json({ error: `Taluk must be one of Mandya District's 7 taluks: ${MANDYA_TALUKS.join(', ')}.` });
    return;
  }
  if (clinicName.length < 2 || clinicAddress.length < 4) {
    res.status(400).json({ error: 'Clinic name and Mandya taluk address are required.' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (!Number.isInteger(experienceYears) || experienceYears < 0 || experienceYears > 70) {
    res.status(400).json({ error: 'Experience years must be between 0 and 70.' });
    return;
  }
  if (password.length < 6) {
    res.status(400).json({ error: 'Initial doctor portal password must be at least 6 characters.' });
    return;
  }

  const dupUser = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
  const dupDoc = db.prepare(`SELECT id FROM doctors WHERE email = ?`).get(email);
  if (dupUser || dupDoc) {
    res.status(409).json({ error: 'DuplicateRegistrationException: Email is already registered.' });
    return;
  }

  const doctorCode = generateCode('DOC');
  const normalizedName = fullName.startsWith('Dr.') ? fullName : `Dr. ${fullName}`;
  const passwordHash = hashPassword(password);

  db.exec('BEGIN IMMEDIATE');
  try {
    const userRes = db.prepare(`INSERT INTO users (email, password_hash, role) VALUES (?, ?, 'DOCTOR')`).run(email, passwordHash);
    const userId = Number(userRes.lastInsertRowid);

    const docRes = db.prepare(`
      INSERT INTO doctors (
        doctor_code, user_id, full_name, email, phone, specialization, taluk,
        clinic_name, clinic_address, experience_years, consultation_fee, qualification, bio
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      doctorCode, userId, normalizedName, email, phone, specialization, taluk,
      clinicName, clinicAddress, experienceYears, consultationFee, qualification, bio
    );
    const doctorId = Number(docRes.lastInsertRowid);

    const insertSlot = db.prepare(`
      INSERT INTO doctor_availability (doctor_id, available_date, slot_time, is_available)
      VALUES (?, ?, ?, 1)
    `);
    for (let offset = 1; offset <= 3; offset++) {
      const dateStr = formatIsoDate(offset);
      for (const slotTime of ['09:30 AM', '11:00 AM', '04:00 PM', '05:30 PM']) {
        insertSlot.run(doctorId, dateStr, slotTime);
      }
    }

    logActivity(req.auth!.userId, 'ADMIN', 'DOCTOR_ADDED', `Admin added ${normalizedName} (${taluk} Taluk, ${doctorCode})`);
    db.exec('COMMIT');

    res.status(201).json({ id: doctorId, doctorCode, fullName: normalizedName });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to create doctor.' });
  }
});

app.post('/api/admin/doctors/:id/portal-credentials', requireAuth(['ADMIN']), (req: AuthenticatedRequest, res) => {
  const doctorId = Number(req.params.id);
  const password = String(req.body?.password || '');
  if (password.length < 6) {
    res.status(400).json({ error: 'Password must be at least 6 characters.' });
    return;
  }

  const doctor = db.prepare(`SELECT id, user_id, email, full_name FROM doctors WHERE id = ?`).get(doctorId) as
    | { id: number; user_id: number | null; email: string; full_name: string }
    | undefined;
  if (!doctor) {
    res.status(404).json({ error: 'DoctorNotFoundException: Doctor not found.' });
    return;
  }

  const hash = hashPassword(password);
  if (doctor.user_id) {
    db.prepare(`UPDATE users SET password_hash = ? WHERE id = ?`).run(hash, doctor.user_id);
  } else {
    const existingUser = db.prepare(`SELECT id FROM users WHERE email = ?`).get(doctor.email) as { id: number } | undefined;
    if (existingUser) {
      db.prepare(`UPDATE users SET password_hash = ?, role = 'DOCTOR' WHERE id = ?`).run(hash, existingUser.id);
      db.prepare(`UPDATE doctors SET user_id = ? WHERE id = ?`).run(existingUser.id, doctor.id);
    } else {
      const userRes = db.prepare(`INSERT INTO users (email, password_hash, role) VALUES (?, ?, 'DOCTOR')`).run(doctor.email, hash);
      db.prepare(`UPDATE doctors SET user_id = ? WHERE id = ?`).run(Number(userRes.lastInsertRowid), doctor.id);
    }
  }

  logActivity(req.auth!.userId, 'ADMIN', 'DOCTOR_CREDENTIALS_SET', `Set portal credentials for ${doctor.full_name}`);
  res.json({ message: `Portal sign-in enabled for ${doctor.full_name} (${doctor.email}).` });
});

app.delete('/api/admin/doctors/:id', requireAuth(['ADMIN']), (req: AuthenticatedRequest, res) => {
  const doctorId = Number(req.params.id);
  const doctor = db.prepare(`SELECT id, user_id, full_name FROM doctors WHERE id = ?`).get(doctorId) as
    | { id: number; user_id: number | null; full_name: string }
    | undefined;
  if (!doctor) {
    res.status(404).json({ error: 'DoctorNotFoundException: Doctor not found.' });
    return;
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    db.prepare(`DELETE FROM doctors WHERE id = ?`).run(doctorId);
    if (doctor.user_id) {
      db.prepare(`DELETE FROM users WHERE id = ?`).run(doctor.user_id);
    }
    logActivity(req.auth!.userId, 'ADMIN', 'DOCTOR_REMOVED', `Removed ${doctor.full_name} from Mandya clinic directory`);
    db.exec('COMMIT');
    res.json({ message: `${doctor.full_name} removed successfully.` });
  } catch (err) {
    db.exec('ROLLBACK');
    res.status(500).json({ error: err instanceof Error ? err.message : 'Failed to remove doctor.' });
  }
});

app.post('/api/admin/hospitals', requireAuth(['ADMIN']), (req: AuthenticatedRequest, res) => {
  const name = String(req.body?.name || '').trim();
  const facilityType = String(req.body?.facilityType || '').trim();
  const taluk = String(req.body?.taluk || '').trim();
  const address = String(req.body?.address || '').trim();
  const landmark = String(req.body?.landmark || '').trim();
  const pincode = String(req.body?.pincode || '').trim();
  const phone = String(req.body?.phone || '').trim();
  const timings = String(req.body?.timings || '').trim();
  const emergencyAvailable = Boolean(req.body?.emergencyAvailable);
  const departments = String(req.body?.departments || '').trim();
  const opdFee = Number(req.body?.opdFee ?? 0);

  if (name.length < 3) {
    res.status(400).json({ error: 'Hospital or clinic name must be at least 3 characters.' });
    return;
  }
  if (!isValidFacilityType(facilityType)) {
    res.status(400).json({ error: `Facility type must be one of: ${FACILITY_TYPES.join(', ')}.` });
    return;
  }
  if (!isValidMandyaTaluk(taluk)) {
    res.status(400).json({ error: `Taluk must be one of Mandya District's 7 taluks: ${MANDYA_TALUKS.join(', ')}.` });
    return;
  }
  if (address.length < 4 || landmark.length < 2) {
    res.status(400).json({ error: 'Street address and nearby landmark are required.' });
    return;
  }
  if (!/^\d{6}$/.test(pincode)) {
    res.status(400).json({ error: 'Please enter a valid 6-digit Karnataka PIN code.' });
    return;
  }
  if (phone.length < 7 || timings.length < 3 || departments.length < 3) {
    res.status(400).json({ error: 'Valid phone number, timings, and departments are required.' });
    return;
  }
  if (!Number.isFinite(opdFee) || opdFee < 0) {
    res.status(400).json({ error: 'OPD fee in INR must be zero or positive.' });
    return;
  }

  const facilityCode = generateCode('FAC');
  const inserted = db.prepare(`
    INSERT INTO hospitals_clinics (
      facility_code, name, facility_type, taluk, address, landmark,
      pincode, phone, timings, emergency_available, departments, opd_fee
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    facilityCode, name, facilityType, taluk, address, landmark,
    pincode, phone, timings, emergencyAvailable ? 1 : 0, departments, opdFee
  );

  logActivity(req.auth!.userId, 'ADMIN', 'HOSPITAL_ADDED', `Added ${name} (${facilityType}, ${taluk} Taluk)`);
  res.status(201).json({
    hospital: {
      id: Number(inserted.lastInsertRowid),
      facilityCode,
      name,
      facilityType,
      taluk,
      address,
      landmark,
      pincode,
      phone,
      timings,
      emergencyAvailable,
      departments,
      opdFee,
    },
  });
});

app.delete('/api/admin/hospitals/:id', requireAuth(['ADMIN']), (req: AuthenticatedRequest, res) => {
  const hospitalId = Number(req.params.id);
  const hospital = db.prepare(`SELECT id, name FROM hospitals_clinics WHERE id = ?`).get(hospitalId) as
    | { id: number; name: string }
    | undefined;
  if (!hospital) {
    res.status(404).json({ error: 'Hospital or clinic not found.' });
    return;
  }

  db.prepare(`DELETE FROM hospitals_clinics WHERE id = ?`).run(hospitalId);
  logActivity(req.auth!.userId, 'ADMIN', 'HOSPITAL_REMOVED', `Removed ${hospital.name} from Mandya facilities directory`);
  res.json({ message: `${hospital.name} removed successfully.` });
});

// ---------- VITE / STATIC SERVING ----------

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    app.get('/@vite/client', (_req, res) => {
      res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  if (typeof document === 'undefined') return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (typeof document === 'undefined') return;
  const style = sheetsMap.get(id);
  if (style) {
    style.remove();
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
    data: {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== '.' && url[0] !== '/') return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return \`\${pathname}?\${queryToInject}\${search ? '&' + search.slice(1) : ''}\${hash || ''}\`;
}
export class ErrorOverlay extends HTMLElement {}
`);
    });

    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MedVista Mandya server running at http://localhost:${PORT}`);
  });
}

startServer();
