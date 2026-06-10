// src/controllers/sensorController.js
const { Lectura, Sensor } = require('../db/models');

// ============================================================
// Helpers
// ============================================================

function crearError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function normalizarTexto(valor) {
  return String(valor ?? '').trim();
}

function parsearLimite(query, defecto = 20, maximo = 100) {
  const valor = parseInt(query?.limite, 10);
  if (!Number.isFinite(valor) || valor < 1) return defecto;
  return Math.min(valor, maximo);
}

// Busca un sensor activo por tipo (case-insensitive) sin importar la sala.
// Si mañana agregas un nuevo tipo en EMQX y lo insertas en la BD, funciona sin tocar código.
async function resolverSensorPorTipo(tipo) {
  const sensor = await Sensor.findOne({
    where: { tipo: normalizarTexto(tipo) },
  });

  if (!sensor) {
    throw crearError(404, `No existe ningún sensor registrado de tipo: ${tipo}`);
  }

  return sensor;
}

// Include reutilizable para traer el sensor junto a la lectura
function incluirSensor(sensor_id) {
  return {
    model:      Sensor,
    as:         'sensor',
    where:      { id: sensor_id },
    attributes: ['id', 'tipo', 'estado'],
  };
}

// ============================================================
// Controllers
// ============================================================

// GET /api/sensores/
// Última lectura de cada sensor registrado en la BD
async function getTodasLecturas(req, res, next) {
  try {
    // Obtiene todos los sensores registrados dinámicamente desde la BD
    const sensores = await Sensor.findAll();

    const entradas = await Promise.all(
      sensores.map(async (sensor) => {
        const lectura = await Lectura.findOne({
          where: { sensor_id: sensor.id },
          order: [['fecha_registro', 'DESC']],
        });
        return [sensor.tipo.toLowerCase(), lectura ?? null];
      })
    );

    return res.json(Object.fromEntries(entradas));
  } catch (error) {
    return next(error);
  }
}

// GET /api/sensores/:tipo/ultima
// Última lectura de un tipo específico — tipo viene de la BD, no de un mapa fijo
async function getUltimaLectura(req, res, next) {
  try {
    const sensor = await resolverSensorPorTipo(req.params.tipo);

    const lectura = await Lectura.findOne({
      include: [incluirSensor(sensor.id)],
      order:   [['fecha_registro', 'DESC']],
    });

    if (!lectura) {
      throw crearError(404, `Sin lecturas para: ${req.params.tipo}`);
    }

    return res.json(lectura);
  } catch (error) {
    return next(error);
  }
}

// GET /api/sensores/:tipo/historial?limite=20
// Últimas N lecturas de un tipo específico (máx 100)
async function getHistorialLectura(req, res, next) {
  try {
    const sensor = await resolverSensorPorTipo(req.params.tipo);
    const limite = parsearLimite(req.query);

    const lecturas = await Lectura.findAll({
      include: [incluirSensor(sensor.id)],
      order:   [['fecha_registro', 'DESC']],
      limit:   limite,
    });

    return res.json(lecturas);
  } catch (error) {
    return next(error);
  }
}

module.exports = { getTodasLecturas, getUltimaLectura, getHistorialLectura };