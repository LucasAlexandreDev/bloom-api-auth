/******************************************************************************
 * Objetivo     : compartilhar a geração e a validação de hashes usados na recuperação de senha
 * Desenvolvedor: Lucas Alexandre da Silva
 * Versão       : 1.0
 ******************************************************************************/

// --| Imports de bibliotecas |--
const crypto = require('crypto')
const { criarResposta } = require('../modulo/configMessages')
const { normalizarTexto } = require('../modulo/validacao')

// --| Variáveis e funções auxiliares |--
const TEMPO_CODIGO_MINUTOS = 15
const DUMMY_HASH_CODIGO = '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy'

const criarCodigoNumerico = () => crypto.randomInt(0, 10000).toString().padStart(4, '0')
const hashToken = (token) => `sha256:${crypto.createHash('sha256').update(token).digest('hex')}`

const hashesIguais = (hashArmazenado, hashEsperado) => {
    if (typeof hashArmazenado !== 'string' || typeof hashEsperado !== 'string') return false
    const primeiro = Buffer.from(hashArmazenado)
    const segundo = Buffer.from(hashEsperado)
    return primeiro.length === segundo.length && crypto.timingSafeEqual(primeiro, segundo)
}

const codigoInvalido = () => criarResposta('CODIGO_RECUPERACAO_INVALIDO', {}, 'codigo')

// Permite recuperação normal de contas ativas e primeiro acesso de funcionário
// pendente, desde que a credencial convencional ainda não possua senha definida
const contaElegivelParaRedefinicao = (usuario, credencial) => {
    if (!usuario || !credencial) return false
    if (Number(usuario.status_conta) === 1) return true

    return Number(usuario.status_conta) === 0 &&
        normalizarTexto(usuario.tipo_perfil) === 'funcionario' &&
        credencial.senha_hash === null
}

// Confere a finalidade do codigo, mantendo compatibilidade com convites pendentes
// da V2 que foram gravados com a finalidade padrao "recuperacao_senha".
const finalidadeRecuperacaoValida = (usuario, credencial, recuperacao) => {
    if (!recuperacao || !contaElegivelParaRedefinicao(usuario, credencial)) return false

    if (Number(usuario.status_conta) === 1) {
        return recuperacao.finalidade === 'recuperacao_senha'
    }

    const funcionarioPendente = Number(usuario.status_conta) === 0
        && normalizarTexto(usuario.tipo_perfil) === 'funcionario'
        && credencial.senha_hash === null

    return funcionarioPendente
        && ['primeiro_acesso', 'recuperacao_senha'].includes(recuperacao.finalidade)
}

module.exports = {
    TEMPO_CODIGO_MINUTOS,
    DUMMY_HASH_CODIGO,
    criarCodigoNumerico,
    hashToken,
    hashesIguais,
    codigoInvalido,
    contaElegivelParaRedefinicao,
    finalidadeRecuperacaoValida
}
