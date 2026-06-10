const request = require('supertest');

process.env.JWT_SECRET = process.env.JWT_SECRET || 'testsecret';
jest.setTimeout(15000);

const app = require('../../app');

describe('Auth endpoints', () => {
  beforeAll(async () => {
    const adminLogin = await request(app).post('/api/auth/login/admin').send({
      username: 'admin',
      password: 'Admin123',
    });

    if (adminLogin.status !== 200) {
      const bootstrapAdmin = await request(app).post('/api/auth/register/admin').send({
        nombre: 'Administrador MONART',
        username: 'admin',
        email: 'admin@monart.com',
        password: 'Admin123',
      });

      expect([201, 401, 409]).toContain(bootstrapAdmin.status);
    }

    const supervisorLogin = await request(app).post('/api/auth/login/supervisor').send({
      email: 'supervisor@monart.com',
      password: 'Super123',
    });

    if (supervisorLogin.status !== 200) {
      const bootstrapSupervisor = await request(app).post('/api/auth/register').send({
        nombre: 'Supervisor MONART',
        username: 'supervisor',
        email: 'supervisor@monart.com',
        password: 'Super123',
        role: 'supervisor',
      });

      expect([201, 409]).toContain(bootstrapSupervisor.status);
    }
  });

  test('admin login with username/password works', async () => {
    const res = await request(app).post('/api/auth/login/admin').send({
      username: 'admin',
      password: 'Admin123',
    });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(res.body.usuario).toHaveProperty('role', 'admin');
  });

  test('supervisor login with email/password works', async () => {
    const res = await request(app).post('/api/auth/login/supervisor').send({
      email: 'supervisor@monart.com',
      password: 'Super123',
    });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('token');
    expect(res.body.usuario).toHaveProperty('role', 'supervisor');
  });

  test('supervisor cannot login through admin endpoint', async () => {
    const res = await request(app).post('/api/auth/login/admin').send({
      username: 'supervisor',
      password: 'Super123',
    });

    expect(res.status).toBe(401);
  });

  test('register validates password policy', async () => {
    const res = await request(app).post('/api/auth/register').send({
      nombre: 'Juan Perez',
      username: 'juanperez',
      email: 'juan.perez@monart.com',
      password: 'abcd1234',
      role: 'supervisor',
    });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/contraseña/i);
  });

  test('register creates user and rejects duplicate email', async () => {
    const uniqueSuffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const payload = {
      nombre: 'Maria Lopez',
      username: `marialopez-${uniqueSuffix}`,
      email: `maria.lopez.${uniqueSuffix}@monart.com`,
      password: 'Maria123',
      role: 'supervisor',
    };

    const first = await request(app).post('/api/auth/register').send(payload);
    expect(first.status).toBe(201);
    expect(first.body.usuario).toHaveProperty('email', payload.email);

    const duplicate = await request(app).post('/api/auth/register').send({
      ...payload,
      username: 'maria2',
    });

    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error).toMatch(/correo/i);
  });

  test('public register cannot create admin users', async () => {
    const res = await request(app).post('/api/auth/register').send({
      nombre: 'Pedro Admin',
      username: 'pedroadmin',
      email: 'pedro.admin@monart.com',
      password: 'Pedro123',
      role: 'admin',
    });

    expect(res.status).toBe(403);
  });

  test('admin can create another admin via protected endpoint', async () => {
    const uniqueSuffix = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const loginAdmin = await request(app).post('/api/auth/login/admin').send({
      username: 'admin',
      password: 'Admin123',
    });

    expect(loginAdmin.status).toBe(200);

    const res = await request(app)
      .post('/api/auth/register/admin')
      .set('Authorization', `Bearer ${loginAdmin.body.token}`)
      .send({
        nombre: 'Nuevo Administrador',
        username: `nuevoadmin-${uniqueSuffix}`,
        email: `nuevo.admin.${uniqueSuffix}@monart.com`,
        password: 'Nuevo123',
      });

    expect(res.status).toBe(201);
    expect(res.body.usuario).toHaveProperty('role', 'admin');
  });

  test('supervisor cannot create admin via protected endpoint', async () => {
    const loginSupervisor = await request(app).post('/api/auth/login/supervisor').send({
      email: 'supervisor@monart.com',
      password: 'Super123',
    });

    expect(loginSupervisor.status).toBe(200);

    const res = await request(app)
      .post('/api/auth/register/admin')
      .set('Authorization', `Bearer ${loginSupervisor.body.token}`)
      .send({
        nombre: 'Admin Bloqueado',
        username: 'adminbloqueado',
        email: 'admin.bloqueado@monart.com',
        password: 'Bloq1234',
      });

    expect(res.status).toBe(403);
  });

  test('admin can list registered users with roles', async () => {
    const loginAdmin = await request(app).post('/api/auth/login/admin').send({
      username: 'admin',
      password: 'Admin123',
    });

    expect(loginAdmin.status).toBe(200);

    const res = await request(app)
      .get('/api/auth/usuarios')
      .set('Authorization', `Bearer ${loginAdmin.body.token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('total');
    expect(Array.isArray(res.body.usuarios)).toBe(true);
    expect(res.body.usuarios.length).toBeGreaterThan(0);
    expect(res.body.usuarios[0]).toHaveProperty('nombre');
    expect(res.body.usuarios[0]).toHaveProperty('email');
    expect(res.body.usuarios[0]).toHaveProperty('role');
    expect(res.body.usuarios[0]).not.toHaveProperty('password');
  });
});
