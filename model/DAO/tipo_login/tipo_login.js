/******************************************************************************
 * Objetivo     : consultar os tipos de login cadastrados em tbl_tipo_login
 * Desenvolvedor: Lucas Alexandre da Silva
 * Versão       : 1.0
 ******************************************************************************/

// --| Imports de arquivos |--
const conexao = require('../../database_config/knexConfig')
const { normalizarTexto } = require('../../../controller/modulo/validacao')

const buscarIdPorTipo = async (tipo, transacao = null) => {
    const consulta = (transacao || conexao)('tbl_tipo_login').select('id', 'tipo')
    const tipos = await consulta
    const tipoEncontrado = tipos.find((registro) => normalizarTexto(registro.tipo) === normalizarTexto(tipo))
    return tipoEncontrado || null
}

module.exports = { buscarIdPorTipo }
