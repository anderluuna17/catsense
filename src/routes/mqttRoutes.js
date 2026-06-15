const { Router } = require('express');
const auth = require('../middlewares/auth');
const emqxWebhookAuth = require('../middlewares/emqxWebhookAuth');
const { recibirMensajeMqtt, getHistorialMqtt } = require('../controllers/mqttController');

const router = Router();

router.post('/mensaje', emqxWebhookAuth, recibirMensajeMqtt);
router.get('/historial', auth, getHistorialMqtt);

module.exports = router;