/****************************************************************************
 * Objetivo     : compartilhar operacoes de cadastro e integracao institucional
 * Desenvolvedor: Lucas Alexandre da Silva
 * Versao       : 3.0.0
 ****************************************************************************/

const bcrypt = require('bcryptjs')
const crypto = require('crypto')

const conexao = require('../../model/database_config/knexConfig')
const usuarioDAO = require('../../model/DAO/usuario/usuario')
const credencialDAO = require('../../model/DAO/credencial/credencial')
const perfilDAO = require('../../model/DAO/tipo_perfil/tipo_perfil')
const tipoLoginDAO = require('../../model/DAO/tipo_login/tipo_login')
const recuperacaoDAO = require('../../model/DAO/recuperacao_senha/recuperacao_senha')

const { normalizarEmail, normalizarTexto, dataCadastro } = require('../modulo/validacao')
const { criarResposta, criarErroInterno } = require('../modulo/configMessages')

const PERFIL_ALUNO = 'Aluno'
const PERFIL_ADMINISTRADOR = 'Administrador'
const PERFIL_FUNCIONARIO = 'Funcionario'
const LOGIN_PADRAO = 'Padrao'
const TEMPO_CODIGO_MINUTOS = 15

const gerarCodigoNumerico = () => crypto.randomInt(0, 10000).toString().padStart(4, '0')

const criarErro = (code, message) => {
    const error = new Error(message || code)
    error.code = code
    return error
}

const dadosPublicosUsuario = (usuario) => ({
    id: Number(usuario.id),
    nome: usuario.nome,
    email: usuario.email,
    tipo_perfil: usuario.tipo_perfil
})

const obterRegistrosApoio = async (perfilNome, tipoLoginNome, transacao) => {
    const perfil = await perfilDAO.buscarIdPorNome(perfilNome, transacao)
    const tipoLogin = await tipoLoginDAO.buscarIdPorTipo(tipoLoginNome, transacao)

    if (!perfil || !tipoLogin) {
        throw criarErro('CONFIGURACAO_AUSENTE', 'Os registros de perfil e tipo de login precisam estar cadastrados no banco.')
    }

    return { perfil, tipoLogin }
}

// Cadastro convencional de aluno; o fluxo existente por Procedure e preservado.
const cadastrarContaConvencional = async ({ nome, email, senha, perfilNome }) => {
    const emailNormalizado = normalizarEmail(email)
    const senhaHash = await bcrypt.hash(senha, 12)

    if (perfilNome === PERFIL_ALUNO) {
        const contaExistente = await usuarioDAO.buscarPorEmail(emailNormalizado)
        if (contaExistente) throw criarErro('EMAIL_DUPLICADO', 'E-mail ja cadastrado.')

        const usuario = await usuarioDAO.cadastrarAlunoComProcedure({
            nome: nome.trim(),
            email: emailNormalizado,
            senhaHash
        })

        if (!usuario) throw new Error('A Procedure nao retornou o usuario cadastrado.')

        return {
            id: Number(usuario.id),
            nome: usuario.nome,
            email: usuario.email,
            tipo_perfil: usuario.tipo_perfil
        }
    }

    return conexao.transaction(async (transacao) => {
        const contaExistente = await usuarioDAO.buscarPorEmail(emailNormalizado, transacao, true)
        if (contaExistente) throw criarErro('EMAIL_DUPLICADO', 'E-mail ja cadastrado.')

        const { perfil, tipoLogin } = await obterRegistrosApoio(perfilNome, LOGIN_PADRAO, transacao)
        const nomeNormalizado = nome.trim()

        const idUsuario = await usuarioDAO.inserirUsuario({
            nome: nomeNormalizado,
            email: emailNormalizado,
            data_de_cadastro: dataCadastro(),
            status_conta: 1,
            id_tipo_perfil: perfil.id
        }, transacao)

        await credencialDAO.inserirCredencial({
            id_usuario: idUsuario,
            id_tipo_login: tipoLogin.id,
            senha_hash: senhaHash,
            id_provedor_externo: null,
            criado_em: new Date()
        }, transacao)

        return { id: idUsuario, nome: nomeNormalizado, email: emailNormalizado, tipo_perfil: perfil.nome }
    })
}

