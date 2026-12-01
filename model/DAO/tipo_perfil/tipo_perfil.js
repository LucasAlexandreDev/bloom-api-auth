/*****************************************************************************
 * Objective  : Arquivo responsável por consultar os tipos de perfil ativos cadastrados na tabela tbl_tipo_perfil sem fixar IDs no código no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos, Configurações e Módulos |---
const conexao             = require('../../database_config/knexConfig')
const { normalizarTexto } = require('../../../controller/modulo/validacao')

// ---| Funções de Consulta de Tipos de Perfil |---

// Função responsável por buscar o identificador de um perfil ativo normalizando acentos e caixa do nome informado
const buscarIdPorNome = async (nome, transacao = null) => {
    const consulta         = (transacao || conexao)('tbl_tipo_perfil')
        .select('id', 'nome')
        .where({ ativo: 1 })
    const perfis           = await consulta
    const perfilEncontrado = perfis.find((perfil) => normalizarTexto(perfil.nome) === normalizarTexto(nome))

    return perfilEncontrado || null
}

// ---| Export das Funções |---
module.exports = {
    buscarIdPorNome
}