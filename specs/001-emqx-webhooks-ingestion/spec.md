# Feature: EMQX Webhooks Ingestion

**Feature Branch**: `001-emqx-webhooks-ingestion`
**Created**: 2026-05-17
**Status**: Draft
**Input**: Crear endpoints HTTP para que EMQX publique lecturas de sensores y estados de actuadores. Basado en la constitución MONART: contrato REST, persistencia via Sequelize/PostgreSQL, y frontera MQTT (EMQX).

## User Scenarios & Testing (mandatory)

### User Story 1 - Ingesta de lecturas por webhook (Priority: P1)
Un integrador (EMQX) publica lecturas de sensores mediante HTTP POST a la API.

Why this priority: Es la base del sistema de monitoreo — sin ingesta no hay datos.

Independent Test: Enviar POST representativo y comprobar que se persiste una fila en `lecturas` asociada al `sensor` correcto.

Acceptance Scenarios:
1. Given EMQX envía POST con payload válido, When API recibe, Then API responde 201 y crea una `lectura` con `sensor_id`, `valor` y `fecha_registro`.
2. Given payload con `id_sensor` desconocido, When API recibe, Then responde 404 con error legible.
3. Given payload malformado (sin `valor` numérico), When API recibe, Then responde 400 con descripción del error.

---

### User Story 2 - Actualización de estado de actuadores (Priority: P2)
EMQX publica cambios de estado de actuadores; la API debe actualizar `actuadores.estado` y persistir el evento si aplica.

Independent Test: Enviar POST representativo y comprobar que la fila `actuadores` tiene el `estado` actualizado.

Acceptance Scenarios:
1. Given POST con `accion` y opcionales (p.ej. `temperatura_objetivo`), When API recibe, Then actualiza `actuadores.estado` y responde 200 con el actuador actualizado y el cuerpo de la orden.
2. Given actuador no existe en la sala, When API recibe, Then responde 404.

---

### User Story 3 - Consulta de historial de lecturas (Priority: P2)
Un consumidor consulta el historial reciente de lecturas para revisar tendencias y validar lo recibido por webhook.

Independent Test: Consultar historial por tipo de sensor y verificar que devuelve una lista ordenada de lecturas.

Acceptance Scenarios:
1. Given un tipo de sensor con lecturas registradas, When consulta `GET /api/sensores/:tipo/historial`, Then responde con una lista de lecturas ordenadas por fecha.
2. Given un tipo de sensor sin lecturas, When consulta `GET /api/sensores/:tipo/historial`, Then responde 404 con mensaje claro.
3. Given un parámetro `limite` mayor al máximo permitido, When consulta el historial, Then la API limita la cantidad de resultados al máximo definido.

---

### Edge Cases
- Mensajes duplicados: los manejadores deben ser idempotentes o al menos no duplicar registros críticos.
- Lecturas con timestamp futuro o muy antiguo: registrar pero marcar para revisión si está fuera de rango.
- Cliente sin autorización o con secret incorrecto: responder 401.

## Requirements (mandatory)

### Functional Requirements
- **FR-001**: Exponer endpoint `POST /api/webhooks/emqx/monart/:sala/:obra/sensores/:tipo` para ingestión de lecturas.
- **FR-002**: Exponer endpoint `POST /api/webhooks/emqx/monart/:sala/:obra/actuadores/:tipo` para actualización de actuadores.
- **FR-003**: Exponer endpoint `POST /api/webhooks/emqx/monart/:sala/actuadores/estado` para payloads genéricos de actuadores.
- **FR-004**: Validar payloads: sensores requieren `id_sensor` y `valor` numérico; actuadores requieren `accion` o `estado` interpretable.
- **FR-005**: Persistir lecturas en `lecturas` vinculadas a `sensores` existentes; devolver 404 si no existe el sensor.
- **FR-006**: Actualizar `actuadores.estado` y registrar metadatos de la orden en la respuesta; devolver 404 si no existe el actuador.
- **FR-007**: Soportar autenticación de webhook mediante `EMQX_WEBHOOK_SECRET` y header `x-emqx-webhook-secret` (opcional; si no está definido, aceptar peticiones).
- **FR-008**: Los controladores HTTP serán delgados y delegarán lógica a servicios/testables.
- **FR-009**: Exponer `GET /api/sensores/:tipo/historial` para consultar las últimas lecturas de un tipo de sensor.
- **FR-010**: Limitar el historial a un máximo razonable por consulta y devolver resultados ordenados de más reciente a más antiguo.

