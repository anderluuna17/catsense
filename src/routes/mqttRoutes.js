const { Router } = require('express');
const emqxWebhookAuth = require('../middlewares/emqxWebhookAuth');
const { recibirMensajeMqtt } = require('../controllers/mqttController');

const router = Router();

router.use(emqxWebhookAuth);

router.post('/mensaje', recibirMensajeMqtt);

module.exports = router;