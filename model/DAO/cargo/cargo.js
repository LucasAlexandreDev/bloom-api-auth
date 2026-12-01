/*****************************************************************************
 * Objective  : Arquivo responsável por consultar cargos ativos disponíveis para vínculo de funcionários na tabela tbl_cargo no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Configurações |---
const conexao = require('../../database_config/knexConfig')

// ---| Funções de Consulta de Cargos |---

// Função responsável por buscar um cargo ativo da categoria funcionário pelo seu identificador
const buscarPorId = async (id) => {
    return conexao('tbl_cargo')
        .select('id', 'nome')
        .where({
            id        : id,
            ativo     : 1,
            categoria : 'funcionario'
        })
        .first()
}

// ---| Export das Funções |---
module.exports = {
    buscarPorId
}