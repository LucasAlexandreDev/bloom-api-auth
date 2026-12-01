/****************************************************************************
 * Objective  : Arquivo responsável por solicitar código de recuperação de senha, armazenar apenas seu hash no banco e enviar o código por e-mail no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import das Bibliotecas |---
const bcrypt = require('bcryptjs')

// ---| Import dos Arquivos, Configurações, DAOs, Módulos e Utilitários |---
const { enviarCodigoRecuperacao }                    = require('../modulo/emailUtils')
const conexao                                        = require('../../model/database_config/knexConfig')
const usuarioDAO                                     = require('../../model/DAO/usuario/usuario')
const credencialDAO                                  = require('../../model/DAO/credencial/credencial')
const tipoLoginDAO                                   = require('../../model/DAO/tipo_login/tipo_login')
const recuperacaoDAO                                 = require('../../model/DAO/recuperacao_senha/recuperacao_senha')
const { normalizarEmail, validarEmail }              = require('../modulo/validacao')
const { criarResposta, criarErroInterno }            = require('../modulo/configMessages')
const { TEMPO_CODIGO_MINUTOS, criarCodigoNumerico }  = require('./recuperacaoUtils')

// ---| Funções de Controle de Solicitação de Recuperação |---

// Função responsável por validar o e-mail, gerar o código temporário com hash seguro em transação e disparar o envio por e-mail
const solicitarRecuperacao = async (request) => {
    const emailInformado = request.body && request.body.email

    if (!validarEmail(emailInformado)) {
        return criarResposta('EMAIL_INVALIDO', {}, 'email')
    }

    const email = normalizarEmail(emailInformado)

    try {
        const usuario    = await usuarioDAO.buscarPorEmail(email)
        const tipoLogin  = await tipoLoginDAO.buscarIdPorTipo('Padrao')
        let credencial   = null

        if (usuario && tipoLogin && Number(usuario.status_conta) === 1) {
            credencial = await credencialDAO.buscarPorUsuarioETipo(usuario.id, tipoLogin.id)
        }

        // Mantém resposta neutra uniforme caso o e-mail não exista, esteja inativo ou possua apenas login social
        if (!usuario || Number(usuario.status_conta) !== 1 || !credencial) {
            return criarResposta('RECUPERACAO_SOLICITADA', {}, undefined)
        }

        // Gera o código numérico temporário e calcula o hash bcrypt antes de gravar no banco
        const codigo     = criarCodigoNumerico()
        const codigoHash = await bcrypt.hash(codigo, 12)
        const agora      = new Date()
        const expiraEm   = new Date(agora.getTime() + TEMPO_CODIGO_MINUTOS * 60 * 1000)

        const idRecuperacao = await conexao.transaction(async (transacao) => {
            const usuarioAtual = await usuarioDAO.buscarPorId(usuario.id, transacao, true)

            if (!usuarioAtual || Number(usuarioAtual.status_conta) !== 1) return null

            await recuperacaoDAO.invalidarPendentes(usuario.id, transacao, agora)

            return recuperacaoDAO.inserirRecuperacao({
                codigo_hash : codigoHash,
                criado_em   : agora,
                expira_em   : expiraEm,
                usado_em    : null,
                finalidade  : 'recuperacao_senha',
                canal       : 'email',
                id_usuario  : usuario.id
            }, transacao)
        })

        if (!idRecuperacao) {
            return criarResposta('RECUPERACAO_SOLICITADA', {}, undefined)
        }

        // Dispara o e-mail e, em caso de falha no transporte SMTP, invalida imediatamente o código recém-criado
        try {
            await enviarCodigoRecuperacao({
                email  : email,
                nome   : usuario.nome,
                codigo : codigo
            })
        } catch (errorEnvio) {
            await recuperacaoDAO.marcarComoUsada(idRecuperacao).catch(() => {})
            console.error('[Bloom][recuperacao_email] ENVIO_NAO_CONCLUIDO')
        }

        return criarResposta('RECUPERACAO_SOLICITADA', {}, undefined)
    } catch (error) {
        return criarErroInterno(error, 'solicitar_recuperacao')
    }
}

// ---| Export das Funções |---
module.exports = {
    solicitarRecuperacao
}