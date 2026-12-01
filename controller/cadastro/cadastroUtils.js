/*****************************************************************************
 * Objective  : Arquivo responsável por centralizar operações compartilhadas de cadastro convencional, provisionamento institucional e tratamento de erros no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0.0
*****************************************************************************/

// ---| Import das Bibliotecas |---
const bcrypt = require('bcryptjs')
const crypto = require('crypto')

// ---| Import dos Arquivos, DAOs, Módulos e Utilitários |---
const conexao        = require('../../model/database_config/knexConfig')
const usuarioDAO     = require('../../model/DAO/usuario/usuario')
const credencialDAO  = require('../../model/DAO/credencial/credencial')
const perfilDAO      = require('../../model/DAO/tipo_perfil/tipo_perfil')
const tipoLoginDAO   = require('../../model/DAO/tipo_login/tipo_login')
const recuperacaoDAO = require('../../model/DAO/recuperacao_senha/recuperacao_senha')

const { normalizarEmail, normalizarTexto, dataCadastro } = require('../modulo/validacao')
const { criarResposta, criarErroInterno }                = require('../modulo/configMessages')

// ---| Constantes de Configuração de Perfil, Autenticação e Códigos |---
const PERFIL_ALUNO         = 'Aluno'
const PERFIL_ADMINISTRADOR = 'Administrador'
const PERFIL_FUNCIONARIO   = 'Funcionario'
const LOGIN_PADRAO         = 'Padrao'
const TEMPO_CODIGO_MINUTOS = 15

// ---| Funções Auxiliares de Apoio, Formatação e Consulta |---

// Função responsável por gerar um código numérico aleatório de 4 dígitos
const gerarCodigoNumerico = () => crypto.randomInt(0, 10000).toString().padStart(4, '0')

// Função responsável por criar uma instância de erro padronizada com código de negócio
const criarErro = (code, message) => {
    const error = new Error(message || code)
    error.code  = code

    return error
}

// Função responsável por filtrar e retornar apenas os dados públicos seguros do usuário
const dadosPublicosUsuario = (usuario) => ({
    id          : Number(usuario.id),
    nome        : usuario.nome,
    email       : usuario.email,
    tipo_perfil : usuario.tipo_perfil
})

// Função responsável por buscar os identificadores obrigatórios de perfil e tipo de login no banco
const obterRegistrosApoio = async (perfilNome, tipoLoginNome, transacao) => {
    const perfil    = await perfilDAO.buscarIdPorNome(perfilNome, transacao)
    const tipoLogin = await tipoLoginDAO.buscarIdPorTipo(tipoLoginNome, transacao)

    if (!perfil || !tipoLogin) {
        throw criarErro('CONFIGURACAO_AUSENTE', 'Os registros de perfil e tipo de login precisam estar cadastrados no banco.')
    }

    return { perfil, tipoLogin }
}

// ---| Funções de Cadastro Convencional |---

// Função responsável por cadastrar conta convencional (via Procedure para aluno ou via transação para demais perfis)
const cadastrarContaConvencional = async ({ nome, email, senha, perfilNome }) => {
    const emailNormalizado = normalizarEmail(email)
    const senhaHash        = await bcrypt.hash(senha, 12)

    if (perfilNome === PERFIL_ALUNO) {
        const contaExistente = await usuarioDAO.buscarPorEmail(emailNormalizado)
        if (contaExistente) throw criarErro('EMAIL_DUPLICADO', 'E-mail ja cadastrado.')

        const usuario = await usuarioDAO.cadastrarAlunoComProcedure({
            nome      : nome.trim(),
            email     : emailNormalizado,
            senhaHash : senhaHash
        })

        if (!usuario) throw new Error('A Procedure nao retornou o usuario cadastrado.')

        return {
            id          : Number(usuario.id),
            nome        : usuario.nome,
            email       : usuario.email,
            tipo_perfil : usuario.tipo_perfil
        }
    }

    return conexao.transaction(async (transacao) => {
        const contaExistente = await usuarioDAO.buscarPorEmail(emailNormalizado, transacao, true)
        if (contaExistente) throw criarErro('EMAIL_DUPLICADO', 'E-mail ja cadastrado.')

        const { perfil, tipoLogin } = await obterRegistrosApoio(perfilNome, LOGIN_PADRAO, transacao)
        const nomeNormalizado       = nome.trim()

        const idUsuario = await usuarioDAO.inserirUsuario({
            nome             : nomeNormalizado,
            email            : emailNormalizado,
            data_de_cadastro : dataCadastro(),
            status_conta     : 1,
            id_tipo_perfil   : perfil.id
        }, transacao)

        await credencialDAO.inserirCredencial({
            id_usuario          : idUsuario,
            id_tipo_login       : tipoLogin.id,
            senha_hash          : senhaHash,
            id_provedor_externo : null,
            criado_em           : new Date()
        }, transacao)

        return {
            id          : idUsuario,
            nome        : nomeNormalizado,
            email       : emailNormalizado,
            tipo_perfil : perfil.nome
        }
    })
}

