package io.databridge.dashboard.repository;

import io.databridge.dashboard.model.DashboardStats;
import io.databridge.dashboard.model.MigrationRun;
import io.databridge.dashboard.model.RoutineVolume;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class MigrationRunRepository {

    private final JdbcTemplate jdbc;

    public MigrationRunRepository(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    // --- Histórico completo ---

    public List<MigrationRun> findAll(int limit, int offset) {
        return jdbc.query("""
            SELECT id, routine, status, fetched, inserted, skipped,
                   started_at, finished_at, error_msg
              FROM migration_runs
             ORDER BY started_at DESC
             LIMIT ? OFFSET ?
            """,
            (rs, i) -> new MigrationRun(
                rs.getLong("id"),
                rs.getString("routine"),
                rs.getString("status"),
                rs.getInt("fetched"),
                rs.getInt("inserted"),
                rs.getInt("skipped"),
                rs.getTimestamp("started_at") != null
                    ? rs.getTimestamp("started_at").toLocalDateTime() : null,
                rs.getTimestamp("finished_at") != null
                    ? rs.getTimestamp("finished_at").toLocalDateTime() : null,
                rs.getString("error_msg")
            ),
            limit, offset
        );
    }

    public long countAll() {
        return jdbc.queryForObject("SELECT COUNT(*) FROM migration_runs", Long.class);
    }

    // --- Cards de resumo ---

    public DashboardStats stats() {
        return jdbc.queryForObject("""
            SELECT
                COUNT(*)                                          AS total_runs,
                COUNT(*) FILTER (WHERE status = 'DONE')          AS success_runs,
                COUNT(*) FILTER (WHERE status = 'FAILED')        AS failed_runs,
                COALESCE(SUM(inserted), 0)                       AS total_inserted,
                MAX(started_at)::TEXT                            AS last_run_at,
                (SELECT status FROM migration_runs
                  ORDER BY started_at DESC LIMIT 1)              AS last_run_status
              FROM migration_runs
            """,
            (rs, i) -> new DashboardStats(
                rs.getLong("total_runs"),
                rs.getLong("success_runs"),
                rs.getLong("failed_runs"),
                rs.getLong("total_inserted"),
                rs.getString("last_run_at"),
                rs.getString("last_run_status")
            )
        );
    }

    // --- Gráfico: volume por rotina ---

    public List<RoutineVolume> volumeByRoutine() {
        return jdbc.query("""
            SELECT routine,
                   SUM(inserted)  AS total_inserted,
                   COUNT(*)       AS total_runs
              FROM migration_runs
             WHERE status = 'DONE'
             GROUP BY routine
             ORDER BY total_inserted DESC
            """,
            (rs, i) -> new RoutineVolume(
                rs.getString("routine"),
                rs.getLong("total_inserted"),
                rs.getLong("total_runs")
            )
        );
    }
}
