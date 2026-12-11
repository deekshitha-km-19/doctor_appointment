-- MedVista Mandya District Doctor Appointment Booking System
-- Sample Surrounding Hospitals, Clinics & Specialists across all 7 Mandya Taluks (INR)

USE medvista_db;

INSERT INTO hospitals_clinics (
  facility_code, name, facility_type, taluk, address, landmark, pincode, phone, timings, emergency_available, departments, opd_fee_inr
)
VALUES
  ('FAC-MDY01', 'MIMS Teaching Hospital (Mandya Institute of Medical Sciences)', 'Medical College Hospital', 'Mandya', 'NH-275, Bengaluru–Mysuru Main Road, Mandya', 'Near Silver Jubilee Park', '571401', '08232-222086 / 231003', '24×7 Emergency · OPD 09:00 AM – 04:00 PM', TRUE, 'Cardiology, General Medicine, Surgery, OBG, Pediatrics, Orthopedics, ENT', 20.00),
  ('FAC-MDY02', 'Mandya Heart & Multispeciality Clinic', 'Multispeciality Hospital', 'Mandya', 'MC Road, Mandya', 'Near Sanjay Circle', '571401', '+91 8232 224101', 'Mon–Sat · 09:00 AM – 08:30 PM', TRUE, 'Cardiology, Diabetology, Diagnostics, ECG & Echo', 650.00),
  ('FAC-MDY03', 'Cauvery Women & Child Care Hospital', 'Specialty Clinic', 'Mandya', '100 Feet Road, Vidyanagar, Mandya', 'Opposite Vidyanagar Water Tank', '571401', '+91 8232 224102', 'Mon–Sat · 09:30 AM – 07:30 PM', TRUE, 'Obstetrics & Gynecology, Pediatrics, Neonatal Care', 550.00),
  ('FAC-MDR01', 'Maddur Taluk General Hospital', 'Government Hospital', 'Maddur', 'Leelavathi Extension, LIC Road, Maddur', 'Near Old Taluk Office', '571428', '+91 8232 232108 · Emergency 108', '24×7 Emergency · OPD 09:00 AM – 04:00 PM', TRUE, 'General Medicine, Maternity, Pediatrics, Emergency Trauma', 20.00),
  ('FAC-MDR02', 'Shimsha Health & Diagnostic Centre', 'Multispeciality Hospital', 'Maddur', 'Bengaluru–Mysuru Highway, Pete Beedi, Maddur', 'Near Shimsha Bridge Circle', '571428', '+91 8232 232210', 'Mon–Sat · 09:00 AM – 08:00 PM', FALSE, 'General Medicine, Internal Medicine, Lab & Ultrasound', 450.00),
  ('FAC-MLV01', 'Malavalli Taluk Government Hospital', 'Government Hospital', 'Malavalli', 'Kollegal Main Road, Malavalli', 'Opposite Taluk Office', '571430', '+91 8231 242100 · Emergency 108', '24×7 Emergency · OPD 09:00 AM – 04:00 PM', TRUE, 'General Medicine, Orthopedics, Maternity, Emergency', 20.00),
  ('FAC-MLV02', 'Malavalli Skin & Care Clinic', 'Specialty Clinic', 'Malavalli', 'Sultan Road, Malavalli', 'Near KSRTC Bus Stand', '571430', '+91 8231 242315', 'Mon–Sat · 10:00 AM – 07:00 PM', FALSE, 'Dermatology, Pediatric Skin Care, Allergy Testing', 500.00),
  ('FAC-PDV01', 'Pandavapura Sub-Division Hospital', 'Government Hospital', 'Pandavapura', 'Old SBM Road, Pandavapura', 'Near Pandavapura Bus Terminal', '571434', '+91 8236 255104 · Emergency 108', '24×7 Emergency · OPD 09:00 AM – 04:00 PM', TRUE, 'General Medicine, Pediatrics, OBG, Emergency Care', 20.00),
  ('FAC-PDV02', 'Pandavapura Child Wellness Clinic', 'Specialty Clinic', 'Pandavapura', 'Railway Station Road, Pandavapura', 'Near Railway Gate Circle', '571434', '+91 8236 255118', 'Mon–Sat · 09:30 AM – 07:30 PM', FALSE, 'Pediatrics, Vaccination, Adolescent Care', 450.00),
  ('FAC-SRP01', 'Srirangapatna Taluk General Hospital', 'Government Hospital', 'Srirangapatna', 'Mysore–Bengaluru Highway, Srirangapatna', 'Near Srirangapatna Fort', '571438', '08236-293501', '24×7 Emergency · OPD 09:00 AM – 04:00 PM', TRUE, 'General Medicine, Trauma, Maternity, Dental', 20.00),
  ('FAC-SRP02', 'Ranganatha Neuro & Spine Care', 'Specialty Clinic', 'Srirangapatna', 'Main Road, Srirangapatna', 'Near Fort Gate', '571438', '+91 8236 252440', 'Mon–Sat · 09:30 AM – 07:00 PM', FALSE, 'Neurology, Migraine Clinic, Spine Rehab', 750.00),
  ('FAC-KRP01', 'Krishnarajapet (K.R. Pet) Taluk Hospital', 'Government Hospital', 'Krishnarajapet', 'Hospital Circle, K.R. Pet', 'Near Mini Vidhana Soudha', '571426', '+91 8230 262100', '24×7 Emergency · OPD 09:00 AM – 04:00 PM', TRUE, 'General Medicine, Surgery, Maternity, Pediatrics', 20.00),
  ('FAC-KRP02', 'Hemavathi Ortho & Joint Clinic', 'Multispeciality Hospital', 'Krishnarajapet', 'TB Circle, Hassan Road, K.R. Pet', 'Near TB Circle', '571426', '+91 8230 262305', 'Mon–Sat · 09:00 AM – 08:00 PM', TRUE, 'Orthopedics, Physiotherapy, Fracture & X-Ray Unit', 600.00),
  ('FAC-NGM01', 'Adichunchanagiri Hospital & Research Centre (AIMS)', 'Medical College Hospital', 'Nagamangala', 'B.G. Nagara, Bellur, NH-75, Nagamangala Taluk', 'Near Sri Adichunchanagiri Kshetra', '571448', '08234-287433 / 287436', '24×7 Emergency · OPD 09:00 AM – 04:30 PM', TRUE, 'Cardiology, Neurology, Orthopedics, ENT, General Medicine, ICU', 100.00),
  ('FAC-NGM02', 'Nagamangala ENT & Allergy Centre', 'Specialty Clinic', 'Nagamangala', 'BM Road, Nagamangala', 'Opposite Taluk Office', '571432', '+91 8234 286412', 'Mon–Sat · 09:30 AM – 07:30 PM', FALSE, 'ENT & Head-Neck, Audiology, Sinus Care', 450.00);
