const mqtt = require('../config/mqtt');

const TOPICOS = {
  minisplit:        'monart/SALA-1/oleo/actuadores/minisplit',
  deshumidificador: 'monart/SALA-1/oleo/actuadores/deshumidificador',
  humidificador:    'monart/SALA-1/oleo/actuadores/humidificador',
  dimmer:           'monart/SALA-1/oleo/actuadores/dimmer',
};

function enviarComando(req, res) {
  const { dispositivo } = req.params;
  const { accion, ...extras } = req.body;

  if (!TOPICOS[dispositivo]) {
    return res.status(404).json({ error: `Dispositivo desconocido: ${dispositivo}` });
  }
  if (!accion) {
    return res.status(400).json({ error: 'Campo "accion" requerido' });
  }

  const payload = { accion, ...extras };
  mqtt.publish(TOPICOS[dispositivo], payload);

  res.json({ ok: true, dispositivo, payload });
}

module.exports = { enviarComando };
