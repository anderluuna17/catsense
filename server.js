require('dotenv').config();
const app = require('./src/app');
const { sequelize } = require('./src/db/models');
const mqtt = require('./src/config/mqtt');

const PORT = process.env.PORT || 3000;
const HOST = process.env.HOST || '0.0.0.0';

async function main() {
  try {
    await sequelize.authenticate();
    console.log('[DB] Conexión a PostgreSQL exitosa');

    await sequelize.sync({ alter: true }); // desarrollo: ajusta tablas sin borrarlas
    console.log('[DB] Modelos sincronizados');

    if (process.env.MQTT_HOST && process.env.MQTT_PORT) {
      mqtt.connect();
    } else {
      console.warn('[MQTT] MQTT_HOST o MQTT_PORT no definido; se omite conexión MQTT');
    }

    app.listen(PORT, HOST, () => {
      console.log(`[API] Corriendo en http://${HOST}:${PORT}`);
    });
  } catch (error) {
    console.error('[DB] Error al conectar:', error.message);
    process.exit(1);
  }
}

main();