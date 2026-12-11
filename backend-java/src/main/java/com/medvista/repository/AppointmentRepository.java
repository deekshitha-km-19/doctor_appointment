package com.medvista.repository;

import com.medvista.model.Appointment;
import com.medvista.model.AppointmentStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface AppointmentRepository extends JpaRepository<Appointment, Long> {
    Optional<Appointment> findByAppointmentCode(String appointmentCode);
    List<Appointment> findByPatientIdOrderByAppointmentDateDescSlotTimeAsc(Long patientId);
    List<Appointment> findByDoctorIdOrderByAppointmentDateAscSlotTimeAsc(Long doctorId);
    List<Appointment> findByStatusOrderByAppointmentDateAscSlotTimeAsc(AppointmentStatus status);
    boolean existsByDoctorIdAndAppointmentDateAndSlotTimeAndStatusNot(
            Long doctorId, LocalDate date, String slotTime, AppointmentStatus excludedStatus);
}