// ---| Funções de Provisionamento, Ativação e Cancelamento Institucional |---

// Função responsável por verificar e reutilizar conta institucional pendente caso a resposta HTTP anterior tenha se perdido
const buscarAdministradorPendenteReutilizavel = async ({ email, senha }) => {
    const usuario = await usuarioDAO.buscarPorEmail(email)
    if (!usuario) return null

    const ehAdministradorPendente = normalizarTexto(usuario.tipo_perfil) === 'administrador'
        && Number(usuario.status_conta) === 0
    if (!ehAdministradorPendente) return null

    const vinculo = await usuarioDAO.buscarVinculoAdministradorInstituicao(usuario.id)
    if (vinculo) return null

    const tipoLogin = await tipoLoginDAO.buscarIdPorTipo(LOGIN_PADRAO)
    if (!tipoLogin) throw criarErro('CONFIGURACAO_AUSENTE', 'Tipo de login Padrao nao cadastrado.')

    const credencial = await credencialDAO.buscarPorUsuarioETipo(usuario.id, tipoLogin.id)
    if (!credencial || !credencial.senha_hash) return null

    const senhaCorrespondente = await bcrypt.compare(senha, credencial.senha_hash)
    if (!senhaCorrespondente) return null

    return usuario
}

// Função responsável por criar o administrador institucional com conta pendente até a vinculação pela API Instituição
const cadastrarAdministradorInstitucionalPendente = async ({ nome, email, senha }) => {
    const emailNormalizado = normalizarEmail(email)
    const senhaHash        = await bcrypt.hash(senha, 12)
    const nomeNormalizado  = nome.trim()

    const cadastroExistente = await buscarAdministradorPendenteReutilizavel({
        email : emailNormalizado,
        senha : senha
    })
    if (cadastroExistente) return cadastroExistente

    try {
        return await conexao.transaction(async (transacao) => {
            const contaExistente = await usuarioDAO.buscarPorEmail(emailNormalizado, transacao, true)
            if (contaExistente) throw criarErro('EMAIL_DUPLICADO', 'E-mail ja cadastrado.')

            const { perfil, tipoLogin } = await obterRegistrosApoio(PERFIL_ADMINISTRADOR, LOGIN_PADRAO, transacao)

            const idUsuario = await usuarioDAO.inserirUsuario({
                nome             : nomeNormalizado,
                email            : emailNormalizado,
                data_de_cadastro : dataCadastro(),
                status_conta     : 0,
                id_tipo_perfil   : perfil.id
            }, transacao)

            await credencialDAO.inserirCredencial({
                id_usuario          : idUsuario,
                id_tipo_login       : tipoLogin.id,
                senha_hash          : senhaHash,
                id_provedor_externo : null,
                criado_em           : new Date()
            }, transacao)

            return {
                id           : idUsuario,
                nome         : nomeNormalizado,
                email        : emailNormalizado,
                tipo_perfil  : perfil.nome,
                status_conta : 0
            }
        })
    } catch (error) {
        // Trata condição de corrida caso duas chamadas simultâneas tentem cadastrar o mesmo e-mail
        if (error && (error.code === 'EMAIL_DUPLICADO' || error.code === 'ER_DUP_ENTRY' || Number(error.errno) === 1062)) {
            const cadastroReutilizavel = await buscarAdministradorPendenteReutilizavel({
                email : emailNormalizado,
                senha : senha
            })
            if (cadastroReutilizavel) return cadastroReutilizavel
        }

        throw error
    }
}

