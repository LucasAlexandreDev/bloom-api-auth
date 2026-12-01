/*****************************************************************************
 * Objective  : Arquivo responsável por concentrar as consultas, inserções, atualizações e exclusões das credenciais de acesso na tabela tbl_credencial e na View vw_autenticacao_login no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.1
*****************************************************************************/

// ---| Import dos Arquivos e Configurações |---
const conexao = require('../../database_config/knexConfig')

// ---| Funções de Consulta de Credenciais |---

// Função responsável por consultar os dados de login consolidados através da View vw_autenticacao_login
const buscarParaLogin = async (email, tipoLogin) => {
    return conexao('vw_autenticacao_login')
        .select(
            'id_usuario',
            'email',
            'status_conta',
            'id_tipo_perfil',
            'nome_perfil',
            'senha_hash',
            'id_provedor_externo',
            'tipo_login'
        )
        .where({
            email      : email,
            tipo_login : tipoLogin
        })
        .first()
}

// Função responsável por buscar a credencial específica de um usuário por tipo de login, com suporte a transação e bloqueio de linha (FOR UPDATE)
const buscarPorUsuarioETipo = async (idUsuario, idTipoLogin, transacao = null, bloquear = false) => {
    let consulta = (transacao || conexao)('tbl_credencial')
        .select('id', 'id_usuario', 'id_tipo_login', 'senha_hash', 'id_provedor_externo', 'criado_em')
        .where({
            id_usuario    : idUsuario,
            id_tipo_login : idTipoLogin
        })
        .first()

    if (bloquear && transacao) consulta = consulta.forUpdate()

    return consulta
}

// Função responsável por consultar contas sociais pela View vw_autenticacao_login e normalizar os campos retornados
const buscarContaSocial = async (tipoLogin, idProvedorExterno, transacao = null) => {
    const credencial = await (transacao || conexao)('vw_autenticacao_login')
        .select(
            'id_usuario',
            'email',
            'status_conta',
            'id_tipo_perfil',
            'nome_perfil',
            'id_provedor_externo',
            'tipo_login'
        )
        .where({
            tipo_login          : tipoLogin,
            id_provedor_externo : String(idProvedorExterno)
        })
        .first()

    if (!credencial) return null

    return {
        id                  : Number(credencial.id_usuario),
        email               : credencial.email,
        status_conta        : credencial.status_conta,
        id_tipo_perfil      : credencial.id_tipo_perfil,
        tipo_perfil         : credencial.nome_perfil,
        id_provedor_externo : credencial.id_provedor_externo,
        tipo_login          : credencial.tipo_login
    }
}

// ---| Funções de Persistência e Atualização de Credenciais |---

// Função responsável por inserir uma nova credencial de acesso na tabela tbl_credencial
const inserirCredencial = async (dados, transacao = null) => {
    const resultado = await (transacao || conexao)('tbl_credencial').insert(dados)

    return Array.isArray(resultado) ? Number(resultado[0]) : Number(resultado)
}

// Função responsável por atualizar o hash da senha de uma credencial específica
const atualizarSenha = async (idUsuario, idTipoLogin, senhaHash, transacao = null) => {
    return (transacao || conexao)('tbl_credencial')
        .where({
            id_usuario    : idUsuario,
            id_tipo_login : idTipoLogin
        })
        .update({ senha_hash: senhaHash })
}

// Função responsável por excluir todas as credenciais associadas ao ID de usuário informado
const excluirPorUsuario = async (idUsuario, transacao = null) => {
    return (transacao || conexao)('tbl_credencial')
        .where({ id_usuario: idUsuario })
        .del()
}

// ---| Export das Funções |---
module.exports = {
    buscarParaLogin,
    buscarPorUsuarioETipo,
    buscarContaSocial,
    inserirCredencial,
    atualizarSenha,
    excluirPorUsuario
}