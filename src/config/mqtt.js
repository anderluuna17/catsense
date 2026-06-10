const mqtt = require('mqtt');

let client = null;
const subscribers = {};

function connect() {
  const url = `${process.env.MQTT_HOST}:${process.env.MQTT_PORT}`;
  client = mqtt.connect(url);

  client.on('connect', () => {
    console.log(`[MQTT] Conectado a ${url}`);
    client.subscribe('monart/#');
  });

  client.on('message', (topic, message) => {
    try {
      const payload = JSON.parse(message.toString());
      if (subscribers[topic]) {
        subscribers[topic].forEach(cb => cb(payload));
      }
      // Notificar a suscriptores del wildcard
      if (subscribers['monart/#']) {
        subscribers['monart/#'].forEach(cb => cb({ topic, ...payload }));
      }
    } catch {
      // mensaje no JSON, ignorar
    }
  });

  client.on('error', err => console.error('[MQTT] Error:', err.message));
  client.on('reconnect', () => console.log('[MQTT] Reconectando...'));
}

function publish(topic, payload) {
  if (!client) return;
  client.publish(topic, JSON.stringify(payload));
}

function subscribe(topic, callback) {
  if (!subscribers[topic]) subscribers[topic] = [];
  subscribers[topic].push(callback);
}

function getClient() {
  return client;
}

module.exports = { connect, publish, subscribe, getClient };
