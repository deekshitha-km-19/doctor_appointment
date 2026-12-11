package com.medvista.model;

import jakarta.persistence.*;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;

/**
 * Patient entity extending abstract Person parent class.
 */
@Entity
@Table(name = "patients")
public class Patient extends Person {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "patient_code", nullable = false, unique = true, length = 20)
    private String patientCode;

    @OneToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;

    @Min(value = 0, message = "Age must be zero or greater")
    @Max(value = 130, message = "Age must be realistic")
    @Column(nullable = false)
    private int age;

    @NotBlank(message = "Gender is required")
    @Column(nullable = false, length = 30)
    private String gender;

    public Patient() {
        super();
    }

    public Patient(String patientCode, User user, String fullName, int age,
                   String gender, String email, String phone) {
        super(fullName, email, phone);
        this.patientCode = patientCode;
        this.user = user;
        setAge(age);
        setGender(gender);
    }

    @Override
    public String getRoleSummary() {
        return String.format("Patient [%s] - Age %d, %s", patientCode, age, gender);
    }

    @Override
    public void validateProfileIntegrity() {
        if (age < 0 || age > 130) {
            throw new IllegalArgumentException("Patient age must be between 0 and 130");
        }
        if (gender == null || gender.trim().isEmpty()) {
            throw new IllegalArgumentException("Patient gender is required");
        }
    }

    @Override
    public String displayProfile() {
        return String.format("%s (%s) | %d yrs | %s",
                getFullName(), patientCode, age, gender);
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getPatientCode() {
        return patientCode;
    }

    public void setPatientCode(String patientCode) {
        this.patientCode = patientCode;
    }

    public User getUser() {
        return user;
    }

    public void setUser(User user) {
        this.user = user;
    }

    public int getAge() {
        return age;
    }

    public void setAge(int age) {
        if (age < 0 || age > 130) {
            throw new IllegalArgumentException("Age must be between 0 and 130");
        }
        this.age = age;
    }

    public String getGender() {
        return gender;
    }

    public void setGender(String gender) {
        if (gender == null || gender.trim().isEmpty()) {
            throw new IllegalArgumentException("Gender cannot be blank");
        }
        this.gender = gender.trim();
    }
}
