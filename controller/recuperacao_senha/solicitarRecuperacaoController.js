/******************************************************************************
 * Objetivo     : solicitar código de recuperação, armazenar somente seu hash e enviar o código por e-mail
 * Desenvolvedor: Lucas Alexandre da Silva
 * Versão       : 1.0
 ******************************************************************************/

// --| Imports de bibliotecas |--
const bcrypt = require('bcryptjs')

// --| Imports de arquivos |--
const { enviarCodigoRecuperacao } = require('../modulo/emailUtils')
const conexao = require('../../model/database_config/knexConfig')
const usuarioDAO = require('../../model/DAO/usuario/usuario')
const credencialDAO = require('../../model/DAO/credencial/credencial')
const tipoLoginDAO = require('../../model/DAO/tipo_login/tipo_login')
const recuperacaoDAO = require('../../model/DAO/recuperacao_senha/recuperacao_senha')
const { normalizarEmail, validarEmail } = require('../modulo/validacao')
const { criarResposta, criarErroInterno } = require('../modulo/configMessages')
const { TEMPO_CODIGO_MINUTOS, criarCodigoNumerico } = require('./recuperacaoUtils')

// --| Solicitação de recuperação |--

const solicitarRecuperacao = async (request) => {
    // Valida o endereço de e-mail antes de consultar o banco
    const emailInformado = request.body && request.body.email
    if (!validarEmail(emailInformado)) {
        return criarResposta('EMAIL_INVALIDO', {}, 'email')
    }

    const email = normalizarEmail(emailInformado)
    try {
        const usuario = await usuarioDAO.buscarPorEmail(email)
        const tipoLogin = await tipoLoginDAO.buscarIdPorTipo('Padrao')
        let credencial = null
        if (usuario && tipoLogin && Number(usuario.status_conta) === 1) {
            credencial = await credencialDAO.buscarPorUsuarioETipo(usuario.id, tipoLogin.id)
        }

        // A mensagem pública é igual quando o e-mail não existe, a conta está inativa ou é apenas social
        if (!usuario || Number(usuario.status_conta) !== 1 || !credencial) {
            return criarResposta('RECUPERACAO_SOLICITADA', {}, undefined)
        }

        // Gera o código temporário e armazena somente seu hash
        const codigo = criarCodigoNumerico()
        const codigoHash = await bcrypt.hash(codigo, 12)
        const agora = new Date()
        const expiraEm = new Date(agora.getTime() + TEMPO_CODIGO_MINUTOS * 60 * 1000)

        const idRecuperacao = await conexao.transaction(async (transacao) => {
            const usuarioAtual = await usuarioDAO.buscarPorId(usuario.id, transacao, true)
            if (!usuarioAtual || Number(usuarioAtual.status_conta) !== 1) return null

            await recuperacaoDAO.invalidarPendentes(usuario.id, transacao, agora)
            return recuperacaoDAO.inserirRecuperacao({
                codigo_hash: codigoHash,
                criado_em: agora,
                expira_em: expiraEm,
                usado_em: null,
                finalidade: 'recuperacao_senha',
                canal: 'email',
                id_usuario: usuario.id
            }, transacao)
        })

        if (!idRecuperacao) {
            return criarResposta('RECUPERACAO_SOLICITADA', {}, undefined)
        }

        // O envio falhando invalida a solicitação recém-criada
        try {
            await enviarCodigoRecuperacao({ email, nome: usuario.nome, codigo })
        } catch (errorEnvio) {
            // Se não for possível enviar o código, ele deixa de ser utilizável
            await recuperacaoDAO.marcarComoUsada(idRecuperacao).catch(() => {})
            console.error('[Bloom][recuperacao_email] ENVIO_NAO_CONCLUIDO')
        }

        return criarResposta('RECUPERACAO_SOLICITADA', {}, undefined)
    } catch (error) {
        return criarErroInterno(error, 'solicitar_recuperacao')
    }
}

module.exports = { solicitarRecuperacao }
