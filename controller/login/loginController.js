/******************************************************************************
 * Objetivo     : autenticar contas convencionais e emitir tokens JWT
 * Desenvolvedor: Lucas Alexandre da Silva
 * Versão       : 1.0
 ******************************************************************************/

// --| Imports de bibliotecas |--
const bcrypt = require('bcryptjs')

// --| Imports de arquivos |--
const usuarioDAO    = require('../../model/DAO/usuario/usuario')
const credencialDAO = require('../../model/DAO/credencial/credencial')

const { normalizarEmail, validarEmail }         = require('../modulo/validacao')
const { emitirParDeTokens }                     = require('../modulo/seguranca')
const { criarResposta, criarErroInterno }       = require('../modulo/configMessages')
const { dadosPublicosUsuario, erroCredenciais } = require('./loginUtils')

// --| Login convencional |--

const login = async (request) => {

    // Obtém e valida as credenciais enviadas pelo cliente
    const dados = request.body || {}

    if (!validarEmail(dados.email)) {
        return criarResposta('EMAIL_INVALIDO', {}, 'email')
    }

    if (typeof dados.senha !== 'string' || dados.senha.length === 0) {
        return criarResposta('SENHA_OBRIGATORIA', {}, 'senha')
    }

    try {
        // A View consolida usuário, perfil e credencial para a autenticação convencional
        const email      = normalizarEmail(dados.email)
        const credencial = await credencialDAO.buscarParaLogin(email, 'Padrao')

        let senhaCorreta = false

        if (credencial && typeof credencial.senha_hash === 'string' && /^\$2[aby]\$/.test(credencial.senha_hash)) {
            senhaCorreta = await bcrypt.compare(dados.senha, credencial.senha_hash)
        
        } else {
            
            // Executa uma comparação com hash válido para reduzir diferença temporal em contas inexistentes
            await bcrypt.compare(dados.senha, '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy')
        }

        if (!credencial || Number(credencial.status_conta) !== 1 || !senhaCorreta) {
            return erroCredenciais()
        }

        // Recupera o nome público do usuário após validar a credencial pela View
        const usuario = await usuarioDAO.buscarPorId(Number(credencial.id_usuario))
        
        if (!usuario || Number(usuario.status_conta) !== 1){
           return erroCredenciais() 
        } 

        // Emite os tokens somente após confirmar uma conta ativa e senha correta
        const tokens = emitirParDeTokens(usuario.id)

        return criarResposta('LOGIN_REALIZADO', {
            
            usuario: dadosPublicosUsuario(usuario),
            token  : tokens
        }, undefined)

    } catch (error) {
        return criarErroInterno(error, 'login_convencional')
    }
}

module.exports = { login }
