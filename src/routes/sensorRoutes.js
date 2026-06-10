const { Router } = require('express');
const auth = require('../middlewares/auth');
const { getTodasLecturas, getUltimaLectura, getHistorialLectura } = require('../controllers/sensorController');

const router = Router();

router.use(auth);

router.get('/',                     getTodasLecturas);
router.get('/:tipo/ultima',         getUltimaLectura);
router.get('/:tipo/historial',      getHistorialLectura);

module.exports = router;
