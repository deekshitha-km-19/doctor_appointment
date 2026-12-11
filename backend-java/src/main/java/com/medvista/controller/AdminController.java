package com.medvista.controller;

import com.medvista.model.ActivityLog;
import com.medvista.model.Doctor;
import com.medvista.model.Role;
import com.medvista.repository.ActivityLogRepository;
import com.medvista.service.DoctorService;
import com.medvista.service.PatientService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final DoctorService doctorService;
    private final PatientService patientService;
    private final ActivityLogRepository activityLogRepository;

    public AdminController(DoctorService doctorService,
                           PatientService patientService,
                           ActivityLogRepository activityLogRepository) {
        this.doctorService = doctorService;
        this.patientService = patientService;
        this.activityLogRepository = activityLogRepository;
    }

    public record CreateDoctorRequest(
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

    @PostMapping("/doctors")
    public Doctor addDoctor(@Valid @RequestBody CreateDoctorRequest req, Authentication auth) {
        Long adminUserId = (Long) auth.getPrincipal();
        return doctorService.registerDoctor(
                req.fullName(), req.email(), req.phone(), req.specialization(),
                req.taluk(), req.clinicName(), req.clinicAddress(),
                req.experienceYears(), req.consultationFeeInr(), req.qualification(), req.bio(),
                req.password(), adminUserId, Role.ADMIN.name());
    }

    @DeleteMapping("/doctors/{id}")
    public ResponseEntity<Map<String, String>> deleteDoctor(@PathVariable Long id, Authentication auth) {
        Long adminUserId = (Long) auth.getPrincipal();
        doctorService.removeDoctor(id, adminUserId);
        return ResponseEntity.ok(Map.of("message", "Doctor removed successfully"));
    }

    @GetMapping("/patients")
    public List<Map<String, Object>> listPatients() {
        return patientService.getAllPatients().stream()
                .map(p -> Map.<String, Object>of(
                        "id", p.getId(),
                        "patientCode", p.getPatientCode(),
                        "fullName", p.getFullName(),
                        "age", p.getAge(),
                        "gender", p.getGender(),
                        "email", p.getEmail(),
                        "phone", p.getPhone()
                ))
                .toList();
    }

    @GetMapping("/activity")
    public List<ActivityLog> getSystemActivity() {
        return activityLogRepository.findTop50ByOrderByCreatedAtDesc();
    }
}
