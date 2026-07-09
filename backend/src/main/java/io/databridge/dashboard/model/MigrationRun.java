package io.databridge.dashboard.model;

import java.time.LocalDateTime;

public record MigrationRun(
    Long          id,
    String        routine,
    String        status,
    int           fetched,
    int           inserted,
    int           skipped,
    LocalDateTime startedAt,
    LocalDateTime finishedAt,
    String        errorMsg
) {}
