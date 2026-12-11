package com.medvista.controller;

import com.medvista.model.*;
import com.medvista.repository.*;
import com.medvista.security.JwtTokenProvider;
import com.medvista.service.DoctorService;
import com.medvista.service.PatientService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.ResponseEntity;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final UserRepository userRepository;
    private final PatientService patientService;
    private final DoctorService doctorService;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;

    public AuthController(UserRepository userRepository,
                          PatientService patientService,
                          DoctorService doctorService,
                          PasswordEncoder passwordEncoder,
                          JwtTokenProvider jwtTokenProvider) {
        this.userRepository = userRepository;
        this.patientService = patientService;
        this.doctorService = doctorService;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenProvider = jwtTokenProvider;
    }

    public record LoginRequest(@NotBlank @Email String email, @NotBlank String password) {}

    public record PatientRegisterRequest(
            @NotBlank String fullName,
            @Min(0) @Max(130) int age,
            @NotBlank String gender,
            @NotBlank @Email String email,
            @NotBlank String phone,
            @NotBlank @Size(min = 6) String password) {}

    public record DoctorRegisterRequest(
            @NotBlank String fullName,
            @NotBlank @Email String email,
            @NotBlank String phone,
            @NotBlank String specialization,
            @NotBlank String taluk,
            @NotBlank String clinicName,
            @NotBlank String clinicAddress,
            @Min(0) @Max(70) int experienceYears,
            BigDecimal consultationFeeInr,
            String qualification,
            String bio,
            @NotBlank @Size(min = 6) String password) {}

    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(@Valid @RequestBody LoginRequest request) {
        User user = userRepository.findByEmail(request.email().trim().toLowerCase())
                .orElseThrow(() -> new IllegalArgumentException("Invalid email or password"));

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid email or password");
        }

        String token = jwtTokenProvider.generateToken(user.getId(), user.getEmail(), user.getRole().name());
        return ResponseEntity.ok(Map.of(
                "token", token,
                "userId", user.getId(),
                "email", user.getEmail(),
                "role", user.getRole().name()
        ));
    }

    @PostMapping("/register/patient")
    public ResponseEntity<Map<String, Object>> registerPatient(@Valid @RequestBody PatientRegisterRequest req) {
        Patient patient = patientService.registerPatient(
                req.fullName(), req.age(), req.gender(), req.email(), req.phone(), req.password());
        String token = jwtTokenProvider.generateToken(
                patient.getUser().getId(), patient.getEmail(), Role.PATIENT.name());

        return ResponseEntity.ok(Map.of(
                "token", token,
                "patientCode", patient.getPatientCode(),
                "fullName", patient.getFullName(),
                "role", Role.PATIENT.name()
        ));
    }

    @PostMapping("/register/doctor")
    public ResponseEntity<Map<String, Object>> registerDoctor(@Valid @RequestBody DoctorRegisterRequest req) {
        Doctor doctor = doctorService.registerDoctor(
                req.fullName(), req.email(), req.phone(), req.specialization(),
                req.taluk(), req.clinicName(), req.clinicAddress(),
                req.experienceYears(), req.consultationFeeInr(), req.qualification(), req.bio(),
                req.password(), null, Role.DOCTOR.name());
        String token = jwtTokenProvider.generateToken(
                doctor.getUser().getId(), doctor.getEmail(), Role.DOCTOR.name());

        return ResponseEntity.ok(Map.of(
                "token", token,
                "doctorCode", doctor.getDoctorCode(),
                "fullName", doctor.getFullName(),
                "taluk", doctor.getTaluk().getDisplayName(),
                "role", Role.DOCTOR.name()
        ));
    }
}
