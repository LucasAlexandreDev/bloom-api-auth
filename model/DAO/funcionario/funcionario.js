
/*****************************************************************************
 * Objetivo     : executar operações de persistência do perfil de funcionário
 * Desenvolvedor: Lucas Alexandre da Silva
 * Versão       : 1.1
 *****************************************************************************/

// --| Imports de arquivos |--
const conexao = require('../../database_config/knexConfig')

// --| Provisionamento do funcionário |--

// Provisiona a credencial inicial e o perfil funcional utilizando a Procedure do banco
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

// --| Exclusão do funcionário |--

// Remove o perfil funcional vinculado ao usuário
const excluirPorUsuario = async (idUsuario, transacao = null) => {

    return (transacao || conexao)('tbl_funcionario')
        .where({ id_usuario: idUsuario })
        .del()
}

// --| Exportação das funções |--

module.exports = {
    executarPrimeiroAcesso,
    excluirPorUsuario
}
