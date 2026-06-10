// tests/setup.js
const { sequelize } = require('../db/models');

// Conectar a la BD de test antes de todos los tests
beforeAll(async () => {
  await sequelize.authenticate();
  await sequelize.sync({ alter: true });
});

// Cerrar conexión al terminar
afterAll(async () => {
  await sequelize.close();
});