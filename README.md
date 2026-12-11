# MedVista — Doctor Appointment Booking System

A full-stack healthcare appointment booking and clinic management platform featuring a **React + TypeScript + Tailwind CSS** web frontend, a **Java Spring Boot + MySQL** backend deliverable (`backend-java/` and `database/`), and a live persistent **Node/Express + SQLite** runtime server (`server.ts`) for immediate preview execution.

## Architecture & Java OOP Concepts

The Java Spring Boot backend (`backend-java/src/main/java/com/medvista/`) implements all required object-oriented and enterprise patterns:

- **Inheritance & Abstraction**: Abstract parent class `Person` (`@MappedSuperclass`) defines `getRoleSummary()` and `validateProfileIntegrity()`, extended by `Doctor` and `Patient`. `Schedulable` defines the scheduling service contract.
- **Encapsulation**: Private entity and model fields with validated getters and setters across `Person`, `Doctor`, `Patient`, `DoctorAvailability`, and `Appointment`.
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
- `database/schema.sql` (`users`, `doctors`, `patients`, `doctor_availability`, `appointments`, `activity_logs`)
- `database/seed.sql` (sample specialists and upcoming availability slots)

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
- `POST /api/auth/register/doctor` — Register a doctor with validation & duplicate check
- `GET /api/doctors` — Search doctors by name or specialization
- `GET /api/doctors/:id/slots` — View available and booked time slots
- `POST /api/doctors/:id/slots` — Add availability slots (Doctor/Admin)
- `POST /api/appointments` — Book an appointment (prevents past dates & double booking)
- `GET /api/appointments/search` — Role-scoped search by ID, doctor, patient, date, or status
- `POST /api/appointments/:code/cancel` — Cancel appointment & release slot
- `PATCH /api/appointments/:code/status` — Update appointment status (Doctor/Admin)
- `GET /api/admin/patients` & `GET /api/admin/activity` — Admin patient roster & activity audit log
