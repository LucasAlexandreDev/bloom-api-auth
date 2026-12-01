/*****************************************************************************
 * Objective  : Arquivo responsável por validar a identidade junto aos provedores Google ou Facebook e cadastrar uma conta social de aluno no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos, DAOs, Módulos e Utilitários |---
const conexao                                                                = require('../../model/database_config/knexConfig')
const usuarioDAO                                                             = require('../../model/DAO/usuario/usuario')
const credencialDAO                                                          = require('../../model/DAO/credencial/credencial')
const alunoDAO                                                               = require('../../model/DAO/aluno/aluno')
const { validarProvider, dataCadastro }                                      = require('../modulo/validacao')
const { validarIdentidadeSocial }                                            = require('../modulo/socialUtils')
const { criarResposta, criarErroInterno }                                    = require('../modulo/configMessages')
const { PERFIL_ALUNO, dadosPublicosUsuario, obterRegistrosApoio, criarErro } = require('./cadastroUtils')

// ---| Funções de Controle de Cadastro por Provedor Social |---

// Função responsável por validar os tokens de autenticação social, persistir usuário/credencial/perfil em transação e retornar os dados públicos
const cadastrarSocial = async (request) => {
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

    let identidade

    try {
        // Confirma a identidade e obtém os dados básicos junto ao provedor externo
        identidade = await validarIdentidadeSocial({
            provider     : provider,
            id_token     : dados.id_token,
            access_token : dados.access_token
        })
    } catch (error) {
        if (error && error.code === 'AUTENTICACAO_EXTERNA_INVALIDA') {
            return criarResposta('IDENTIDADE_SOCIAL_INVALIDA', {}, undefined)
        }

        if (error && error.code === 'DADOS_INVALIDOS') {
            return criarResposta('DADOS_INVALIDOS', {}, 'provider')
        }

        return criarErroInterno(error, 'cadastro_social_provedor')
    }

    try {
        // Cria o usuário, credencial social e perfil complementar de aluno na mesma transação
        const usuario = await conexao.transaction(async (transacao) => {
            const { perfil, tipoLogin } = await obterRegistrosApoio(PERFIL_ALUNO, identidade.provider, transacao)
            const contaSocialExistente  = await credencialDAO.buscarContaSocial(identidade.provider, identidade.providerId, transacao)

            if (contaSocialExistente) {
                throw criarErro('SOCIAL_DUPLICADO', 'Esta conta social já foi cadastrada.')
            }

            const contaEmailExistente = await usuarioDAO.buscarPorEmail(identidade.email, transacao, true)

            if (contaEmailExistente) {
                throw criarErro('EMAIL_DUPLICADO', 'E-mail já cadastrado por outra forma de login.')
            }

            const idUsuario = await usuarioDAO.inserirUsuario({
                nome             : identidade.nome,
                email            : identidade.email,
                data_de_cadastro : dataCadastro(),
                status_conta     : 1,
                id_tipo_perfil   : perfil.id
            }, transacao)

            await credencialDAO.inserirCredencial({
                id_usuario          : idUsuario,
                id_tipo_login       : tipoLogin.id,
                senha_hash          : null,
                id_provedor_externo : identidade.providerId,
                criado_em           : new Date()
            }, transacao)

            // Insere o perfil complementar necessário para a View de sessão do aluno
            await alunoDAO.inserirPerfilAluno(idUsuario, transacao)

            return {
                id          : idUsuario,
                nome        : identidade.nome,
                email       : identidade.email,
                tipo_perfil : perfil.nome
            }
        })

        return criarResposta('CADASTRO_REALIZADO', dadosPublicosUsuario(usuario), undefined)
    } catch (error) {
        if (error && (error.code === 'EMAIL_DUPLICADO' || error.code === 'ER_DUP_ENTRY' || error.errno === 1062)) {
            return criarResposta('EMAIL_DUPLICADO', {}, 'email')
        }

        if (error && error.code === 'SOCIAL_DUPLICADO') {
            return criarResposta('CONTA_SOCIAL_DUPLICADA', {}, undefined)
        }

        return criarErroInterno(error, 'cadastro_social')
    }
}

// ---| Export das Funções |---
module.exports = {
    cadastrarSocial
}