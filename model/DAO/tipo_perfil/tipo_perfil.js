/******************************************************************************
 * Objetivo     : consultar os perfis cadastrados em tbl_tipo_perfil sem fixar IDs no código
 * Desenvolvedor: Lucas Alexandre da Silva
 * Versão       : 1.0
 ******************************************************************************/

// --| Imports de arquivos |--
const conexao = require('../../database_config/knexConfig')
const { normalizarTexto } = require('../../../controller/modulo/validacao')

const buscarIdPorNome = async (nome, transacao = null) => {
    const consulta = (transacao || conexao)('tbl_tipo_perfil').select('id', 'nome').where({ ativo: 1 })
    const perfis = await consulta
    const perfilEncontrado = perfis.find((perfil) => normalizarTexto(perfil.nome) === normalizarTexto(nome))
    return perfilEncontrado || null
}

module.exports = { buscarIdPorNome }
