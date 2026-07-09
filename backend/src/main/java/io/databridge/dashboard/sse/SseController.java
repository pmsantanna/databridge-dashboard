package io.databridge.dashboard.sse;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@RequestMapping("/api")
public class SseController {

    private final RunWatcher watcher;

    public SseController(RunWatcher watcher) {
        this.watcher = watcher;
    }

    /**
     * O frontend conecta aqui e fica ouvindo.
     * Recebe um evento "update" sempre que migration_runs mudar.
     */
    @GetMapping("/stream")
    public SseEmitter stream() {
        return watcher.subscribe();
    }
}
