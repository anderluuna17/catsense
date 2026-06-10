const bcrypt = require('bcryptjs');
const { UniqueConstraintError } = require('sequelize');
const { sign } = require('../config/jwt');
const { findByEmail, findByUsername, findAllUsers, createUser } = require('../models/userModel');

function crearErrorValidacion(res, mensaje) {
  return res.status(400).json({ error: mensaje });
}

function esNombreCompletoValido(nombre) {
  const partes = String(nombre || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  return partes.length >= 2;
}

function esPasswordValida(password) {
  // Exactamente 8 caracteres, al menos una mayúscula y un número.
  return /^(?=.*[A-Z])(?=.*\d).{8}$/.test(String(password || ''));
}

function validarCamposRegistro({ nombre, email, username, password }) {
  if (!nombre || !email || !username || !password) {
    return 'Nombre completo, email, username y contraseña son requeridos';
  }

  if (!esNombreCompletoValido(nombre)) {
    return 'El nombre debe incluir nombre(s) y apellidos';
  }

  if (!esPasswordValida(password)) {
    return 'La contraseña debe tener exactamente 8 caracteres, al menos un número y una letra mayúscula';
  }

  return null;
}

function responderErrorUnico(res, error) {
  if (!(error instanceof UniqueConstraintError)) {
    throw error;
  }

  const campos = Object.keys(error.fields || {});
  if (campos.includes('email')) {
    return res.status(409).json({ error: 'El correo electrónico ya está registrado' });
  }

  if (campos.includes('username')) {
    return res.status(409).json({ error: 'El username ya está registrado' });
  }

  return res.status(409).json({ error: 'El usuario ya está registrado' });
}

async function crearUsuarioConRespuesta(res, { nombre, email, username, password }, role) {
  const user = await createUser({ nombre, email, username, password, role });

  return res.status(201).json({
    usuario: {
      id: user.id,
      nombre: user.nombre,
      username: user.username,
      email: user.email,
      role: user.role,
    },
  });
}

async function register(req, res) {
  const { nombre, email, username, password, role } = req.body;

  const finalRole = String(role || 'supervisor').toLowerCase();
  if (finalRole === 'admin') {
    return res.status(403).json({ error: 'La creación de usuarios admin requiere /api/auth/register/admin con credenciales admin' });
  }

  if (finalRole !== 'supervisor') {
    return crearErrorValidacion(res, 'El rol permitido en este endpoint es supervisor');
  }

  const validacion = await validarCamposRegistro({ nombre, email, username, password });
  if (typeof validacion === 'string') {
    return crearErrorValidacion(res, validacion);
  }

  if (validacion && validacion.status) {
    return res.status(validacion.status).json({ error: validacion.message });
  }

  try {
    return await crearUsuarioConRespuesta(res, { nombre, email, username, password }, 'supervisor');
  } catch (error) {
    return responderErrorUnico(res, error);
  }
}

async function registerAdmin(req, res) {
  const { nombre, email, username, password } = req.body;

  const validacion = await validarCamposRegistro({ nombre, email, username, password });
  if (typeof validacion === 'string') {
    return crearErrorValidacion(res, validacion);
  }

  if (validacion && validacion.status) {
    return res.status(validacion.status).json({ error: validacion.message });
  }

  try {
    return await crearUsuarioConRespuesta(res, { nombre, email, username, password }, 'admin');
  } catch (error) {
    return responderErrorUnico(res, error);
  }
}

async function loginAdmin(req, res) {
  const { username, password } = req.body;

  if (!username || !password) {
    return crearErrorValidacion(res, 'Username y contraseña requeridos');
  }

  const user = await findByUsername(username);
  if (!user || user.role !== 'admin' || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: 'Credenciales inválidas' });
  }

  const token = sign({ id: user.id, email: user.email, username: user.username, role: user.role });
  return res.json({
    token,
    usuario: {
      id: user.id,
      nombre: user.nombre,
      username: user.username,
      email: user.email,
      role: user.role,
    },
  });
}

async function loginSupervisor(req, res) {
  const { email, password } = req.body;

  if (!email || !password) {
    return crearErrorValidacion(res, 'Email y contraseña requeridos');
  }

  const user = await findByEmail(email);
  if (!user || user.role !== 'supervisor' || !bcrypt.compareSync(password, user.password)) {
    return res.status(401).json({ error: 'Credenciales inválidas' });
  }

  const token = sign({ id: user.id, email: user.email, username: user.username, role: user.role });
  return res.json({
    token,
    usuario: {
      id: user.id,
      nombre: user.nombre,
      username: user.username,
      email: user.email,
      role: user.role,
    },
  });
}

async function listUsers(req, res) {
  const usuarios = await findAllUsers();

  return res.json({
    total: usuarios.length,
    usuarios,
  });
}

module.exports = { register, registerAdmin, loginAdmin, loginSupervisor, listUsers };
