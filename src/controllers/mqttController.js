const {
  LecturaSensor,
  EstadoActuador,
  Comando,
  Notificacion,
} = require('../db/models');

function normalizarTexto(valor) {
  return String(valor ?? '').trim();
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

function extraerNumero(payload) {
  const candidatos = [
    payload?.valor,
    payload?.value,
    payload?.reading,
    payload?.dato,
    payload?.payload,
    payload?.data?.valor,
    payload?.data?.value,
  ];

  for (const candidato of candidatos) {
    if (candidato === undefined || candidato === null || candidato === '') continue;

    const numero = Number.parseFloat(candidato);
    if (Number.isFinite(numero)) return numero;
  }

  return null;
}

function extraerTimestamp(payload, timestamp) {
  const origen = payload?.timestamp || timestamp;
  const fecha = origen ? new Date(origen) : new Date();
  return Number.isNaN(fecha.getTime()) ? new Date() : fecha;
}

function clasificarTopic(topic) {
  const texto = normalizarTexto(topic);

  let match = texto.match(/^monart\/([^/]+)\/([^/]+)\/sensores\/([^/]+)$/i);
  if (match) {
    return {
      tipo: 'sensor',
      sala: match[1],
      obra: match[2],
      recurso: match[3],
    };
  }

  match = texto.match(/^monart\/([^/]+)\/actuadores\/estado$/i);
  if (match) {
    return {
      tipo: 'estado-actuador',
      sala: match[1],
    };
  }

  match = texto.match(/^monart\/([^/]+)\/([^/]+)\/actuadores\/([^/]+)$/i);
  if (match) {
    return {
      tipo: 'comando',
      sala: match[1],
      obra: match[2],
      recurso: match[3],
    };
  }

  match = texto.match(/^monart\/([^/]+)\/sistema\/notificaciones$/i);
  if (match) {
    return {
      tipo: 'notificacion',
      sala: match[1],
    };
  }

  return null;
}

async function recibirMensajeMqtt(req, res, next) {
  try {
    const { topic, payload, timestamp } = req.body || {};

    if (!topic || payload === undefined || payload === null) {
      console.warn('[EMQX][HTTP] Mensaje inválido: faltan topic o payload');
      return res.status(400).json({ error: 'topic y payload son requeridos' });
    }

    console.log(`[EMQX][HTTP] Mensaje recibido topic=${topic}`);

    const contexto = clasificarTopic(topic);

    if (!contexto) {
      console.log(`[EMQX][HTTP] Topic ignorado por patrón no soportado: ${topic}`);
      return res.status(200).json({ ok: true, ignorado: true });
    }

    const datos = parsearPayload(payload);

    if (contexto.tipo === 'sensor') {
      const valor = extraerNumero(datos);

      if (valor === null) {
        return res.status(400).json({ error: 'Se requiere un valor numérico en payload' });
      }

      const lectura = await LecturaSensor.create({
        sensor_id: normalizarTexto(datos.id_sensor),
        tipo: normalizarTexto(datos.tipo || contexto.recurso),
        valor,
        topic: normalizarTexto(topic),
        timestamp: extraerTimestamp(datos, timestamp),
      });

      console.log(`[EMQX][HTTP] Lectura guardada id=${lectura.id} sensor=${lectura.sensor_id} tipo=${lectura.tipo} valor=${lectura.valor}`);

      return res.status(201).json({ ok: true, tipo: 'sensor', lectura });
    }

    if (contexto.tipo === 'estado-actuador') {
      const estadoActuador = await EstadoActuador.create({
        minisplit_encendido: Boolean(datos.minisplitEncendido),
        deshumidificador_encendido: Boolean(datos.deshumidificadorEncendido),
        humidificador_encendido: Boolean(datos.humidificadorEncendido),
        persiana_abierta: Boolean(datos.persianaAbierta),
        dimmer_encendido: Boolean(datos.dimmerEncendido),
        nivel_dimmer: Number.isFinite(Number(datos.nivelDimmer)) ? Number(datos.nivelDimmer) : 0,
      });

      console.log(`[EMQX][HTTP] Estado de actuadores guardado id=${estadoActuador.id}`);

      return res.status(201).json({ ok: true, tipo: 'estado-actuador', estadoActuador });
    }

    if (contexto.tipo === 'comando') {
      const comando = await Comando.create({
        dispositivo: normalizarTexto(contexto.recurso),
        accion: normalizarTexto(datos.accion),
        payload: datos,
        topic: normalizarTexto(topic),
      });

      console.log(`[EMQX][HTTP] Comando guardado id=${comando.id} dispositivo=${comando.dispositivo} accion=${comando.accion}`);

      return res.status(201).json({ ok: true, tipo: 'comando', comando });
    }

    if (contexto.tipo === 'notificacion') {
      const notificacion = await Notificacion.create({
        tipo: normalizarTexto(datos.tipo),
        origen: normalizarTexto(datos.origen),
        evento: normalizarTexto(datos.evento),
        mensaje: normalizarTexto(datos.mensaje),
        timestamp: extraerTimestamp(datos, timestamp),
      });

      console.log(`[EMQX][HTTP] Notificación guardada id=${notificacion.id} tipo=${notificacion.tipo} origen=${notificacion.origen}`);

      return res.status(201).json({ ok: true, tipo: 'notificacion', notificacion });
    }

    return res.status(200).json({ ok: true, ignorado: true });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  recibirMensajeMqtt,
};