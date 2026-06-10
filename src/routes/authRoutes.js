const { Router } = require('express');
const auth = require('../middlewares/auth');
const authorize = require('../middlewares/authorize');
const { hasAnyAdmin } = require('../models/userModel');
const { register, registerAdmin, loginAdmin, loginSupervisor, listUsers } = require('../controllers/authController');

const router = Router();

async function requireAdminIfExists(req, res, next) {
	if (!(await hasAnyAdmin())) {
		return next();
	}

	return auth(req, res, () => authorize('admin')(req, res, next));
}

router.post('/register', register);
router.post('/register/admin', requireAdminIfExists, registerAdmin);
router.post('/login/admin', loginAdmin);
router.post('/login/supervisor', loginSupervisor);
router.get('/usuarios', auth, authorize('admin'), listUsers);

module.exports = router;
