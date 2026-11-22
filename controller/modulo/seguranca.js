/******************************************************************************
 * Objetivo     : centralizar emissão e validação de JWT e os middlewares de autenticação e autorização
 * Desenvolvedor: Lucas Alexandre da Silva
 * Versão       : 1.0
 ******************************************************************************/

// --| Imports de bibliotecas |--
const jwt = require('jsonwebtoken')
const crypto = require('crypto')

// --| Imports de arquivos |--
const usuarioDAO = require('../../model/DAO/usuario/usuario')
const { criarErroConfiguracao, normalizarTexto } = require('./validacao')
const { enviarResposta, enviarErroInterno } = require('./configMessages')


// --| Variáveis de configuração |--

// Define os tempos padrão dos tokens a partir das variáveis de ambiente
const ACCESS_EXPIRES_IN = process.env.JWT_ACCESS_EXPIRES_IN || '15m'
const REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d'
const RESET_EXPIRES_IN = process.env.JWT_RESET_EXPIRES_IN || '10m'


// --| Funções auxiliares de JWT |--

// Recupera o segredo informado no ambiente e valida seu tamanho mínimo
const obterSegredo = (nome) => {
    const segredo = process.env[nome]
    if (!segredo || segredo.length < 32) {
        throw criarErroConfiguracao(`A variável ${nome} deve possuir pelo menos 32 caracteres`)
    }
    return segredo
}

// Garante que os três segredos tenham valores distintos entre si
const verificarSegredosDiferentes = () => {
    const segredoAcesso = obterSegredo('JWT_ACCESS_SECRET')
    const segredoRefresh = obterSegredo('JWT_REFRESH_SECRET')
    const segredoReset = obterSegredo('JWT_RESET_SECRET')

    if (segredoAcesso === segredoRefresh || segredoAcesso === segredoReset || segredoRefresh === segredoReset) {
        throw criarErroConfiguracao('Os segredos JWT precisam ser diferentes entre si')
    }
}

// Converte o tempo de validade para segundos, aceitando s, m, h e d
const expiracaoEmSegundos = (valor) => {
    if (typeof valor === 'number') return valor
    if (/^\d+$/.test(String(valor))) return Number(valor)
    const correspondencia = String(valor).trim().match(/^(\d+)(s|m|h|d)$/i)
    if (!correspondencia) return 0
    const quantidade = Number(correspondencia[1])
    const unidade = correspondencia[2].toLowerCase()
    const multiplicadores = { s: 1, m: 60, h: 3600, d: 86400 }
    return quantidade * multiplicadores[unidade]
}

// Valida o formato da duração antes de entregar o valor à biblioteca JWT
const validarDuracao = (valor, nomeVariavel) => {
    const segundos = expiracaoEmSegundos(valor)
    if (!Number.isFinite(segundos) || segundos <= 0) {
        throw criarErroConfiguracao(`A variável ${nomeVariavel} deve definir uma duração positiva em segundos ou usar s, m, h ou d`)
    }
    return /^\d+$/.test(String(valor)) ? Number(valor) : valor
}

// Emite os tokens de acesso e de renovação com finalidades e segredos separados
const emitirParDeTokens = (usuarioId) => {
    verificarSegredosDiferentes()
    const duracaoAccess = validarDuracao(ACCESS_EXPIRES_IN, 'JWT_ACCESS_EXPIRES_IN')
    const duracaoRefresh = validarDuracao(REFRESH_EXPIRES_IN, 'JWT_REFRESH_EXPIRES_IN')
    const id = String(usuarioId)

    const accessToken = jwt.sign(
        { sub: id, tipo_token: 'access', jti: crypto.randomUUID() },
        obterSegredo('JWT_ACCESS_SECRET'),
        { algorithm: 'HS256', expiresIn: duracaoAccess }
    )

    const refreshToken = jwt.sign(
        { sub: id, tipo_token: 'refresh', jti: crypto.randomUUID() },
        obterSegredo('JWT_REFRESH_SECRET'),
        { algorithm: 'HS256', expiresIn: duracaoRefresh }
    )

    return {
        access_token: accessToken,
        refresh_token: refreshToken,
        token_type: 'Bearer',
        expires_in: expiracaoEmSegundos(duracaoAccess),
        refresh_expires_in: expiracaoEmSegundos(duracaoRefresh)
    }
}