// Função responsável por ativar de forma idempotente o administrador institucional após validação do vínculo principal ativo
const ativarAdministradorInstitucional = async (idUsuario) => {
    return conexao.transaction(async (transacao) => {
        const usuario = await usuarioDAO.buscarPorId(idUsuario, transacao, true)

        if (!usuario || normalizarTexto(usuario.tipo_perfil) !== 'administrador') {
            throw criarErro('ADMINISTRADOR_NAO_ENCONTRADO', 'Administrador institucional nao encontrado.')
        }

        const vinculo       = await usuarioDAO.buscarVinculoAdministradorInstituicao(idUsuario, transacao, true)
        const vinculoValido = vinculo
            && Number(vinculo.ativo) === 1
            && Number(vinculo.administrador_principal) === 1

        if (!vinculoValido) {
            throw criarErro('ADMINISTRADOR_SEM_VINCULO_PRINCIPAL', 'O administrador ainda nao possui vinculo institucional principal ativo.')
        }

        if (Number(usuario.status_conta) === 1) return usuario
        if (Number(usuario.status_conta) !== 0) {
            throw criarErro('ADMINISTRADOR_NAO_PENDENTE', 'A conta nao esta em estado pendente.')
        }

        await usuarioDAO.atualizarStatusConta(idUsuario, 1, transacao)

        return usuarioDAO.buscarPorId(idUsuario, transacao)
    })
}

// Função responsável por remover de forma segura uma conta administrativa pendente e sem vínculo institucional
const cancelarAdministradorInstitucionalPendente = async (idUsuario) => {
    return conexao.transaction(async (transacao) => {
        const usuario = await usuarioDAO.buscarPorId(idUsuario, transacao, true)

        if (!usuario || normalizarTexto(usuario.tipo_perfil) !== 'administrador') {
            throw criarErro('ADMINISTRADOR_NAO_ENCONTRADO', 'Administrador institucional nao encontrado.')
        }

        if (Number(usuario.status_conta) !== 0) {
            throw criarErro('CANCELAMENTO_NAO_PERMITIDO', 'Somente contas administrativas pendentes podem ser canceladas.')
        }

        const vinculo = await usuarioDAO.buscarVinculoAdministradorInstituicao(idUsuario, transacao, true)
        if (vinculo) {
            throw criarErro('CANCELAMENTO_NAO_PERMITIDO', 'O usuario ja possui vinculo institucional.')
        }

        await recuperacaoDAO.excluirPorUsuario(idUsuario, transacao)
        await credencialDAO.excluirPorUsuario(idUsuario, transacao)
        await usuarioDAO.excluirPorId(idUsuario, transacao)

        return {
            id_usuario         : Number(idUsuario),
            cadastro_cancelado : true
        }
    })
}

// ---| Funções de Tratamento Padronizado de Erros |---

// Função responsável por mapear exceções de cadastro para respostas HTTP padronizadas
const responderErroCadastro = (error, contexto) => {
    if (error && (error.code === 'EMAIL_DUPLICADO' || error.code === 'ER_DUP_ENTRY' || error.errno === 1062)) {
        return criarResposta('EMAIL_DUPLICADO', {}, 'email')
    }

    if (error && error.code === 'EMAIL_ENVIO_FALHOU') {
        return criarResposta('CONVITE_NAO_ENVIADO')
    }

    return criarErroInterno(error, contexto)
}

// ---| Export das Constantes e Funções |---
module.exports = {
    PERFIL_ALUNO,
    PERFIL_ADMINISTRADOR,
    PERFIL_FUNCIONARIO,
    LOGIN_PADRAO,
    TEMPO_CODIGO_MINUTOS,
    gerarCodigoNumerico,
    criarErro,
    dadosPublicosUsuario,
    obterRegistrosApoio,
    cadastrarContaConvencional,
    cadastrarAdministradorInstitucionalPendente,
    ativarAdministradorInstitucional,
    cancelarAdministradorInstitucionalPendente,
    responderErroCadastro
}