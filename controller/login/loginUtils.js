/******************************************************************************
 * Objetivo     : compartilhar a montagem dos dados públicos e do erro de credenciais
 * Desenvolvedor: Lucas Alexandre da Silva
 * Versão       : 1.0
 ******************************************************************************/

// --| Imports de arquivos |--
const { criarResposta } = require('../modulo/configMessages')

const dadosPublicosUsuario = (usuario) => ({

    id         : Number(usuario.id),
    nome       : usuario.nome,
    email      : usuario.email,
    tipo_perfil: usuario.tipo_perfil
})

const erroCredenciais = () => criarResposta('CREDENCIAIS_INVALIDAS', {}, undefined)


module.exports = { 
    dadosPublicosUsuario, 
    erroCredenciais }