// Emite um token de uso exclusivo para redefinição de senha, vinculado à solicitação
const emitirTokenRedefinicao = (usuarioId, recuperacaoId) => {
    const segredo = obterSegredo('JWT_RESET_SECRET')
    const duracao = validarDuracao(RESET_EXPIRES_IN, 'JWT_RESET_EXPIRES_IN')

    return {
        token: jwt.sign(
            {
                sub: String(usuarioId),
                tipo_token: 'password_reset',
                id_recuperacao: Number(recuperacaoId),
                jti: crypto.randomUUID()
            },
            segredo,
            { algorithm: 'HS256', expiresIn: duracao }
        ),
        expiresIn: expiracaoEmSegundos(duracao)
    }
}

// Verifica cada token utilizando somente o segredo correspondente à sua finalidade
const verificarTokenAcesso = (token) => jwt.verify(token, obterSegredo('JWT_ACCESS_SECRET'), { algorithms: ['HS256'] })
const verificarTokenRefresh = (token) => jwt.verify(token, obterSegredo('JWT_REFRESH_SECRET'), { algorithms: ['HS256'] })
const verificarTokenRedefinicao = (token) => jwt.verify(token, obterSegredo('JWT_RESET_SECRET'), { algorithms: ['HS256'] })


// --| Middleware de autenticação |--

// Valida o token de acesso e confirma no banco se a conta continua ativa
const autenticar = async (request, response, next) => {
    const cabecalho = request.headers.authorization
    if (typeof cabecalho !== 'string' || !/^Bearer\s+\S+$/i.test(cabecalho)) {
        return enviarResposta(response, 'TOKEN_ACESSO_AUSENTE')
    }

    const token = cabecalho.replace(/^Bearer\s+/i, '').trim()
    let payload

    try {
        payload = verificarTokenAcesso(token)
    } catch (error) {
        if (error && error.code === 'CONFIGURACAO_AUSENTE') return enviarResposta(response, 'CONFIGURACAO_AUSENTE')
        return enviarResposta(response, 'TOKEN_ACESSO_INVALIDO')
    }

    if (!payload || payload.tipo_token !== 'access' || !/^\d+$/.test(String(payload.sub || ''))) {
        return enviarResposta(response, 'TOKEN_ACESSO_FINALIDADE')
    }

    try {
        const usuario = await usuarioDAO.buscarPorId(Number(payload.sub))
        if (!usuario || Number(usuario.status_conta) !== 1) {
            return enviarResposta(response, 'CONTA_INATIVA')
        }

        request.usuarioAutenticado = {
            id: Number(usuario.id),
            nome: usuario.nome,
            email: usuario.email,
            tipo_perfil: usuario.tipo_perfil
        }

        return next()
    } catch (error) {
        return enviarErroInterno(response, error, 'validacao_token')
    }
}

// Confere se o perfil autenticado pode acessar a operação protegida
const exigirPerfil = (...perfisPermitidos) => (request, response, next) => {
    const perfilAtual = normalizarTexto(request.usuarioAutenticado && request.usuarioAutenticado.tipo_perfil)
    const autorizado = perfisPermitidos.some((perfil) => normalizarTexto(perfil) === perfilAtual)

    if (!autorizado) return enviarResposta(response, 'NAO_AUTORIZADO')
    return next()
}

// Exige JSON nos endpoints POST que recebem dados no corpo da requisição
const exigirJSON = (request, response, next) => {
    if (request.method === 'POST' && !request.is('application/json')) {
        return enviarResposta(response, 'JSON_NAO_SUPORTADO')
    }
    return next()
}


// --| Exportação das funções |--

module.exports = {
    emitirParDeTokens,
    emitirTokenRedefinicao,
    verificarTokenAcesso,
    verificarTokenRefresh,
    verificarTokenRedefinicao,
    expiracaoEmSegundos,
    obterSegredo,
    autenticar,
    exigirPerfil,
    exigirJSON
}
