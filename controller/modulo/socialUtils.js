/*****************************************************************************
 * Objective  : Arquivo responsável por validar tokens de identidade diretamente com os provedores externos Google e Facebook no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// Nenhum dado de identidade enviado pelo cliente é aceito sem validação direta junto ao provedor

// ---| Import das Bibliotecas |---
const { OAuth2Client } = require('google-auth-library')

// ---| Import dos Arquivos e Módulos |---
const { criarErroConfiguracao, validarProvider } = require('./validacao')

// ---| Funções Auxiliares de Construção de Erros |---

// Função responsável por gerar um erro padronizado quando a credencial social não é validada
const erroIdentidadeInvalida = () => {
    const erro = new Error('A credencial social não foi validada.')
    erro.code  = 'AUTENTICACAO_EXTERNA_INVALIDA'

    return erro
}

// Função responsável por gerar um erro padronizado quando o provedor externo está indisponível
const erroServicoExterno = () => {
    const erro = new Error('O provedor de autenticação está indisponível.')
    erro.code  = 'SERVICO_EXTERNO_INDISPONIVEL'

    return erro
}

// ---| Funções de Validação por Provedor Social |---

// Função responsável por verificar o idToken junto à biblioteca oficial do Google OAuth2
const validarGoogle = async (idToken) => {
    const clientId = process.env.GOOGLE_CLIENT_ID

    if (!clientId) throw criarErroConfiguracao('GOOGLE_CLIENT_ID não está configurado.')
    if (typeof idToken !== 'string' || idToken.trim().length === 0) throw erroIdentidadeInvalida()

    try {
        const cliente    = new OAuth2Client(clientId)
        const ticket     = await cliente.verifyIdToken({
            idToken  : idToken,
            audience : clientId
        })
        const identidade = ticket.getPayload()

        if (!identidade || !identidade.sub || !identidade.email || identidade.email_verified !== true) {
            throw erroIdentidadeInvalida()
        }

        return {
            provider   : 'Google',
            providerId : String(identidade.sub),
            email      : String(identidade.email).trim().toLowerCase(),
            nome       : String(identidade.name || identidade.given_name || 'Estudante Bloom').trim().slice(0, 150)
        }
    } catch (error) {
        if (error && error.code === 'AUTENTICACAO_EXTERNA_INVALIDA') throw error
        if (error && error.code === 'CONFIGURACAO_AUSENTE') throw error

        const codigoRede = error && (error.code || (error.cause && error.cause.code))
        if (['ETIMEDOUT', 'ECONNRESET', 'ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'EHOSTUNREACH'].includes(codigoRede)) {
            throw erroServicoExterno()
        }

        if (error && error.response && Number(error.response.status) >= 500) throw erroServicoExterno()

        throw erroIdentidadeInvalida()
    }
}

// Função responsável por validar o accessToken e consultar os dados de perfil na Graph API do Facebook
const validarFacebook = async (accessToken) => {
    const appId     = process.env.FACEBOOK_APP_ID
    const appSecret = process.env.FACEBOOK_APP_SECRET

    if (!appId || !appSecret) throw criarErroConfiguracao('FACEBOOK_APP_ID e FACEBOOK_APP_SECRET não estão configurados.')
    if (typeof accessToken !== 'string' || accessToken.trim().length === 0) throw erroIdentidadeInvalida()

    let respostaDebug
    let respostaPerfil

    try {
        const credencialApp = `${appId}|${appSecret}`

        respostaDebug = await fetch(
            `https://graph.facebook.com/debug_token?input_token=${encodeURIComponent(accessToken)}&access_token=${encodeURIComponent(credencialApp)}`,
            {
                signal: AbortSignal.timeout(8000)
            }
        )

        if (!respostaDebug.ok) {
            if (respostaDebug.status >= 500) throw erroServicoExterno()
            throw erroIdentidadeInvalida()
        }

        const debug      = await respostaDebug.json()
        const dadosToken = debug && debug.data

        if (!dadosToken || dadosToken.is_valid !== true || String(dadosToken.app_id) !== String(appId)) {
            throw erroIdentidadeInvalida()
        }

        if (dadosToken.expires_at && Number(dadosToken.expires_at) <= Math.floor(Date.now() / 1000)) {
            throw erroIdentidadeInvalida()
        }

        respostaPerfil = await fetch(
            `https://graph.facebook.com/me?fields=id,name,email&access_token=${encodeURIComponent(accessToken)}`,
            {
                signal: AbortSignal.timeout(8000)
            }
        )

        if (!respostaPerfil.ok) {
            if (respostaPerfil.status >= 500) throw erroServicoExterno()
            throw erroIdentidadeInvalida()
        }

        const perfil = await respostaPerfil.json()

        if (!perfil || !perfil.id || !perfil.email || String(dadosToken.user_id || '') !== String(perfil.id)) {
            throw erroIdentidadeInvalida()
        }

        return {
            provider   : 'Facebook',
            providerId : String(perfil.id),
            email      : String(perfil.email).trim().toLowerCase(),
            nome       : String(perfil.name || 'Estudante Bloom').trim().slice(0, 150)
        }
    } catch (error) {
        if (error && (
            error.code === 'AUTENTICACAO_EXTERNA_INVALIDA' ||
            error.code === 'SERVICO_EXTERNO_INDISPONIVEL' ||
            error.code === 'CONFIGURACAO_AUSENTE'
        )) {
            throw error
        }

        throw erroServicoExterno()
    }
}

// ---| Função Principal de Orquestração |---

// Função responsável por normalizar o provedor informado e direcionar a validação para Google ou Facebook
const validarIdentidadeSocial = async ({ provider, id_token, access_token }) => {
    const provedorNormalizado = validarProvider(provider)

    if (!provedorNormalizado) {
        const erro = new Error('O provedor deve ser Google ou Facebook.')
        erro.code  = 'DADOS_INVALIDOS'

        throw erro
    }

    if (provedorNormalizado === 'Google') return validarGoogle(id_token)

    return validarFacebook(access_token)
}

// ---| Export das Funções |---
module.exports = {
    validarIdentidadeSocial
}