# MedVista — Mandya District Doctor Appointment Booking System

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Open%20App-0369a1?style=for-the-badge)](https://ais-pre-dtlviifwfufsx2z6uiszrj-723421752846.asia-southeast1.run.app)

**Live Demo Link:** [https://ais-pre-dtlviifwfufsx2z6uiszrj-723421752846.asia-southeast1.run.app](https://ais-pre-dtlviifwfufsx2z6uiszrj-723421752846.asia-southeast1.run.app)

A full-stack healthcare appointment booking, surrounding hospital & clinic directory, and clinic management platform exclusively serving **Mandya District's 7 Taluks** (**Mandya, Maddur, Malavalli, Pandavapura, Srirangapatna, Krishnarajapet, and Nagamangala**) with transparent consultation & OPD fees in **Indian Rupees (₹ / INR)**.

Includes a **React + TypeScript + Tailwind CSS** web frontend, a complete **Java Spring Boot + Maven + MySQL** backend deliverable (`backend-java/` and `database/`), and a live persistent **Node/Express + SQLite** runtime server (`server.ts`).

## Key Features

- **Mandya District 7-Taluk Doctor Directory**: Discover verified specialists across all 7 taluks, search by name, registration ID (`DOC-...`), phone, specialization, or clinic, inspect full doctor details, and book available time slots with zero double booking.
- **Surrounding Hospitals & Clinics Directory**: Browse 17 Government Hospitals, Medical College Teaching Hospitals (MIMS Mandya & AIMS B.G. Nagara), Multispeciality Hospitals, and Specialty Clinics with addresses, landmarks, PIN codes, phone numbers, timings, 24×7 emergency availability, departments, and OPD fees in `₹`.
- **Role-Based Portals**:
  - **Patient Portal**: Register, search doctors & hospitals, book appointments, search appointment history, and cancel bookings (releasing slots automatically).
  - **Doctor Portal**: Manage profile details, add/remove upcoming date & time slots (past dates blocked), and update appointment status & clinical notes.
  - **Admin Console**: Full management over Mandya doctors, surrounding hospitals/clinics, patient roster, all appointments, and system activity audit logs.

## Architecture & Java OOP Concepts

The Java Spring Boot backend (`backend-java/src/main/java/com/medvista/`) implements all required object-oriented and enterprise patterns:

- **Inheritance & Abstraction**: Abstract parent class `Person` (`@MappedSuperclass`) defines `getRoleSummary()` and `validateProfileIntegrity()`, extended by `Doctor` and `Patient`. `Schedulable` defines the scheduling service contract.
- **Encapsulation**: Private entity and model fields with validated getters and setters across `Person`, `Doctor`, `Patient`, `HospitalClinic`, `DoctorAvailability`, and `Appointment`.
- **Polymorphism**: `Doctor` and `Patient` override `getRoleSummary()` and `displayProfile()`, processed uniformly in `ClinicRegistryService.formatDirectorySummaries(...)`.
- **Collections**: `ArrayList` and `HashMap` (`registeredDoctorsList`, `doctorByCodeMap`, `appointmentsByDoctorMap`, specialization counters) in `ClinicRegistryService` and `AppointmentService`.
- **Exception Handling**: `try-catch-finally`, `throw`, `throws`, `@RestControllerAdvice` (`GlobalExceptionHandler`), and custom exceptions:
  - `DoctorNotFoundException`
  - `PatientNotFoundException`
  - `SlotNotAvailableException`
  - `AppointmentNotFoundException`
  - `DuplicateRegistrationException`

## Database Schema

MySQL 8.0+ DDL and sample records are located in:
- `database/schema.sql` (`users`, `hospitals_clinics`, `doctors`, `patients`, `doctor_availability`, `appointments`, `activity_logs`)
- `database/seed.sql` (sample surrounding Mandya hospitals, clinics, and specialists across all 7 taluks)

## Running Locally with Java Spring Boot & MySQL

1. **Create MySQL Database**:
   ```bash
   mysql -u root -p < database/schema.sql
   mysql -u root -p < database/seed.sql
   ```

2. **Set Environment Variables**:
   ```bash
   export DB_URL="jdbc:mysql://localhost:3306/medvista_db?useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=UTC"
   export DB_USERNAME="your_mysql_user"
   export DB_PASSWORD="your_mysql_password"
   export JWT_SECRET="replace-with-a-long-random-256-bit-secret"
   ```

3. **Run the Spring Boot API (Maven)**:
   ```bash
   cd backend-java
   mvn spring-boot:run
   ```
   The REST API starts on `http://localhost:8080`.

## Running the Live Interactive Web Preview

1. Install dependencies and start the full-stack server on port `3000`:
   ```bash
   npm install
   npm run dev
   ```
2. Open `http://localhost:3000` in your browser.
3. **First-Run Admin Setup**: Open the **Sign In** dialog -> **Admin** tab to claim the clinic administrator account (or configure `ADMIN_EMAIL` and `ADMIN_PASSCODE` in environment variables).
4. Register as a **Patient** or **Doctor** directly from the portal to test booking, calendar slot selection, search, cancellation, and schedule management with persistent database storage.

## Key REST API Endpoints

- `POST /api/auth/login` — Authenticate Admin, Doctor, or Patient
- `POST /api/auth/register/patient` — Register a patient with validation & duplicate check
- `POST /api/auth/register/doctor` — Register a doctor across Mandya's 7 taluks
- `GET /api/doctors` — Search Mandya doctors by name, ID, phone, specialization, or taluk
- `GET /api/hospitals` — Search surrounding Mandya hospitals & clinics by taluk, facility type, or keyword
- `GET /api/doctors/:id/slots` — View available and booked time slots
- `POST /api/doctors/:id/slots` — Add availability slots (Doctor/Admin)
- `POST /api/appointments` — Book an appointment (prevents past dates & double booking)
- `GET /api/appointments/search` — Role-scoped search by ID, doctor, patient, date, or status
- `POST /api/appointments/:code/cancel` — Cancel appointment & release slot
- `PATCH /api/appointments/:code/status` — Update appointment status (Doctor/Admin)
- `GET /api/admin/overview`, `POST /api/admin/hospitals`, `DELETE /api/admin/hospitals/:id` — Admin overview & hospital/doctor management
