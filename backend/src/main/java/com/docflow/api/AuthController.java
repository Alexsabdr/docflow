package com.docflow.api;

import com.docflow.api.Views.Me;
import com.docflow.employee.EmployeeRepository;
import com.docflow.security.AuthService;
import com.docflow.security.CurrentUser;
import com.docflow.security.TokenService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import java.time.Instant;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class AuthController {

    public record LoginRequest(@NotBlank String login, @NotBlank String password) {}

    public record LoginResponse(String token, Instant expiresAt, Me user) {}

    private final AuthService auth;
    private final EmployeeRepository employees;

    public AuthController(AuthService auth, EmployeeRepository employees) {
        this.auth = auth;
        this.employees = employees;
    }

    @PostMapping("/auth/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest request) {
        TokenService.IssuedToken token = auth.login(request.login(), request.password());
        return new LoginResponse(token.token(), token.expiresAt(),
                Me.of(employees.findByLogin(request.login().trim().toLowerCase()).orElseThrow()));
    }

    @GetMapping("/me")
    public Me me(@AuthenticationPrincipal Jwt jwt) {
        return Me.of(employees.findById(CurrentUser.id(jwt)).orElseThrow());
    }
}
