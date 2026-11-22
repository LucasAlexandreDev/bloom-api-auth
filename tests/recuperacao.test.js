const test = require('node:test')
const assert = require('node:assert/strict')

const { finalidadeRecuperacaoValida } = require('../controller/recuperacao_senha/recuperacaoUtils')

const credencialAtiva = { senha_hash: '$2b$12$hash' }
const credencialFuncionarioPendente = { senha_hash: null }

const recuperacao = (finalidade) => ({ finalidade })

test('permite recuperacao normal para conta ativa', () => {
    const usuario = { status_conta: 1, tipo_perfil: 'Aluno' }
    assert.equal(finalidadeRecuperacaoValida(usuario, credencialAtiva, recuperacao('recuperacao_senha')), true)
})

test('permite primeiro acesso de funcionario com finalidade explicita', () => {
    const usuario = { status_conta: 0, tipo_perfil: 'Funcionario' }
    assert.equal(finalidadeRecuperacaoValida(usuario, credencialFuncionarioPendente, recuperacao('primeiro_acesso')), true)
})

test('mantem compatibilidade com convite V2 gravado com finalidade padrao', () => {
    const usuario = { status_conta: 0, tipo_perfil: 'Funcionario' }
    assert.equal(finalidadeRecuperacaoValida(usuario, credencialFuncionarioPendente, recuperacao('recuperacao_senha')), true)
})

test('nao permite redefinicao pendente para administrador institucional', () => {
    const usuario = { status_conta: 0, tipo_perfil: 'Administrador' }
    assert.equal(finalidadeRecuperacaoValida(usuario, credencialAtiva, recuperacao('primeiro_acesso')), false)
})

test('nao permite primeiro acesso se o funcionario pendente ja possui senha', () => {
    const usuario = { status_conta: 0, tipo_perfil: 'Funcionario' }
    assert.equal(finalidadeRecuperacaoValida(usuario, credencialAtiva, recuperacao('primeiro_acesso')), false)
})
