/****************************************************************************
 * Objetivo     : autenticar chamadas servidor-servidor da API Instituicao
 * Desenvolvedor: Lucas Alexandre da Silva
 * Versao       : 3.0.0
 ****************************************************************************/

const crypto = require('crypto')
const { enviarResposta } = require('../controller/modulo/configMessages')

const autenticarServicoInstituicao = (request, response, next) => {
    const chaveConfigurada = process.env.INTEGRACAO_INSTITUICAO_SERVICE_KEY
    const chaveRecebida = request.headers['x-bloom-service-key']

    // A API nao deve iniciar integracoes se a chave nao estiver configurada corretamente.
    if (typeof chaveConfigurada !== 'string' || Buffer.byteLength(chaveConfigurada, 'utf8') < 32) {
        return enviarResposta(response, 'CONFIGURACAO_AUSENTE')
    }

    if (typeof chaveRecebida !== 'string' || chaveRecebida.length === 0) {
        return enviarResposta(response, 'INTEGRACAO_NAO_AUTORIZADA')
    }

    const chaveEsperada = Buffer.from(chaveConfigurada, 'utf8')
    const chaveInformada = Buffer.from(chaveRecebida, 'utf8')

    // timingSafeEqual exige buffers com o mesmo tamanho.
    if (chaveEsperada.length !== chaveInformada.length
        || !crypto.timingSafeEqual(chaveEsperada, chaveInformada)) {
        return enviarResposta(response, 'INTEGRACAO_NAO_AUTORIZADA')
    }

    return next()
}

module.exports = autenticarServicoInstituicao
