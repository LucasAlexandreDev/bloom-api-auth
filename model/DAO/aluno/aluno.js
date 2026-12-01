/*****************************************************************************
 * Objective  : Arquivo responsável por gerenciar os registros complementares do perfil de aluno na tabela tbl_aluno no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Configurações |---
const conexao = require('../../database_config/knexConfig')

// ---| Funções de Persistência do Perfil Complementar do Aluno |---

// Função responsável por criar o registro inicial do aluno necessário para as Views e métricas de engajamento
const inserirPerfilAluno = async (idUsuario, transacao = null) => {
    const resultado = await (transacao || conexao)('tbl_aluno').insert({
        id_usuario             : idUsuario,
        sequencia_atual_login  : 0,
        melhor_sequencia_login : 0,
        total_de_registros     : 0
    })

    return Array.isArray(resultado) ? Number(resultado[0]) : Number(resultado)
}

// Função responsável por remover o registro complementar do aluno vinculado ao ID de usuário informado
const excluirPorUsuario = async (idUsuario, transacao = null) => {
    return (transacao || conexao)('tbl_aluno')
        .where({ id_usuario: idUsuario })
        .del()
}

// ---| Export das Funções |---
module.exports = {
    inserirPerfilAluno,
    excluirPorUsuario
}