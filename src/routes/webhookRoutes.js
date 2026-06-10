const { Router } = require('express');
const emqxWebhookAuth = require('../middlewares/emqxWebhookAuth');
const {
  registrarLecturaSensor,
  actualizarEstadoActuador,
  actualizarEstadoActuadorGenerico,
} = require('../controllers/webhookController');

const router = Router();

router.use(emqxWebhookAuth);

router.post('/monart/:sala/:obra/sensores/:tipo', registrarLecturaSensor);
router.post('/monart/:sala/:obra/actuadores/:tipo', actualizarEstadoActuador);
router.post('/monart/:sala/actuadores/estado', actualizarEstadoActuadorGenerico);

module.exports = router;