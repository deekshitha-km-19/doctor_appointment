package com.medvista.service;

import com.medvista.exception.DuplicateRegistrationException;
import com.medvista.exception.PatientNotFoundException;
import com.medvista.model.ActivityLog;
import com.medvista.model.Patient;
import com.medvista.model.Role;
import com.medvista.model.User;
import com.medvista.repository.ActivityLogRepository;
import com.medvista.repository.PatientRepository;
import com.medvista.repository.UserRepository;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
public class PatientService {

    private final PatientRepository patientRepository;
    private final UserRepository userRepository;
    private final ActivityLogRepository activityLogRepository;
    private final PasswordEncoder passwordEncoder;

    public PatientService(PatientRepository patientRepository,
                          UserRepository userRepository,
                          ActivityLogRepository activityLogRepository,
                          PasswordEncoder passwordEncoder) {
        this.patientRepository = patientRepository;
        this.userRepository = userRepository;
        this.activityLogRepository = activityLogRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Transactional
    public Patient registerPatient(String fullName, int age, String gender,
                                   String email, String phone, String rawPassword) {
        String normalizedEmail = email.trim().toLowerCase();
        if (patientRepository.existsByEmail(normalizedEmail) || userRepository.existsByEmail(normalizedEmail)) {
            throw new DuplicateRegistrationException("Email is already registered: " + normalizedEmail);
        }

        User user = new User(normalizedEmail, passwordEncoder.encode(rawPassword), Role.PATIENT);
        user = userRepository.save(user);

        String patientCode = "PAT-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase();
        Patient patient = new Patient(patientCode, user, fullName, age, gender, normalizedEmail, phone);
        patient.validateProfileIntegrity();

        Patient saved = patientRepository.save(patient);
        activityLogRepository.save(new ActivityLog(
                user.getId(), Role.PATIENT.name(), "PATIENT_REGISTERED",
                "Registered patient " + saved.getFullName() + " (" + patientCode + ")"
        ));
        return saved;
    }

    @Transactional(readOnly = true)
    public Patient getPatientById(Long id) {
        return patientRepository.findById(id)
                .orElseThrow(() -> new PatientNotFoundException("Patient not found with ID: " + id));
    }

    @Transactional(readOnly = true)
    public List<Patient> getAllPatients() {
        return patientRepository.findAll();
    }
}
