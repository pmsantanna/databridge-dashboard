package io.databridge.dashboard.sse;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

/**
 * Detecta novas linhas na tabela migration_runs a cada 2 segundos.
 * Quando o MAX(id) muda, notifica todos os clientes SSE conectados.
 */
@Component
public class RunWatcher {

    private final JdbcTemplate jdbc;
    private final List<SseEmitter> emitters = new CopyOnWriteArrayList<>();

    private long lastMaxId = -1;

    public RunWatcher(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    /** Registra um novo cliente SSE. */
    public SseEmitter subscribe() {
        SseEmitter emitter = new SseEmitter(0L); // sem timeout
        emitters.add(emitter);
        emitter.onCompletion(() -> emitters.remove(emitter));
        emitter.onTimeout(()    -> emitters.remove(emitter));
        emitter.onError(e       -> emitters.remove(emitter));
        return emitter;
    }

    /** Roda a cada 2 segundos — leve, só lê um long do banco. */
    @Scheduled(fixedDelay = 2000)
    public void poll() {
        try {
            Long maxId = jdbc.queryForObject(
                "SELECT MAX(id) FROM migration_runs", Long.class
            );
            if (maxId == null) return;

            if (maxId != lastMaxId) {
                lastMaxId = maxId;
                broadcast();
            }
        } catch (Exception ignored) {
            // banco pode estar indisponível momentaneamente
        }
    }

    /** Envia evento "update" para todos os clientes conectados. */
    private void broadcast() {
        for (SseEmitter emitter : emitters) {
            try {
                emitter.send(
                    SseEmitter.event()
                        .name("update")
                        .data("refresh")
                );
            } catch (IOException e) {
                emitters.remove(emitter);
            }
        }
    }
}
