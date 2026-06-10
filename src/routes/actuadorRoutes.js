const { Router } = require('express');
const auth = require('../middlewares/auth');
const authorize = require('../middlewares/authorize');
const { enviarComando } = require('../controllers/actuadorController');

const router = Router();

router.use(auth);

// Solo Administrador puede enviar comandos a actuadores
router.post('/:dispositivo/comando', authorize('admin'), enviarComando);

module.exports = router;
