package com.docflow.registration;

import jakarta.persistence.LockModeType;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

public interface RegistrationCounterRepository extends JpaRepository<RegistrationCounter, RegistrationCounter.Key> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select c from RegistrationCounter c where c.key = :key")
    Optional<RegistrationCounter> findForUpdate(RegistrationCounter.Key key);
}
