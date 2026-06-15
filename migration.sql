-- ============================================================
-- MONART - Migración PostgreSQL
-- Ejecutar en orden, las FK dependen de las tablas anteriores
-- ============================================================

-- 1. Usuarios (sin dependencias)
CREATE TABLE IF NOT EXISTS usuarios (
    id    SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    email  VARCHAR(150) NOT NULL UNIQUE,
        username VARCHAR(80) UNIQUE,
        password VARCHAR(255),
    rol    VARCHAR(50)  NOT NULL DEFAULT 'operador'
);

ALTER TABLE usuarios
    ADD COLUMN IF NOT EXISTS username VARCHAR(80);

ALTER TABLE usuarios
    ADD COLUMN IF NOT EXISTS password VARCHAR(255);

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'uq_usuarios_username'
    ) THEN
        ALTER TABLE usuarios
            ADD CONSTRAINT uq_usuarios_username UNIQUE (username);
    END IF;
END $$;

-- 2. Tipos de obras (sin dependencias)
CREATE TABLE IF NOT EXISTS tipos_obras (
    id               SERIAL PRIMARY KEY,
    nombre           VARCHAR(100) NOT NULL,
    descripcion      TEXT,
    temp_objetivo    FLOAT NOT NULL,
    humedad_objetivo FLOAT NOT NULL,
    luz_objetivo     INTEGER NOT NULL,
    rayos_uv         FLOAT NOT NULL
);

-- 3. Tipos de actuador (sin dependencias)
CREATE TABLE IF NOT EXISTS tipos_actuador (
    id     SERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE
);

-- 4. Salas (depende de tipos_obras)
CREATE TABLE IF NOT EXISTS salas (
    id           SERIAL PRIMARY KEY,
    tipo_obra_id INTEGER NOT NULL REFERENCES tipos_obras(id) ON DELETE RESTRICT,
    nombre       VARCHAR(100) NOT NULL,
    descripcion  TEXT
);

-- 5. Sensores (depende de salas)
CREATE TABLE IF NOT EXISTS sensores (
    id      SERIAL PRIMARY KEY,
    sala_id INTEGER NOT NULL REFERENCES salas(id) ON DELETE CASCADE,
    tipo    VARCHAR(50) NOT NULL,  -- 'Temperatura' | 'Humedad' | 'Luz' | 'UV'
    estado  VARCHAR(20) NOT NULL DEFAULT 'activo'
);

-- 6. Actuadores (depende de salas y tipos_actuador)
CREATE TABLE IF NOT EXISTS actuadores (
    id      SERIAL PRIMARY KEY,
    sala_id INTEGER NOT NULL REFERENCES salas(id) ON DELETE CASCADE,
    tipo_id INTEGER NOT NULL REFERENCES tipos_actuador(id) ON DELETE RESTRICT,
    nombre  VARCHAR(100) NOT NULL,
    estado  VARCHAR(20) NOT NULL DEFAULT 'apagado'
);

-- 7. Lecturas (depende de sensores)
--    Recibe los POST del webhook de EMQX
CREATE TABLE IF NOT EXISTS lecturas (
    id             SERIAL PRIMARY KEY,
    sensor_id      INTEGER NOT NULL REFERENCES sensores(id) ON DELETE CASCADE,
    valor          FLOAT NOT NULL,
    fecha_registro TIMESTAMP NOT NULL DEFAULT NOW()
);

