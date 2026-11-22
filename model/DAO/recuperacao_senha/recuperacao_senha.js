/****************************************************************************
 * Objetivo     : gerenciar codigos e tokens da tabela tbl_recuperacao_senha
 * Desenvolvedor: Lucas Alexandre da Silva
 * Versao       : 3.0.0
 ****************************************************************************/

const conexao = require('../../database_config/knexConfig')

const invalidarPendentes = async (idUsuario, transacao = null, usadoEm = new Date()) => {
    return (transacao || conexao)('tbl_recuperacao_senha')
        .where({ id_usuario: idUsuario })
        .whereNull('usado_em')
        .update({ usado_em: usadoEm })
}

const inserirRecuperacao = async (dados, transacao = null) => {
    const resultado = await (transacao || conexao)('tbl_recuperacao_senha').insert(dados)
    return Array.isArray(resultado) ? Number(resultado[0]) : Number(resultado)
}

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

const buscarPorIdEUsuario = async (id, idUsuario, transacao = null, bloquear = false) => {
    let consulta = (transacao || conexao)('tbl_recuperacao_senha')
        .select('id', 'codigo_hash', 'criado_em', 'expira_em', 'usado_em', 'id_usuario', 'finalidade', 'tentativas')
        .where({ id, id_usuario: idUsuario })
        .first()
    if (bloquear && transacao) consulta = consulta.forUpdate()
    return consulta
}

const atualizarHashEExpiracao = async (id, codigoHash, expiraEm, transacao = null) => {
    return (transacao || conexao)('tbl_recuperacao_senha')
        .where({ id })
        .whereNull('usado_em')
        .update({ codigo_hash: codigoHash, expira_em: expiraEm, tentativas: 0 })
}

const incrementarTentativas = async (id, transacao = null) => {
    return (transacao || conexao)('tbl_recuperacao_senha')
        .where({ id })
        .whereNull('usado_em')
        .increment('tentativas', 1)
}

const marcarComoUsada = async (id, transacao = null, usadoEm = new Date()) => {
    return (transacao || conexao)('tbl_recuperacao_senha')
        .where({ id })
        .whereNull('usado_em')
        .update({ usado_em: usadoEm })
}

const marcarPorIdComoUsada = async (id, idUsuario, transacao = null, usadoEm = new Date()) => {
    return (transacao || conexao)('tbl_recuperacao_senha')
        .where({ id, id_usuario: idUsuario })
        .whereNull('usado_em')
        .update({ usado_em: usadoEm })
}

const excluirPorUsuario = async (idUsuario, transacao = null) => {
    return (transacao || conexao)('tbl_recuperacao_senha').where({ id_usuario: idUsuario }).del()
}

// Atualiza a senha e consome o token usando a Procedure atomica do MySQL.
const redefinirSenhaSegura = async (idUsuario, senhaHash, codigoRecuperacao) => {
    return conexao.raw('CALL sp_redefinir_senha_segura(?, ?, ?)', [idUsuario, senhaHash, codigoRecuperacao])
}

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
