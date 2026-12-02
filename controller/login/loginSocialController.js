/*****************************************************************************
 * Objective  : Arquivo responsável por validar uma identidade social externa e autenticar uma conta Google ou Facebook já cadastrada no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos, DAOs, Módulos e Utilitários |---
const usuarioDAO                                = require('../../model/DAO/usuario/usuario')
const credencialDAO                             = require('../../model/DAO/credencial/credencial')
const { validarProvider }                       = require('../modulo/validacao')
const { validarIdentidadeSocial }               = require('../modulo/socialUtils')
const { emitirParDeTokens }                     = require('../modulo/seguranca')
const { criarResposta, criarErroInterno }       = require('../modulo/configMessages')
const { dadosPublicosUsuario, erroCredenciais } = require('./loginUtils')

// ---| Funções de Controle de Autenticação Social |---

// Função responsável por validar os tokens de provedor social (Google/Facebook), verificar conta ativa existente e emitir tokens JWT
const loginSocial = async (request) => {
    const dados    = request.body || {}
    const provider = validarProvider(dados.provider)

    if (!provider) {
        return criarResposta('PROVIDER_INVALIDO', {}, 'provider')
    }

    if (provider === 'Google' && (typeof dados.id_token !== 'string' || !dados.id_token.trim())) {
        return criarResposta('TOKEN_GOOGLE_OBRIGATORIO', {}, 'id_token')
    }

    if (provider === 'Facebook' && (typeof dados.access_token !== 'string' || !dados.access_token.trim())) {
        return criarResposta('TOKEN_FACEBOOK_OBRIGATORIO', {}, 'access_token')
    }

    try {
        let identidade

        try {
            // Valida a identidade junto ao provedor externo
            identidade = await validarIdentidadeSocial({
                provider     : provider,
                id_token     : dados.id_token,
                access_token : dados.access_token
            })
        } catch (error) {
            if (error && error.code === 'AUTENTICACAO_EXTERNA_INVALIDA') {
                return erroCredenciais()
            }

            if (error && error.code === 'DADOS_INVALIDOS') {
                return criarResposta('DADOS_INVALIDOS', {}, 'provider')
            }

            throw error
        }

        // Busca uma conta social previamente cadastrada pela View, sem realizar autocadastro no login
        const credencial = await credencialDAO.buscarContaSocial(identidade.provider, identidade.providerId)

        if (!credencial || Number(credencial.status_conta) !== 1) {
            return erroCredenciais()
        }

        // Recupera os dados públicos completos do usuário após confirmar a credencial ativa
        const usuario = await usuarioDAO.buscarPorId(credencial.id)

        if (!usuario || Number(usuario.status_conta) !== 1) {
            return erroCredenciais()
        }

        // Emite o par de tokens JWT para a sessão autenticada
        if (String(usuario.tipo_perfil).toLowerCase() === 'funcionario') return criarResposta('NAO_AUTORIZADO');
        const tokens = emitirParDeTokens(usuario.id)

        return criarResposta('LOGIN_SOCIAL_REALIZADO', {
            usuario: dadosPublicosUsuario(usuario),
            ...tokens
        }, undefined)
    } catch (error) {
        return criarErroInterno(error, 'login_social')
    }
}

// ---| Export das Funções |---
module.exports = {
    loginSocial
}