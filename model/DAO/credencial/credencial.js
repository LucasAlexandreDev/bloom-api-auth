/******************************************************************************
 * Objetivo     : concentrar as consultas e alterações das credenciais Bloom
 * Desenvolvedor: Lucas Alexandre da Silva
 * Versão       : 1.1
 ******************************************************************************/

// --| Imports de arquivos |--
const conexao = require('../../database_config/knexConfig')

// Consulta os dados de login consolidados pela View de autenticação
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
        .where({ email, tipo_login: tipoLogin })
        .first()
}

const buscarPorUsuarioETipo = async (idUsuario, idTipoLogin, transacao = null, bloquear = false) => {
    let consulta = (transacao || conexao)('tbl_credencial')
        .select('id', 'id_usuario', 'id_tipo_login', 'senha_hash', 'id_provedor_externo', 'criado_em')
        .where({ id_usuario: idUsuario, id_tipo_login: idTipoLogin })
        .first()
    if (bloquear && transacao) consulta = consulta.forUpdate()
    return consulta
}

// Consulta contas sociais pela View, sem repetir os JOINs de usuário e perfil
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
            tipo_login: tipoLogin,
            id_provedor_externo: String(idProvedorExterno)
        })
        .first()

    if (!credencial) return null

    return {
        id: Number(credencial.id_usuario),
        email: credencial.email,
        status_conta: credencial.status_conta,
        id_tipo_perfil: credencial.id_tipo_perfil,
        tipo_perfil: credencial.nome_perfil,
        id_provedor_externo: credencial.id_provedor_externo,
        tipo_login: credencial.tipo_login
    }
}

const inserirCredencial = async (dados, transacao = null) => {
    const resultado = await (transacao || conexao)('tbl_credencial').insert(dados)
    return Array.isArray(resultado) ? Number(resultado[0]) : Number(resultado)
}

const atualizarSenha = async (idUsuario, idTipoLogin, senhaHash, transacao = null) => {
    return (transacao || conexao)('tbl_credencial')
        .where({ id_usuario: idUsuario, id_tipo_login: idTipoLogin })
        .update({ senha_hash: senhaHash })
}

const excluirPorUsuario = async (idUsuario, transacao = null) => {
    return (transacao || conexao)('tbl_credencial').where({ id_usuario: idUsuario }).del()
}

module.exports = {
    buscarParaLogin,
    buscarPorUsuarioETipo,
    buscarContaSocial,
    inserirCredencial,
    atualizarSenha,
    excluirPorUsuario
}
