// tests/mqtt/mqttController.test.js
// T010 — Tests de integración para POST /api/mqtt/mensaje

const request = require('supertest');
const app = require('../../app');
const { LecturaSensor } = require('../../db/models');

const WEBHOOK_SECRET = process.env.EMQX_WEBHOOK_SECRET || '';

const headersEmqx = {
  'Content-Type': 'application/json',
  'x-emqx-webhook-secret': WEBHOOK_SECRET,
};

describe('POST /api/mqtt/mensaje', () => {
  beforeEach(async () => {
    await LecturaSensor.destroy({ where: {}, truncate: true, cascade: true });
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
});