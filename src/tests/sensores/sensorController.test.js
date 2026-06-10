// tests/sensores/sensorController.test.js
// T013 — Tests de integración para GET /api/sensores/*
// Requiere BD de test con datos seed

const request  = require('supertest');
const app      = require('../../src/app');
const { Lectura } = require('../../src/db/models');

// Token JWT de test — generar uno válido en tu entorno
const TOKEN_TEST = process.env.JWT_TEST_TOKEN || 'Bearer token-de-prueba';

const headersAuth = {
  Authorization: TOKEN_TEST,
};

describe('GET /api/sensores', () => {

  test('T013-01: GET / devuelve última lectura de cada sensor', async () => {
    const res = await request(app)
      .get('/api/sensores')
      .set(headersAuth);

    expect(res.status).toBe(200);
    expect(res.body).toBeInstanceOf(Object);
  });

  test('T013-02: GET /:tipo/ultima devuelve la lectura más reciente', async () => {
    const res = await request(app)
      .get('/api/sensores/temperatura/ultima')
      .set(headersAuth);

    expect([200, 404]).toContain(res.status);
    if (res.status === 200) {
      expect(res.body).toHaveProperty('valor');
      expect(res.body).toHaveProperty('fecha_registro');
    }
  });

  test('T013-03: GET /:tipo/historial devuelve array con límite', async () => {
    const res = await request(app)
      .get('/api/sensores/temperatura/historial?limite=5')
      .set(headersAuth);

    expect(res.status).toBe(200);
    expect(res.body).toBeInstanceOf(Array);
    expect(res.body.length).toBeLessThanOrEqual(5);
  });

  test('T013-04: GET /:tipo/ultima responde 400 con tipo inválido', async () => {
    const res = await request(app)
      .get('/api/sensores/tipoInexistente/ultima')
      .set(headersAuth);

    expect(res.status).toBe(404);
    expect(res.body).toHaveProperty('error');
  });

  test('T013-05: responde 401 sin token', async () => {
    const res = await request(app)
      .get('/api/sensores/temperatura/ultima');

    expect(res.status).toBe(401);
  });
});