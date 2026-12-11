package com.medvista.service;

import com.medvista.exception.AppointmentNotFoundException;
import com.medvista.exception.DoctorNotFoundException;
import com.medvista.exception.PatientNotFoundException;
import com.medvista.exception.SlotNotAvailableException;
import com.medvista.model.*;
import com.medvista.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

@Service
public class AppointmentService implements Schedulable {

    private final AppointmentRepository appointmentRepository;
    private final DoctorRepository doctorRepository;
    private final PatientRepository patientRepository;
    private final DoctorAvailabilityRepository availabilityRepository;
    private final ActivityLogRepository activityLogRepository;
    private final ClinicRegistryService registryService;

    public AppointmentService(AppointmentRepository appointmentRepository,
                              DoctorRepository doctorRepository,
                              PatientRepository patientRepository,
                              DoctorAvailabilityRepository availabilityRepository,
                              ActivityLogRepository activityLogRepository,
                              ClinicRegistryService registryService) {
        this.appointmentRepository = appointmentRepository;
        this.doctorRepository = doctorRepository;
        this.patientRepository = patientRepository;
        this.availabilityRepository = availabilityRepository;
        this.activityLogRepository = activityLogRepository;
        this.registryService = registryService;
    }

    @Override
    @Transactional
    public Appointment bookAppointment(Long doctorId, Long patientId, Long availabilityId, String reason)
            throws DoctorNotFoundException, PatientNotFoundException, SlotNotAvailableException {

        Doctor doctor = doctorRepository.findById(doctorId)
                .orElseThrow(() -> new DoctorNotFoundException("Doctor not found with ID: " + doctorId));

        Patient patient = patientRepository.findById(patientId)
                .orElseThrow(() -> new PatientNotFoundException("Patient not found with ID: " + patientId));

        DoctorAvailability slot = availabilityRepository.findById(availabilityId)
                .orElseThrow(() -> new SlotNotAvailableException("Requested availability slot does not exist"));

        if (!slot.getDoctor().getId().equals(doctor.getId())) {
            throw new SlotNotAvailableException("Selected slot does not belong to the chosen doctor");
        }

        if (slot.getAvailableDate().isBefore(LocalDate.now())) {
            throw new SlotNotAvailableException("Cannot book appointments on past dates");
        }

        if (!slot.isAvailable() || appointmentRepository.existsByDoctorIdAndAppointmentDateAndSlotTimeAndStatusNot(
                doctor.getId(), slot.getAvailableDate(), slot.getSlotTime(), AppointmentStatus.CANCELLED)) {
            throw new SlotNotAvailableException("This time slot has already been booked");
        }

        slot.setAvailable(false);
        availabilityRepository.save(slot);

        String code = "APT-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        Appointment appointment = new Appointment(code, doctor, patient, slot, reason.trim());
        Appointment saved = appointmentRepository.save(appointment);

        registryService.indexAppointment(saved);
        activityLogRepository.save(new ActivityLog(
                patient.getUser().getId(),
                Role.PATIENT.name(),
                "APPOINTMENT_BOOKED",
                String.format("Booked %s with %s on %s at %s",
                        code, doctor.getFullName(), slot.getAvailableDate(), slot.getSlotTime())
        ));
        return saved;
    }

    @Override
    @Transactional
    public Appointment cancelAppointment(String appointmentCode, Long actorUserId, String actorRole)
            throws AppointmentNotFoundException {

        Appointment appointment = appointmentRepository.findByAppointmentCode(appointmentCode)
                .orElseThrow(() -> new AppointmentNotFoundException("Appointment not found: " + appointmentCode));

        if (appointment.getStatus() == AppointmentStatus.CANCELLED) {
            throw new IllegalArgumentException("Appointment is already cancelled");
        }

        appointment.setStatus(AppointmentStatus.CANCELLED);
        DoctorAvailability slot = appointment.getAvailability();
        if (!slot.getAvailableDate().isBefore(LocalDate.now())) {
            slot.setAvailable(true);
            availabilityRepository.save(slot);
        }

        Appointment updated = appointmentRepository.save(appointment);
        activityLogRepository.save(new ActivityLog(
                actorUserId,
                actorRole,
                "APPOINTMENT_CANCELLED",
                "Cancelled appointment " + appointmentCode + " and released slot " + slot.getSlotTime()
        ));
        return updated;
    }

    @Override
    @Transactional(readOnly = true)
    public List<Appointment> searchAppointments(String appointmentCode, String doctorName,
                                                String patientName, LocalDate date, String status) {
        List<Appointment> all = appointmentRepository.findAll();
        ArrayList<Appointment> filtered = new ArrayList<>();

        for (Appointment appt : all) {
            boolean matchesCode = appointmentCode == null || appointmentCode.isBlank()
                    || appt.getAppointmentCode().toLowerCase().contains(appointmentCode.trim().toLowerCase());
            boolean matchesDoctor = doctorName == null || doctorName.isBlank()
                    || appt.getDoctor().getFullName().toLowerCase().contains(doctorName.trim().toLowerCase());
            boolean matchesPatient = patientName == null || patientName.isBlank()
                    || appt.getPatient().getFullName().toLowerCase().contains(patientName.trim().toLowerCase());
            boolean matchesDate = date == null || appt.getAppointmentDate().equals(date);
            boolean matchesStatus = status == null || status.isBlank()
                    || appt.getStatus().name().equalsIgnoreCase(status.trim());

            if (matchesCode && matchesDoctor && matchesPatient && matchesDate && matchesStatus) {
                filtered.add(appt);
            }
        }
        return filtered;
    }

    @Transactional
    public Appointment updateAppointmentStatus(String appointmentCode, AppointmentStatus status,
                                               String clinicalNotes, Long actorUserId, String actorRole)
            throws AppointmentNotFoundException {
        Appointment appointment = appointmentRepository.findByAppointmentCode(appointmentCode)
                .orElseThrow(() -> new AppointmentNotFoundException("Appointment not found: " + appointmentCode));

        appointment.setStatus(status);
        if (clinicalNotes != null) {
            appointment.setClinicalNotes(clinicalNotes.trim());
        }
        if (status == AppointmentStatus.CANCELLED && !appointment.getAppointmentDate().isBefore(LocalDate.now())) {
            DoctorAvailability slot = appointment.getAvailability();
            slot.setAvailable(true);
            availabilityRepository.save(slot);
        }

        Appointment saved = appointmentRepository.save(appointment);
        activityLogRepository.save(new ActivityLog(
                actorUserId,
                actorRole,
                "APPOINTMENT_STATUS_UPDATED",
                "Appointment " + appointmentCode + " marked as " + status.name()
        ));
        return saved;
    }
}
