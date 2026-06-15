// db/models/index.js
// Punto central: define todos los modelos y sus asociaciones.
// Importa desde aquí en cualquier parte del proyecto.

const { DataTypes } = require('sequelize');
const sequelize = require('../connection');

// ============================================================
// MODELOS
// ============================================================

const Usuario = sequelize.define('Usuario', {
    id:     { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    nombre: { type: DataTypes.STRING(100), allowNull: false },
    email:  { type: DataTypes.STRING(150), allowNull: false, unique: true },
    username: { type: DataTypes.STRING(80), allowNull: false, unique: true },
    password: { type: DataTypes.STRING(255), allowNull: false },
    role:   { type: DataTypes.STRING(50), allowNull: false, defaultValue: 'operador', field: 'rol' }
}, { tableName: 'usuarios', timestamps: false });

const TipoObra = sequelize.define('TipoObra', {
    id:               { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    nombre:           { type: DataTypes.STRING(100), allowNull: false },
    descripcion:      { type: DataTypes.TEXT },
    temp_objetivo:    { type: DataTypes.FLOAT, allowNull: false },
    humedad_objetivo: { type: DataTypes.FLOAT, allowNull: false },
    luz_objetivo:     { type: DataTypes.INTEGER, allowNull: false },
    rayos_uv:         { type: DataTypes.FLOAT, allowNull: false }
}, { tableName: 'tipos_obras', timestamps: false });

const TipoActuador = sequelize.define('TipoActuador', {
    id:     { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    nombre: { type: DataTypes.STRING(100), allowNull: false, unique: true }
}, { tableName: 'tipos_actuador', timestamps: false });

const Sala = sequelize.define('Sala', {
    id:           { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    tipo_obra_id: { type: DataTypes.INTEGER, allowNull: false },
    nombre:       { type: DataTypes.STRING(100), allowNull: false },
    descripcion:  { type: DataTypes.TEXT }
}, { tableName: 'salas', timestamps: false });

const Sensor = sequelize.define('Sensor', {
    id:      { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    sala_id: { type: DataTypes.INTEGER, allowNull: false },
    tipo:    { type: DataTypes.STRING(50), allowNull: false }, // 'Temperatura' | 'Humedad' | 'Luz' | 'UV'
    estado:  { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'activo' }
}, { tableName: 'sensores', timestamps: false });

const Actuador = sequelize.define('Actuador', {
    id:      { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    sala_id: { type: DataTypes.INTEGER, allowNull: false },
    tipo_id: { type: DataTypes.INTEGER, allowNull: false },
    nombre:  { type: DataTypes.STRING(100), allowNull: false },
    estado:  { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'apagado' }
}, { tableName: 'actuadores', timestamps: false });

const Lectura = sequelize.define('Lectura', {
    id:             { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    sensor_id:      { type: DataTypes.INTEGER, allowNull: false },
    valor:          { type: DataTypes.FLOAT,   allowNull: false },
    fecha_registro: { type: DataTypes.DATE,    allowNull: false, defaultValue: DataTypes.NOW }
}, { tableName: 'lecturas', timestamps: false });

const LecturaSensor = sequelize.define('LecturaSensor', {
    id:         { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    sensor_id:  { type: DataTypes.STRING(50), allowNull: false },
    sala:       { type: DataTypes.STRING(50), allowNull: true },
    tipo:       { type: DataTypes.STRING(30), allowNull: false },
    valor:      { type: DataTypes.FLOAT, allowNull: false },
    topic:      { type: DataTypes.STRING(150), allowNull: false },
    timestamp:  { type: DataTypes.DATE, allowNull: false },
}, { tableName: 'lecturas_sensores', timestamps: true, createdAt: 'creado_en', updatedAt: false });

const EstadoActuador = sequelize.define('EstadoActuador', {
    id:                          { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    sala:                        { type: DataTypes.STRING(50), allowNull: true },
    topic:                       { type: DataTypes.STRING(150), allowNull: true },
    minisplit_encendido:         { type: DataTypes.BOOLEAN, defaultValue: false },
    deshumidificador_encendido:  { type: DataTypes.BOOLEAN, defaultValue: false },
    humidificador_encendido:     { type: DataTypes.BOOLEAN, defaultValue: false },
    persiana_abierta:            { type: DataTypes.BOOLEAN, defaultValue: false },
    dimmer_encendido:            { type: DataTypes.BOOLEAN, defaultValue: false },
    nivel_dimmer:                { type: DataTypes.INTEGER, defaultValue: 0 },
}, { tableName: 'estado_actuadores', timestamps: true, createdAt: 'creado_en', updatedAt: false });

const Comando = sequelize.define('Comando', {
    id:          { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    sala:        { type: DataTypes.STRING(50), allowNull: true },
    dispositivo: { type: DataTypes.STRING(50), allowNull: false },
    accion:      { type: DataTypes.STRING(50), allowNull: false },
    payload:     { type: DataTypes.JSONB, allowNull: false },
    topic:       { type: DataTypes.STRING(150), allowNull: false },
}, { tableName: 'comandos', timestamps: true, createdAt: 'creado_en', updatedAt: false });

const Notificacion = sequelize.define('Notificacion', {
    id:        { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    sala:      { type: DataTypes.STRING(50), allowNull: true },
    tipo:      { type: DataTypes.STRING(30), allowNull: false },
    origen:    { type: DataTypes.STRING(50), allowNull: false },
    evento:    { type: DataTypes.STRING(20), allowNull: false },
    mensaje:   { type: DataTypes.TEXT, allowNull: false },
    timestamp: { type: DataTypes.DATE, allowNull: false },
}, { tableName: 'notificaciones', timestamps: true, createdAt: 'creado_en', updatedAt: false });

const Accion = sequelize.define('Accion', {
    id:              { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    sensor_id:       { type: DataTypes.INTEGER, allowNull: false },
    tipo_anomalia:   { type: DataTypes.STRING(100), allowNull: false },
    valor_detectado: { type: DataTypes.FLOAT,   allowNull: false },
    estatus:         { type: DataTypes.STRING(50), allowNull: false, defaultValue: 'pendiente' },
    atendido_por:    { type: DataTypes.INTEGER, allowNull: true }
}, { tableName: 'acciones', timestamps: false });

// ============================================================
// ASOCIACIONES
// ============================================================

// TipoObra → Salas
TipoObra.hasMany(Sala,    { foreignKey: 'tipo_obra_id', as: 'salas' });
Sala.belongsTo(TipoObra,  { foreignKey: 'tipo_obra_id', as: 'tipoObra' });

// Sala → Sensores
Sala.hasMany(Sensor,      { foreignKey: 'sala_id', as: 'sensores' });
Sensor.belongsTo(Sala,    { foreignKey: 'sala_id', as: 'sala' });

// Sala → Actuadores
Sala.hasMany(Actuador,    { foreignKey: 'sala_id', as: 'actuadores' });
Actuador.belongsTo(Sala,  { foreignKey: 'sala_id', as: 'sala' });

// TipoActuador → Actuadores
TipoActuador.hasMany(Actuador,  { foreignKey: 'tipo_id', as: 'actuadores' });
Actuador.belongsTo(TipoActuador,{ foreignKey: 'tipo_id', as: 'tipo' });

// Sensor → Lecturas
Sensor.hasMany(Lectura,   { foreignKey: 'sensor_id', as: 'lecturas' });
Lectura.belongsTo(Sensor, { foreignKey: 'sensor_id', as: 'sensor' });

// Sensor → Acciones
Sensor.hasMany(Accion,    { foreignKey: 'sensor_id', as: 'acciones' });
Accion.belongsTo(Sensor,  { foreignKey: 'sensor_id', as: 'sensor' });

// Usuario → Acciones (atendidas por)
Usuario.hasMany(Accion,   { foreignKey: 'atendido_por', as: 'accionesAtendidas' });
Accion.belongsTo(Usuario, { foreignKey: 'atendido_por', as: 'operador' });

// ============================================================
// EXPORTAR
// ============================================================

module.exports = {
    sequelize,
    Usuario,
    TipoObra,
    TipoActuador,
    Sala,
    Sensor,
    Actuador,
    Lectura,
    LecturaSensor,
    EstadoActuador,
    Comando,
    Notificacion,
    Accion
};