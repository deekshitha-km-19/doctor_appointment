package com.medvista.model;

/**
 * Enumerates strictly the 7 Taluks of Mandya District, Karnataka.
 */
public enum MandyaTaluk {
    Mandya("Mandya"),
    Maddur("Maddur"),
    Malavalli("Malavalli"),
    Pandavapura("Pandavapura"),
    Srirangapatna("Srirangapatna"),
    Krishnarajapet("Krishnarajapet"),
    Nagamangala("Nagamangala");

    private final String displayName;

    MandyaTaluk(String displayName) {
        this.displayName = displayName;
    }

    public String getDisplayName() {
        return displayName;
    }

    public static MandyaTaluk fromString(String value) {
        if (value == null || value.trim().isEmpty()) {
            throw new IllegalArgumentException("Mandya District taluk is required");
        }
        for (MandyaTaluk taluk : values()) {
            if (taluk.name().equalsIgnoreCase(value.trim())
                    || taluk.displayName.equalsIgnoreCase(value.trim())) {
                return taluk;
            }
        }
        throw new IllegalArgumentException(
                "Invalid taluk. Allowed Mandya District taluks: Mandya, Maddur, Malavalli, Pandavapura, Srirangapatna, Krishnarajapet, Nagamangala");
    }
}
