// tests/webhooks/registrarLectura.test.js
// T009 — Tests de integración para POST /api/webhooks/emqx/monart/:sala/:obra/sensores/:tipo
// Requiere una BD de test con datos seed (sala, sensor registrados)

const request = require('supertest');
const app     = require('../../src/app');
const { Lectura } = require('../../src/db/models');

const WEBHOOK_SECRET = process.env.EMQX_WEBHOOK_SECRET || '';

// Headers que EMQX envía en cada webhook
const headersEmqx = {
  'Content-Type':           'application/json',
  'x-emqx-webhook-secret': WEBHOOK_SECRET,
};

// Payload base que envía el nodo de sensores vía EMQX
const payloadBase = {
  id_sensor: 'TEMP-SALA-1',
  tipo:      'Temperatura',
  valor:     21.5,
  timestamp: '2025-01-01T12:00:00.000Z',
};

describe('POST /api/webhooks/emqx/monart/:sala/:obra/sensores/:tipo', () => {

  // Limpiar lecturas de test antes de cada prueba
  beforeEach(async () => {
    await Lectura.destroy({ where: {}, truncate: true, cascade: true });
  });

  // ── Happy path ──────────────────────────────────────────────

  test('T009-01: guarda lectura válida y responde 201', async () => {
    const res = await request(app)
      .post('/api/webhooks/emqx/monart/sala-1/oleo/sensores/temperatura')
      .set(headersEmqx)
      .send(payloadBase);

    expect(res.status).toBe(201);
    expect(res.body.ok).toBe(true);
    expect(res.body.duplicado).toBe(false);
    expect(res.body.lectura).toHaveProperty('id');
    expect(res.body.lectura.valor).toBe(21.5);
  });

  // ── Idempotencia A4 ─────────────────────────────────────────

  test('T009-02: webhook duplicado responde 200 sin crear nueva lectura', async () => {
    // Primer envío
    await request(app)
      .post('/api/webhooks/emqx/monart/sala-1/oleo/sensores/temperatura')
      .set(headersEmqx)
      .send(payloadBase);

    // EMQX reintenta con el mismo payload
    const res = await request(app)
      .post('/api/webhooks/emqx/monart/sala-1/oleo/sensores/temperatura')
      .set(headersEmqx)
      .send(payloadBase);

    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.duplicado).toBe(true);

    // Solo debe existir 1 lectura en la BD
    const total = await Lectura.count();
    expect(total).toBe(1);
  });

  // ── Validaciones ────────────────────────────────────────────

  test('T009-03: responde 400 si no viene valor numérico', async () => {
    const res = await request(app)
      .post('/api/webhooks/emqx/monart/sala-1/oleo/sensores/temperatura')
      .set(headersEmqx)
      .send({ id_sensor: 'TEMP-SALA-1', timestamp: payloadBase.timestamp });

    expect(res.status).toBe(400);
    expect(res.body).toHaveProperty('error');
  });

  test('T009-04: responde 404 si la sala no existe', async () => {
    const res = await request(app)
      .post('/api/webhooks/emqx/monart/sala-inexistente/oleo/sensores/temperatura')
      .set(headersEmqx)
      .send(payloadBase);

    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('error');
  });

  test('T009-05: responde 404 si el tipo de sensor no existe en la BD', async () => {
    const res = await request(app)
      .post('/api/webhooks/emqx/monart/sala-1/oleo/sensores/co2')
      .set(headersEmqx)
      .send({ ...payloadBase, tipo: 'CO2' });

    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('error');
  });

  // ── Autenticación ───────────────────────────────────────────

  test('T009-06: responde 401 si el secret del webhook es incorrecto', async () => {
    const res = await request(app)
      .post('/api/webhooks/emqx/monart/sala-1/oleo/sensores/temperatura')
      .set({ ...headersEmqx, 'x-emqx-webhook-secret': 'secreto-incorrecto' })
      .send(payloadBase);

    expect(res.status).toBe(401);
  });
});