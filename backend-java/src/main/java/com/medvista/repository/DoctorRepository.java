package com.medvista.repository;

import com.medvista.model.Doctor;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface DoctorRepository extends JpaRepository<Doctor, Long> {
    Optional<Doctor> findByEmail(String email);
    Optional<Doctor> findByDoctorCode(String doctorCode);
    Optional<Doctor> findByUserId(Long userId);
    boolean existsByEmail(String email);
    List<Doctor> findByFullNameContainingIgnoreCaseOrSpecializationContainingIgnoreCase(String name, String specialization);
}
