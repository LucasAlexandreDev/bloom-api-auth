/*****************************************************************************
 * Objective  : Arquivo responsável por controlar o cadastro pendente, a ativação e o cancelamento compensatório do administrador institucional no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0.0
*****************************************************************************/

// ---| Import dos Arquivos, Módulos e Utilitários |---
const { validarDadosCadastro }                  = require('../modulo/validacao')
const { criarResposta, criarErroValidacao }     = require('../modulo/configMessages')
const {
    cadastrarAdministradorInstitucionalPendente,
    ativarAdministradorInstitucional,
    cancelarAdministradorInstitucionalPendente,
    dadosPublicosUsuario,
    responderErroCadastro
} = require('./cadastroUtils')

// ---| Funções Auxiliares de Validação |---

// Função responsável por converter e validar o identificador numérico do usuário informado na rota
const converterIdUsuario = (valor) => {
    const idUsuario = Number(valor)

    return Number.isSafeInteger(idUsuario) && idUsuario > 0 ? idUsuario : null
}

// ---| Funções de Controle de Cadastro e Ativação Institucional |---

// Função responsável por validar os dados e criar a conta pendente do administrador antes da gravação do vínculo institucional
const cadastrarAdministradorInstitucional = async (request) => {
    const dados = request.body && typeof request.body === 'object' ? request.body : {}

    const dadosCadastro = {
        nome  : typeof dados.nome === 'string' ? dados.nome : dados.nome_completo,
        email : dados.email,
        senha : dados.senha
    }

    if (typeof dados.confirmar_senha !== 'string' || dados.confirmar_senha !== dadosCadastro.senha) {
        return criarErroValidacao({ field: 'confirmar_senha' })
    }

    const erroValidacao = validarDadosCadastro(dadosCadastro)
    if (erroValidacao) return criarErroValidacao(erroValidacao)

    try {
        const usuario = await cadastrarAdministradorInstitucionalPendente(dadosCadastro)

        return criarResposta('CADASTRO_INSTITUICAO_PENDENTE', {
            id_usuario          : Number(usuario.id),
            usuario             : dadosPublicosUsuario(usuario),
            status_conta        : 'pendente',
            ativacao_necessaria : true
        })
    } catch (error) {
        return responderErroCadastro(error, 'cadastro_administrador_institucional')
    }
}

// Função responsável por ativar a conta do administrador institucional após confirmação do vínculo principal ativo
const ativarAdministradorInstitucionalController = async (request) => {
    const idUsuario = converterIdUsuario(request.params && request.params.idUsuario)
    if (!idUsuario) return criarErroValidacao({ field: 'id_usuario' })

    try {
        const usuario = await ativarAdministradorInstitucional(idUsuario)

        return criarResposta('ADMINISTRADOR_INSTITUICAO_ATIVADO', {
            id_usuario   : Number(usuario.id),
            usuario      : dadosPublicosUsuario(usuario),
            status_conta : 'ativa'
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

// Função responsável por cancelar a conta pendente como ação compensatória em caso de falha na API de Instituição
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

// ---| Export das Funções |---
module.exports = {
    cadastrarAdministradorInstitucional,
    ativarAdministradorInstitucionalController,
    cancelarAdministradorInstitucionalController
}