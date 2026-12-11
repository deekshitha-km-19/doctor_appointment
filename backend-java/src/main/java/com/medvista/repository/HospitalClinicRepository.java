package com.medvista.repository;

import com.medvista.model.HospitalClinic;
import com.medvista.model.MandyaTaluk;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface HospitalClinicRepository extends JpaRepository<HospitalClinic, Long> {
    List<HospitalClinic> findByTalukOrderByNameAsc(MandyaTaluk taluk);
    List<HospitalClinic> findByFacilityTypeOrderByNameAsc(String facilityType);
}
