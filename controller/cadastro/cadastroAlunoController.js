/******************************************************************************
 * Objetivo     : validar e cadastrar um aluno usando e-mail e senha
 * Desenvolvedor: Lucas Alexandre da Silva
 * Versão       : 1.0
 ******************************************************************************/

// --| Imports de arquivos |--
const { validarDadosCadastro }                                                                  = require('../modulo/validacao')
const { cadastrarContaConvencional, dadosPublicosUsuario, responderErroCadastro, PERFIL_ALUNO } = require('./cadastroUtils')
const { criarResposta, criarErroValidacao }                                                     = require('../modulo/configMessages')

// --| Cadastro de aluno |--

const cadastrarAluno = async (request) => {
    
    // Obtém os dados enviados pelo cliente
    const dados         = request.body || {}
    const erroValidacao = validarDadosCadastro(dados)
    
    if (erroValidacao){
        return criarErroValidacao(erroValidacao)
    } 

    // Inicia o cadastro somente depois de validar os campos obrigatórios
    try {

        // Cria usuário e credencial convencional na mesma transação
        const usuario = await cadastrarContaConvencional({ ...dados, perfilNome: PERFIL_ALUNO })
        
        // Retorna somente os dados públicos do aluno criado
        return criarResposta('CADASTRO_REALIZADO', dadosPublicosUsuario(usuario), undefined)
    
    } catch (error) {
        return responderErroCadastro(error, 'cadastro_aluno')
    }
}

module.exports = { cadastrarAluno }
