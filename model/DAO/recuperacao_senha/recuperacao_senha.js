/*****************************************************************************
 * Objective  : Arquivo responsável por gerenciar códigos, tokens e execuções de recuperação de senha na tabela tbl_recuperacao_senha no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0.0
*****************************************************************************/

// ---| Import dos Arquivos e Configurações |---
const conexao = require('../../database_config/knexConfig')

// ---| Funções de Consulta de Solicitações de Recuperação |---

// Função responsável por buscar a solicitação de recuperação pendente e válida mais recente de um usuário
const buscarPendenteMaisRecente = async (idUsuario, transacao = null, bloquear = false, agora = new Date()) => {
    let consulta = (transacao || conexao)('tbl_recuperacao_senha')
        .select('id', 'codigo_hash', 'criado_em', 'expira_em', 'usado_em', 'id_usuario', 'finalidade', 'tentativas')
        .where({ id_usuario: idUsuario })
        .whereNull('usado_em')
        .andWhere('expira_em', '>', agora)
        .orderBy('id', 'desc')
        .first()

    if (bloquear && transacao) consulta = consulta.forUpdate()

    return consulta
}

// Função responsável por buscar uma solicitação específica de recuperação pelo seu ID e ID do usuário
const buscarPorIdEUsuario = async (id, idUsuario, transacao = null, bloquear = false) => {
    let consulta = (transacao || conexao)('tbl_recuperacao_senha')
        .select('id', 'codigo_hash', 'criado_em', 'expira_em', 'usado_em', 'id_usuario', 'finalidade', 'tentativas')
        .where({
            id         : id,
            id_usuario : idUsuario
        })
        .first()

    if (bloquear && transacao) consulta = consulta.forUpdate()

    return consulta
}

// ---| Funções de Persistência, Atualização e Invalidação |---

// Função responsável por inserir um novo registro de código ou token de recuperação de senha
const inserirRecuperacao = async (dados, transacao = null) => {
    const resultado = await (transacao || conexao)('tbl_recuperacao_senha').insert(dados)

    return Array.isArray(resultado) ? Number(resultado[0]) : Number(resultado)
}

// Função responsável por invalidar todas as solicitações pendentes anteriores de um usuário
const invalidarPendentes = async (idUsuario, transacao = null, usadoEm = new Date()) => {
    return (transacao || conexao)('tbl_recuperacao_senha')
        .where({ id_usuario: idUsuario })
        .whereNull('usado_em')
        .update({ usado_em: usadoEm })
}

// Função responsável por substituir o hash do código pelo hash do token de redefinição e atualizar a expiração
const atualizarHashEExpiracao = async (id, codigoHash, expiraEm, transacao = null) => {
    return (transacao || conexao)('tbl_recuperacao_senha')
        .where({ id })
        .whereNull('usado_em')
        .update({
            codigo_hash : codigoHash,
            expira_em   : expiraEm,
            tentativas  : 0
        })
}

// Função responsável por incrementar o contador de tentativas inválidas de validação do código
const incrementarTentativas = async (id, transacao = null) => {
    return (transacao || conexao)('tbl_recuperacao_senha')
        .where({ id })
        .whereNull('usado_em')
        .increment('tentativas', 1)
}

// Função responsável por marcar uma solicitação específica como utilizada pelo seu ID
const marcarComoUsada = async (id, transacao = null, usadoEm = new Date()) => {
    return (transacao || conexao)('tbl_recuperacao_senha')
        .where({ id })
        .whereNull('usado_em')
        .update({ usado_em: usadoEm })
}

// Função responsável por marcar uma solicitação específica como utilizada validando também o ID do usuário
const marcarPorIdComoUsada = async (id, idUsuario, transacao = null, usadoEm = new Date()) => {
    return (transacao || conexao)('tbl_recuperacao_senha')
        .where({
            id         : id,
            id_usuario : idUsuario
        })
        .whereNull('usado_em')
        .update({ usado_em: usadoEm })
}

// Função responsável por excluir todos os registros de recuperação vinculados ao usuário informado
const excluirPorUsuario = async (idUsuario, transacao = null) => {
    return (transacao || conexao)('tbl_recuperacao_senha')
        .where({ id_usuario: idUsuario })
        .del()
}

// ---| Funções de Stored Procedure |---

// Função responsável por atualizar a senha e consumir o token atomicamente via Stored Procedure sp_redefinir_senha_segura
const redefinirSenhaSegura = async (idUsuario, senhaHash, codigoRecuperacao) => {
    return conexao.raw(
        'CALL sp_redefinir_senha_segura(?, ?, ?)',
        [
            idUsuario,
            senhaHash,
            codigoRecuperacao
        ]
    )
}

// ---| Export das Funções |---
module.exports = {
    invalidarPendentes,
    inserirRecuperacao,
    buscarPendenteMaisRecente,
    buscarPorIdEUsuario,
    atualizarHashEExpiracao,
    incrementarTentativas,
    marcarComoUsada,
    marcarPorIdComoUsada,
    excluirPorUsuario,
    redefinirSenhaSegura
}