/*****************************************************************************
 * Objective  : Arquivo responsável por validar tokens de renovação e emitir um novo par de tokens JWT no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos, DAOs e Módulos |---
const usuarioDAO                                   = require('../../model/DAO/usuario/usuario')
const { verificarTokenRefresh, emitirParDeTokens, validarVersaoFuncionario } = require('../modulo/seguranca')
const { criarResposta, criarErroInterno }          = require('../modulo/configMessages')

// ---| Funções de Controle de Renovação de Sessão JWT |---

// Função responsável por validar o refresh_token recebido, confirmar se a conta permanece ativa e emitir um novo par de tokens
const renovarToken = async (request) => {
    const refreshToken = request.body && request.body.refresh_token

    if (typeof refreshToken !== 'string' || !refreshToken.trim()) {
        return criarResposta('TOKEN_REFRESH_OBRIGATORIO', {}, 'refresh_token')
    }

    let payload

    try {
        payload = verificarTokenRefresh(refreshToken)
    } catch (error) {
        if (error && error.code === 'CONFIGURACAO_AUSENTE') {
            return criarResposta('RENOVACAO_CONFIGURACAO_AUSENTE', {}, undefined)
        }

        return criarResposta('TOKEN_REFRESH_INVALIDO', {}, undefined)
    }

    if (!payload || payload.tipo_token !== 'refresh' || !/^\d+$/.test(String(payload.sub || ''))) {
        return criarResposta('TOKEN_REFRESH_FINALIDADE', {}, undefined)
    }

    try {
        // Confere se a conta vinculada ao token permanece ativa no banco de dados
        const usuario = await usuarioDAO.buscarPorId(Number(payload.sub))

        if (!usuario || Number(usuario.status_conta) !== 1 || !await validarVersaoFuncionario(usuario,payload)) {
            return criarResposta('TOKEN_REFRESH_CONTA_INATIVA', {}, undefined)
        }

        // Emite um novo par de tokens (access e refresh) para prolongar a sessão
        const funcionario = String(usuario.tipo_perfil).toLowerCase() === 'funcionario';
        const credencial = funcionario ? await require('../../model/DAO/credencial/credencial').buscarParaLogin(usuario.email,'Padrao') : null;
        // Do not mint a session tied to a new credential from a stale refresh token.
        if (funcionario && (!credencial?.senha_hash || !await validarVersaoFuncionario(usuario,payload,credencial))) return criarResposta('TOKEN_REFRESH_CONTA_INATIVA');
        const tokens = emitirParDeTokens(usuario.id,usuario.tipo_perfil,credencial?.senha_hash)

        return criarResposta('TOKENS_RENOVADOS', {
            usuario: {
                id          : Number(usuario.id),
                nome        : usuario.nome,
                email       : usuario.email,
                tipo_perfil : usuario.tipo_perfil
            },
            ...tokens
        }, undefined)
    } catch (error) {
        return criarErroInterno(error, 'renovar_token')
    }
}

// ---| Export das Funções |---
module.exports = {
    renovarToken
}