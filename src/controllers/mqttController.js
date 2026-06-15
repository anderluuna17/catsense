const {
  sequelize,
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

function parsearLimite(query, defecto = 20, maximo = 100) {
  const valor = Number.parseInt(query?.limite, 10);
  if (!Number.isFinite(valor) || valor < 1) return defecto;
  return Math.min(valor, maximo);
}

function extraerContextoTopic(topic) {
  const texto = normalizarTexto(topic);

  let match = /^monart\/([^/]+)\/([^/]+)\/sensores\/([^/]+)$/i.exec(texto);
  if (match) {
    return {
      tipo: 'sensor',
      sala: match[1],
      obra: match[2],
      recurso: match[3],
    };
  }

  match = /^monart\/([^/]+)\/actuadores\/estado$/i.exec(texto);
  if (match) {
    return {
      tipo: 'estado-actuador',
      sala: match[1],
    };
  }

  match = /^monart\/([^/]+)\/([^/]+)\/actuadores\/([^/]+)$/i.exec(texto);
  if (match) {
    return {
      tipo: 'comando',
      sala: match[1],
      obra: match[2],
      recurso: match[3],
    };
  }

  match = /^monart\/([^/]+)\/sistema\/notificaciones$/i.exec(texto);
  if (match) {
    return {
      tipo: 'notificacion',
      sala: match[1],
    };
  }

  return null;
}

function normalizarFecha(valor) {
  if (!valor) return null;

  const fecha = new Date(valor);
  return Number.isNaN(fecha.getTime()) ? null : fecha.toISOString();
}

function normalizarEventoHistorial(categoria, registro) {
  const data = typeof registro.toJSON === 'function' ? registro.toJSON() : { ...registro };
  const contexto = data.topic ? extraerContextoTopic(data.topic) : null;

  return {
    categoria,
    sala: data.sala ?? contexto?.sala ?? null,
    obra: data.obra ?? contexto?.obra ?? null,
    fecha: normalizarFecha(
      data.timestamp ?? data.creado_en ?? data.createdAt ?? data.fecha_registro
    ),
    detalle: data,
  };
}

function filtroSalaCaseInsensitive(valor) {
  const sala = normalizarTexto(valor);
  if (!sala) return null;

  return sequelize.where(
    sequelize.fn('LOWER', sequelize.col('sala')),
    sala.toLowerCase()
  );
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
  return extraerContextoTopic(topic);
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
        sala: contexto.sala,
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
        sala: contexto.sala,
        topic: normalizarTexto(topic),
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
        sala: contexto.sala,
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
        sala: contexto.sala,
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

async function getHistorialMqtt(req, res, next) {
  try {
    const limite = parsearLimite(req.query, 20, 100);
    const whereSala = filtroSalaCaseInsensitive(req.query?.sala);

    const queryOptions = whereSala ? { where: whereSala } : {};

    const [lecturas, estados, comandos, notificaciones] = await Promise.all([
      LecturaSensor.findAll({ ...queryOptions, order: [['timestamp', 'DESC']], limit: limite }),
      EstadoActuador.findAll({ ...queryOptions, order: [['creado_en', 'DESC']], limit: limite }),
      Comando.findAll({ ...queryOptions, order: [['creado_en', 'DESC']], limit: limite }),
      Notificacion.findAll({ ...queryOptions, order: [['timestamp', 'DESC']], limit: limite }),
    ]);

    const historial = [
      ...lecturas.map((registro) => normalizarEventoHistorial('sensor', registro)),
      ...estados.map((registro) => normalizarEventoHistorial('estado-actuador', registro)),
      ...comandos.map((registro) => normalizarEventoHistorial('comando', registro)),
      ...notificaciones.map((registro) => normalizarEventoHistorial('notificacion', registro)),
    ]
      .sort((a, b) => {
        const fechaA = a.fecha ? new Date(a.fecha).getTime() : 0;
        const fechaB = b.fecha ? new Date(b.fecha).getTime() : 0;
        return fechaB - fechaA;
      })
      .slice(0, limite);

    return res.json({
      ok: true,
      filtros: {
        sala: req.query?.sala ?? null,
        limite,
      },
      total: historial.length,
      historial,
    });
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  recibirMensajeMqtt,
  getHistorialMqtt,
};