function authorize(requiredRole) {
  return (req, res, next) => {
    const user = req.user;
    if (!user || !user.role) {
      return res.status(403).json({ error: 'Acceso denegado: rol no definido' });
    }

    const role = String(user.role).toLowerCase();
    if (role !== String(requiredRole).toLowerCase()) {
      return res.status(403).json({ error: 'Acceso denegado: privilegios insuficientes' });
    }

    return next();
  };
}

module.exports = authorize;
