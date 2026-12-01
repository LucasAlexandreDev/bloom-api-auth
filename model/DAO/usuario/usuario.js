/*****************************************************************************
 * Objective  : Arquivo responsável por concentrar consultas, operações de persistência, Views de perfil e Stored Procedures de usuário no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0.0
*****************************************************************************/

// A camada DAO não monta respostas HTTP nem trata senhas ou tokens

// ---| Import dos Arquivos e Configurações |---
const conexao = require('../../database_config/knexConfig')

// ---| Funções Base e Consultas de Usuário |---

// Função auxiliar responsável por montar a query base de usuário com JOIN no tipo de perfil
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

// Função responsável por buscar um usuário pelo e-mail, com suporte a transação e bloqueio de linha (FOR UPDATE)
const buscarPorEmail = async (email, transacao = null, bloquear = false) => {
    let consulta = consultaUsuario(transacao)
        .where('usuario.email', email)
        .first()

    if (bloquear && transacao) consulta = consulta.forUpdate()

    return consulta
}

// Função responsável por buscar um usuário pelo seu identificador, com suporte a transação e bloqueio de linha (FOR UPDATE)
const buscarPorId = async (id, transacao = null, bloquear = false) => {
    let consulta = consultaUsuario(transacao)
        .where('usuario.id', id)
        .first()

    if (bloquear && transacao) consulta = consulta.forUpdate()

    return consulta
}

// Função responsável por consultar o vínculo institucional de um administrador na tabela tbl_administrador_instituicao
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

// ---| Funções de Consulta em Views de Sessão |---

// Função responsável por consultar os dados completos da sessão do aluno através da View vw_me_aluno
const buscarDadosAluno = async (idUsuario) => {
    return conexao('vw_me_aluno')
        .where({ id_usuario: idUsuario })
        .first()
}

// Função responsável por consultar os dados completos da sessão do funcionário através da View vw_me_funcionario
const buscarDadosFuncionario = async (idUsuario) => {
    return conexao('vw_me_funcionario')
        .where({ id_usuario: idUsuario })
        .first()
}

// ---| Funções de Persistência, Atualização e Stored Procedure |---

// Função responsável por inserir um novo registro de usuário na tabela tbl_usuario
const inserirUsuario = async (dados, transacao = null) => {
    const resultado = await (transacao || conexao)('tbl_usuario').insert(dados)

    return Array.isArray(resultado) ? Number(resultado[0]) : Number(resultado)
}

// Função responsável por atualizar o status da conta do usuário e registrar a data de conclusão quando ativada
const atualizarStatusConta = async (idUsuario, statusConta, transacao = null) => {
    const dadosAtualizacao = {
        status_conta: statusConta
    }

    if (Number(statusConta) === 1) {
        dadosAtualizacao.cadastro_completo_em = new Date()
    }

    return (transacao || conexao)('tbl_usuario')
        .where({ id: idUsuario })
        .update(dadosAtualizacao)
}

// Função responsável por executar o cadastro completo do aluno via Stored Procedure sp_cadastrar_aluno e retornar o registro criado
const cadastrarAlunoComProcedure = async ({ nome, email, senhaHash }) => {
    await conexao.raw(
        'CALL sp_cadastrar_aluno(?, ?, ?)',
        [
            nome,
            email,
            senhaHash
        ]
    )

    return buscarPorEmail(email)
}

// Função responsável por excluir um registro de usuário pelo seu identificador
const excluirPorId = async (id, transacao = null) => {
    return (transacao || conexao)('tbl_usuario')
        .where({ id })
        .del()
}

// ---| Export das Funções |---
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