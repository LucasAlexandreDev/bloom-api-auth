/*****************************************************************************
 * Objective  : Arquivo responsável por validar os dados e realizar o cadastro convencional de um aluno utilizando e-mail e senha no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos, Módulos e Utilitários |---
const { validarDadosCadastro }                                                                  = require('../modulo/validacao')
const { cadastrarContaConvencional, dadosPublicosUsuario, responderErroCadastro, PERFIL_ALUNO } = require('./cadastroUtils')
const { criarResposta, criarErroValidacao }                                                     = require('../modulo/configMessages')

// ---| Funções de Controle de Cadastro de Aluno |---

// Função responsável por validar os dados de entrada, criar a conta convencional do aluno e retornar os dados públicos
const cadastrarAluno = async (request) => {
    const dados         = request.body || {}
    const erroValidacao = validarDadosCadastro(dados)

    if (erroValidacao) {
        return criarErroValidacao(erroValidacao)
    }

    // Inicia o cadastro somente após a validação completa dos campos obrigatórios
    try {
        const usuario = await cadastrarContaConvencional({
            ...dados,
            perfilNome: PERFIL_ALUNO
        })

        return criarResposta('CADASTRO_REALIZADO', dadosPublicosUsuario(usuario), undefined)
    } catch (error) {
        return responderErroCadastro(error, 'cadastro_aluno')
    }
}

// ---| Export das Funções |---
module.exports = {
    cadastrarAluno
}