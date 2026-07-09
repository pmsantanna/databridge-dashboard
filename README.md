# DataBridge Dashboard

> Visual audit dashboard for [DataBridge](https://github.com/pmsantanna/databridge) migration runs.

Reads from the `migration_runs` table written by the DataBridge CLI and displays a live-updating view of every migration execution — volumes, durations, errors, and a bridge diagram proportional to the data moved.

---

## Prerequisites

| Requirement | Notes |
|---|---|
| Java 17+ | For the backend |
| Maven 3.8+ | For the backend |
| Node 18+ | For the frontend |
| PostgreSQL | The same target database used by DataBridge |
| DataBridge | Must have run at least once to populate `migration_runs` |

---

## Setup

**1. Configure the database connection**

Edit `backend/src/main/resources/application.properties`:

```properties
spring.datasource.url=jdbc:postgresql://localhost:5432/your_target_db
spring.datasource.username=your_user
spring.datasource.password=your_password
```

**2. Install frontend dependencies**

```bash
cd frontend
npm install
```

---

## Running

Open two terminals:

```bash
# Terminal 1 — backend (port 8080)
cd backend
mvn spring-boot:run

# Terminal 2 — frontend (port 5173)
cd frontend
npm run dev
```

Open **http://localhost:5173**

The dashboard updates automatically within 2 seconds of any new migration run via Server-Sent Events.

---

## How it works

```
DataBridge CLI runs
    └── writes to migration_runs (PostgreSQL)
            └── backend polls MAX(id) every 2s
                    └── SSE event sent to browser
                            └── React refetches and updates
```

---

## Stack

**Backend:** Spring Boot 3 · Spring JDBC · SSE (`SseEmitter`)

**Frontend:** React 18 · Vite · Space Grotesk + JetBrains Mono

---

## Related

- [DataBridge](https://github.com/pmsantanna/databridge) — the migration framework this dashboard monitors
