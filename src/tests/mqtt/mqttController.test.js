// tests/mqtt/mqttController.test.js
// T010 — Tests de integración para POST /api/mqtt/mensaje

const request = require('supertest');
process.env.JWT_SECRET = process.env.JWT_SECRET || 'testsecret';

const app = require('../../app');
const { sign } = require('../../config/jwt');
const {
  LecturaSensor,
  EstadoActuador,
  Comando,
  Notificacion,
} = require('../../db/models');

const WEBHOOK_SECRET = process.env.EMQX_WEBHOOK_SECRET || '';

const headersEmqx = {
  'Content-Type': 'application/json',
  'x-emqx-webhook-secret': WEBHOOK_SECRET,
};

describe('POST /api/mqtt/mensaje', () => {
  const supervisorToken = sign({ role: 'supervisor', sub: 'mqtt-history-test' });

  beforeEach(async () => {
    await Promise.all([
      LecturaSensor.destroy({ where: {}, truncate: true, cascade: true }),
      EstadoActuador.destroy({ where: {}, truncate: true, cascade: true }),
      Comando.destroy({ where: {}, truncate: true, cascade: true }),
      Notificacion.destroy({ where: {}, truncate: true, cascade: true }),
    ]);
  });

  test('T010-01: guarda una lectura de sensor y responde 201', async () => {
    const res = await request(app)
      .post('/api/mqtt/mensaje')
      .set(headersEmqx)
      .send({
        topic: 'monart/SALA-1/oleo/sensores/temperatura',
        payload: {
          id_sensor: 'TEMP-SALA-1',
          tipo: 'Temperatura',
          valor: 23.5,
          timestamp: '2026-05-22T10:30:00.000Z',
        },
        timestamp: '2026-05-22T10:30:00.000Z',
      });

    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(res.body.tipo).toBe('sensor');
    expect(res.body.lectura).toHaveProperty('id');
    expect(res.body.lectura.valor).toBe(23.5);

    const total = await LecturaSensor.count();
    expect(total).toBe(1);
  });

  test('T010-02: GET /api/mqtt/historial devuelve timeline unificado filtrado por sala', async () => {
    await LecturaSensor.create({
      sensor_id: 'TEMP-SALA-1',
      sala: 'SALA-1',
      tipo: 'Temperatura',
      valor: 21.5,
      topic: 'monart/SALA-1/oleo/sensores/temperatura',
      timestamp: '2026-05-22T10:00:00.000Z',
    });

    await EstadoActuador.create({
      sala: 'SALA-1',
      topic: 'monart/SALA-1/actuadores/estado',
      minisplit_encendido: true,
      deshumidificador_encendido: false,
      humidificador_encendido: false,
      persiana_abierta: false,
      dimmer_encendido: false,
      nivel_dimmer: 0,
      creado_en: '2026-05-22T10:05:00.000Z',
    });

    await Comando.create({
      sala: 'SALA-2',
      dispositivo: 'minisplit',
      accion: 'encender',
      payload: { accion: 'encender' },
      topic: 'monart/SALA-2/oleo/actuadores/minisplit',
      creado_en: '2026-05-22T10:10:00.000Z',
    });

    await Notificacion.create({
      sala: 'SALA-1',
      tipo: 'alerta',
      origen: 'mqtt',
      evento: 'estado',
      mensaje: 'Cambio de estado',
      timestamp: '2026-05-22T10:07:00.000Z',
    });

    const res = await request(app)
      .get('/api/mqtt/historial?sala=SALA-1&limite=10')
      .set('Authorization', `Bearer ${supervisorToken}`);

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.filtros).toEqual({ sala: 'SALA-1', limite: 10 });
    expect(res.body.total).toBe(3);
    expect(Array.isArray(res.body.historial)).toBe(true);
    expect(res.body.historial.map((item) => item.categoria)).toEqual(
      expect.arrayContaining(['estado-actuador', 'notificacion', 'sensor'])
    );
    expect(res.body.historial.every((item) => item.sala === 'SALA-1')).toBe(true);

    const fechas = res.body.historial.map((item) => new Date(item.fecha).getTime());
    const fechasOrdenadas = [...fechas].sort((a, b) => b - a);
    expect(fechas).toEqual(fechasOrdenadas);
  });
});