package io.databridge.dashboard.controller;

import io.databridge.dashboard.model.DashboardStats;
import io.databridge.dashboard.model.MigrationRun;
import io.databridge.dashboard.model.RoutineVolume;
import io.databridge.dashboard.repository.MigrationRunRepository;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api")
public class DashboardController {

    private final MigrationRunRepository repo;

    public DashboardController(MigrationRunRepository repo) {
        this.repo = repo;
    }

    /** Cards de resumo */
    @GetMapping("/stats")
    public DashboardStats stats() {
        return repo.stats();
    }

    /** Histórico paginado */
    @GetMapping("/runs")
    public Map<String, Object> runs(
        @RequestParam(defaultValue = "20")  int limit,
        @RequestParam(defaultValue = "0")   int offset
    ) {
        return Map.of(
            "data",  repo.findAll(limit, offset),
            "total", repo.countAll()
        );
    }

    /** Volume por rotina para o gráfico */
    @GetMapping("/volume")
    public List<RoutineVolume> volume() {
        return repo.volumeByRoutine();
    }
}
