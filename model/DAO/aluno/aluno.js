/******************************************************************************
 * Objetivo     : gerenciar o perfil complementar do aluno
 * Desenvolvedor: Lucas Alexandre da Silva
 * Versão       : 1.0
 ******************************************************************************/

// --| Imports de arquivos |--
const conexao = require('../../database_config/knexConfig')

// Cria o registro básico necessário para as Views e funcionalidades do aluno
const inserirPerfilAluno = async (idUsuario, transacao = null) => {
    const resultado = await (transacao || conexao)('tbl_aluno').insert({
        id_usuario: idUsuario,
        sequencia_atual_login: 0,
        melhor_sequencia_login: 0,
        total_de_registros: 0
    })
    return Array.isArray(resultado) ? Number(resultado[0]) : Number(resultado)
}

const excluirPorUsuario = async (idUsuario, transacao = null) => {
    return (transacao || conexao)('tbl_aluno').where({ id_usuario: idUsuario }).del()
}

module.exports = { inserirPerfilAluno, excluirPorUsuario }
