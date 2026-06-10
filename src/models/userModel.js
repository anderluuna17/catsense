const bcrypt = require('bcryptjs');
const { Usuario } = require('../db/models');

function normalizarUsuario(usuario) {
  if (!usuario) {
    return null;
  }

  const plain = typeof usuario.toJSON === 'function' ? usuario.toJSON() : usuario;
  return {
    id: plain.id,
    nombre: plain.nombre,
    username: plain.username,
    email: plain.email,
    password: plain.password,
    role: plain.role,
  };
}

async function findByEmail(email) {
  const usuario = await Usuario.findOne({ where: { email: String(email || '').toLowerCase() } });
  return normalizarUsuario(usuario);
}

async function findByUsername(username) {
  const usuario = await Usuario.findOne({ where: { username: String(username || '').trim() } });
  return normalizarUsuario(usuario);
}

async function findById(id) {
  const usuario = await Usuario.findByPk(id);
  return normalizarUsuario(usuario);
}

async function findAllUsers() {
  const usuarios = await Usuario.findAll({
    attributes: ['id', 'nombre', 'email', 'role'],
    order: [['id', 'ASC']],
  });

  return usuarios.map(usuario => {
    const plain = typeof usuario.toJSON === 'function' ? usuario.toJSON() : usuario;

    return {
      id: plain.id,
      nombre: plain.nombre,
      email: plain.email,
      role: plain.role,
    };
  });
}

async function hasAnyAdmin() {
  const total = await Usuario.count({ where: { role: 'admin' } });
  return total > 0;
}

async function createUser({ nombre, username, email, password, role }) {
  const usuario = await Usuario.create({
    nombre: String(nombre).trim(),
    username: String(username).trim(),
    email: String(email).trim().toLowerCase(),
    password: bcrypt.hashSync(password, 10),
    role,
  });

  return normalizarUsuario(usuario);
}

module.exports = { findByEmail, findByUsername, findById, findAllUsers, hasAnyAdmin, createUser };
