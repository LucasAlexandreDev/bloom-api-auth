const test = require('node:test')
const assert = require('node:assert/strict')

const autenticarServicoInstituicao = require('../middleware/autenticarServicoInstituicao')

const executarMiddleware = (chaveRecebida) => {
    let status = null
    let corpo = null
    let nextChamado = false

    const request = { headers: {} }
    if (chaveRecebida !== undefined) request.headers['x-bloom-service-key'] = chaveRecebida

    const response = {
        status(codigo) {
            status = codigo
            return this
        },
        json(dados) {
            corpo = dados
            return this
        }
    }

    autenticarServicoInstituicao(request, response, () => {
        nextChamado = true
    })

    return { status, corpo, nextChamado }
}

test('retorna 503 quando a chave servidor-servidor nao foi configurada', () => {
    const valorAnterior = process.env.INTEGRACAO_INSTITUICAO_SERVICE_KEY
    delete process.env.INTEGRACAO_INSTITUICAO_SERVICE_KEY

    const resultado = executarMiddleware('qualquer-chave')

    assert.equal(resultado.status, 503)
    assert.equal(resultado.nextChamado, false)

    if (valorAnterior === undefined) delete process.env.INTEGRACAO_INSTITUICAO_SERVICE_KEY
    else process.env.INTEGRACAO_INSTITUICAO_SERVICE_KEY = valorAnterior
})

test('rejeita chave incorreta', () => {
    const valorAnterior = process.env.INTEGRACAO_INSTITUICAO_SERVICE_KEY
    process.env.INTEGRACAO_INSTITUICAO_SERVICE_KEY = 'chave-secreta-teste-com-mais-de-32-bytes'

    const resultado = executarMiddleware('chave-incorreta')

    assert.equal(resultado.status, 403)
    assert.equal(resultado.nextChamado, false)

    if (valorAnterior === undefined) delete process.env.INTEGRACAO_INSTITUICAO_SERVICE_KEY
    else process.env.INTEGRACAO_INSTITUICAO_SERVICE_KEY = valorAnterior
})

test('permite a chamada quando a chave servidor-servidor coincide', () => {
    const valorAnterior = process.env.INTEGRACAO_INSTITUICAO_SERVICE_KEY
    const chave = 'chave-secreta-teste-com-mais-de-32-bytes'
    process.env.INTEGRACAO_INSTITUICAO_SERVICE_KEY = chave

    const resultado = executarMiddleware(chave)

    assert.equal(resultado.nextChamado, true)
    assert.equal(resultado.status, null)

    if (valorAnterior === undefined) delete process.env.INTEGRACAO_INSTITUICAO_SERVICE_KEY
    else process.env.INTEGRACAO_INSTITUICAO_SERVICE_KEY = valorAnterior
})
