package com.medvista.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "hospitals_clinics")
public class HospitalClinic {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "facility_code", nullable = false, unique = true, length = 20)
    private String facilityCode;

    @NotBlank
    @Column(nullable = false, length = 180)
    private String name;

    @NotBlank
    @Column(name = "facility_type", nullable = false, length = 60)
    private String facilityType;

    @NotNull
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private MandyaTaluk taluk;

    @NotBlank
    @Column(nullable = false, length = 255)
    private String address;

    @NotBlank
    @Column(nullable = false, length = 180)
    private String landmark;

    @NotBlank
    @Column(nullable = false, length = 10)
    private String pincode;

    @NotBlank
    @Column(nullable = false, length = 30)
    private String phone;

    @NotBlank
    @Column(nullable = false, length = 120)
    private String timings;

    @Column(name = "emergency_available", nullable = false)
    private boolean emergencyAvailable;

    @NotBlank
    @Column(nullable = false, length = 350)
    private String departments;

    @Column(name = "opd_fee_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal opdFeeInr = BigDecimal.valueOf(100.00);

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public HospitalClinic() {
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public String getFacilityCode() { return facilityCode; }
    public void setFacilityCode(String facilityCode) { this.facilityCode = facilityCode; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getFacilityType() { return facilityType; }
    public void setFacilityType(String facilityType) { this.facilityType = facilityType; }
    public MandyaTaluk getTaluk() { return taluk; }
    public void setTaluk(MandyaTaluk taluk) { this.taluk = taluk; }
    public String getAddress() { return address; }
    public void setAddress(String address) { this.address = address; }
    public String getLandmark() { return landmark; }
    public void setLandmark(String landmark) { this.landmark = landmark; }
    public String getPincode() { return pincode; }
    public void setPincode(String pincode) { this.pincode = pincode; }
    public String getPhone() { return phone; }
    public void setPhone(String phone) { this.phone = phone; }
    public String getTimings() { return timings; }
    public void setTimings(String timings) { this.timings = timings; }
    public boolean isEmergencyAvailable() { return emergencyAvailable; }
    public void setEmergencyAvailable(boolean emergencyAvailable) { this.emergencyAvailable = emergencyAvailable; }
    public String getDepartments() { return departments; }
    public void setDepartments(String departments) { this.departments = departments; }
    public BigDecimal getOpdFeeInr() { return opdFeeInr; }
    public void setOpdFeeInr(BigDecimal opdFeeInr) { this.opdFeeInr = opdFeeInr; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
