package com.medvista.controller;

import com.medvista.model.HospitalClinic;
import com.medvista.model.MandyaTaluk;
import com.medvista.repository.HospitalClinicRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/hospitals")
public class HospitalClinicController {

    private final HospitalClinicRepository repository;

    public HospitalClinicController(HospitalClinicRepository repository) {
        this.repository = repository;
    }

    public record CreateHospitalRequest(
            @NotBlank String name,
            @NotBlank String facilityType,
            @NotBlank String taluk,
            @NotBlank String address,
            @NotBlank String landmark,
            @NotBlank String pincode,
            @NotBlank String phone,
            @NotBlank String timings,
            boolean emergencyAvailable,
            @NotBlank String departments,
            BigDecimal opdFeeInr) {}

    @GetMapping
    public List<HospitalClinic> list(
            @RequestParam(required = false) String taluk,
            @RequestParam(required = false) String facilityType,
            @RequestParam(required = false) String query) {
        return repository.findAll().stream()
                .filter(h -> taluk == null || taluk.isBlank() || taluk.equalsIgnoreCase("All")
                        || h.getTaluk().getDisplayName().equalsIgnoreCase(taluk.trim()))
                .filter(h -> facilityType == null || facilityType.isBlank() || facilityType.equalsIgnoreCase("All")
                        || h.getFacilityType().equalsIgnoreCase(facilityType.trim()))
                .filter(h -> query == null || query.isBlank()
                        || h.getName().toLowerCase().contains(query.trim().toLowerCase())
                        || h.getDepartments().toLowerCase().contains(query.trim().toLowerCase())
                        || h.getAddress().toLowerCase().contains(query.trim().toLowerCase()))
                .toList();
    }

    @PostMapping
    @PreAuthorize("hasRole('ADMIN')")
    public ResponseEntity<HospitalClinic> create(@Valid @RequestBody CreateHospitalRequest req) {
        HospitalClinic facility = new HospitalClinic();
        facility.setFacilityCode("FAC-" + UUID.randomUUID().toString().substring(0, 6).toUpperCase());
        facility.setName(req.name().trim());
        facility.setFacilityType(req.facilityType().trim());
        facility.setTaluk(MandyaTaluk.fromString(req.taluk()));
        facility.setAddress(req.address().trim());
        facility.setLandmark(req.landmark().trim());
        facility.setPincode(req.pincode().trim());
        facility.setPhone(req.phone().trim());
        facility.setTimings(req.timings().trim());
        facility.setEmergencyAvailable(req.emergencyAvailable());
        facility.setDepartments(req.departments().trim());
        facility.setOpdFeeInr(req.opdFeeInr() != null ? req.opdFeeInr() : BigDecimal.valueOf(100));
        return ResponseEntity.ok(repository.save(facility));
    }
}
