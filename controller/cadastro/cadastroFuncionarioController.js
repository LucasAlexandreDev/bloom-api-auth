/*****************************************************************************
 * Objective  : Arquivo responsável por cadastrar funcionário, provisionar seu perfil institucional e enviar o convite de primeiro acesso no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.2
*****************************************************************************/

// ---| Import das Bibliotecas |---
const bcrypt = require('bcryptjs')

// ---| Import dos Arquivos, DAOs, Módulos e Utilitários |---
const conexao        = require('../../model/database_config/knexConfig')
const usuarioDAO     = require('../../model/DAO/usuario/usuario')
const credencialDAO  = require('../../model/DAO/credencial/credencial')
const funcionarioDAO = require('../../model/DAO/funcionario/funcionario')
const recuperacaoDAO = require('../../model/DAO/recuperacao_senha/recuperacao_senha')
const perfilDAO      = require('../../model/DAO/tipo_perfil/tipo_perfil')
const cargoDAO       = require('../../model/DAO/cargo/cargo')

const { validarDadosFuncionario, normalizarEmail, dataCadastro } = require('../modulo/validacao')
const { enviarConviteFuncionario }                               = require('../modulo/emailUtils')
const { criarResposta, criarErroValidacao }                      = require('../modulo/configMessages')

const {
    PERFIL_FUNCIONARIO,

    criarErro,
    dadosPublicosUsuario,
    responderErroCadastro
} = require('./cadastroUtils')

const {gerarCodigo: gerarCodigoNumerico, VALIDADE_MINUTOS: TEMPO_CODIGO_MINUTOS} = require('../recuperacao_senha/acessoFuncionarioController');

// ---| Funções Auxiliares de Validação e Limpeza |---

// Função responsável por validar a URL da foto que será armazenada no perfil do funcionário
const validarUrlFoto = (urlFoto) => {
    if (typeof urlFoto !== 'string') {
        return false
    }

    const url = urlFoto.trim()

    if (!url || url.length > 255) {
        return false
    }

    try {
        const endereco = new URL(url)
        return ['http:', 'https:'].includes(endereco.protocol)
    } catch (error) {
        return false
    }
}

// Função responsável por remover todos os registros vinculados em transação caso o convite não possa ser concluído
const removerCadastroFuncionario = async (idUsuario) => {
    await conexao.transaction(async (transacao) => {
        await recuperacaoDAO.excluirPorUsuario(idUsuario, transacao)
        await credencialDAO.excluirPorUsuario(idUsuario, transacao)
        await funcionarioDAO.excluirPorUsuario(idUsuario, transacao)
        await usuarioDAO.excluirPorId(idUsuario, transacao)
    })
}

// ---| Funções de Controle de Cadastro de Funcionário |---

// Função responsável por validar dados, verificar vínculo administrativo, provisionar conta/perfil e disparar o convite por e-mail
const cadastrarFuncionario = async (request) => {
    const dados         = request.body || {}
    const erroValidacao = validarDadosFuncionario(dados)

    if (erroValidacao) {
        return criarErroValidacao(erroValidacao)
    }

    // Valida a URL da foto exigida pela estrutura da tabela de funcionários
    const urlFoto = typeof dados.url_foto === 'string'
        ? dados.url_foto.trim()
        : ''

    if (!validarUrlFoto(urlFoto)) {
        return criarResposta('DADOS_INVALIDOS', {}, 'url_foto')
    }

    // Garante que apenas um administrador com vínculo institucional ativo realize o cadastro
    const idAdministrador = request.usuarioAutenticado && Number(request.usuarioAutenticado.id)

    if (!Number.isSafeInteger(idAdministrador) || idAdministrador <= 0) {
        return criarResposta('NAO_AUTORIZADO')
    }

    try {
        const vinculoAdministrador = await usuarioDAO.buscarVinculoAdministradorInstituicao(idAdministrador)

        if (!vinculoAdministrador || Number(vinculoAdministrador.ativo) !== 1) {
            return criarResposta('NAO_AUTORIZADO')
        }
    } catch (error) {
        return criarResposta('ERRO_INTERNO')
    }

    const email      = normalizarEmail(dados.email)
    const idCargo    = Number(dados.id_cargo)
    const codigo     = gerarCodigoNumerico()
    const codigoHash = await bcrypt.hash(codigo, 12)
    const agora      = new Date()
    const expiracao  = new Date(agora.getTime() + TEMPO_CODIGO_MINUTOS * 60 * 1000)

    let idUsuario = null

    try {
        // Verifica duplicidade de e-mail antes de iniciar a criação da conta
        const contaExistente = await usuarioDAO.buscarPorEmail(email)

        if (contaExistente) {
            throw criarErro('EMAIL_DUPLICADO', 'E-mail já cadastrado.')
        }

        // Busca o identificador do perfil de funcionário no catálogo
        const perfil = await perfilDAO.buscarIdPorNome(PERFIL_FUNCIONARIO)

        if (!perfil) {
            throw criarErro('CONFIGURACAO_AUSENTE', 'O perfil Funcionário não está cadastrado.')
        }

        // Verifica se o cargo informado existe no banco de dados
        const cargo = await cargoDAO.buscarPorId(idCargo)

        if (!cargo) {
            return criarResposta('DADOS_INVALIDOS', {}, 'id_cargo')
        }

        // Cria o registro do usuário com status pendente de ativação
        idUsuario = await usuarioDAO.inserirUsuario({
            nome             : dados.nome.trim(),
            email            : email,
            data_de_cadastro : dataCadastro(),
            status_conta     : 0,
            id_tipo_perfil   : perfil.id
        })

        // Provisiona a credencial e o perfil funcional com cargo e foto
        await funcionarioDAO.executarPrimeiroAcesso(
            idUsuario,
            null,
            idCargo,
            urlFoto
        )

        // Registra o código de convite de primeiro acesso após o provisionamento do perfil
        await conexao.transaction(async (transacao) => {
            await recuperacaoDAO.invalidarPendentes(idUsuario, transacao, agora)

            await recuperacaoDAO.inserirRecuperacao({
                codigo_hash : codigoHash,
                criado_em   : agora,
                expira_em   : expiracao,
                usado_em    : null,
                finalidade  : 'primeiro_acesso',
                canal       : 'email_pendente',
                id_usuario  : idUsuario
            }, transacao)
        })

        // Envia o e-mail de convite somente após a persistência completa dos registros
        await enviarConviteFuncionario({
            email  : email,
            nome   : dados.nome.trim(),
            codigo : codigo, validadeMinutos: TEMPO_CODIGO_MINUTOS
        })
        await conexao('tbl_recuperacao_senha').where({id_usuario:idUsuario,canal:'email_pendente'}).whereNull('usado_em').update({canal:'email'})

        // Busca os dados atualizados do usuário cadastrado para retorno público
        const usuario = await usuarioDAO.buscarPorId(idUsuario)

        return criarResposta('CADASTRO_FUNCIONARIO', {
            ...dadosPublicosUsuario(usuario),
            convite_enviado         : true,
            validade_codigo_minutos : TEMPO_CODIGO_MINUTOS
        }, undefined)
    } catch (error) {
        // Realiza rollback manual caso ocorra falha após a criação inicial do usuário
        if (idUsuario) {
            try {
                await removerCadastroFuncionario(idUsuario)
            } catch (erroLimpeza) {
                console.error('[Bloom][limpeza_cadastro_funcionario] FALHA_AO_REMOVER_REGISTROS')
            }
        }

        return responderErroCadastro(error, 'cadastro_funcionario')
    }
}

// ---| Export das Funções |---
module.exports = {
    cadastrarFuncionario
}