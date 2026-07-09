package io.databridge.dashboard.model;

public record DashboardStats(
    long  totalRuns,
    long  successRuns,
    long  failedRuns,
    long  totalInserted,
    String lastRunAt,
    String lastRunStatus
) {}
