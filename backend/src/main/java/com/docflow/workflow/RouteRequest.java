package com.docflow.workflow;

import com.docflow.document.StageMode;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

public record RouteRequest(@NotEmpty @Size(max = 10) List<@Valid StageRequest> stages) {

    public record StageRequest(@NotNull StageMode mode, @NotEmpty @Size(max = 10) List<@NotNull Long> approverIds) {}
}
