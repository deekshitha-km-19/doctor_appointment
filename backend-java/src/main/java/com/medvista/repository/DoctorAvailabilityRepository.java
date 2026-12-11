package com.medvista.repository;

import com.medvista.model.DoctorAvailability;
import org.springframework.data.jpa.repository.JpaRepository;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface DoctorAvailabilityRepository extends JpaRepository<DoctorAvailability, Long> {
    List<DoctorAvailability> findByDoctorIdAndAvailableDateOrderBySlotTimeAsc(Long doctorId, LocalDate date);
    List<DoctorAvailability> findByDoctorIdAndAvailableDateGreaterThanEqualOrderByAvailableDateAscSlotTimeAsc(Long doctorId, LocalDate fromDate);
    Optional<DoctorAvailability> findByDoctorIdAndAvailableDateAndSlotTime(Long doctorId, LocalDate date, String slotTime);
}
