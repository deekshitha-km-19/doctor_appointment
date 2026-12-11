package com.medvista.controller;

import com.medvista.model.Appointment;
import com.medvista.model.AppointmentStatus;
import com.medvista.model.Patient;
import com.medvista.repository.AppointmentRepository;
import com.medvista.repository.DoctorRepository;
import com.medvista.repository.PatientRepository;
import com.medvista.service.AppointmentService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/appointments")
public class AppointmentController {

    private final AppointmentService appointmentService;
    private final AppointmentRepository appointmentRepository;
    private final PatientRepository patientRepository;
    private final DoctorRepository doctorRepository;

    public AppointmentController(AppointmentService appointmentService,
                                 AppointmentRepository appointmentRepository,
                                 PatientRepository patientRepository,
                                 DoctorRepository doctorRepository) {
        this.appointmentService = appointmentService;
        this.appointmentRepository = appointmentRepository;
        this.patientRepository = patientRepository;
        this.doctorRepository = doctorRepository;
    }

    public record BookRequest(
            @NotNull Long doctorId,
            @NotNull Long availabilityId,
            @NotBlank String reason) {}

    public record StatusRequest(
            @NotNull AppointmentStatus status,
            String clinicalNotes) {}

    @PostMapping
    @PreAuthorize("hasRole('PATIENT')")
    public ResponseEntity<Map<String, Object>> book(@Valid @RequestBody BookRequest req, Authentication auth) {
        Long userId = (Long) auth.getPrincipal();
        Patient patient = patientRepository.findByUserId(userId)
                .orElseThrow(() -> new IllegalArgumentException("Patient profile not found for current user"));

        Appointment appt = appointmentService.bookAppointment(req.doctorId(), patient.getId(), req.availabilityId(), req.reason());
        return ResponseEntity.ok(toSummary(appt));
    }

    @GetMapping("/search")
    public List<Map<String, Object>> search(
            @RequestParam(required = false) String appointmentCode,
            @RequestParam(required = false) String doctorName,
            @RequestParam(required = false) String patientName,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date,
            @RequestParam(required = false) String status,
            Authentication auth) {
        Long userId = (Long) auth.getPrincipal();
        String role = auth.getAuthorities().iterator().next().getAuthority();

        List<Appointment> matches = appointmentService.searchAppointments(appointmentCode, doctorName, patientName, date, status);
        return matches.stream()
                .filter(a -> {
                    if (role.equals("ROLE_ADMIN")) return true;
                    if (role.equals("ROLE_DOCTOR")) return a.getDoctor().getUser() != null && a.getDoctor().getUser().getId().equals(userId);
                    return a.getPatient().getUser().getId().equals(userId);
                })
                .map(this::toSummary)
                .toList();
    }

    @PostMapping("/{appointmentCode}/cancel")
    public ResponseEntity<Map<String, Object>> cancel(@PathVariable String appointmentCode, Authentication auth) {
        Long userId = (Long) auth.getPrincipal();
        String role = auth.getAuthorities().iterator().next().getAuthority().replace("ROLE_", "");

        Appointment existing = appointmentRepository.findByAppointmentCode(appointmentCode)
                .orElseThrow(() -> new com.medvista.exception.AppointmentNotFoundException("Appointment not found: " + appointmentCode));

        if (role.equals("PATIENT") && !existing.getPatient().getUser().getId().equals(userId)) {
            throw new AccessDeniedException("You can only cancel your own appointments");
        }
        if (role.equals("DOCTOR") && (existing.getDoctor().getUser() == null || !existing.getDoctor().getUser().getId().equals(userId))) {
            throw new AccessDeniedException("You can only manage your own schedule");
        }

        Appointment cancelled = appointmentService.cancelAppointment(appointmentCode, userId, role);
        return ResponseEntity.ok(toSummary(cancelled));
    }

    @PatchMapping("/{appointmentCode}/status")
    @PreAuthorize("hasAnyRole('DOCTOR','ADMIN')")
    public ResponseEntity<Map<String, Object>> updateStatus(@PathVariable String appointmentCode,
                                                            @Valid @RequestBody StatusRequest req,
                                                            Authentication auth) {
        Long userId = (Long) auth.getPrincipal();
        String role = auth.getAuthorities().iterator().next().getAuthority().replace("ROLE_", "");
        Appointment updated = appointmentService.updateAppointmentStatus(
                appointmentCode, req.status(), req.clinicalNotes(), userId, role);
        return ResponseEntity.ok(toSummary(updated));
    }

    private Map<String, Object> toSummary(Appointment a) {
        return Map.ofEntries(
                Map.entry("id", a.getId()),
                Map.entry("appointmentCode", a.getAppointmentCode()),
                Map.entry("doctorId", a.getDoctor().getId()),
                Map.entry("doctorName", a.getDoctor().getFullName()),
                Map.entry("specialization", a.getDoctor().getSpecialization()),
                Map.entry("taluk", a.getDoctor().getTaluk().getDisplayName()),
                Map.entry("clinicName", a.getDoctor().getClinicName()),
                Map.entry("consultationFeeInr", a.getDoctor().getConsultationFeeInr()),
                Map.entry("patientId", a.getPatient().getId()),
                Map.entry("patientName", a.getPatient().getFullName()),
                Map.entry("appointmentDate", a.getAppointmentDate().toString()),
                Map.entry("slotTime", a.getSlotTime()),
                Map.entry("reason", a.getReason()),
                Map.entry("status", a.getStatus().name())
        );
    }
}
