/******************************************************************************
 * Objetivo     : retornar os dados do usuário autenticado utilizando as Views de perfil
 * Desenvolvedor: Lucas Alexandre da Silva
 * Versão       : 1.0
 ******************************************************************************/

// --| Imports de arquivos |--
const usuarioDAO = require('../../model/DAO/usuario/usuario')
const { normalizarTexto } = require('../modulo/validacao')
const { criarResposta } = require('../modulo/configMessages')

// --| Dados da sessão autenticada |--

const obterDadosUsuario = async (request) => {
    const usuarioAutenticado = request.usuarioAutenticado
    const perfil = normalizarTexto(usuarioAutenticado.tipo_perfil)

    // A View de aluno inclui apelido, foto e título atual
    if (perfil === 'aluno') {
        const dadosAluno = await usuarioDAO.buscarDadosAluno(usuarioAutenticado.id)
        if (!dadosAluno) return criarResposta('NAO_ENCONTRADO', {}, undefined)
        return criarResposta('SUCESSO', { usuario: dadosAluno }, undefined)
    }

    // A View de funcionário inclui foto e cargo institucional
    if (perfil === 'funcionario') {
        const dadosFuncionario = await usuarioDAO.buscarDadosFuncionario(usuarioAutenticado.id)
        if (!dadosFuncionario) return criarResposta('NAO_ENCONTRADO', {}, undefined)
        return criarResposta('SUCESSO', { usuario: dadosFuncionario }, undefined)
    }

    // Não existe View administrativa entre os scripts fornecidos
    return criarResposta('SUCESSO', { usuario: usuarioAutenticado }, undefined)
}

module.exports = { obterDadosUsuario }
