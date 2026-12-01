/*****************************************************************************
 * Objective  : Arquivo responsável por configurar a instância de conexão MySQL utilizando o query builder Knex.js no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// Todas as credenciais de acesso ao banco de dados são fornecidas exclusivamente por variáveis de ambiente

// ---| Import das Bibliotecas |---
const knex = require('knex')

// ---| Configuração da Instância de Conexão MySQL (Knex) |---

// Instância responsável por gerenciar o pool de conexões, migrations e seeds do banco db_senai_bloom
const conexao = knex({
    client     : 'mysql2',
    connection : {
        host     : process.env.DB_HOST     || 'localhost',
        port     : Number(process.env.DB_PORT || 3306),
        user     : process.env.DB_USER     || 'root',
        password : process.env.DB_PASSWORD || '',
        database : process.env.DB_NAME     || 'db_senai_bloom',
        charset  : 'utf8mb4',
        timezone : 'Z'
    },
    pool       : {
        min                  : 0,
        max                  : Number(process.env.DB_POOL_MAX || 10),
        acquireTimeoutMillis : 10000,
        idleTimeoutMillis    : 30000
    },
    migrations : {
        tableName : 'knex_migrations',
        directory : './model/database/migrations'
    },
    seeds      : {
        directory : './model/database/seeds'
    }
})

// ---| Export da Conexão |---
module.exports = conexao