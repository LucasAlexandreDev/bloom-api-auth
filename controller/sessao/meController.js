/*****************************************************************************
 * Objective  : Arquivo responsável por retornar os dados do usuário autenticado utilizando as Views específicas de perfil no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos, DAOs e Módulos |---
const usuarioDAO          = require('../../model/DAO/usuario/usuario')
const { normalizarTexto } = require('../modulo/validacao')
const { criarResposta }   = require('../modulo/configMessages')

// ---| Funções de Controle de Consulta de Perfil Autenticado |---

// Função responsável por identificar o perfil autenticado e buscar os dados completos na respectiva View (aluno, funcionário ou administrador)
const obterDadosUsuario = async (request) => {
    const usuarioAutenticado = request.usuarioAutenticado
    const perfil             = normalizarTexto(usuarioAutenticado.tipo_perfil)

    // A View de aluno inclui apelido, foto e título atual
    if (perfil === 'aluno') {
        const dadosAluno = await usuarioDAO.buscarDadosAluno(usuarioAutenticado.id)

        if (!dadosAluno) return criarResposta('NAO_ENCONTRADO', {}, undefined)

        return criarResposta('SUCESSO', {
            usuario: dadosAluno
        }, undefined)
    }

    // A View de funcionário inclui foto e cargo institucional
    if (perfil === 'funcionario') {
        const dadosFuncionario = await usuarioDAO.buscarDadosFuncionario(usuarioAutenticado.id)

        if (!dadosFuncionario) return criarResposta('NAO_ENCONTRADO', {}, undefined)

        return criarResposta('SUCESSO', {
            usuario: dadosFuncionario
        }, undefined)
    }

    // Retorna os dados básicos da sessão quando não há View específica para o perfil administrativo
    return criarResposta('SUCESSO', {
        usuario: usuarioAutenticado
    }, undefined)
}

// ---| Export das Funções |---
module.exports = {
    obterDadosUsuario
}