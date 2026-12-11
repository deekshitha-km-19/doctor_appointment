package com.medvista.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;

/**
 * Doctor entity extending abstract Person parent class, scoped to Mandya District's 7 taluks with INR fees.
 */
@Entity
@Table(name = "doctors")
public class Doctor extends Person {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "doctor_code", nullable = false, unique = true, length = 20)
    private String doctorCode;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", unique = true)
    private User user;

    @NotBlank(message = "Specialization is required")
    @Column(nullable = false, length = 100)
    private String specialization;

    @NotNull(message = "Mandya District taluk is required")
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 40)
    private MandyaTaluk taluk;

    @NotBlank(message = "Clinic or hospital name is required")
    @Column(name = "clinic_name", nullable = false, length = 160)
    private String clinicName;

    @NotBlank(message = "Clinic address is required")
    @Column(name = "clinic_address", nullable = false, length = 255)
    private String clinicAddress;

    @Min(value = 0, message = "Experience years must be non-negative")
    @Max(value = 70, message = "Experience years must not exceed 70")
    @Column(name = "experience_years", nullable = false)
    private int experienceYears;

    @Column(name = "consultation_fee_inr", nullable = false, precision = 10, scale = 2)
    private BigDecimal consultationFeeInr = BigDecimal.valueOf(500.00);

    @Column(nullable = false, length = 150)
    private String qualification = "MBBS, MD";

    @Column(columnDefinition = "TEXT")
    private String bio;

    @Column(name = "avatar_url", length = 255)
    private String avatarUrl;

    public Doctor() {
        super();
    }

    public Doctor(String doctorCode, String fullName, String email, String phone,
                  String specialization, MandyaTaluk taluk, String clinicName, String clinicAddress,
                  int experienceYears, BigDecimal consultationFeeInr,
                  String qualification, String bio) {
        super(fullName, email, phone);
        this.doctorCode = doctorCode;
        setSpecialization(specialization);
        setTaluk(taluk);
        setClinicName(clinicName);
        setClinicAddress(clinicAddress);
        setExperienceYears(experienceYears);
        this.consultationFeeInr = consultationFeeInr != null ? consultationFeeInr : BigDecimal.valueOf(500.00);
        this.qualification = qualification != null ? qualification : "MBBS, MD";
        this.bio = bio;
    }

    @Override
    public String getRoleSummary() {
        return String.format("Doctor [%s] - %s, %s Taluk, Mandya (%d yrs exp)",
                doctorCode, specialization, taluk.getDisplayName(), experienceYears);
    }

    @Override
    public void validateProfileIntegrity() {
        if (specialization == null || specialization.trim().isEmpty()) {
            throw new IllegalArgumentException("Doctor specialization is required");
        }
        if (taluk == null) {
            throw new IllegalArgumentException("Doctor must belong to one of Mandya District's 7 taluks");
        }
        if (clinicName == null || clinicName.trim().isEmpty()) {
            throw new IllegalArgumentException("Clinic or hospital name is required");
        }
        if (experienceYears < 0 || experienceYears > 70) {
            throw new IllegalArgumentException("Doctor experience must be between 0 and 70 years");
        }
    }

    @Override
    public String displayProfile() {
        return String.format("%s | %s | %s (%s Taluk, Mandya) | INR %s",
                getFullName(), specialization, clinicName, taluk.getDisplayName(), consultationFeeInr);
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getDoctorCode() {
        return doctorCode;
    }

    public void setDoctorCode(String doctorCode) {
        this.doctorCode = doctorCode;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public String getSpecialization() {
        return specialization;
    }

    public void setSpecialization(String specialization) {
        if (specialization == null || specialization.trim().isEmpty()) {
            throw new IllegalArgumentException("Specialization cannot be empty");
        }
        this.specialization = specialization.trim();
    }

    public MandyaTaluk getTaluk() {
        return taluk;
    }

    public void setTaluk(MandyaTaluk taluk) {
        if (taluk == null) {
            throw new IllegalArgumentException("Taluk in Mandya District is required");
        }
        this.taluk = taluk;
    }

    public String getClinicName() {
        return clinicName;
    }

    public void setClinicName(String clinicName) {
        if (clinicName == null || clinicName.trim().isEmpty()) {
            throw new IllegalArgumentException("Clinic name cannot be blank");
        }
        this.clinicName = clinicName.trim();
    }

    public String getClinicAddress() {
        return clinicAddress;
    }

    public void setClinicAddress(String clinicAddress) {
        if (clinicAddress == null || clinicAddress.trim().isEmpty()) {
            throw new IllegalArgumentException("Clinic address cannot be blank");
        }
        this.clinicAddress = clinicAddress.trim();
    }

    public int getExperienceYears() {
        return experienceYears;
    }

    public void setExperienceYears(int experienceYears) {
        if (experienceYears < 0) {
            throw new IllegalArgumentException("Experience years cannot be negative");
        }
        this.experienceYears = experienceYears;
    }

    public BigDecimal getConsultationFeeInr() {
        return consultationFeeInr;
    }

    public void setConsultationFeeInr(BigDecimal consultationFeeInr) {
        this.consultationFeeInr = consultationFeeInr;
    }

    public String getQualification() {
        return qualification;
    }

    public void setQualification(String qualification) {
        this.qualification = qualification;
    }

    public String getBio() {
        return bio;
    }

    public void setBio(String bio) {
        this.bio = bio;
    }

    public String getAvatarUrl() {
        return avatarUrl;
    }

    public void setAvatarUrl(String avatarUrl) {
        this.avatarUrl = avatarUrl;
    }
}
