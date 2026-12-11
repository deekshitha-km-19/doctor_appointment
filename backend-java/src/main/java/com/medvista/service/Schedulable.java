package com.medvista.service;

import com.medvista.exception.AppointmentNotFoundException;
import com.medvista.exception.DoctorNotFoundException;
import com.medvista.exception.PatientNotFoundException;
import com.medvista.exception.SlotNotAvailableException;
import com.medvista.model.Appointment;
import java.time.LocalDate;
import java.util.List;

/**
 * Interface defining scheduling contract (Abstraction).
 */
public interface Schedulable {
    Appointment bookAppointment(Long doctorId, Long patientId, Long availabilityId, String reason)
            throws DoctorNotFoundException, PatientNotFoundException, SlotNotAvailableException;

    Appointment cancelAppointment(String appointmentCode, Long actorUserId, String actorRole)
            throws AppointmentNotFoundException;

    List<Appointment> searchAppointments(String appointmentCode, String doctorName,
                                         String patientName, LocalDate date, String status);
}