// Reutiliza uma conta institucional pendente quando a chamada anterior foi concluida,
// mas a resposta HTTP se perdeu. A reutilizacao exige a mesma senha e nenhum vinculo.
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

// Cria o administrador com conta pendente. O login fica bloqueado ate a API Instituicao
// gravar o vinculo principal em tbl_administrador_instituicao e solicitar a ativacao.
// Uma repeticao com o mesmo e-mail e senha recupera o mesmo ID se a resposta anterior se perdeu.
const cadastrarAdministradorInstitucionalPendente = async ({ nome, email, senha }) => {
    const emailNormalizado = normalizarEmail(email)
    const senhaHash = await bcrypt.hash(senha, 12)
    const nomeNormalizado = nome.trim()

    const cadastroExistente = await buscarAdministradorPendenteReutilizavel({
        email: emailNormalizado,
        senha
    })
    if (cadastroExistente) return cadastroExistente

    try {
        return await conexao.transaction(async (transacao) => {
            const contaExistente = await usuarioDAO.buscarPorEmail(emailNormalizado, transacao, true)
            if (contaExistente) throw criarErro('EMAIL_DUPLICADO', 'E-mail ja cadastrado.')

            const { perfil, tipoLogin } = await obterRegistrosApoio(PERFIL_ADMINISTRADOR, LOGIN_PADRAO, transacao)

            const idUsuario = await usuarioDAO.inserirUsuario({
                nome: nomeNormalizado,
                email: emailNormalizado,
                data_de_cadastro: dataCadastro(),
                status_conta: 0,
                id_tipo_perfil: perfil.id
            }, transacao)

            await credencialDAO.inserirCredencial({
                id_usuario: idUsuario,
                id_tipo_login: tipoLogin.id,
                senha_hash: senhaHash,
                id_provedor_externo: null,
                criado_em: new Date()
            }, transacao)

            return {
                id: idUsuario,
                nome: nomeNormalizado,
                email: emailNormalizado,
                tipo_perfil: perfil.nome,
                status_conta: 0
            }
        })
    } catch (error) {
        // Trata inclusive a corrida em que duas chamadas tentam cadastrar o mesmo e-mail.
        if (error && (error.code === 'EMAIL_DUPLICADO' || error.code === 'ER_DUP_ENTRY' || Number(error.errno) === 1062)) {
            const cadastroReutilizavel = await buscarAdministradorPendenteReutilizavel({
                email: emailNormalizado,
                senha
            })
            if (cadastroReutilizavel) return cadastroReutilizavel
        }
        throw error
    }
}

// A ativacao exige vinculo ativo e principal criado previamente pela API Instituicao.
// A operacao e idempotente: repetir a chamada para uma conta ja ativa e vinculada retorna sucesso.
const ativarAdministradorInstitucional = async (idUsuario) => {
    return conexao.transaction(async (transacao) => {
        const usuario = await usuarioDAO.buscarPorId(idUsuario, transacao, true)

        if (!usuario || normalizarTexto(usuario.tipo_perfil) !== 'administrador') {
            throw criarErro('ADMINISTRADOR_NAO_ENCONTRADO', 'Administrador institucional nao encontrado.')
        }

        const vinculo = await usuarioDAO.buscarVinculoAdministradorInstituicao(idUsuario, transacao, true)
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

// Remove somente uma conta administrativa pendente e ainda sem vinculo institucional.
// Nunca remove uma conta ativa ou um administrador que ja esteja associado a instituicao.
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

        return { id_usuario: Number(idUsuario), cadastro_cancelado: true }
    })
}

const responderErroCadastro = (error, contexto) => {
    if (error && (error.code === 'EMAIL_DUPLICADO' || error.code === 'ER_DUP_ENTRY' || error.errno === 1062)) {
        return criarResposta('EMAIL_DUPLICADO', {}, 'email')
    }

    if (error && error.code === 'EMAIL_ENVIO_FALHOU') {
        return criarResposta('CONVITE_NAO_ENVIADO')
    }

    return criarErroInterno(error, contexto)
}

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
