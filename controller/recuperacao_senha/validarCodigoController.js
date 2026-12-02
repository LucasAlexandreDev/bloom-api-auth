/*****************************************************************************
 * Objective  : Arquivo responsável por validar o código numérico de recuperação de senha e emitir um token exclusivo para redefinição no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import das Bibliotecas |---
const bcrypt = require('bcryptjs')

// ---| Import dos Arquivos, Configurações, DAOs, Módulos e Utilitários |---
const conexao                                                                                                            = require('../../model/database_config/knexConfig')
const usuarioDAO                                                                                                         = require('../../model/DAO/usuario/usuario')
const credencialDAO                                                                                                      = require('../../model/DAO/credencial/credencial')
const tipoLoginDAO                                                                                                       = require('../../model/DAO/tipo_login/tipo_login')
const recuperacaoDAO                                                                                                     = require('../../model/DAO/recuperacao_senha/recuperacao_senha')
const { normalizarEmail, validarEmail, validarCodigo }                                                                   = require('../modulo/validacao')
const { emitirTokenRedefinicao }                                                                                         = require('../modulo/seguranca')
const { criarResposta, criarErroInterno }                                                                                = require('../modulo/configMessages')
const { DUMMY_HASH_CODIGO, hashToken, codigoInvalido, contaElegivelParaRedefinicao, finalidadeRecuperacaoValida }        = require('./recuperacaoUtils')

// ---| Funções de Controle de Validação de Código de Recuperação |---

// Função responsável por validar o código de 4 dígitos, controlar o limite de tentativas em transação e emitir o token de redefinição
const validarCodigoRecuperacao = async (request, loginFuncionario = false) => {
    const dados = request.body || {}

    if (!validarEmail(dados.email))   return criarResposta('EMAIL_INVALIDO', {}, 'email')
    if (!(loginFuncionario ? /^\d{4}$|^\d{8}$/.test(String(dados.codigo)) : validarCodigo(dados.codigo))) return criarResposta('CODIGO_FORMATO_INVALIDO', {}, 'codigo')

    const email                    = normalizarEmail(dados.email)
    const LIMITE_TENTATIVAS_CODIGO = 5

    try {
        const resultado = await conexao.transaction(async (transacao) => {
            const usuario = await usuarioDAO.buscarPorEmail(email, transacao, true)

            if (!usuario) {
                await bcrypt.compare(dados.codigo, DUMMY_HASH_CODIGO)
                return { codigo_valido: false }
            }

            const tipoLogin = await tipoLoginDAO.buscarIdPorTipo('Padrao', transacao)

            if (!tipoLogin) {
                throw Object.assign(new Error('Tipo de login nao configurado.'), { code: 'CONFIGURACAO_AUSENTE' })
            }

            const credencial = await credencialDAO.buscarPorUsuarioETipo(usuario.id, tipoLogin.id, transacao, true)

            if (!contaElegivelParaRedefinicao(usuario, credencial)) {
                await bcrypt.compare(dados.codigo, DUMMY_HASH_CODIGO)
                return { codigo_valido: false }
            }

            if (!loginFuncionario && Number(usuario.status_conta) === 0) return {codigo_valido:false};
            if (loginFuncionario) {
                if (Number(usuario.status_conta) !== 0 || credencial?.senha_hash !== null || String(usuario.tipo_perfil).toLowerCase() !== 'funcionario') return {codigo_valido:false};
                const vinculo = await transacao('tbl_funcionario_instituicao as v').join('tbl_funcionario as f','f.id','v.id_funcionario').where({'f.id_usuario':usuario.id,'v.ativo':1}).first('v.id');
                if (!vinculo) return {codigo_valido:false};
            }
            const recuperacao      = await recuperacaoDAO.buscarPendenteMaisRecente(usuario.id, transacao, true, new Date())
            const finalidadeValida = finalidadeRecuperacaoValida(usuario, credencial, recuperacao)

            if (!recuperacao || recuperacao.canal === 'email_pendente' || (loginFuncionario && recuperacao.finalidade !== 'primeiro_acesso') || !finalidadeValida || !/^\$2[aby]\$/.test(String(recuperacao.codigo_hash || ''))) {
                await bcrypt.compare(dados.codigo, DUMMY_HASH_CODIGO)
                return { codigo_valido: false }
            }

            const tentativasAtuais = Number(recuperacao.tentativas || 0)

            if (tentativasAtuais >= LIMITE_TENTATIVAS_CODIGO) {
                await recuperacaoDAO.marcarComoUsada(recuperacao.id, transacao)
                await bcrypt.compare(dados.codigo, DUMMY_HASH_CODIGO)
                return { codigo_valido: false }
            }

            const codigoCorreto = await bcrypt.compare(dados.codigo, recuperacao.codigo_hash)

            if (!codigoCorreto) {
                await recuperacaoDAO.incrementarTentativas(recuperacao.id, transacao)

                if (tentativasAtuais + 1 >= LIMITE_TENTATIVAS_CODIGO) {
                    await recuperacaoDAO.marcarComoUsada(recuperacao.id, transacao)
                }

                return { codigo_valido: false }
            }

            // Emite token exclusivo de redefinição e substitui o hash do código pelo hash SHA-256 do token
            const tokenRedefinicao = emitirTokenRedefinicao(usuario.id, recuperacao.id)
            const novaExpiracao    = new Date(Date.now() + tokenRedefinicao.expiresIn * 1000)

            await recuperacaoDAO.atualizarHashEExpiracao(
                recuperacao.id,
                hashToken(tokenRedefinicao.token),
                novaExpiracao,
                transacao
            )

            return {
                codigo_valido     : true,
                token_redefinicao : tokenRedefinicao.token,
                expires_in        : tokenRedefinicao.expiresIn
            }
        })

        if (!resultado.codigo_valido) return codigoInvalido()

        delete resultado.codigo_valido

        return criarResposta('CODIGO_VALIDADO', resultado, undefined)
    } catch (error) {
        return criarErroInterno(error, 'validar_codigo_recuperacao')
    }
}

// ---| Export das Funções |---
module.exports = {
    validarCodigoRecuperacao
}