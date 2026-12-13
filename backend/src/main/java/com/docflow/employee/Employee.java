package com.docflow.employee;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "employees")
public class Employee {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String login;

    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    @Column(name = "full_name", nullable = false)
    private String fullName;

    @Column(nullable = false)
    private String position;

    @Column(nullable = false)
    private String department;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Role role;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected Employee() {}

    public Employee(String login, String passwordHash, String fullName, String position, String department,
                    Role role, Instant createdAt) {
        this.login = login;
        this.passwordHash = passwordHash;
        this.fullName = fullName;
        this.position = position;
        this.department = department;
        this.role = role;
        this.createdAt = createdAt;
    }

    /** "Петрова Анна Викторовна" becomes "Петрова А. В.", the way names are written under a visa. */
    public String shortName() {
        String[] parts = fullName.trim().split("\\s+");
        StringBuilder name = new StringBuilder(parts[0]);
        for (int i = 1; i < parts.length; i++) {
            name.append(i == 1 ? " " : " ").append(parts[i].charAt(0)).append('.');
        }
        return name.toString();
    }

    public boolean isClerk() {
        return role == Role.CLERK;
    }

    public Long getId() { return id; }
    public String getLogin() { return login; }
    public String getPasswordHash() { return passwordHash; }
    public String getFullName() { return fullName; }
    public String getPosition() { return position; }
    public String getDepartment() { return department; }
    public Role getRole() { return role; }
    public Instant getCreatedAt() { return createdAt; }
}
