package com.medvista.service;

import com.medvista.exception.DoctorNotFoundException;
import com.medvista.model.Appointment;
import com.medvista.model.Doctor;
import com.medvista.model.Patient;
import com.medvista.model.Person;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Demonstrates Java Collections (ArrayList, HashMap), Polymorphism (Person hierarchy),
 * and explicit try-catch-finally / throw / throws exception handling.
 */
@Service
public class ClinicRegistryService {

    private final ArrayList<Doctor> registeredDoctorsList = new ArrayList<>();
    private final HashMap<String, Doctor> doctorByCodeMap = new HashMap<>();
    private final HashMap<Long, ArrayList<Appointment>> appointmentsByDoctorMap = new HashMap<>();

    public synchronized void refreshDoctorCache(List<Doctor> doctors) {
        registeredDoctorsList.clear();
        doctorByCodeMap.clear();
        for (Doctor doctor : doctors) {
            registeredDoctorsList.add(doctor);
            doctorByCodeMap.put(doctor.getDoctorCode(), doctor);
        }
    }

    public synchronized Doctor findCachedDoctorByCode(String doctorCode) throws DoctorNotFoundException {
        boolean lookupCompleted = false;
        try {
            Doctor doctor = doctorByCodeMap.get(doctorCode);
            if (doctor == null) {
                throw new DoctorNotFoundException("Doctor not found for code: " + doctorCode);
            }
            lookupCompleted = true;
            return doctor;
        } finally {
            // Guaranteed cleanup/audit hook in finally block
            if (!lookupCompleted) {
                doctorByCodeMap.remove(null);
            }
        }
    }

    public synchronized void indexAppointment(Appointment appointment) {
        Long doctorId = appointment.getDoctor().getId();
        appointmentsByDoctorMap.computeIfAbsent(doctorId, k -> new ArrayList<>()).add(appointment);
    }

    public synchronized ArrayList<Doctor> getDoctorsSnapshot() {
        return new ArrayList<>(registeredDoctorsList);
    }

    public synchronized Map<String, Integer> getSpecializationCounts() {
        HashMap<String, Integer> counts = new HashMap<>();
        for (Doctor doc : registeredDoctorsList) {
            counts.merge(doc.getSpecialization(), 1, Integer::sum);
        }
        return counts;
    }

    /**
     * Polymorphism demonstration: processes Doctor and Patient uniformly via Person reference.
     */
    public ArrayList<String> formatDirectorySummaries(List<Doctor> doctors, List<Patient> patients) {
        ArrayList<Person> people = new ArrayList<>();
        people.addAll(doctors);
        people.addAll(patients);

        ArrayList<String> summaries = new ArrayList<>();
        for (Person person : people) {
            summaries.add(person.getRoleSummary() + " :: " + person.displayProfile());
        }
        return summaries;
    }
}
