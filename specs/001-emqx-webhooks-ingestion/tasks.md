# Tasks: EMQX Webhooks Ingestion

**Input**: plan.md, spec.md, research.md

## Phase 1: Setup

- [ ] T001 Ensure feature branch and feature metadata (`.specify/feature.json`) point to spec (specs/001-emqx-webhooks-ingestion)
- [ ] T002 [P] Document required environment variables in README (`EMQX_WEBHOOK_SECRET`, `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`)

## Phase 2: Foundational (Blocking prerequisites)

- [ ] T003 [P] Create `src/services/webhookService.js` (implement skeleton exported functions `ingestarLectura`, `actualizarActuador`)
- [ ] T004 [P] Create `src/services/normalizers.js` (helpers: `normalizeSala`, `normalizeObra`, `parseTimestamp`, `extractNumeric`)
- [ ] T005 [P] Add unit tests for normalizers in `tests/unit/normalizers.test.js`
- [ ] T006 [P] Add unit tests skeleton for `webhookService` in `tests/unit/webhookService.test.js`

## Phase 3: User Story 1 - Ingesta de lecturas (Priority: P1)

- [ ] T007 [US1] Implement `ingestarLectura(payload, meta)` in `src/services/webhookService.js`
  - Description: validar `{ id_sensor, tipo, valor, timestamp }`, resolver `Sensor` por `sala` y `tipo`, deduplicar por `sensor_id`+timestamp, crear `Lectura` en `src/db/models/index.js`.
- [ ] T008 [US1] Update `src/controllers/webhookController.js` to call `webhookService.ingestarLectura` and return appropriate HTTP responses (201, 400, 404)
- [ ] T009 [US1] Add integration tests: `tests/integration/sensorWebhook.test.js` (valid POST → 201 + row, duplicate → 200 duplicado)
- [ ] T010 [US1] Add logging for ingest flow and warnings for out-of-range timestamps (implement inside `src/services/webhookService.js`)

## Phase 4: User Story 2 - Actuadores (Priority: P2)

- [ ] T011 [US2] Implement `actualizarActuador(payload, meta)` in `src/services/webhookService.js`
  - Description: validar `{ accion, temperatura_objetivo }`, resolver `TipoActuador` y `Actuador`, actualizar `actuadores.estado`, retornar `actuador` y `orden` metadata.
- [ ] T012 [US2] Update `src/controllers/webhookController.js` to call `webhookService.actualizarActuador` for actuator routes
- [ ] T013 [US2] Add integration tests: `tests/integration/actuatorWebhook.test.js` (valid POST → 200 + actuator updated)

## Phase 5: Persistence & Safety

- [ ] T014 [P] Ensure Sequelize transactions where a `Lectura` is created and related updates occur; implement transactional tests in `tests/integration/transaction.test.js`
- [ ] T015 [ ] (Conditional) Create migration to add `origen` or `id_externo` to `lecturas` if audit fields are required (file: migrations/xxxx-add-origen-lecturas.js)

## Phase 6: Documentation & Quickstart

- [ ] T016 Update `README.md` with curl examples for sensor and actuator webhooks and env var usage
- [ ] T017 Add `specs/001-emqx-webhooks-ingestion/quickstart.md` with local test steps and example payloads

## Phase 7: QA & Rollout

- [ ] T018 Run full integration test suite against local Postgres (use docker or test DB)
- [ ] T019 Create PR `001-emqx-webhooks-ingestion`, include migrations, tests and spec references; request review
- [ ] T020 Deploy to staging and validate end-to-end with EMQX webhook to staging endpoint

## Dependencies & Notes

- Foundational tasks (T003-T006) should be completed before story implementation.
- Tests are required for acceptance (T009, T013) before merge.

*** End Patch