-- 8. Ingesta genérica desde EMQX vía HTTP
CREATE TABLE IF NOT EXISTS lecturas_sensores (
    id         SERIAL PRIMARY KEY,
    sensor_id  VARCHAR(50) NOT NULL,
    sala       VARCHAR(50),
    tipo       VARCHAR(30) NOT NULL,
    valor      NUMERIC NOT NULL,
    topic      VARCHAR(150) NOT NULL,
    timestamp  TIMESTAMPTZ NOT NULL,
    creado_en  TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS estado_actuadores (
    id                          SERIAL PRIMARY KEY,
    sala                        VARCHAR(50),
    topic                       VARCHAR(150),
    minisplit_encendido         BOOLEAN NOT NULL DEFAULT false,
    deshumidificador_encendido  BOOLEAN NOT NULL DEFAULT false,
    humidificador_encendido     BOOLEAN NOT NULL DEFAULT false,
    persiana_abierta            BOOLEAN NOT NULL DEFAULT false,
    dimmer_encendido            BOOLEAN NOT NULL DEFAULT false,
    nivel_dimmer                INTEGER NOT NULL DEFAULT 0,
    creado_en                   TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS comandos (
    id          SERIAL PRIMARY KEY,
    sala        VARCHAR(50),
    dispositivo VARCHAR(50) NOT NULL,
    accion      VARCHAR(50) NOT NULL,
    payload     JSONB NOT NULL,
    topic       VARCHAR(150) NOT NULL,
    creado_en   TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS notificaciones (
    id        SERIAL PRIMARY KEY,
    sala      VARCHAR(50),
    tipo      VARCHAR(30) NOT NULL,
    origen    VARCHAR(50) NOT NULL,
    evento    VARCHAR(20) NOT NULL,
    mensaje   TEXT NOT NULL,
    timestamp TIMESTAMPTZ NOT NULL,
    creado_en TIMESTAMPTZ DEFAULT NOW()
);

-- 8. Acciones/anomalías (depende de sensores y usuarios)
CREATE TABLE IF NOT EXISTS acciones (
    id              SERIAL PRIMARY KEY,
    sensor_id       INTEGER NOT NULL REFERENCES sensores(id) ON DELETE CASCADE,
    tipo_anomalia   VARCHAR(100) NOT NULL,
    valor_detectado FLOAT NOT NULL,
    estatus         VARCHAR(50) NOT NULL DEFAULT 'pendiente',
    atendido_por    INTEGER REFERENCES usuarios(id) ON DELETE SET NULL
);

-- ============================================================
-- Índices para acelerar las consultas más frecuentes
-- ============================================================
CREATE INDEX IF NOT EXISTS idx_lecturas_sensor_id      ON lecturas(sensor_id);
CREATE INDEX IF NOT EXISTS idx_lecturas_fecha_registro ON lecturas(fecha_registro DESC);
CREATE INDEX IF NOT EXISTS idx_acciones_sensor_id      ON acciones(sensor_id);
CREATE INDEX IF NOT EXISTS idx_acciones_estatus        ON acciones(estatus);
CREATE INDEX IF NOT EXISTS idx_sensores_sala_id        ON sensores(sala_id);
CREATE INDEX IF NOT EXISTS idx_actuadores_sala_id      ON actuadores(sala_id);
CREATE INDEX IF NOT EXISTS idx_lecturas_sensores_ts    ON lecturas_sensores(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_lecturas_sensores_id    ON lecturas_sensores(sensor_id);
CREATE INDEX IF NOT EXISTS idx_lecturas_sensores_sala  ON lecturas_sensores(sala);
CREATE INDEX IF NOT EXISTS idx_estado_actuadores_ts    ON estado_actuadores(creado_en DESC);
CREATE INDEX IF NOT EXISTS idx_estado_actuadores_sala  ON estado_actuadores(sala);
CREATE INDEX IF NOT EXISTS idx_comandos_ts             ON comandos(creado_en DESC);
CREATE INDEX IF NOT EXISTS idx_comandos_sala           ON comandos(sala);
CREATE INDEX IF NOT EXISTS idx_notificaciones_ts       ON notificaciones(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_notificaciones_sala     ON notificaciones(sala);

-- ============================================================
-- Datos semilla (seed) - tipos de actuador base
-- Coinciden exactamente con los tipos en ActuadorFactory.js
-- ============================================================
INSERT INTO tipos_actuador (nombre) VALUES
    ('Minisplit'),
    ('Deshumidificador'),
    ('Humidificador'),
    ('Persiana'),
    ('Dimmer')
ON CONFLICT (nombre) DO NOTHING;


-- ============================================================
-- MONART - Migración A4: Idempotencia en lecturas
-- Ejecutar DESPUÉS de migration.sql
-- ============================================================

-- Constraint único: no se puede guardar la misma lectura
-- del mismo sensor en el mismo timestamp exacto.
-- PostgreSQL rechaza el duplicado atómicamente en el INSERT,
-- sin necesidad de un SELECT previo.
ALTER TABLE lecturas
  ADD CONSTRAINT uq_lecturas_sensor_timestamp
  UNIQUE (sensor_id, fecha_registro);
