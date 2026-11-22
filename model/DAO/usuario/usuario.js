/****************************************************************************
 * Objetivo     : concentrar consultas e operacoes de persistencia do usuario
 * Desenvolvedor: Lucas Alexandre da Silva
 * Versao       : 3.0.0
 ****************************************************************************/

// A camada DAO nao monta respostas HTTP nem trata senhas ou tokens.

const conexao = require('../../database_config/knexConfig')

const consultaUsuario = (transacao = null) => (transacao || conexao)('tbl_usuario as usuario')
    .join('tbl_tipo_perfil as tipo_perfil', 'usuario.id_tipo_perfil', 'tipo_perfil.id')
    .select(
        'usuario.id',
        'usuario.nome',
        'usuario.email',
        'usuario.data_de_cadastro',
        'usuario.status_conta',
        'usuario.id_tipo_perfil',
        'tipo_perfil.nome as tipo_perfil'
    )

const buscarPorEmail = async (email, transacao = null, bloquear = false) => {
    let consulta = consultaUsuario(transacao).where('usuario.email', email).first()
    if (bloquear && transacao) consulta = consulta.forUpdate()
    return consulta
}

const buscarPorId = async (id, transacao = null, bloquear = false) => {
    let consulta = consultaUsuario(transacao).where('usuario.id', id).first()
    if (bloquear && transacao) consulta = consulta.forUpdate()
    return consulta
}

// Consulta o vinculo institucional do administrador no esquema consolidado Bloom.
const buscarVinculoAdministradorInstituicao = async (idUsuario, transacao = null, bloquear = false) => {
    let consulta = (transacao || conexao)('tbl_administrador_instituicao')
        .select(
            'id',
            'id_usuario',
            'id_instituicao',
            'id_cargo',
            'administrador_principal',
            'ativo'
        )
        .where({ id_usuario: idUsuario })
        .first()

    if (bloquear && transacao) consulta = consulta.forUpdate()
    return consulta
}

const atualizarStatusConta = async (idUsuario, statusConta, transacao = null) => {
    const dadosAtualizacao = { status_conta: statusConta }
    if (Number(statusConta) === 1) dadosAtualizacao.cadastro_completo_em = new Date()

    return (transacao || conexao)('tbl_usuario')
        .where({ id: idUsuario })
        .update(dadosAtualizacao)
}

// Executa o cadastro completo do aluno pela Procedure e recupera o registro criado.
const cadastrarAlunoComProcedure = async ({ nome, email, senhaHash }) => {
    await conexao.raw('CALL sp_cadastrar_aluno(?, ?, ?)', [nome, email, senhaHash])
    return buscarPorEmail(email)
}

// Consulta os dados especificos de sessao diretamente nas Views de perfil.
const buscarDadosAluno = async (idUsuario) => {
    return conexao('vw_me_aluno').where({ id_usuario: idUsuario }).first()
}

const buscarDadosFuncionario = async (idUsuario) => {
    return conexao('vw_me_funcionario').where({ id_usuario: idUsuario }).first()
}

const inserirUsuario = async (dados, transacao = null) => {
    const resultado = await (transacao || conexao)('tbl_usuario').insert(dados)
    return Array.isArray(resultado) ? Number(resultado[0]) : Number(resultado)
}

const excluirPorId = async (id, transacao = null) => {
    return (transacao || conexao)('tbl_usuario').where({ id }).del()
}

module.exports = {
    buscarPorEmail,
    buscarPorId,
    buscarVinculoAdministradorInstituicao,
    atualizarStatusConta,
    cadastrarAlunoComProcedure,
    buscarDadosAluno,
    buscarDadosFuncionario,
    inserirUsuario,
    excluirPorId
}