### Key Entities
- **Sala**: ubicación física; clave para localizar sensores/actuadores.
- **Sensor**: pertenece a una `Sala`, tiene `tipo` y produce `Lectura`.
- **Actuador**: pertenece a una `Sala`, tiene `tipo` (referencia a `TipoActuador`) y `estado`.
- **Lectura**: `sensor_id`, `valor`, `fecha_registro`.
- **Accion**: evento/anomalía ligada a un `sensor` (cuando aplique).

## Success Criteria (mandatory)

### Measurable Outcomes
- **SC-001**: 100% de payloads válidos con `id_sensor` existente se traducen en una fila de `lecturas` verificable por consulta SQL.
- **SC-002**: 95% de los webhooks procesados < 300ms en condiciones de prueba (local/postgres razonable).
- **SC-003**: 0% de lecturas válidas perdidas por errores de validación (las inválidas deben retornar 4xx con motivo).
- **SC-004**: Auditoría: cada lectura contiene `sensor_id` y `fecha_registro` y permite trazar origen (EMQX).

## Assumptions
- EMQX existe fuera de este repositorio y será administrado por otro entorno/equipo; esta especificación cubre solo la API receptora HTTP y su persistencia en PostgreSQL.
- La base de datos PostgreSQL y los modelos Sequelize (`Sensor`, `Actuador`, `Lectura`, `TipoActuador`, `Sala`) están definidos y migrados (confirmado).
- EMQX hará POST a las rutas con payload JSON y opcional header `x-emqx-webhook-secret` cuando se use el secret.
- Los tópicos MQTT siguen el patrón: `monart/SALA-1/oleo/sensores/<tipo>` y `monart/SALA-1/oleo/actuadores/<tipo>`. EMQX entregará esos eventos a la API por HTTP mediante webhooks con la forma descrita.
 - Roles: la API soporta al menos dos roles en el JWT: `admin` (Administrador) y `supervisor` (Supervisor). Los administradores pueden enviar comandos a actuadores; los supervisores solo pueden consultar.

## Implementation Notes (project state)

- Lecturas: Se persisten ahora en la base de datos PostgreSQL a través de Sequelize (`Lectura` model). No existe ya un almacenamiento en memoria para lecturas; la API recibe los eventos por HTTP vía webhooks y escribe en `lecturas`.
- Deduplicación: la ingesta implementa deduplicación a nivel de aplicación usando `findOrCreate` por `(sensor_id, fecha_registro)` y actualiza el `valor` si ya existe una entrada con el mismo `fecha_registro`.

## API Contract (Endpoints)

- `POST /api/webhooks/emqx/monart/:sala/:obra/sensores/:tipo`
  - Request body: `{ "id_sensor": "TEMP-SALA-1", "tipo": "Temperatura", "valor": 21.5, "timestamp": "2025-01-01T00:00:00Z" }`
  - Responses:
    - `201` `{ ok: true, sensor_id, lectura }`
    - `400` payload inválido
    - `404` sensor no encontrado

- `POST /api/webhooks/emqx/monart/:sala/:obra/actuadores/:tipo`
  - Request body: `{ "accion": "encender", "temperatura_objetivo": 20 }`
  - Responses:
    - `200` `{ ok: true, actuador, orden }`
    - `400` payload inválido
    - `404` actuador no encontrado

- `POST /api/webhooks/emqx/monart/:sala/actuadores/estado`
  - Request body: similar a lo anterior (genérico)

## Testing & Validation
- Integration test: Simular POSTs de EMQX con payloads válidos e inválidos, comprobar cambios en la DB.
- Contract test: Verificar que errores 4xx y 5xx siguen el formato de error establecido por la constitución.

## Deliverables
- `specs/001-emqx-webhooks-ingestion/spec.md` (este archivo)
- Checklist de calidad: `specs/001-emqx-webhooks-ingestion/checklists/requirements.md`

---

**Spec ready for planning**
