package com.docflow.security;

import com.docflow.employee.Employee;
import com.docflow.employee.EmployeeRepository;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    /** Compared against when the user does not exist, so both cases take the same time. */
    private final String dummyHash;

    private final EmployeeRepository employees;
    private final PasswordEncoder passwords;
    private final TokenService tokens;

    public AuthService(EmployeeRepository employees, PasswordEncoder passwords, TokenService tokens) {
        this.employees = employees;
        this.passwords = passwords;
        this.tokens = tokens;
        this.dummyHash = passwords.encode("timing-equaliser");
    }

    @Transactional(readOnly = true)
    public TokenService.IssuedToken login(String login, String password) {
        Employee user = employees.findByLogin(login.trim().toLowerCase()).orElse(null);
        boolean matches = passwords.matches(password, user == null ? dummyHash : user.getPasswordHash());
        if (user == null || !matches) throw new BadCredentialsException("Неверный логин или пароль");
        return tokens.issue(user);
    }
}
