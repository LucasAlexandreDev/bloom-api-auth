/****************************************************************************
 * Objetivo     : controlar o cadastro e a ativacao do administrador institucional
 * Desenvolvedor: Lucas Alexandre da Silva
 * Versao       : 3.0.0
 ****************************************************************************/

const { validarDadosCadastro } = require('../modulo/validacao')
const {
    cadastrarAdministradorInstitucionalPendente,
    ativarAdministradorInstitucional,
    cancelarAdministradorInstitucionalPendente,
    dadosPublicosUsuario,
    responderErroCadastro
} = require('./cadastroUtils')
const { criarResposta, criarErroValidacao } = require('../modulo/configMessages')

const converterIdUsuario = (valor) => {
    const idUsuario = Number(valor)
    return Number.isSafeInteger(idUsuario) && idUsuario > 0 ? idUsuario : null
}

// A API Instituicao cria a conta pendente antes de inserir o vinculo administrativo.
const cadastrarAdministradorInstitucional = async (request) => {
    const dados = request.body && typeof request.body === 'object' ? request.body : {}

    const dadosCadastro = {
        nome: typeof dados.nome === 'string' ? dados.nome : dados.nome_completo,
        email: dados.email,
        senha: dados.senha
    }

    if (typeof dados.confirmar_senha !== 'string' || dados.confirmar_senha !== dadosCadastro.senha) {
        return criarErroValidacao({ field: 'confirmar_senha' })
    }

    const erroValidacao = validarDadosCadastro(dadosCadastro)
    if (erroValidacao) return criarErroValidacao(erroValidacao)

    try {
        const usuario = await cadastrarAdministradorInstitucionalPendente(dadosCadastro)

        return criarResposta('CADASTRO_INSTITUICAO_PENDENTE', {
            id_usuario: Number(usuario.id),
            usuario: dadosPublicosUsuario(usuario),
            status_conta: 'pendente',
            ativacao_necessaria: true
        })
    } catch (error) {
        return responderErroCadastro(error, 'cadastro_administrador_institucional')
    }
}

// A ativacao so e aceita depois de a API Instituicao gravar o vinculo principal ativo.
const ativarAdministradorInstitucionalController = async (request) => {
    const idUsuario = converterIdUsuario(request.params && request.params.idUsuario)
    if (!idUsuario) return criarErroValidacao({ field: 'id_usuario' })

    try {
        const usuario = await ativarAdministradorInstitucional(idUsuario)
        return criarResposta('ADMINISTRADOR_INSTITUICAO_ATIVADO', {
            id_usuario: Number(usuario.id),
            usuario: dadosPublicosUsuario(usuario),
            status_conta: 'ativa'
        })
    } catch (error) {
        if (error && error.code === 'ADMINISTRADOR_NAO_ENCONTRADO') {
            return criarResposta('NAO_ENCONTRADO')
        }
        if (error && (error.code === 'ADMINISTRADOR_SEM_VINCULO_PRINCIPAL' || error.code === 'ADMINISTRADOR_NAO_PENDENTE')) {
            return criarResposta('ATIVACAO_INSTITUICAO_NAO_PERMITIDA')
        }
        return responderErroCadastro(error, 'ativacao_administrador_institucional')
    }
}

// Compensacao caso a API Instituicao falhe antes de confirmar a criacao do vinculo.
const cancelarAdministradorInstitucionalController = async (request) => {
    const idUsuario = converterIdUsuario(request.params && request.params.idUsuario)
    if (!idUsuario) return criarErroValidacao({ field: 'id_usuario' })

    try {
        const resultado = await cancelarAdministradorInstitucionalPendente(idUsuario)
        return criarResposta('ADMINISTRADOR_INSTITUICAO_CANCELADO', resultado)
    } catch (error) {
        if (error && error.code === 'ADMINISTRADOR_NAO_ENCONTRADO') {
            return criarResposta('NAO_ENCONTRADO')
        }
        if (error && error.code === 'CANCELAMENTO_NAO_PERMITIDO') {
            return criarResposta('CANCELAMENTO_INTEGRACAO_NAO_PERMITIDO')
        }
        return responderErroCadastro(error, 'cancelamento_administrador_institucional')
    }
}

module.exports = {
    cadastrarAdministradorInstitucional,
    ativarAdministradorInstitucionalController,
    cancelarAdministradorInstitucionalController
}
