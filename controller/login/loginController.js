/*****************************************************************************
 * Objective  : Arquivo responsável por autenticar contas convencionais (e-mail e senha) e emitir o par de tokens JWT no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import das Bibliotecas |---
const bcrypt = require('bcryptjs')

// ---| Import dos Arquivos, DAOs, Módulos e Utilitários |---
const usuarioDAO                                = require('../../model/DAO/usuario/usuario')
const credencialDAO                             = require('../../model/DAO/credencial/credencial')
const { normalizarEmail, validarEmail }         = require('../modulo/validacao')
const { emitirParDeTokens }                     = require('../modulo/seguranca')
const { criarResposta, criarErroInterno }       = require('../modulo/configMessages')
const { dadosPublicosUsuario, erroCredenciais } = require('./loginUtils')

// ---| Funções de Controle de Autenticação Convencional |---

// Função responsável por validar credenciais, verificar senha com proteção contra timing attack e emitir tokens JWT
const login = async (request) => {
    const dados = request.body || {}

    if (!validarEmail(dados.email)) {
        return criarResposta('EMAIL_INVALIDO', {}, 'email')
    }

    if (typeof dados.senha !== 'string' || dados.senha.length === 0 || Buffer.byteLength(dados.senha,'utf8') > 72) {
        return criarResposta('SENHA_OBRIGATORIA', {}, 'senha')
    }

    try {
        // Consulta a View consolidada de usuário, perfil e credencial para autenticação convencional
        const email      = normalizarEmail(dados.email)
        const credencial = await credencialDAO.buscarParaLogin(email, 'Padrao')

        if (credencial && Number(credencial.status_conta) === 0 && String(credencial.nome_perfil).toLowerCase() === 'funcionario') {
            const resultado = await require('../recuperacao_senha/validarCodigoController').validarCodigoRecuperacao({body:{email,codigo:dados.senha}},true);
            if (!resultado.status) return erroCredenciais();
            return criarResposta('LOGIN_REALIZADO', {troca_senha_obrigatoria:true,email,token_redefinicao:resultado.response.token_redefinicao,expires_in:resultado.response.expires_in});
        }
        let senhaCorreta = false

        if (credencial && typeof credencial.senha_hash === 'string' && /^\$2[aby]\$/.test(credencial.senha_hash)) {
            senhaCorreta = await bcrypt.compare(dados.senha, credencial.senha_hash)
        } else {
            // Executa comparação simulada com hash bcrypt válido para mitigar diferenças temporais (timing attack)
            await bcrypt.compare(dados.senha, '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy')
        }

        if (!credencial || Number(credencial.status_conta) !== 1 || !senhaCorreta) {
            return erroCredenciais()
        }

        // Recupera os dados públicos completos do usuário após validar a credencial
        const usuario = await usuarioDAO.buscarPorId(Number(credencial.id_usuario))

        if (!usuario || Number(usuario.status_conta) !== 1) {
            return erroCredenciais()
        }

        // Emite o par de tokens JWT somente após confirmar conta ativa e senha válida
        const tokens = emitirParDeTokens(usuario.id, usuario.tipo_perfil, credencial.senha_hash)

        return criarResposta('LOGIN_REALIZADO', {
            usuario : dadosPublicosUsuario(usuario),
            token   : tokens
        }, undefined)
    } catch (error) {
        return criarErroInterno(error, 'login_convencional')
    }
}

// ---| Export das Funções |---
module.exports = {
    login
}