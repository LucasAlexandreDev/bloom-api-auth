/*****************************************************************************
 * Objective  : Arquivo responsável por compartilhar a montagem dos dados públicos do usuário e a resposta padronizada de erro de credenciais no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import dos Arquivos e Módulos |---
const { criarResposta } = require('../modulo/configMessages')

// ---| Funções Auxiliares Compartilhadas de Autenticação |---

// Função responsável por extrair e formatar apenas os dados públicos seguros do usuário autenticado
const dadosPublicosUsuario = (usuario) => ({
    id          : Number(usuario.id),
    nome        : usuario.nome,
    email       : usuario.email,
    tipo_perfil : usuario.tipo_perfil
})

// Função responsável por retornar a resposta padronizada de credenciais inválidas
const erroCredenciais = () => criarResposta('CREDENCIAIS_INVALIDAS', {}, undefined)

// ---| Export das Funções |---
module.exports = {
    dadosPublicosUsuario,
    erroCredenciais
}