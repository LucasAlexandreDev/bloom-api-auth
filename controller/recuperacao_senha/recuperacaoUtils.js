/*****************************************************************************
 * Objective  : Arquivo responsável por compartilhar a geração, comparação segura de hashes e validação de elegibilidade usados na recuperação de senha do Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import das Bibliotecas |---
const crypto = require('crypto')

// ---| Import dos Arquivos e Módulos |---
const { criarResposta }   = require('../modulo/configMessages')
const { normalizarTexto } = require('../modulo/validacao')

// ---| Constantes de Configuração de Recuperação |---
const TEMPO_CODIGO_MINUTOS = 15
const DUMMY_HASH_CODIGO    = '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy'

// ---| Funções Auxiliares de Geração e Comparação de Hashes |---

// Função responsável por gerar um código numérico aleatório de 4 dígitos preenchido com zeros à esquerda
const criarCodigoNumerico = () => crypto.randomInt(0, 10000).toString().padStart(4, '0')

// Função responsável por gerar o hash SHA-256 prefixado de um token de redefinição
const hashToken = (token) => `sha256:${crypto.createHash('sha256').update(token).digest('hex')}`

// Função responsável por comparar dois hashes em tempo constante para mitigar ataques de timing
const hashesIguais = (hashArmazenado, hashEsperado) => {
    if (typeof hashArmazenado !== 'string' || typeof hashEsperado !== 'string') return false

    const primeiro = Buffer.from(hashArmazenado)
    const segundo  = Buffer.from(hashEsperado)

    return primeiro.length === segundo.length && crypto.timingSafeEqual(primeiro, segundo)
}

// Função responsável por retornar a resposta padronizada de código de recuperação inválido
const codigoInvalido = () => criarResposta('CODIGO_RECUPERACAO_INVALIDO', {}, 'codigo')

// ---| Funções de Elegibilidade e Finalidade de Redefinição |---

// Função responsável por verificar se a conta é elegível para redefinição (conta ativa ou primeiro acesso de funcionário sem senha definida)
const contaElegivelParaRedefinicao = (usuario, credencial) => {
    if (!usuario || !credencial) return false
    if (Number(usuario.status_conta) === 1) return true

    return Number(usuario.status_conta) === 0 &&
        normalizarTexto(usuario.tipo_perfil) === 'funcionario' &&
        credencial.senha_hash === null
}

// Função responsável por validar a finalidade do código de recuperação, mantendo compatibilidade com convites legados da V2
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

// ---| Export das Constantes e Funções |---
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