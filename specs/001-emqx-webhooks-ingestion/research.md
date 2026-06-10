
# Research: EMQX Webhooks Ingestion

**Date**: 2026-05-17
**Scope**: Resolver ambigüedades sobre payloads, normalización, timestamp e idempotencia antes de implementar.

Decisions

- Payloads
  - Sensores: EMQX enviará JSON con `{ "id_sensor": "TEMP-SALA-1", "tipo": "Temperatura", "valor": 21.5, "timestamp": "2025-01-01T00:00:00Z" }`.
  - Actuadores: EMQX enviará JSON con `{ "accion": "encender", "temperatura_objetivo": 20 }` u otras variantes con campo `accion` o `estado`.

- Timestamp policy
  - Si el payload incluye `timestamp` y es un ISO-8601 válido, usarlo para `fecha_registro` en `lecturas`.
  - Si falta o no es válido, usar `NOW()` en la base de datos.
  - Se considerarán timestamps "razonables" los que estén dentro de ±30 días; si están fuera, se persisten pero se marcan en logs para revisión.

- Identificación de `sala` y `obra`
  - Normalizar `sala` y `obra` aplicando `trim()` y comparación case-insensitive al buscar en la DB.
  - No crear nuevas `Sala` ni `TipoObra` automáticamente; devolver 404 si no existe.

- Resolución de `Sensor` y `Actuador`
  - Buscar `Sensor` por `sala_id` y `tipo` (ej. 'Temperatura').
  - Buscar `Actuador` por `sala_id` y `tipo_id` resolvedo por `TipoActuador.nombre` (case-insensitive).

- Idempotencia / duplicados
  - Regla de deduplicación: si existe una `Lectura` para el mismo `sensor_id` con `fecha_registro` exactamente igual al `timestamp` del payload, no crear una nueva entrada.
  - En caso de duplicado devolver `200` con la lectura existente y un campo `duplicado: true`.
  - En esta implementación la deduplicación se realiza a nivel de aplicación usando Sequelize (`findOrCreate`) por `(sensor_id, fecha_registro)`. No se añadió una constraint única a la tabla durante esta tarea.

- Seguridad
  - Soportar `EMQX_WEBHOOK_SECRET` opcional; si está definido, la API rechazará peticiones cuyo header `x-emqx-webhook-secret` no coincida (401).

- Logs y observabilidad
  - Registrar entrada de webhook (nivel info) con `topic`/`sala`/`tipo` y `id_sensor` si existe.
  - Registrar advertencias cuando `timestamp` esté fuera de rango o cuando ocurra un duplicado.

- Ingesta de transporte
  - La API no mantiene una suscripción MQTT directa; los eventos MQTT llegan como webhooks HTTP desde EMQX.

Examples

- Sensor valid POST (expected):

```
POST /api/webhooks/emqx/monart/SALA-1/oleo/sensores/temperatura
Content-Type: application/json

{ "id_sensor": "TEMP-SALA-1", "tipo": "Temperatura", "valor": 21.5, "timestamp": "2025-01-01T00:00:00Z" }
```

- Actuator valid POST (expected):

```
POST /api/webhooks/emqx/monart/SALA-1/oleo/actuadores/minisplit
Content-Type: application/json

{ "accion": "encender", "temperatura_objetivo": 20 }
```

Decision log

- Chosen deduplication strategy is application-level check to avoid schema migrations during feature implementation.
