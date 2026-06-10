# Implementation Plan: EMQX Webhooks Ingestion

**Branch**: `001-emqx-webhooks-ingestion` | **Date**: 2026-05-17
**Spec**: specs/001-emqx-webhooks-ingestion/spec.md

## Summary

Crear, validar y entregar endpoints HTTP que EMQX usará como webhook para:
- Ingestar lecturas de sensores y persistirlas en PostgreSQL via Sequelize (`lecturas`).
- Actualizar el estado de actuadores en la tabla `actuadores` y exponer metadatos de orden.

El trabajo prioriza contratos REST estables, controladores delgados, y servicios testables.

## Technical Context

- Language/Runtime: Node.js (v16+/v18+ compatible)
- Framework: Express
- ORM: Sequelize
- Storage: PostgreSQL
- Messaging: EMQX MQTT bridge -> Webhooks (HTTP POST)
- Testing: Jest/supertest (recommended) para integración de webhooks
- Project Type: backend web-service
- Constraints: Idempotencia parcial en ingestión (evitar duplicados críticos); secret opcional para webhooks
- Scale/Scope: objetivo inicial = ingestión de mensajes por sala (baja tasa, no se requiere sharding)

## Constitution Check

Gates (por la constitución MONART):
- Contrato-First REST: todos los endpoints definidos en spec.md ✅
- Sequelize-Managed Persistence: migraciones y modelos ya existen ✅
- MQTT Boundary Isolation: handlers serán idempotentes y delegarán a servicios ✅

No se detectan violaciones de la constitución que bloqueen el trabajo.

## Project Structure (feature-specific)

```
specs/001-emqx-webhooks-ingestion/
├── spec.md
├── plan.md        # este archivo
├── checklists/
│   └── requirements.md
├── tasks.md       # generado en Phase 2
└── research.md    # Phase 0 output
```

Source changes (repository):

```
src/
├── controllers/webhookController.js   # handlers delgados + delegación a servicios
├── routes/webhookRoutes.js            # rutas montadas en /api/webhooks/emqx
├── services/webhookService.js         # lógica de negocio testable
├── db/models/index.js                 # modelos existentes (usar Lectura, Sensor, Actuador)
└── middlewares/emqxWebhookAuth.js     # secret opcional
```

## Complexity Tracking

No gates violated. Main risks:
- Identificar sensor/actuador por `sala` + `obra` + `tipo` puede fallar si naming mismatch; mitigación: búsquedas case-insensitive y errores claros.
- Mensajes duplicados o fuera de rango: marcar para auditoría en `lecturas` o crear flag `origen` si necesario.

## Phase 0: Outline & Research

Goal: Resolver dudas pequeñas e identificar tests y payload variants.

Tasks:
- R0.1: Enumerar las variantes reales de payloads que EMQX envía (sensor payload ya provisto).
- R0.2: Definir convenciones para normalización de `sala` y `obra` (lowercase, strip spaces).
- R0.3: Decidir política de timestamps (usar `timestamp` si presente, fallback a NOW()).
- R0.4: Documentar idempotencia: si `id_sensor` + `timestamp` ya existe, deduplicar o aceptar duplicado según criterio.

Output: `research.md` con decisiones y ejemplos de payload.

## Phase 1: Design & Contracts

Prereq: `research.md` complete.

1. Data model adjustments (if needed):
   - Confirm `lecturas` acepta `fecha_registro` y campo `origen` opcional; proponer migración si falta.
2. API contract: concretar request/response en `contracts/` (OpenAPI snippet optional).
3. Service design: `webhookService` con funciones exportadas:
   - `ingestarLectura(payload, meta)` → valida, resuelve `Sensor`, crea `Lectura`.
   - `actualizarActuador(payload, meta)` → valida, resuelve `Actuador`, actualiza estado.
4. Update `webhookController` para delegar a `webhookService` y mapear errores a códigos HTTP.

Deliverables: `data-model.md` (si hay cambios), `contracts/` snippets, `quickstart.md` (cómo probar webhooks localmente).

## Phase 2: Tasks & Implementation

Produce `tasks.md` (executable checklist). Example tasks:

- T1: Add `services/webhookService.js` with `ingestarLectura` y `actualizarActuador`.
- T2: Update `controllers/webhookController.js` to use service functions and keep thin.
- T3: Add route `src/routes/webhookRoutes.js` (ya existe) and ensure mounted in app.js (ya montada).
- T4: Write integration tests using `supertest` that POST sample payloads and assert DB changes.
- T5: Add migration if adding `origen` o `id_externo` a `lecturas`.
- T6: Update README/quickstart with example curl commands and env var `EMQX_WEBHOOK_SECRET` usage.

## Phase 3: Validation & QA

- Run integration tests (Jest) against a local Postgres test DB (docker / testcontainer optional).
- Performance smoke test: send 100 webhooks y medir latencia.
- Security review: verificar comportamiento del secret y mensajes de error.

## Rollout

- Merge feature branch después de PR review con migraciones y tests pasados.
- Deploy a staging; configurar EMQX webhook a staging y verificar end-to-end.

## Artifacts created by this plan

- `specs/001-emqx-webhooks-ingestion/plan.md` (este archivo)
- `specs/001-emqx-webhooks-ingestion/research.md` (Phase 0)
- `specs/001-emqx-webhooks-ingestion/data-model.md` (si aplica)
- `specs/001-emqx-webhooks-ingestion/tasks.md` (Phase 2)

---

Next action: generar `research.md` (Phase 0) y después producir `tasks.md` para ejecutar la implementación.
