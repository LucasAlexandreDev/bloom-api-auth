/*****************************************************************************
 * Objective  : Arquivo responsável por executar operações de persistência e provisionamento do perfil de funcionário na tabela tbl_funcionario no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.1
*****************************************************************************/

// ---| Import dos Arquivos e Configurações |---
const conexao = require('../../database_config/knexConfig')

// ---| Funções de Persistência e Provisionamento de Funcionário |---

// Função responsável por provisionar a credencial inicial e o perfil funcional através da Stored Procedure sp_primeiro_acesso_funcionario
const executarPrimeiroAcesso = async (idUsuario, senhaHash, idCargo, urlFoto) => {
    return conexao.raw(
        'CALL sp_primeiro_acesso_funcionario(?, ?, ?, ?)',
        [
            idUsuario,
            senhaHash,
            idCargo,
            urlFoto
        ]
    )
}

// Função responsável por remover o perfil funcional vinculado ao ID de usuário informado
const excluirPorUsuario = async (idUsuario, transacao = null) => {
    return (transacao || conexao)('tbl_funcionario')
        .where({ id_usuario: idUsuario })
        .del()
}

// ---| Export das Funções |---
module.exports = {
    executarPrimeiroAcesso,
    excluirPorUsuario
}