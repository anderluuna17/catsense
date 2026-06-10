// src/controllers/webhookController.js
const { UniqueConstraintError } = require('sequelize');
const { sequelize, Sala, TipoObra, Sensor, Actuador, TipoActuador, Lectura } = require('../db/models');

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

function normalizarClave(valor) {
  return normalizarTexto(valor).toLowerCase();
}

function extraerValorNumerico(body) {
  const candidatos = [
    body?.valor,
    body?.value,
    body?.reading,
    body?.dato,
    body?.payload,
    body?.data?.valor,
    body?.data?.value,
  ];

  for (const candidato of candidatos) {
    if (candidato === undefined || candidato === null || candidato === '') continue;
    const numero = Number.parseFloat(candidato);
    if (Number.isFinite(numero)) return numero;
  }

  return null;
}

function normalizarAccion(valor) {
  const accion = normalizarClave(valor);
  if (['encender', 'on', 'activar', 'start', 'enable'].includes(accion))   return 'encendido';
  if (['apagar', 'off', 'desactivar', 'stop', 'disable'].includes(accion)) return 'apagado';
  return normalizarTexto(valor);
}

function extraerEstado(body) {
  const candidato = body?.estado ?? body?.value ?? body?.accion ?? body?.status ?? body?.data?.estado;
  if (candidato === undefined || candidato === null || candidato === '') return null;

  const normalizado = normalizarClave(candidato);
  if (['true', '1', 'on', 'encendido', 'activo', 'enabled'].includes(normalizado))   return 'encendido';
  if (['false', '0', 'off', 'apagado', 'inactivo', 'disabled'].includes(normalizado)) return 'apagado';

  return normalizarAccion(candidato);
}

async function encontrarSala(nombreSala, nombreObra) {
  const sala = await Sala.findOne({
    where: sequelize.where(
      sequelize.fn('LOWER', sequelize.col('nombre')),
      normalizarClave(nombreSala)
    ),
  });

  if (!sala) throw crearError(404, `Sala no encontrada: ${nombreSala}`);

  if (nombreObra) {
    const tipoObra = await TipoObra.findOne({
      where: sequelize.where(
        sequelize.fn('LOWER', sequelize.col('nombre')),
        normalizarClave(nombreObra)
      ),
    });

    if (!tipoObra) throw crearError(404, `Tipo de obra no encontrado: ${nombreObra}`);
    if (tipoObra.id !== sala.tipo_obra_id) {
      throw crearError(404, `La sala ${nombreSala} no pertenece al tipo de obra ${nombreObra}`);
    }
  }

  return sala;
}

async function encontrarSensor(salaId, tipo) {
  const sensor = await Sensor.findOne({
    where: {
      sala_id: salaId,
      tipo: sequelize.where(
        sequelize.fn('LOWER', sequelize.col('tipo')),
        normalizarClave(tipo)
      ),
    },
  });

  if (!sensor) throw crearError(404, `Sensor de tipo '${tipo}' no encontrado en la sala`);
  return sensor;
}

async function encontrarActuador(salaId, tipoNombre) {
  const tipoRegistro = await TipoActuador.findOne({
    where: sequelize.where(
      sequelize.fn('LOWER', sequelize.col('nombre')),
      normalizarClave(tipoNombre)
    ),
  });

  if (!tipoRegistro) throw crearError(404, `Tipo de actuador no encontrado: ${tipoNombre}`);

  const actuador = await Actuador.findOne({
    where: { sala_id: salaId, tipo_id: tipoRegistro.id },
  });

  if (!actuador) throw crearError(404, `Actuador '${tipoNombre}' no encontrado en la sala`);
  return actuador;
}

// ============================================================
// Controllers
// ============================================================

// POST /api/webhooks/emqx/monart/:sala/:obra/sensores/:tipo
async function registrarLecturaSensor(req, res, next) {
  try {
    const { sala, obra, tipo } = req.params;

    const valor = extraerValorNumerico(req.body);
    if (valor === null) throw crearError(400, 'Se requiere un valor numérico en el webhook');

    const idSensorExterno = normalizarTexto(req.body?.id_sensor);
    const timestamp       = req.body?.timestamp ? new Date(req.body.timestamp) : new Date();

    const salaRegistro = await encontrarSala(sala, obra);
    const sensor       = await encontrarSensor(salaRegistro.id, tipo);

    let lectura;
    let duplicado = false;

    try {
      lectura = await Lectura.create({
        sensor_id:      sensor.id,
        valor,
        fecha_registro: timestamp,
      });
    } catch (error) {
      // EMQX reintentó el webhook — la lectura ya existe, respondemos 200 sin error
      if (error instanceof UniqueConstraintError) {
        duplicado = true;
        lectura   = await Lectura.findOne({
          where: { sensor_id: sensor.id, fecha_registro: timestamp },
        });
      } else {
        throw error;
      }
    }

    return res.status(duplicado ? 200 : 201).json({
      ok:        true,
      duplicado,
      fuente:    'emqx',
      sala:      salaRegistro.nombre,
      obra,
      tipo:      normalizarClave(tipo),
      id_sensor: idSensorExterno || null,
      sensor_id: sensor.id,
      lectura,
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/webhooks/emqx/monart/:sala/:obra/actuadores/:tipo
async function actualizarEstadoActuador(req, res, next) {
  try {
    const { sala, obra, tipo } = req.params;

    const tipoNombre = normalizarTexto(tipo || req.body?.tipo || req.body?.dispositivo || req.body?.actuador);
    if (!tipoNombre) throw crearError(400, 'Se requiere un tipo de actuador');

    const estado = extraerEstado(req.body);
    if (!estado) throw crearError(400, 'Se requiere un estado en el webhook');

    const orden = {
      accion:               req.body?.accion ?? null,
      temperatura_objetivo: req.body?.temperatura_objetivo ?? null,
    };

    const salaRegistro = await encontrarSala(sala, obra);
    const actuador     = await encontrarActuador(salaRegistro.id, tipoNombre);

    actuador.estado = estado;
    await actuador.save();

    return res.json({
      ok:       true,
      fuente:   'emqx',
      sala:     salaRegistro.nombre,
      obra:     obra || null,
      tipo:     normalizarClave(tipoNombre),
      estado:   actuador.estado,
      orden,
      actuador,
    });
  } catch (error) {
    return next(error);
  }
}

// POST /api/webhooks/emqx/monart/:sala/actuadores/estado
async function actualizarEstadoActuadorGenerico(req, res, next) {
  try {
    const { sala } = req.params;
    const obra       = req.body?.obra || req.body?.tipo_obra || null;
    const tipoNombre = normalizarTexto(req.body?.tipo || req.body?.dispositivo || req.body?.actuador);

    if (!tipoNombre) throw crearError(400, 'Se requiere un tipo de actuador válido en el webhook');

    const estado = extraerEstado(req.body);
    if (!estado) throw crearError(400, 'Se requiere un estado en el webhook');

    const orden = {
      accion:               req.body?.accion ?? null,
      temperatura_objetivo: req.body?.temperatura_objetivo ?? null,
    };

    const salaRegistro = await encontrarSala(sala, obra);
    const actuador     = await encontrarActuador(salaRegistro.id, tipoNombre);

    actuador.estado = estado;
    await actuador.save();

    return res.json({
      ok:       true,
      fuente:   'emqx',
      sala:     salaRegistro.nombre,
      obra,
      tipo:     normalizarClave(tipoNombre),
      estado:   actuador.estado,
      orden,
      actuador,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  registrarLecturaSensor,
  actualizarEstadoActuador,
  actualizarEstadoActuadorGenerico,
};