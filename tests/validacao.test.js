const test = require('node:test')
const assert = require('node:assert/strict')

const { validarSenha, validarDadosCadastro } = require('../controller/modulo/validacao')

test('aceita senha que atende a todos os requisitos', () => {
    assert.equal(validarSenha('Bloom123@'), true)
})

test('aceita letras acentuadas e simbolos Unicode', () => {
    assert.equal(validarSenha('Árvore2026!'), true)
})

test('rejeita senha com menos de oito caracteres', () => {
    assert.equal(validarSenha('Bl@123a'), false)
})

test('rejeita senha sem letra', () => {
    assert.equal(validarSenha('1234567@'), false)
})

test('rejeita senha sem numero', () => {
    assert.equal(validarSenha('BloomABC@'), false)
})

test('rejeita senha sem letra maiuscula', () => {
    assert.equal(validarSenha('bloom123@'), false)
})

test('rejeita senha sem simbolo especial', () => {
    assert.equal(validarSenha('Bloom1234'), false)
})

test('aceita senha com exatamente 72 bytes UTF-8', () => {
    const senha = `A1!${'a'.repeat(69)}`
    assert.equal(Buffer.byteLength(senha, 'utf8'), 72)
    assert.equal(validarSenha(senha), true)
})

test('rejeita senha acima do limite de 72 bytes UTF-8 do bcrypt', () => {
    assert.equal(validarSenha(`A${'á'.repeat(36)}1!`), false)
})

test('retorna o campo senha para cadastro com senha invalida', () => {
    const erro = validarDadosCadastro({ nome: 'Pessoa Teste', email: 'usuario@example.com', senha: 'bloom123' })
    assert.equal(erro.field, 'senha')
})

test('aceita senha no limite minimo de oito caracteres', () => {
    assert.equal(validarSenha('Abc123@x'), true)
})
