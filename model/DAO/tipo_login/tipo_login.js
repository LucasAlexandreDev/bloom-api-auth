/*****************************************************************************
 * Objective  : Arquivo responsável por consultar os tipos de login cadastrados na tabela tbl_tipo_login no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos, Configurações e Módulos |---
const conexao             = require('../../database_config/knexConfig')
const { normalizarTexto } = require('../../../controller/modulo/validacao')

// ---| Funções de Consulta de Tipos de Login |---

// Função responsável por buscar o identificador de um tipo de login normalizando acentos e caixa do texto informado
const buscarIdPorTipo = async (tipo, transacao = null) => {
    const consulta       = (transacao || conexao)('tbl_tipo_login').select('id', 'tipo')
    const tipos          = await consulta
    const tipoEncontrado = tipos.find((registro) => normalizarTexto(registro.tipo) === normalizarTexto(tipo))

    return tipoEncontrado || null
}

// ---| Export das Funções |---
module.exports = {
    buscarIdPorTipo
}