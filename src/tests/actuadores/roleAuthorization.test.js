const request = require('supertest');

// Asegurar secret antes de cargar el app/jwt
process.env.JWT_SECRET = process.env.JWT_SECRET || 'testsecret';

const { sign } = require('../../config/jwt');
const app = require('../../app');

describe('Role-based authorization for actuator commands', () => {
  test('supervisor receives 403 when sending command', async () => {
    const token = sign({ role: 'supervisor', sub: 'user1' });

    const res = await request(app)
      .post('/api/actuadores/minisplit/comando')
      .set('Authorization', `Bearer ${token}`)
      .send({ accion: 'encender' });

    expect(res.status).toBe(403);
    expect(res.body).toHaveProperty('error');
  });

  test('admin can send command (200)', async () => {
    const token = sign({ role: 'admin', sub: 'admin1' });

    const res = await request(app)
      .post('/api/actuadores/minisplit/comando')
      .set('Authorization', `Bearer ${token}`)
      .send({ accion: 'encender' });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('ok', true);
  });

  test('no token returns 401', async () => {
    const res = await request(app)
      .post('/api/actuadores/minisplit/comando')
      .send({ accion: 'encender' });

    expect(res.status).toBe(401);
  });
});
