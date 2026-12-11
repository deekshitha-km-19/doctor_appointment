import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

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

const DATA_DIR = path.resolve(process.cwd(), 'data');
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, 'medvista.db');
export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

export function formatIsoDate(offsetDays = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidMandyaTaluk(value: string): value is MandyaTaluk {
  return (MANDYA_TALUKS as readonly string[]).includes(value);
}

export function isValidFacilityType(value: string): value is FacilityType {
  return (FACILITY_TYPES as readonly string[]).includes(value);
}

export function initializeDatabase(): void {
  const doctorCols = db.prepare(`PRAGMA table_info(doctors)`).all() as Array<{ name: string }>;
  const hasTalukCol = doctorCols.some((c) => c.name === 'taluk');

  if (doctorCols.length > 0 && !hasTalukCol) {
    db.exec(`
      PRAGMA foreign_keys = OFF;
      DROP TABLE IF EXISTS appointments;
      DROP TABLE IF EXISTS doctor_availability;
      DROP TABLE IF EXISTS doctors;
      DROP TABLE IF EXISTS patients;
      DROP TABLE IF EXISTS activity_logs;
      DELETE FROM users WHERE role != 'ADMIN';
      PRAGMA foreign_keys = ON;
    `);
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('ADMIN', 'DOCTOR', 'PATIENT')),
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS hospitals_clinics (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      facility_code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      facility_type TEXT NOT NULL CHECK (facility_type IN ('Government Hospital', 'Medical College Hospital', 'Multispeciality Hospital', 'Specialty Clinic')),
      taluk TEXT NOT NULL CHECK (taluk IN ('Mandya', 'Maddur', 'Malavalli', 'Pandavapura', 'Srirangapatna', 'Krishnarajapet', 'Nagamangala')),
      address TEXT NOT NULL,
      landmark TEXT NOT NULL,
      pincode TEXT NOT NULL,
      phone TEXT NOT NULL,
      timings TEXT NOT NULL,
      emergency_available INTEGER NOT NULL DEFAULT 0,
      departments TEXT NOT NULL,
      opd_fee REAL NOT NULL DEFAULT 100.0 CHECK (opd_fee >= 0),
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS doctors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doctor_code TEXT NOT NULL UNIQUE,
      user_id INTEGER UNIQUE,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      specialization TEXT NOT NULL,
      taluk TEXT NOT NULL CHECK (taluk IN ('Mandya', 'Maddur', 'Malavalli', 'Pandavapura', 'Srirangapatna', 'Krishnarajapet', 'Nagamangala')),
      clinic_name TEXT NOT NULL,
      clinic_address TEXT NOT NULL,
      experience_years INTEGER NOT NULL CHECK (experience_years >= 0 AND experience_years <= 70),
      consultation_fee REAL NOT NULL DEFAULT 500.0 CHECK (consultation_fee >= 0),
      qualification TEXT NOT NULL DEFAULT 'MBBS, MD',
      bio TEXT,
      avatar_url TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS patients (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_code TEXT NOT NULL UNIQUE,
      user_id INTEGER UNIQUE,
      full_name TEXT NOT NULL,
      age INTEGER NOT NULL CHECK (age >= 0 AND age <= 130),
      gender TEXT NOT NULL CHECK (gender IN ('Male', 'Female', 'Non-Binary', 'Prefer Not to Say')),
      email TEXT NOT NULL UNIQUE,
      phone TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS doctor_availability (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      doctor_id INTEGER NOT NULL,
      available_date TEXT NOT NULL,
      slot_time TEXT NOT NULL,
      is_available INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE,
      UNIQUE (doctor_id, available_date, slot_time)
    );

    CREATE TABLE IF NOT EXISTS appointments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      appointment_code TEXT NOT NULL UNIQUE,
      doctor_id INTEGER NOT NULL,
      patient_id INTEGER NOT NULL,
      availability_id INTEGER NOT NULL,
      appointment_date TEXT NOT NULL,
      slot_time TEXT NOT NULL,
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'CONFIRMED' CHECK (status IN ('CONFIRMED', 'COMPLETED', 'CANCELLED')),
      clinical_notes TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE,
      FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
      FOREIGN KEY (availability_id) REFERENCES doctor_availability(id) ON DELETE RESTRICT
    );

    CREATE TABLE IF NOT EXISTS activity_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      actor_user_id INTEGER,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      details TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL
    );
  `);

  const hospitalCountRow = db.prepare('SELECT COUNT(*) AS count FROM hospitals_clinics').get() as { count: number };
  if (hospitalCountRow.count === 0) {
    seedMandyaHospitalsAndClinics();
  }

  const doctorCountRow = db.prepare('SELECT COUNT(*) AS count FROM doctors').get() as { count: number };
  if (doctorCountRow.count === 0) {
    seedMandyaDoctorsAndAppointments();
  } else {
    // Ensure surrounding hospital-linked specialists are also present if upgrading from initial 8-doctor seed
    seedAdditionalMandyaDoctorsIfMissing();
  }

  // Remove any previously seeded placeholder/unknown-person portrait paths
  db.prepare(`UPDATE doctors SET avatar_url = NULL WHERE avatar_url LIKE '/src/assets/images/%'`).run();

  // Keep verified public hospital contacts & addresses synced
  const verifiedHospitalSync = db.prepare(
    `UPDATE hospitals_clinics SET name = ?, address = ?, landmark = ?, phone = ? WHERE facility_code = ?`
  );
  verifiedHospitalSync.run(
    'MIMS Teaching Hospital (Mandya Institute of Medical Sciences)',
    'NH-275, Bengaluru–Mysuru Main Road, Mandya',
    'Near Silver Jubilee Park',
    '08232-222086 / 231003',
    'FAC-MDY01'
  );
  verifiedHospitalSync.run(
    'Maddur Taluk General Hospital',
    'Leelavathi Extension, LIC Road, Maddur',
    'Near Old Taluk Office',
    '+91 8232 232108 · Emergency 108',
    'FAC-MDR01'
  );
  verifiedHospitalSync.run(
    'Malavalli Taluk Government Hospital',
    'Kollegal Main Road, Malavalli',
    'Opposite Taluk Office',
    '+91 8231 242100 · Emergency 108',
    'FAC-MLV01'
  );
  verifiedHospitalSync.run(
    'Pandavapura Sub-Division Hospital',
    'Old SBM Road, Pandavapura',
    'Near Pandavapura Bus Terminal',
    '+91 8236 255104 · Emergency 108',
    'FAC-PDV01'
  );
  verifiedHospitalSync.run(
    'Srirangapatna Taluk General Hospital',
    'Mysore–Bengaluru Highway, Srirangapatna',
    'Near Srirangapatna Fort',
    '08236-293501',
    'FAC-SRP01'
  );
  verifiedHospitalSync.run(
    'Adichunchanagiri Hospital & Research Centre (AIMS)',
    'B.G. Nagara, Bellur, NH-75, Nagamangala Taluk',
    'Near Sri Adichunchanagiri Kshetra',
    '08234-287433 / 287436',
    'FAC-NGM01'
  );
}

function seedMandyaHospitalsAndClinics(): void {
  const facilities = [
    {
      code: 'FAC-MDY01',
      name: 'MIMS Teaching Hospital (Mandya Institute of Medical Sciences)',
      type: 'Medical College Hospital',
      taluk: 'Mandya',
      address: 'NH-275, Bengaluru–Mysuru Main Road, Mandya',
      landmark: 'Near Silver Jubilee Park',
      pincode: '571401',
      phone: '08232-222086 / 231003',
      timings: '24×7 Emergency · OPD 09:00 AM – 04:00 PM',
      emergency: 1,
      departments: 'Cardiology, General Medicine, General Surgery, OBG, Pediatrics, Orthopedics, ENT, Dermatology, Psychiatry',
      fee: 20,
    },
    {
      code: 'FAC-MDY02',
      name: 'Mandya Heart & Multispeciality Clinic',
      type: 'Multispeciality Hospital',
      taluk: 'Mandya',
      address: 'MC Road, Mandya',
      landmark: 'Near Sanjay Circle',
      pincode: '571401',
      phone: '+91 8232 224101',
      timings: 'Mon–Sat · 09:00 AM – 08:30 PM',
      emergency: 1,
      departments: 'Cardiology, Diabetology, ECG & 2D Echo, Diagnostics',
      fee: 700,
    },
    {
      code: 'FAC-MDY03',
      name: 'Cauvery Women & Child Care Hospital',
      type: 'Specialty Clinic',
      taluk: 'Mandya',
      address: '100 Feet Road, Vidyanagar, Mandya',
      landmark: 'Opposite Vidyanagar Water Tank',
      pincode: '571401',
      phone: '+91 8232 224102',
      timings: 'Mon–Sat · 09:30 AM – 07:30 PM',
      emergency: 1,
      departments: 'Obstetrics & Gynecology, Pediatrics, Neonatal Intensive Care',
      fee: 600,
    },
    {
      code: 'FAC-MDY04',
      name: 'Archana Multispeciality Hospital & Research Centre',
      type: 'Multispeciality Hospital',
      taluk: 'Mandya',
      address: 'VV Road, Subhash Nagar, Mandya',
      landmark: 'Near District Police Office',
      pincode: '571401',
      phone: '+91 8232 225890',
      timings: '24×7 Emergency · OPD 09:30 AM – 08:00 PM',
      emergency: 1,
      departments: 'General Surgery, Orthopedics, Nephrology, Internal Medicine, ICU',
      fee: 550,
    },
    {
      code: 'FAC-MDR01',
      name: 'Maddur Taluk General Hospital',
      type: 'Government Hospital',
      taluk: 'Maddur',
      address: 'Leelavathi Extension, LIC Road, Maddur',
      landmark: 'Near Old Taluk Office',
      pincode: '571428',
      phone: '+91 8232 232108 · Emergency 108',
      timings: '24×7 Emergency · OPD 09:00 AM – 04:00 PM',
      emergency: 1,
      departments: 'General Medicine, Maternity, Pediatrics, Emergency Trauma',
      fee: 20,
    },
    {
      code: 'FAC-MDR02',
      name: 'Shimsha Health & Diagnostic Centre',
      type: 'Multispeciality Hospital',
      taluk: 'Maddur',
      address: 'Bengaluru–Mysuru Highway, Pete Beedi, Maddur',
      landmark: 'Near Shimsha Bridge Circle',
      pincode: '571428',
      phone: '+91 8232 232210',
      timings: 'Mon–Sat · 09:00 AM – 08:00 PM',
      emergency: 0,
      departments: 'General Medicine, Diabetology, Clinical Lab & Ultrasound',
      fee: 450,
    },
    {
      code: 'FAC-MDR03',
      name: 'Kaveri Eye & Dental Clinic, Maddur',
      type: 'Specialty Clinic',
      taluk: 'Maddur',
      address: 'TB Circle Road, Maddur',
      landmark: 'Adjacent to Maddur Post Office',
      pincode: '571428',
      phone: '+91 8232 233140',
      timings: 'Mon–Sat · 09:30 AM – 07:00 PM',
      emergency: 0,
      departments: 'Ophthalmology, Cataract Screening, Dental Care',
      fee: 400,
    },
    {
      code: 'FAC-MLV01',
      name: 'Malavalli Taluk Government Hospital',
      type: 'Government Hospital',
      taluk: 'Malavalli',
      address: 'Kollegal Main Road, Malavalli',
      landmark: 'Opposite Taluk Office',
      pincode: '571430',
      phone: '+91 8231 242100 · Emergency 108',
      timings: '24×7 Emergency · OPD 09:00 AM – 04:00 PM',
      emergency: 1,
      departments: 'General Medicine, Orthopedics, Maternity, Emergency',
      fee: 20,
    },
    {
      code: 'FAC-MLV02',
      name: 'Malavalli Skin & Care Clinic',
      type: 'Specialty Clinic',
      taluk: 'Malavalli',
      address: 'Sultan Road, Malavalli',
      landmark: 'Near KSRTC Bus Stand',
      pincode: '571430',
      phone: '+91 8231 242315',
      timings: 'Mon–Sat · 10:00 AM – 07:00 PM',
      emergency: 0,
      departments: 'Dermatology, Pediatric Skin Care, Allergy Clinic',
      fee: 500,
    },
    {
      code: 'FAC-PDV01',
      name: 'Pandavapura Sub-Division Hospital',
      type: 'Government Hospital',
      taluk: 'Pandavapura',
      address: 'Old SBM Road, Pandavapura',
      landmark: 'Near Pandavapura Bus Terminal',
      pincode: '571434',
      phone: '+91 8236 255104 · Emergency 108',
      timings: '24×7 Emergency · OPD 09:00 AM – 04:00 PM',
      emergency: 1,
      departments: 'General Medicine, Pediatrics, OBG, Emergency Care',
      fee: 20,
    },
    {
      code: 'FAC-PDV02',
      name: 'Pandavapura Child Wellness Clinic',
      type: 'Specialty Clinic',
      taluk: 'Pandavapura',
      address: 'Railway Station Road, Pandavapura',
      landmark: 'Near Railway Gate Circle',
      pincode: '571434',
      phone: '+91 8236 255118',
      timings: 'Mon–Sat · 09:30 AM – 07:30 PM',
      emergency: 0,
      departments: 'Pediatrics, Vaccination, Child Nutrition & Development',
      fee: 450,
    },
    {
      code: 'FAC-SRP01',
      name: 'Srirangapatna Taluk General Hospital',
      type: 'Government Hospital',
      taluk: 'Srirangapatna',
      address: 'Mysore–Bengaluru Highway, Srirangapatna',
      landmark: 'Near Srirangapatna Fort',
      pincode: '571438',
      phone: '08236-293501',
      timings: '24×7 Emergency · OPD 09:00 AM – 04:00 PM',
      emergency: 1,
      departments: 'General Medicine, Trauma, Maternity, Dental',
      fee: 20,
    },
    {
      code: 'FAC-SRP02',
      name: 'Ranganatha Neuro & Spine Care',
      type: 'Specialty Clinic',
      taluk: 'Srirangapatna',
      address: 'Main Road, Srirangapatna',
      landmark: 'Near Fort Gate',
      pincode: '571438',
      phone: '+91 8236 252440',
      timings: 'Mon–Sat · 09:30 AM – 07:00 PM',
      emergency: 0,
      departments: 'Neurology, Migraine & Stroke Clinic, Spine Rehabilitation',
      fee: 800,
    },
    {
      code: 'FAC-KRP01',
      name: 'Krishnarajapet (K.R. Pet) Taluk Hospital',
      type: 'Government Hospital',
      taluk: 'Krishnarajapet',
      address: 'Hospital Circle, K.R. Pet',
      landmark: 'Near Mini Vidhana Soudha',
      pincode: '571426',
      phone: '+91 8230 262100',
      timings: '24×7 Emergency · OPD 09:00 AM – 04:00 PM',
      emergency: 1,
      departments: 'General Medicine, Surgery, Maternity, Pediatrics',
      fee: 20,
    },
    {
      code: 'FAC-KRP02',
      name: 'Hemavathi Ortho & Joint Clinic',
      type: 'Multispeciality Hospital',
      taluk: 'Krishnarajapet',
      address: 'TB Circle, Hassan Road, K.R. Pet',
      landmark: 'Near TB Circle',
      pincode: '571426',
      phone: '+91 8230 262305',
      timings: 'Mon–Sat · 09:00 AM – 08:00 PM',
      emergency: 1,
      departments: 'Orthopedics, Physiotherapy, Fracture & Digital X-Ray Unit',
      fee: 600,
    },
    {
      code: 'FAC-NGM01',
      name: 'Adichunchanagiri Hospital & Research Centre (AIMS)',
      type: 'Medical College Hospital',
      taluk: 'Nagamangala',
      address: 'B.G. Nagara, Bellur, NH-75, Nagamangala Taluk',
      landmark: 'Near Sri Adichunchanagiri Kshetra',
      pincode: '571448',
      phone: '08234-287433 / 287436',
      timings: '24×7 Emergency · OPD 09:00 AM – 04:30 PM',
      emergency: 1,
      departments: 'Cardiology, Neurology, Orthopedics, ENT, General Medicine, OBG, Pediatrics, Trauma ICU',
      fee: 100,
    },
    {
      code: 'FAC-NGM02',
      name: 'Nagamangala ENT & Allergy Centre',
      type: 'Specialty Clinic',
      taluk: 'Nagamangala',
      address: 'BM Road, Nagamangala',
      landmark: 'Opposite Taluk Office',
      pincode: '571432',
      phone: '+91 8234 286412',
      timings: 'Mon–Sat · 09:30 AM – 07:30 PM',
      emergency: 0,
      departments: 'ENT & Head-Neck, Audiology, Sinus Endoscopy',
      fee: 450,
    },
  ];

  const insert = db.prepare(`
    INSERT INTO hospitals_clinics (
      facility_code, name, facility_type, taluk, address, landmark, pincode,
      phone, timings, emergency_available, departments, opd_fee
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  db.exec('BEGIN IMMEDIATE');
  try {
    for (const f of facilities) {
      insert.run(
        f.code, f.name, f.type, f.taluk, f.address, f.landmark, f.pincode,
        f.phone, f.timings, f.emergency, f.departments, f.fee
      );
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

const ALL_SEED_DOCTORS = [
  {
    code: 'DOC-MDY01',
    name: 'Dr. Raghavendra Gowda',
    email: 'r.gowda@medvista-mandya.in',
    phone: '+91 8232 224101',
    spec: 'Cardiology',
    taluk: 'Mandya',
    clinicName: 'Mandya Heart & Multispeciality Clinic',
    clinicAddress: 'MC Road, Near Sanjay Circle, Mandya - 571401',
    exp: 16,
    fee: 700,
    qual: 'MBBS, MD, DM (Cardiology)',
    bio: 'Senior consultant cardiologist offering ECG diagnostics, hypertension care, and preventive heart evaluations in Mandya city.',
    avatar: null,
  },
  {
    code: 'DOC-MDY02',
    name: 'Dr. Kavitha Hegde',
    email: 'k.hegde@medvista-mandya.in',
    phone: '+91 8232 224102',
    spec: 'Obstetrics & Gynecology',
    taluk: 'Mandya',
    clinicName: 'Cauvery Women & Child Care Hospital',
    clinicAddress: '100 Feet Road, Vidyanagar, Mandya - 571401',
    exp: 12,
    fee: 600,
    qual: 'MBBS, MS (OBG)',
    bio: 'Provides prenatal care, high-risk obstetric guidance, and women wellness consultations for families across Mandya taluk.',
    avatar: null,
  },
  {
    code: 'DOC-MDY03',
    name: 'Dr. Sharath Chandra B',
    email: 's.chandra@medvista-mandya.in',
    phone: '+91 8232 222086',
    spec: 'General Medicine',
    taluk: 'Mandya',
    clinicName: 'MIMS Teaching Hospital',
    clinicAddress: 'Bengaluru–Mysuru Highway, Near Silver Jubilee Park, Mandya - 571401',
    exp: 14,
    fee: 200,
    qual: 'MBBS, MD (General Medicine)',
    bio: 'Consultant physician at MIMS Mandya managing acute fevers, respiratory infections, and chronic metabolic conditions.',
    avatar: null,
  },
  {
    code: 'DOC-MDR01',
    name: 'Dr. Chethan Kumar M',
    email: 'c.kumar@medvista-mandya.in',
    phone: '+91 8232 232210',
    spec: 'General Medicine',
    taluk: 'Maddur',
    clinicName: 'Shimsha Health & Diagnostic Centre',
    clinicAddress: 'Bengaluru–Mysuru Highway, Pete Beedi, Maddur - 571428',
    exp: 11,
    fee: 450,
    qual: 'MBBS, MD (Internal Medicine)',
    bio: 'Manages diabetes, thyroid disorders, seasonal fevers, and adult primary diagnostics for Maddur residents.',
    avatar: null,
  },
  {
    code: 'DOC-MDR02',
    name: 'Dr. Anitha Raj',
    email: 'a.raj@medvista-mandya.in',
    phone: '+91 8232 233140',
    spec: 'Ophthalmology',
    taluk: 'Maddur',
    clinicName: 'Kaveri Eye & Dental Clinic, Maddur',
    clinicAddress: 'TB Circle Road, Adjacent to Post Office, Maddur - 571428',
    exp: 9,
    fee: 400,
    qual: 'MBBS, MS (Ophthalmology)',
    bio: 'Provides comprehensive vision screening, diabetic retinopathy checks, and cataract evaluations in Maddur.',
    avatar: null,
  },
  {
    code: 'DOC-MLV01',
    name: 'Dr. Deepika Shetty',
    email: 'd.shetty@medvista-mandya.in',
    phone: '+91 8231 242315',
    spec: 'Dermatology',
    taluk: 'Malavalli',
    clinicName: 'Malavalli Skin & Care Clinic',
    clinicAddress: 'Sultan Road, Near KSRTC Bus Stand, Malavalli - 571430',
    exp: 9,
    fee: 500,
    qual: 'MBBS, MD (DVL)',
    bio: 'Specializes in clinical dermatology, pediatric skin allergies, and evidence-based eczema management in Malavalli taluk.',
    avatar: null,
  },
  {
    code: 'DOC-MLV02',
    name: 'Dr. Girish Gowda N',
    email: 'g.gowda@medvista-mandya.in',
    phone: '+91 8231 242100',
    spec: 'General Medicine',
    taluk: 'Malavalli',
    clinicName: 'Malavalli Taluk Government Hospital',
    clinicAddress: 'Hospital Road, Opposite Taluk Office, Malavalli - 571430',
    exp: 13,
    fee: 200,
    qual: 'MBBS, MD (Medicine)',
    bio: 'Senior physician attending OPD consultations, hypertension follow-ups, and preventive screenings in Malavalli.',
    avatar: null,
  },
  {
    code: 'DOC-PDV01',
    name: 'Dr. Harish Babu S',
    email: 'h.babu@medvista-mandya.in',
    phone: '+91 8236 255118',
    spec: 'Pediatrics',
    taluk: 'Pandavapura',
    clinicName: 'Pandavapura Child Wellness Clinic',
    clinicAddress: 'Railway Station Road, Near Railway Gate Circle, Pandavapura - 571434',
    exp: 13,
    fee: 450,
    qual: 'MBBS, MD (Pediatrics)',
    bio: 'Dedicated to newborn care, childhood immunizations, nutrition counseling, and adolescent wellness in Pandavapura.',
    avatar: null,
  },
  {
    code: 'DOC-PDV02',
    name: 'Dr. Lakshmi Narayana P',
    email: 'l.narayana@medvista-mandya.in',
    phone: '+91 8236 255104',
    spec: 'Obstetrics & Gynecology',
    taluk: 'Pandavapura',
    clinicName: 'Pandavapura Sub-Division Hospital',
    clinicAddress: 'Main Hospital Road, Near Bus Terminal, Pandavapura - 571434',
    exp: 15,
    fee: 250,
    qual: 'MBBS, DGO',
    bio: 'Provides antenatal checkups, maternal nutrition guidance, and gynecological consultations for Pandavapura taluk.',
    avatar: null,
  },
  {
    code: 'DOC-SRP01',
    name: 'Dr. Nandini Murthy',
    email: 'n.murthy@medvista-mandya.in',
    phone: '+91 8236 252440',
    spec: 'Neurology',
    taluk: 'Srirangapatna',
    clinicName: 'Ranganatha Neuro & Spine Care',
    clinicAddress: 'Main Road, Near Fort Gate, Srirangapatna - 571438',
    exp: 15,
    fee: 800,
    qual: 'MBBS, MD, DM (Neurology)',
    bio: 'Treats migraine disorders, stroke follow-up, epilepsy, and peripheral neuropathy across Srirangapatna taluk.',
    avatar: null,
  },
  {
    code: 'DOC-SRP02',
    name: 'Dr. Vivek Aradhya',
    email: 'v.aradhya@medvista-mandya.in',
    phone: '+91 8236 252108',
    spec: 'General Medicine',
    taluk: 'Srirangapatna',
    clinicName: 'Srirangapatna Taluk General Hospital',
    clinicAddress: 'Palace Road, Near Sri Ranganathaswamy Temple, Srirangapatna - 571438',
    exp: 10,
    fee: 200,
    qual: 'MBBS, MD (General Medicine)',
    bio: 'Handles general adult OPD consultations, fever clinics, and chronic cardiac-diabetic follow-up in Srirangapatna.',
    avatar: null,
  },
  {
    code: 'DOC-KRP01',
    name: 'Dr. Mahesh Urs K',
    email: 'm.urs@medvista-mandya.in',
    phone: '+91 8230 262305',
    spec: 'Orthopedics',
    taluk: 'Krishnarajapet',
    clinicName: 'Hemavathi Ortho & Joint Clinic',
    clinicAddress: 'TB Circle, Hassan Road, Krishnarajapet (K.R. Pet) - 571426',
    exp: 14,
    fee: 600,
    qual: 'MBBS, MS (Orthopedics)',
    bio: 'Focuses on fracture care, sports ligament injuries, arthritis management, and joint rehabilitation in K.R. Pet.',
    avatar: null,
  },
  {
    code: 'DOC-NGM01',
    name: 'Dr. Suma Prabhakar',
    email: 's.prabhakar@medvista-mandya.in',
    phone: '+91 8234 286412',
    spec: 'ENT & Head-Neck',
    taluk: 'Nagamangala',
    clinicName: 'Nagamangala ENT & Allergy Centre',
    clinicAddress: 'BM Road, Opposite Taluk Office, Nagamangala - 571432',
    exp: 10,
    fee: 450,
    qual: 'MBBS, MS (ENT)',
    bio: 'Provides sinus evaluation, ear microsurgery, hearing assessment, and pediatric ENT care in Nagamangala taluk.',
    avatar: null,
  },
  {
    code: 'DOC-NGM02',
    name: 'Dr. Mohan Krishna R',
    email: 'm.krishna@medvista-mandya.in',
    phone: '+91 8234 287222',
    spec: 'Cardiology',
    taluk: 'Nagamangala',
    clinicName: 'Adichunchanagiri Institute of Medical Sciences (AIMS) Hospital',
    clinicAddress: 'B.G. Nagara, NH-75, Nagamangala Taluk - 571448',
    exp: 17,
    fee: 500,
    qual: 'MBBS, MD, DM (Cardiology)',
    bio: 'Consultant cardiologist at AIMS B.G. Nagara offering echocardiograms, lipid care, and cardiac rehabilitation.',
    avatar: null,
  },
];

function seedAdditionalMandyaDoctorsIfMissing(): void {
  const checkDoc = db.prepare(`SELECT id FROM doctors WHERE doctor_code = ?`);
  const insertDoctor = db.prepare(`
    INSERT INTO doctors (
      doctor_code, full_name, email, phone, specialization, taluk,
      clinic_name, clinic_address, experience_years, consultation_fee,
      qualification, bio, avatar_url
    )
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const insertSlot = db.prepare(`
    INSERT INTO doctor_availability (doctor_id, available_date, slot_time, is_available)
    VALUES (?, ?, ?, 1)
  `);
  const defaultSlots = ['09:30 AM', '10:30 AM', '11:30 AM', '04:00 PM', '05:30 PM', '06:30 PM'];

  db.exec('BEGIN IMMEDIATE');
  try {
    for (const d of ALL_SEED_DOCTORS) {
      if (checkDoc.get(d.code)) continue;
      const result = insertDoctor.run(
        d.code, d.name, d.email, d.phone, d.spec, d.taluk,
        d.clinicName, d.clinicAddress, d.exp, d.fee, d.qual, d.bio, d.avatar
      );
      const doctorId = Number(result.lastInsertRowid);
      for (let dayOffset = 0; dayOffset <= 7; dayOffset++) {
        const dateStr = formatIsoDate(dayOffset);
        for (const slotTime of defaultSlots) {
          insertSlot.run(doctorId, dateStr, slotTime);
        }
      }
    }
    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function seedMandyaDoctorsAndAppointments(): void {
  seedAdditionalMandyaDoctorsIfMissing();

  const pat1 = db.prepare(`
    INSERT INTO patients (patient_code, user_id, full_name, age, gender, email, phone)
    VALUES ('PAT-MDY01', NULL, 'Sushma Prakash', 29, 'Female', 'sushma.p@example.in', '+91 98450 22311')
  `).run();
  const pat2 = db.prepare(`
    INSERT INTO patients (patient_code, user_id, full_name, age, gender, email, phone)
    VALUES ('PAT-MDY02', NULL, 'Manjunath K S', 48, 'Male', 'manjunath.ks@example.in', '+91 98451 77420')
  `).run();

  const doc1 = db.prepare(`SELECT id FROM doctors WHERE doctor_code = 'DOC-MDY01'`).get() as { id: number } | undefined;
  const doc2 = db.prepare(`SELECT id FROM doctors WHERE doctor_code = 'DOC-MDR01'`).get() as { id: number } | undefined;

  if (doc1) {
    const slot1 = db.prepare(`
      SELECT id, available_date, slot_time FROM doctor_availability
      WHERE doctor_id = ? AND available_date = ? AND slot_time = '10:30 AM'
    `).get(doc1.id, formatIsoDate(1)) as { id: number; available_date: string; slot_time: string } | undefined;
    if (slot1) {
      db.prepare('UPDATE doctor_availability SET is_available = 0 WHERE id = ?').run(slot1.id);
      db.prepare(`
        INSERT INTO appointments (appointment_code, doctor_id, patient_id, availability_id, appointment_date, slot_time, reason, status)
        VALUES ('APT-MDY101', ?, ?, ?, ?, ?, 'Hypertension review and ECG checkup', 'CONFIRMED')
      `).run(doc1.id, Number(pat1.lastInsertRowid), slot1.id, slot1.available_date, slot1.slot_time);
    }
  }

  if (doc2) {
    const slot2 = db.prepare(`
      SELECT id, available_date, slot_time FROM doctor_availability
      WHERE doctor_id = ? AND available_date = ? AND slot_time = '04:00 PM'
    `).get(doc2.id, formatIsoDate(2)) as { id: number; available_date: string; slot_time: string } | undefined;
    if (slot2) {
      db.prepare('UPDATE doctor_availability SET is_available = 0 WHERE id = ?').run(slot2.id);
      db.prepare(`
        INSERT INTO appointments (appointment_code, doctor_id, patient_id, availability_id, appointment_date, slot_time, reason, status)
        VALUES ('APT-MDY102', ?, ?, ?, ?, ?, 'Annual blood sugar and thyroid review', 'CONFIRMED')
      `).run(doc2.id, Number(pat2.lastInsertRowid), slot2.id, slot2.available_date, slot2.slot_time);
    }
  }

  db.prepare(`
    INSERT INTO activity_logs (actor_user_id, actor_role, action, details)
    VALUES (NULL, 'SYSTEM', 'MANDYA_NETWORK_SEEDED', 'Loaded 17 surrounding hospitals/clinics and 14 specialists across all 7 Mandya District taluks.')
  `).run();
}

export function logActivity(actorUserId: number | null, actorRole: string, action: string, details: string): void {
  db.prepare(`
    INSERT INTO activity_logs (actor_user_id, actor_role, action, details)
    VALUES (?, ?, ?, ?)
  `).run(actorUserId, actorRole, action, details);
}
