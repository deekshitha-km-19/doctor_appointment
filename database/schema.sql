-- MedVista Mandya District Doctor Appointment Booking System
-- MySQL 8.0+ Relational Database Schema (Mandya District 7 Taluks · Hospitals, Clinics & INR Pricing)

CREATE DATABASE IF NOT EXISTS medvista_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE medvista_db;

-- 1. Users table (Authentication & Role-Based Access Control)
CREATE TABLE IF NOT EXISTS users (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(150) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('ADMIN', 'DOCTOR', 'PATIENT') NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_users_role (role)
) ENGINE=InnoDB;

-- 2. Hospitals & Clinics table (Surrounding Hospitals & Clinics across Mandya District's 7 Taluks)
CREATE TABLE IF NOT EXISTS hospitals_clinics (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  facility_code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(180) NOT NULL,
  facility_type ENUM(
    'Government Hospital',
    'Medical College Hospital',
    'Multispeciality Hospital',
    'Specialty Clinic'
  ) NOT NULL,
  taluk ENUM(
    'Mandya',
    'Maddur',
    'Malavalli',
    'Pandavapura',
    'Srirangapatna',
    'Krishnarajapet',
    'Nagamangala'
  ) NOT NULL,
  address VARCHAR(255) NOT NULL,
  landmark VARCHAR(180) NOT NULL,
  pincode VARCHAR(10) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  timings VARCHAR(120) NOT NULL,
  emergency_available BOOLEAN NOT NULL DEFAULT FALSE,
  departments VARCHAR(350) NOT NULL,
  opd_fee_inr DECIMAL(10, 2) NOT NULL DEFAULT 100.00 CHECK (opd_fee_inr >= 0),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_hospitals_taluk (taluk),
  INDEX idx_hospitals_type (facility_type)
) ENGINE=InnoDB;

-- 3. Doctors table (Scoped strictly to Mandya District's 7 Taluks, fees in INR)
CREATE TABLE IF NOT EXISTS doctors (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  doctor_code VARCHAR(20) NOT NULL UNIQUE,
  user_id BIGINT UNIQUE,
  hospital_id BIGINT NULL,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  phone VARCHAR(25) NOT NULL,
  specialization VARCHAR(100) NOT NULL,
  taluk ENUM(
    'Mandya',
    'Maddur',
    'Malavalli',
    'Pandavapura',
    'Srirangapatna',
    'Krishnarajapet',
    'Nagamangala'
  ) NOT NULL,
  clinic_name VARCHAR(160) NOT NULL,
  clinic_address VARCHAR(255) NOT NULL,
  experience_years INT NOT NULL CHECK (experience_years >= 0 AND experience_years <= 70),
  consultation_fee_inr DECIMAL(10, 2) NOT NULL DEFAULT 500.00 CHECK (consultation_fee_inr >= 0),
  qualification VARCHAR(150) NOT NULL DEFAULT 'MBBS, MD',
  bio TEXT,
  avatar_url VARCHAR(255),
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_doctor_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT fk_doctor_hospital FOREIGN KEY (hospital_id) REFERENCES hospitals_clinics(id) ON DELETE SET NULL,
  INDEX idx_doctors_taluk (taluk),
  INDEX idx_doctors_specialization (specialization),
  INDEX idx_doctors_name (full_name)
) ENGINE=InnoDB;

-- 4. Patients table (Extends Person in Java OOP model)
CREATE TABLE IF NOT EXISTS patients (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  patient_code VARCHAR(20) NOT NULL UNIQUE,
  user_id BIGINT NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  age INT NOT NULL CHECK (age >= 0 AND age <= 130),
  gender ENUM('Male', 'Female', 'Non-Binary', 'Prefer Not to Say') NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  phone VARCHAR(25) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_patient_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_patients_name (full_name)
) ENGINE=InnoDB;

-- 5. Doctor Availability table (Date & Time-Slot Inventory)
CREATE TABLE IF NOT EXISTS doctor_availability (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  doctor_id BIGINT NOT NULL,
  available_date DATE NOT NULL,
  slot_time VARCHAR(20) NOT NULL,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_availability_doctor FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE,
  CONSTRAINT uq_doctor_date_slot UNIQUE (doctor_id, available_date, slot_time),
  INDEX idx_availability_lookup (doctor_id, available_date, is_available)
) ENGINE=InnoDB;

-- 6. Appointments table (Bookings & Lifecycle Status)
CREATE TABLE IF NOT EXISTS appointments (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  appointment_code VARCHAR(30) NOT NULL UNIQUE,
  doctor_id BIGINT NOT NULL,
  patient_id BIGINT NOT NULL,
  availability_id BIGINT NOT NULL,
  appointment_date DATE NOT NULL,
  slot_time VARCHAR(20) NOT NULL,
  reason VARCHAR(300) NOT NULL,
  status ENUM('CONFIRMED', 'COMPLETED', 'CANCELLED') NOT NULL DEFAULT 'CONFIRMED',
  clinical_notes TEXT,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_appointment_doctor FOREIGN KEY (doctor_id) REFERENCES doctors(id) ON DELETE CASCADE,
  CONSTRAINT fk_appointment_patient FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
  CONSTRAINT fk_appointment_availability FOREIGN KEY (availability_id) REFERENCES doctor_availability(id) ON DELETE RESTRICT,
  INDEX idx_appointments_date_status (appointment_date, status),
  INDEX idx_appointments_doctor (doctor_id, appointment_date),
  INDEX idx_appointments_patient (patient_id, appointment_date)
) ENGINE=InnoDB;

-- 7. Activity Logs table (Admin System Monitoring)
CREATE TABLE IF NOT EXISTS activity_logs (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  actor_user_id BIGINT NULL,
  actor_role VARCHAR(30) NOT NULL,
  action VARCHAR(120) NOT NULL,
  details VARCHAR(500) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_activity_user FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_activity_created (created_at DESC)
) ENGINE=InnoDB;
