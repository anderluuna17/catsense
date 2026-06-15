# API MONART

Breve descripción: API REST para MONART que recibe webhooks HTTP desde EMQX y persiste lecturas de sensores y cambios de estado de actuadores en PostgreSQL usando Sequelize.

Alcance del repositorio
- Este proyecto solo implementa la API receptora HTTP.
- EMQX se considera un sistema externo ya administrado en otra máquina o entorno.
- No se implementa ni configura el broker MQTT dentro de este repositorio; solo se documenta la URL y el contrato que EMQX debe llamar.

Roles y permisos
- `Administrador`: puede enviar comandos a actuadores (encender/apagar/configurar) y acceder a todas las operaciones.
- `Supervisor`: solo puede consultar y visualizar lecturas y estados; no puede enviar comandos.

Implementación: la API espera que el JWT incluya la propiedad `role` con valores `admin` o `supervisor`. El middleware de autorización bloquea llamadas de `Supervisor` a endpoints de control.

Estado actual
- Las lecturas de sensores se persisten en la tabla `lecturas` mediante el modelo Sequelize `Lectura`.
- La API no mantiene una suscripción MQTT directa; EMQX entrega los datos por HTTP a los endpoints de webhook.
- El historial para el front se consulta directamente desde PostgreSQL, así que cada evento importante debe quedar persistido en la base de datos.

Flujo de desarrollo con URL ficticia
- Mientras no exista la URL real de EMQX, usa un webhook ficticio local como `http://localhost:3000/api/webhooks/emqx/monart/SALA-1/oleo/sensores/temperatura`.
- Ese endpoint permite probar el flujo completo: webhook HTTP -> validación -> persistencia en PostgreSQL -> consulta por historial.

Endpoints principales (webhooks)
- `POST /api/webhooks/emqx/monart/:sala/:obra/sensores/:tipo` — ingestión de lecturas.
- `POST /api/webhooks/emqx/monart/:sala/:obra/actuadores/:tipo` — actualización de actuadores.
- `POST /api/webhooks/emqx/monart/:sala/actuadores/estado` — payload genérico de actuadores.

Endpoints de consulta
- `GET /api/sensores` — última lectura de cada sensor.
- `GET /api/sensores/:tipo/ultima` — última lectura de un tipo específico.
- `GET /api/sensores/:tipo/historial?limite=20` — historial reciente de lecturas por tipo.
- `GET /api/mqtt/historial?sala=SALA-1&limite=20` — timeline unificado de eventos MQTT guardados en BD por sala.

Endpoints de autenticación
- `POST /api/auth/register` — crea usuario `supervisor` con `nombre` (nombre(s) y apellidos), `email`, `username` y `password`.
- `POST /api/auth/register/admin` — crea usuario `admin` (protegido: requiere JWT de un admin autenticado).
- `POST /api/auth/login/admin` — login exclusivo para `admin` usando `username` + `password`.
- `POST /api/auth/login/supervisor` — login exclusivo para `supervisor` usando `email` + `password`.

Reglas de autenticación
- El correo electrónico no puede repetirse.
- El `username` no puede repetirse.
- La contraseña debe tener exactamente 8 caracteres, con al menos una letra mayúscula y un número.

Variables de entorno necesarias
- `DB_NAME`, `DB_USER`, `DB_PASSWORD`, `DB_HOST`, `DB_PORT` — conexión a PostgreSQL (ver `src/db/connection.js`).
- `EMQX_WEBHOOK_SECRET` — secret opcional para validar webhooks (encabezado `x-emqx-webhook-secret`).
- `PORT` — puerto donde corre la API (por defecto 3000).
- `VITE_API_URL` — URL base que usa el frontend para consumir la API.

Variables para EMQX
- Configura en EMQX el webhook HTTP hacia la API, por ejemplo `http://IP_DE_LA_API:3000/api/webhooks/emqx/...`.
- Si usas protección por secret, EMQX debe enviar `x-emqx-webhook-secret` con el mismo valor de `EMQX_WEBHOOK_SECRET`.

Comandos útiles
```bash
# Instalar dependencias
npm install

# Ejecutar en desarrollo
npm run dev

# Ejecutar tests
npm test
```

Notas de diseño
- Deduplicación: la ingesta aplica deduplicación a nivel de aplicación (Sequelize `findOrCreate` por `(sensor_id, fecha_registro)`) y actualiza `valor` si la lectura ya existe.
- Seguridad: si `EMQX_WEBHOOK_SECRET` está definido, la API rechazará webhooks sin el header correcto con `401`.
- La API no se suscribe directamente a MQTT para ingesta; EMQX actúa como emisor HTTP hacia la API.

Para más detalles sobre la especificación funcional y tareas, ver `specs/001-emqx-webhooks-ingestion/`.
