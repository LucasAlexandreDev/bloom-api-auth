/******************************************************************************
 * Objetivo     : consultar cargos disponíveis para vincular funcionários
 * Desenvolvedor: Lucas Alexandre da Silva
 * Versão       : 1.0
 ******************************************************************************/

// --| Imports de arquivos |--
const conexao = require('../../database_config/knexConfig')

const buscarPorId = async (id) => {
    return conexao('tbl_cargo').select('id', 'nome').where({ id, ativo: 1, categoria: 'funcionario' }).first()
}

module.exports = { buscarPorId }
