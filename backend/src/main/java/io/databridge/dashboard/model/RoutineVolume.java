package io.databridge.dashboard.model;

public record RoutineVolume(
    String routine,
    long   totalInserted,
    long   totalRuns
) {}
