package com.docflow.security;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;

/** Reads the user id from the access token: controllers never trust an id sent in the request body. */
public final class CurrentUser {

    private CurrentUser() {}

    public static long id(@AuthenticationPrincipal Jwt jwt) {
        return Long.parseLong(jwt.getSubject());
    }
}
