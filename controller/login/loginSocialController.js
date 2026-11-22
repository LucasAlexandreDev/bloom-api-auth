/******************************************************************************
 * Objetivo     : validar uma identidade social e autenticar uma conta Google ou Facebook já cadastrada
 * Desenvolvedor: Lucas Alexandre da Silva
 * Versão       : 1.0
 ******************************************************************************/

// --| Imports de arquivos |--
const usuarioDAO    = require('../../model/DAO/usuario/usuario')
const credencialDAO = require('../../model/DAO/credencial/credencial')

const { validarProvider }                       = require('../modulo/validacao')
const { validarIdentidadeSocial }               = require('../modulo/socialUtils')
const { emitirParDeTokens }                     = require('../modulo/seguranca')
const { criarResposta, criarErroInterno }       = require('../modulo/configMessages')
const { dadosPublicosUsuario, erroCredenciais } = require('./loginUtils')

// --| Login social |--

const loginSocial = async (request) => {
    // Obtém e valida o provedor e o token recebido

    const dados = request.body || {}
    
    const provider = validarProvider(dados.provider)
    
    if (!provider){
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
            // Valida a identidade com o provedor externo
            identidade = await validarIdentidadeSocial({
     
                provider,
                id_token    : dados.id_token,
                access_token: dados.access_token
            })

        } catch (error) {
            if (error && error.code === 'AUTENTICACAO_EXTERNA_INVALIDA'){
               return erroCredenciais() 
            } 
            
            if (error && error.code === 'DADOS_INVALIDOS'){
                 return criarResposta('DADOS_INVALIDOS', {}, 'provider')
            }

            throw error
        }

        // Procura uma conta social já cadastrada pela View, sem criar uma nova no login
        const credencial = await credencialDAO.buscarContaSocial(identidade.provider, identidade.providerId)

        if (!credencial || Number(credencial.status_conta) !== 1){
          return erroCredenciais()  
        } 

        const usuario = await usuarioDAO.buscarPorId(credencial.id)

        if (!usuario || Number(usuario.status_conta) !== 1){
          return erroCredenciais()  
        } 

        const tokens = emitirParDeTokens(usuario.id)
        
        return criarResposta('LOGIN_SOCIAL_REALIZADO', {
            usuario: dadosPublicosUsuario(usuario),
            ...tokens
        }, undefined)
    
    } catch (error) {
        return criarErroInterno(error, 'login_social')
    }
}

module.exports = { loginSocial }
