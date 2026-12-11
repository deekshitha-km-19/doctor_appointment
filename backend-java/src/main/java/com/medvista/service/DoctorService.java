package com.medvista.service;

import com.medvista.exception.DoctorNotFoundException;
import com.medvista.exception.DuplicateRegistrationException;
import com.medvista.model.*;
import com.medvista.repository.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@Service
public class DoctorService {

    private final DoctorRepository doctorRepository;
    private final UserRepository userRepository;
    private final DoctorAvailabilityRepository availabilityRepository;
    private final ActivityLogRepository activityLogRepository;
    private final ClinicRegistryService registryService;
    private final PasswordEncoder passwordEncoder;

    public DoctorService(DoctorRepository doctorRepository,
                         UserRepository userRepository,
                         DoctorAvailabilityRepository availabilityRepository,
                         ActivityLogRepository activityLogRepository,
                         ClinicRegistryService registryService,
                         PasswordEncoder passwordEncoder) {
        this.doctorRepository = doctorRepository;
        this.userRepository = userRepository;
        this.availabilityRepository = availabilityRepository;
        this.activityLogRepository = activityLogRepository;
        this.registryService = registryService;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public Doctor registerDoctor(String fullName, String email, String phone, String specialization,
                                 String talukName, String clinicName, String clinicAddress,
                                 int experienceYears, BigDecimal consultationFeeInr,
                                 String qualification, String bio, String rawPassword,
                                 Long actorUserId, String actorRole) {
        String normalizedEmail = email.trim().toLowerCase();
        if (doctorRepository.existsByEmail(normalizedEmail) || userRepository.existsByEmail(normalizedEmail)) {
            throw new DuplicateRegistrationException("A user or doctor is already registered with email: " + normalizedEmail);
        }

        MandyaTaluk taluk = MandyaTaluk.fromString(talukName);
        User user = new User(normalizedEmail, passwordEncoder.encode(rawPassword), Role.DOCTOR);
        user = userRepository.save(user);

        String code = "DOC-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        Doctor doctor = new Doctor(code, fullName, normalizedEmail, phone,
                specialization, taluk, clinicName, clinicAddress,
                experienceYears, consultationFeeInr, qualification, bio);
        doctor.setUser(user);
        doctor.validateProfileIntegrity();

        Doctor saved = doctorRepository.save(doctor);
        registryService.refreshDoctorCache(doctorRepository.findAll());
        activityLogRepository.save(new ActivityLog(
                actorUserId != null ? actorUserId : user.getId(),
                actorRole,
                "DOCTOR_REGISTERED",
                String.format("Registered %s (%s, %s Taluk, Mandya)", saved.getFullName(), saved.getSpecialization(), taluk.getDisplayName())
        ));
        return saved;
    }

    @Transactional(readOnly = true)
    public List<Doctor> searchDoctors(String query, String specialization, String talukFilter) {
        List<Doctor> all = doctorRepository.findAll();
        registryService.refreshDoctorCache(all);
        return all.stream()
                .filter(d -> query == null || query.isBlank()
                        || d.getFullName().toLowerCase().contains(query.trim().toLowerCase())
                        || d.getSpecialization().toLowerCase().contains(query.trim().toLowerCase())
                        || d.getClinicName().toLowerCase().contains(query.trim().toLowerCase())
                        || d.getTaluk().getDisplayName().toLowerCase().contains(query.trim().toLowerCase()))
                .filter(d -> specialization == null || specialization.isBlank() || specialization.equalsIgnoreCase("All")
                        || d.getSpecialization().equalsIgnoreCase(specialization.trim()))
                .filter(d -> talukFilter == null || talukFilter.isBlank() || talukFilter.equalsIgnoreCase("All")
                        || d.getTaluk().getDisplayName().equalsIgnoreCase(talukFilter.trim()))
                .toList();
    }

    @Transactional(readOnly = true)
    public Doctor getDoctorById(Long doctorId) {
        return doctorRepository.findById(doctorId)
                .orElseThrow(() -> new DoctorNotFoundException("Doctor not found with ID: " + doctorId));
    }

    @Transactional
    public Doctor updateDoctor(Long doctorId, String fullName, String phone, String specialization,
                               String talukName, String clinicName, String clinicAddress,
                               int experienceYears, BigDecimal consultationFeeInr, String qualification, String bio) {
        Doctor doctor = getDoctorById(doctorId);
        doctor.setFullName(fullName);
        doctor.setPhone(phone);
        doctor.setSpecialization(specialization);
        doctor.setTaluk(MandyaTaluk.fromString(talukName));
        doctor.setClinicName(clinicName);
        doctor.setClinicAddress(clinicAddress);
        doctor.setExperienceYears(experienceYears);
        if (consultationFeeInr != null) {
            doctor.setConsultationFeeInr(consultationFeeInr);
        }
        if (qualification != null && !qualification.isBlank()) {
            doctor.setQualification(qualification.trim());
        }
        doctor.setBio(bio);
        doctor.validateProfileIntegrity();

        Doctor saved = doctorRepository.save(doctor);
        registryService.refreshDoctorCache(doctorRepository.findAll());
        return saved;
    }

    @Transactional
    public void removeDoctor(Long doctorId, Long adminUserId) {
        Doctor doctor = getDoctorById(doctorId);
        doctorRepository.delete(doctor);
        if (doctor.getUser() != null) {
            userRepository.delete(doctor.getUser());
        }
        registryService.refreshDoctorCache(doctorRepository.findAll());
        activityLogRepository.save(new ActivityLog(
                adminUserId, Role.ADMIN.name(), "DOCTOR_REMOVED", "Removed doctor " + doctor.getFullName()
        ));
    }

    @Transactional
    public DoctorAvailability addAvailabilitySlot(Long doctorId, LocalDate date, String slotTime) {
        if (date.isBefore(LocalDate.now())) {
            throw new IllegalArgumentException("Cannot add availability slots for past dates");
        }
        Doctor doctor = getDoctorById(doctorId);
        if (availabilityRepository.findByDoctorIdAndAvailableDateAndSlotTime(doctorId, date, slotTime).isPresent()) {
            throw new DuplicateRegistrationException("Slot already exists for " + date + " at " + slotTime);
        }
        return availabilityRepository.save(new DoctorAvailability(doctor, date, slotTime.trim()));
    }
}
