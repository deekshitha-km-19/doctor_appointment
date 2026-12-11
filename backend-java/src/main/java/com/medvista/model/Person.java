package com.medvista.model;

import jakarta.persistence.Column;
import jakarta.persistence.MappedSuperclass;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import java.time.LocalDateTime;

/**
 * Abstract base class representing a person in the MedVista clinical domain.
 * Demonstrates Abstraction, Inheritance, Encapsulation, and Polymorphism.
 */
@MappedSuperclass
public abstract class Person {

    @NotBlank(message = "Full name is required")
    @Column(name = "full_name", nullable = false, length = 120)
    private String fullName;

    @NotBlank(message = "Email address is required")
    @Email(message = "Email address must be valid")
    @Column(name = "email", nullable = false, unique = true, length = 150)
    private String email;

    @NotBlank(message = "Phone number is required")
    @Column(name = "phone", nullable = false, length = 25)
    private String phone;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    protected Person() {
    }

    protected Person(String fullName, String email, String phone) {
        setFullName(fullName);
        setEmail(email);
        setPhone(phone);
    }

    // Abstract methods enforcing polymorphic specialization in subclasses
    public abstract String getRoleSummary();

    public abstract void validateProfileIntegrity();

    // Polymorphic method designed to be overridden by Doctor and Patient
    public String displayProfile() {
        return String.format("%s (%s) - %s", fullName, email, phone);
    }

    // Encapsulated getters and setters
    public String getFullName() {
        return fullName;
    }

    public void setFullName(String fullName) {
        if (fullName == null || fullName.trim().isEmpty()) {
            throw new IllegalArgumentException("Full name cannot be blank");
        }
        this.fullName = fullName.trim();
    }

    public String getEmail() {
        return email;
    }

    public void setEmail(String email) {
        if (email == null || !email.contains("@")) {
            throw new IllegalArgumentException("A valid email address is required");
        }
        this.email = email.trim().toLowerCase();
    }

    public String getPhone() {
        return phone;
    }

    public void setPhone(String phone) {
        if (phone == null || phone.trim().length() < 7) {
            throw new IllegalArgumentException("Phone number must contain at least 7 characters");
        }
        this.phone = phone.trim();
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
}
