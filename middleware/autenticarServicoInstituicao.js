/*****************************************************************************
 * Objective  : Arquivo responsável por autenticar chamadas servidor-servidor provenientes da API Instituição no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0.0
*****************************************************************************/

// ---| Import das Bibliotecas |---
const crypto = require('crypto')

// ---| Import dos Arquivos e Módulos |---
const { enviarResposta } = require('../controller/modulo/configMessages')

// ---| Middleware de Autenticação de Integração Institucional |---

// Middleware responsável por validar o cabeçalho x-bloom-service-key em tempo constante para autorizar chamadas internas
const autenticarServicoInstituicao = (request, response, next) => {
    const chaveConfigurada = process.env.INTEGRACAO_INSTITUICAO_SERVICE_KEY
    const chaveRecebida    = request.headers['x-bloom-service-key']

    // Impede o processamento de integrações caso a chave de serviço não esteja configurada com o tamanho mínimo de 32 bytes
    if (typeof chaveConfigurada !== 'string' || Buffer.byteLength(chaveConfigurada, 'utf8') < 32) {
        return enviarResposta(response, 'CONFIGURACAO_AUSENTE')
    }

    if (typeof chaveRecebida !== 'string' || chaveRecebida.length === 0) {
        return enviarResposta(response, 'INTEGRACAO_NAO_AUTORIZADA')
    }

    const chaveEsperada  = Buffer.from(chaveConfigurada, 'utf8')
    const chaveInformada = Buffer.from(chaveRecebida, 'utf8')

    // Compara os buffers em tempo constante exigindo comprimento idêntico entre ambos
    if (chaveEsperada.length !== chaveInformada.length
        || !crypto.timingSafeEqual(chaveEsperada, chaveInformada)) {
        return enviarResposta(response, 'INTEGRACAO_NAO_AUTORIZADA')
    }

    return next()
}

// ---| Export do Middleware |---
module.exports = autenticarServicoInstituicao