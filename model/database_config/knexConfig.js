/******************************************************************************
 * Objetivo     : configurar a conexão MySQL com Knex, seguindo a localização usada pela Locadora
 * Desenvolvedor: Lucas Alexandre da Silva
 * Versão       : 1.0
 ******************************************************************************/

// Todas as credenciais são fornecidas por variáveis de ambiente

// --| Imports de arquivos |--
const knex = require('knex')

const conexao = knex({
    client: 'mysql2',
    connection: {
        host: process.env.DB_HOST || 'localhost',
        port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'db_senai_bloom',
        charset: 'utf8mb4',
        timezone: 'Z'
    },
    pool: {
        min: 0,
        max: Number(process.env.DB_POOL_MAX || 10),
        acquireTimeoutMillis: 10000,
        idleTimeoutMillis: 30000
    },
    migrations: {
        tableName: 'knex_migrations',
        directory: './model/database/migrations'
    },
    seeds: {
        directory: './model/database/seeds'
    }
})

module.exports = conexao
