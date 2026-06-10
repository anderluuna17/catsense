const express = require('express');
const cors = require('cors');
const errorHandler = require('./middlewares/errorHandler');

const authRoutes     = require('./routes/authRoutes');
const sensorRoutes   = require('./routes/sensorRoutes');
const actuadorRoutes = require('./routes/actuadorRoutes');
const webhookRoutes   = require('./routes/webhookRoutes');
const mqttRoutes      = require('./routes/mqttRoutes');

const app = express();

const corsOptions = {
	origin: process.env.FRONTEND_ORIGIN
		? process.env.FRONTEND_ORIGIN.split(',').map(origin => origin.trim())
		: true,
};

app.use(cors(corsOptions));
app.use(express.json());

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.use('/api/auth',      authRoutes);
app.use('/api/sensores',  sensorRoutes);
app.use('/api/actuadores', actuadorRoutes);
app.use('/api/webhooks/emqx', webhookRoutes);
app.use('/api/mqtt', mqttRoutes);

app.use(errorHandler);

module.exports = app;
