const { sequelize, Sala, TipoObra, Sensor, Lectura } = require('../db/models');

const TIPOS_SENSOR = new Set(['temperatura', 'humedad', 'luz', 'uv']);

function normalizarTexto(valor) {
  return String(valor ?? '').trim();
}

function normalizarClave(valor) {
  return normalizarTexto(valor).toLowerCase();
}

function parsearPayload(payload) {
  if (payload && typeof payload === 'object' && !Buffer.isBuffer(payload)) {
    return payload;
  }

  if (typeof payload !== 'string') {
    return {};
  }

  try {
    return JSON.parse(payload);
  } catch {
    return { valor: Number.parseFloat(payload) };
  }
}

function parsearTopic(topic) {
  const partes = String(topic || '').split('/');

  if (partes.length < 5) {
    return null;
  }

  const [prefijo, sala, obra, seccion, tipo] = partes;

  if (prefijo !== 'monart' || seccion !== 'sensores' || !TIPOS_SENSOR.has(normalizarClave(tipo))) {
    return null;
  }

  return {
    sala: normalizarTexto(sala),
    obra: normalizarTexto(obra),
    tipo: normalizarClave(tipo),
  };
}

async function resolverSala(nombreSala, nombreObra) {
  const sala = await Sala.findOne({
    where: sequelize.where(
      sequelize.fn('LOWER', sequelize.col('nombre')),
      normalizarClave(nombreSala)
    ),
  });

  if (!sala) {
    throw new Error(`Sala no encontrada: ${nombreSala}`);
  }

  if (nombreObra) {
    const tipoObra = await TipoObra.findOne({
      where: sequelize.where(
        sequelize.fn('LOWER', sequelize.col('nombre')),
        normalizarClave(nombreObra)
      ),
    });

    if (!tipoObra) {
      throw new Error(`Tipo de obra no encontrado: ${nombreObra}`);
    }

    if (tipoObra.id !== sala.tipo_obra_id) {
      throw new Error(`La sala ${nombreSala} no pertenece al tipo de obra ${nombreObra}`);
    }
  }

  return sala;
}

async function resolverSensor(salaId, tipo) {
  const sensor = await Sensor.findOne({
    where: {
      sala_id: salaId,
      tipo: sequelize.where(
        sequelize.fn('LOWER', sequelize.col('tipo')),
        normalizarClave(tipo)
      ),
    },
  });

  if (!sensor) {
    throw new Error(`Sensor no encontrado para tipo: ${tipo}`);
  }

  return sensor;
}

async function guardarLecturaMqtt(topic, payload) {
  const contexto = parsearTopic(topic);

  if (!contexto) {
    return null;
  }

  const datos = parsearPayload(payload);
  const valor = Number.parseFloat(datos.valor ?? datos.value ?? datos.reading ?? datos.dato);

  if (!Number.isFinite(valor)) {
    throw new TypeError(`Lectura inválida para topic ${topic}: valor numérico requerido`);
  }

  const timestamp = datos.timestamp ? new Date(datos.timestamp) : new Date();
  const fechaRegistro = Number.isNaN(timestamp.getTime()) ? new Date() : timestamp;

  const sala = await resolverSala(contexto.sala, contexto.obra);
  const sensor = await resolverSensor(sala.id, contexto.tipo);

  const [lectura, creada] = await Lectura.findOrCreate({
    where: {
      sensor_id: sensor.id,
      fecha_registro: fechaRegistro,
    },
    defaults: {
      sensor_id: sensor.id,
      valor,
      fecha_registro: fechaRegistro,
    },
  });

  if (!creada) {
    lectura.valor = valor;
    await lectura.save();
  }

  return lectura;
}

module.exports = {
  guardarLecturaMqtt,
};
