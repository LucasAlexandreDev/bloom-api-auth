/*****************************************************************************
 * Objective  : Arquivo responsável por validar o token de redefinição e atualizar a senha da conta através da Stored Procedure segura no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.1
*****************************************************************************/

// ---| Import das Bibliotecas |---
const bcrypt = require('bcryptjs')

// ---| Import dos Arquivos, DAOs, Módulos e Utilitários |---
const usuarioDAO                                                                                    = require('../../model/DAO/usuario/usuario')
const credencialDAO                                                                                 = require('../../model/DAO/credencial/credencial')
const tipoLoginDAO                                                                                  = require('../../model/DAO/tipo_login/tipo_login')
const recuperacaoDAO                                                                                = require('../../model/DAO/recuperacao_senha/recuperacao_senha')
const { normalizarEmail, validarEmail, validarSenha }                                               = require('../modulo/validacao')
const { verificarTokenRedefinicao }                                                                 = require('../modulo/seguranca')
const { enviarConfirmacaoSenha }                                                                    = require('../modulo/emailUtils')
const { criarResposta, criarErroInterno }                                                           = require('../modulo/configMessages')
const { hashToken, hashesIguais, contaElegivelParaRedefinicao, finalidadeRecuperacaoValida }        = require('./recuperacaoUtils')

// ---| Funções de Controle de Redefinição de Senha |---

// Função responsável por validar os campos e o token JWT de redefinição, executar a Procedure de atualização e disparar o e-mail de confirmação
const redefinirSenha = async (request) => {
    const dados = request.body || {}

    if (!validarEmail(dados.email)) {
        return criarResposta('EMAIL_INVALIDO', {}, 'email')
    }

    if (typeof dados.token_redefinicao !== 'string' || !dados.token_redefinicao.trim()) {
        return criarResposta('TOKEN_REDEFINICAO_OBRIGATORIO', {}, 'token_redefinicao')
    }

    if (!validarSenha(dados.nova_senha)) {
        return criarResposta('SENHA_INVALIDA', {}, 'nova_senha')
    }

    if (typeof dados.confirmar_nova_senha !== 'string' || dados.confirmar_nova_senha !== dados.nova_senha) {
        return criarResposta('SENHAS_DIFERENTES', {}, 'confirmar_nova_senha')
    }

    let payload

    try {
        payload = verificarTokenRedefinicao(dados.token_redefinicao)
    } catch (error) {
        if (error && error.code === 'CONFIGURACAO_AUSENTE') {
            return criarResposta('REDEFINICAO_CONFIGURACAO_AUSENTE', {}, undefined)
        }

        return criarResposta('TOKEN_REDEFINICAO_INVALIDO', {}, undefined)
    }

    if (!payload || payload.tipo_token !== 'password_reset' || !/^\d+$/.test(String(payload.sub || '')) || !Number.isInteger(Number(payload.id_recuperacao))) {
        return criarResposta('TOKEN_REDEFINICAO_FINALIDADE', {}, undefined)
    }

    const email         = normalizarEmail(dados.email)
    const usuarioId     = Number(payload.sub)
    const recuperacaoId = Number(payload.id_recuperacao)
    const novaSenhaHash = await bcrypt.hash(dados.nova_senha, 12)

    try {
        // Confere a conta, o tipo de login e a elegibilidade da solicitação antes de invocar a Procedure
        const usuario = await usuarioDAO.buscarPorId(usuarioId)

        if (!usuario || usuario.email !== email) {
            return criarResposta('TOKEN_REDEFINICAO_USADO', {}, undefined)
        }

        const tipoLogin = await tipoLoginDAO.buscarIdPorTipo('Padrao')

        if (!tipoLogin) {
            const error = new Error('Tipo de login não configurado.')
            error.code  = 'CONFIGURACAO_AUSENTE'

            throw error
        }

        const credencial = await credencialDAO.buscarPorUsuarioETipo(usuario.id, tipoLogin.id)

        if (!contaElegivelParaRedefinicao(usuario, credencial)) {
            return criarResposta('TOKEN_REDEFINICAO_USADO', {}, undefined)
        }

        if (Number(usuario.status_conta) === 0) {
            const vinculo = await require('../../model/database_config/knexConfig')('tbl_funcionario_instituicao as v').join('tbl_funcionario as f','f.id','v.id_funcionario').where({'f.id_usuario':usuario.id,'v.ativo':1}).first('v.id');
            if (!vinculo) return criarResposta('TOKEN_REDEFINICAO_USADO', {}, undefined);
        }
        const recuperacao      = await recuperacaoDAO.buscarPorIdEUsuario(recuperacaoId, usuario.id)
        const finalidadeValida = finalidadeRecuperacaoValida(usuario, credencial, recuperacao)

        if (!recuperacao || !finalidadeValida || recuperacao.usado_em || new Date(recuperacao.expira_em).getTime() <= Date.now()) {
            return criarResposta('TOKEN_REDEFINICAO_USADO', {}, undefined)
        }

        const hashRecuperacao = hashToken(dados.token_redefinicao)

        if (!hashesIguais(recuperacao.codigo_hash, hashRecuperacao)) {
            return criarResposta('TOKEN_REDEFINICAO_USADO', {}, undefined)
        }

        // A Procedure atualiza a credencial e consome o token em uma única transação no MySQL
        await recuperacaoDAO.redefinirSenhaSegura(usuario.id, novaSenhaHash, hashRecuperacao)

        // O e-mail de confirmação é enviado somente após a alteração efetiva da senha no banco
        try {
            await enviarConfirmacaoSenha({
                email : usuario.email,
                nome  : usuario.nome
            })
        } catch (errorEnvio) {
            console.error('[Bloom][confirmacao_senha] ENVIO_NAO_CONCLUIDO')
        }

        return criarResposta('SENHA_ATUALIZADA', {
            usuario: {
                id          : Number(usuario.id),
                nome        : usuario.nome,
                email       : usuario.email,
                tipo_perfil : usuario.tipo_perfil
            },
            senha_atualizada: true
        }, undefined)
    } catch (error) {
        // A Procedure sinaliza erro 1644 / SQLSTATE 45000 caso o token seja consumido ou expire concorrentemente
        if (error && (error.code === 'ER_SIGNAL_EXCEPTION' || Number(error.errno) === 1644 || error.sqlState === '45000')) {
            return criarResposta('TOKEN_REDEFINICAO_USADO', {}, undefined)
        }

        return criarErroInterno(error, 'redefinir_senha')
    }
}

// ---| Export das Funções |---
module.exports = {
    redefinirSenha
}