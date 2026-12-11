package com.medvista.controller;

import com.medvista.model.Doctor;
import com.medvista.model.DoctorAvailability;
import com.medvista.repository.DoctorAvailabilityRepository;
import com.medvista.service.DoctorService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/doctors")
public class DoctorController {

    private final DoctorService doctorService;
    private final DoctorAvailabilityRepository availabilityRepository;

    public DoctorController(DoctorService doctorService,
                            DoctorAvailabilityRepository availabilityRepository) {
        this.doctorService = doctorService;
        this.availabilityRepository = availabilityRepository;
    }

    public record SlotRequest(
            @NotNull @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate availableDate,
            @NotBlank String slotTime) {}

    public record UpdateProfileRequest(
            @NotBlank String fullName,
            @NotBlank String phone,
            @NotBlank String specialization,
            @NotBlank String taluk,
            @NotBlank String clinicName,
            @NotBlank String clinicAddress,
            int experienceYears,
            BigDecimal consultationFeeInr,
            String qualification,
            String bio) {}

    @GetMapping
    public List<Map<String, Object>> listDoctors(
            @RequestParam(required = false) String query,
            @RequestParam(required = false) String specialization,
            @RequestParam(required = false) String taluk) {
        return doctorService.searchDoctors(query, specialization, taluk).stream()
                .map(d -> {
                    Map<String, Object> item = new HashMap<>();
                    item.put("id", d.getId());
                    item.put("doctorCode", d.getDoctorCode());
                    item.put("fullName", d.getFullName());
                    item.put("specialization", d.getSpecialization());
                    item.put("taluk", d.getTaluk().getDisplayName());
                    item.put("clinicName", d.getClinicName());
                    item.put("clinicAddress", d.getClinicAddress());
                    item.put("experienceYears", d.getExperienceYears());
                    item.put("consultationFeeInr", d.getConsultationFeeInr());
                    item.put("qualification", d.getQualification());
                    item.put("bio", d.getBio() != null ? d.getBio() : "");
                    return item;
                })
                .toList();
    }

    @GetMapping("/{id}/slots")
    public List<Map<String, Object>> getDoctorSlots(
            @PathVariable Long id,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date) {
        LocalDate effectiveDate = date != null ? date : LocalDate.now();
        List<DoctorAvailability> slots = date != null
                ? availabilityRepository.findByDoctorIdAndAvailableDateOrderBySlotTimeAsc(id, date)
                : availabilityRepository.findByDoctorIdAndAvailableDateGreaterThanEqualOrderByAvailableDateAscSlotTimeAsc(id, effectiveDate);

        return slots.stream()
                .map(s -> Map.<String, Object>of(
                        "id", s.getId(),
                        "availableDate", s.getAvailableDate().toString(),
                        "slotTime", s.getSlotTime(),
                        "available", s.isAvailable()
                ))
                .toList();
    }

    @PostMapping("/{id}/slots")
    @PreAuthorize("hasAnyRole('DOCTOR','ADMIN')")
    public ResponseEntity<DoctorAvailability> addSlot(@PathVariable Long id,
                                                      @Valid @RequestBody SlotRequest req) {
        return ResponseEntity.ok(doctorService.addAvailabilitySlot(id, req.availableDate(), req.slotTime()));
    }

    @PutMapping("/{id}")
    @PreAuthorize("hasAnyRole('DOCTOR','ADMIN')")
    public Doctor updateProfile(@PathVariable Long id,
                                @Valid @RequestBody UpdateProfileRequest req,
                                Authentication auth) {
        Doctor existing = doctorService.getDoctorById(id);
        Long currentUserId = (Long) auth.getPrincipal();
        boolean isAdmin = auth.getAuthorities().stream()
                .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));

        if (!isAdmin && (existing.getUser() == null || !existing.getUser().getId().equals(currentUserId))) {
            throw new org.springframework.security.access.AccessDeniedException("Cannot edit another doctor's profile");
        }

        return doctorService.updateDoctor(id, req.fullName(), req.phone(), req.specialization(),
                req.taluk(), req.clinicName(), req.clinicAddress(),
                req.experienceYears(), req.consultationFeeInr(), req.qualification(), req.bio());
    }
}
