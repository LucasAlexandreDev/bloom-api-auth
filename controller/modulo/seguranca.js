/*****************************************************************************
 * Objective  : Arquivo responsável por centralizar a emissão, validação de tokens JWT e os middlewares de autenticação, autorização e formato de requisição no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// ---| Import das Bibliotecas |---
const jwt    = require('jsonwebtoken')
const crypto = require('crypto')

// ---| Import dos Arquivos, DAOs e Módulos |---
const usuarioDAO                                 = require('../../model/DAO/usuario/usuario')
const { criarErroConfiguracao, normalizarTexto } = require('./validacao')
const { enviarResposta, enviarErroInterno }      = require('./configMessages')

// ---| Variáveis de Configuração de Tempo de Expiração JWT |---
const ACCESS_EXPIRES_IN  = process.env.JWT_ACCESS_EXPIRES_IN  || '15m'
const REFRESH_EXPIRES_IN = process.env.JWT_REFRESH_EXPIRES_IN || '7d'
const RESET_EXPIRES_IN   = process.env.JWT_RESET_EXPIRES_IN   || '10m'

// ---| Funções Auxiliares de Segredos e Duração JWT |---

// Função responsável por recuperar o segredo JWT do ambiente e validar o tamanho mínimo de segurança
const obterSegredo = (nome) => {
    const segredo = process.env[nome]

    if (!segredo || segredo.length < 32) {
        throw criarErroConfiguracao(`A variável ${nome} deve possuir pelo menos 32 caracteres`)
    }

    return segredo
}

// Função responsável por garantir que os segredos de acesso, renovação e redefinição sejam distintos entre si
const verificarSegredosDiferentes = () => {
    const segredoAcesso  = obterSegredo('JWT_ACCESS_SECRET')
    const segredoRefresh = obterSegredo('JWT_REFRESH_SECRET')
    const segredoReset   = obterSegredo('JWT_RESET_SECRET')

    if (segredoAcesso === segredoRefresh || segredoAcesso === segredoReset || segredoRefresh === segredoReset) {
        throw criarErroConfiguracao('Os segredos JWT precisam ser diferentes entre si')
    }
}

// Função responsável por converter o tempo de validade configurado (s, m, h, d) para segundos
const expiracaoEmSegundos = (valor) => {
    if (typeof valor === 'number') return valor
    if (/^\d+$/.test(String(valor))) return Number(valor)

    const correspondencia = String(valor).trim().match(/^(\d+)(s|m|h|d)$/i)
    if (!correspondencia) return 0

    const quantidade      = Number(correspondencia[1])
    const unidade         = correspondencia[2].toLowerCase()
    const multiplicadores = {
        s : 1,
        m : 60,
        h : 3600,
        d : 86400
    }

    return quantidade * multiplicadores[unidade]
}

// Função responsável por validar o formato da duração antes de repassá-la à biblioteca JWT
const validarDuracao = (valor, nomeVariavel) => {
    const segundos = expiracaoEmSegundos(valor)

    if (!Number.isFinite(segundos) || segundos <= 0) {
        throw criarErroConfiguracao(`A variável ${nomeVariavel} deve definir uma duração positiva em segundos ou usar s, m, h ou d`)
    }

    return /^\d+$/.test(String(valor)) ? Number(valor) : valor
}

// ---| Funções de Emissão e Verificação de Tokens JWT |---

// Função responsável por emitir o par de tokens (access e refresh) com segredos e finalidades independentes
const versaoFuncionario = (id, hash) => crypto.createHmac('sha256', obterSegredo('JWT_ACCESS_SECRET')).update(`funcionario:${id}:${hash}`).digest('hex');
const validarVersaoFuncionario = async (usuario, payload, credencialConsultada) => {
    if (normalizarTexto(usuario.tipo_perfil) !== 'funcionario') return true;
    const credencial = credencialConsultada || await require('../../model/DAO/credencial/credencial').buscarParaLogin(usuario.email,'Padrao');
    return Boolean(credencial?.senha_hash && Number(credencial.status_conta) === 1 && payload.versao_credencial === versaoFuncionario(usuario.id,credencial.senha_hash));
};
const emitirParDeTokens = (usuarioId, perfil, senhaHash) => {
    verificarSegredosDiferentes()

    const duracaoAccess  = validarDuracao(ACCESS_EXPIRES_IN,  'JWT_ACCESS_EXPIRES_IN')
    const duracaoRefresh = validarDuracao(REFRESH_EXPIRES_IN, 'JWT_REFRESH_EXPIRES_IN')
    const id             = String(usuarioId)
    const vinculo = normalizarTexto(perfil) === "funcionario" ? {versao_credencial:versaoFuncionario(id,senhaHash)} : {};

    const accessToken = jwt.sign(
        {
            sub        : id,
            ...vinculo,
            tipo_token : 'access',
            jti        : crypto.randomUUID()
        },
        obterSegredo('JWT_ACCESS_SECRET'),
        {
            algorithm : 'HS256',
            expiresIn : duracaoAccess
        }
    )

    const refreshToken = jwt.sign(
        {
            sub        : id,
            ...vinculo,
            tipo_token : 'refresh',
            jti        : crypto.randomUUID()
        },
        obterSegredo('JWT_REFRESH_SECRET'),
        {
            algorithm : 'HS256',
            expiresIn : duracaoRefresh
        }
    )

    return {
        access_token       : accessToken,
        refresh_token      : refreshToken,
        token_type         : 'Bearer',
        expires_in         : expiracaoEmSegundos(duracaoAccess),
        refresh_expires_in : expiracaoEmSegundos(duracaoRefresh)
    }
}

// Função responsável por emitir um token exclusivo para redefinição de senha vinculado à solicitação
const emitirTokenRedefinicao = (usuarioId, recuperacaoId) => {
    const segredo = obterSegredo('JWT_RESET_SECRET')
    const duracao = validarDuracao(RESET_EXPIRES_IN, 'JWT_RESET_EXPIRES_IN')

    return {
        token: jwt.sign(
            {
                sub            : String(usuarioId),
                tipo_token     : 'password_reset',
                id_recuperacao : Number(recuperacaoId),
                jti            : crypto.randomUUID()
            },
            segredo,
            {
                algorithm : 'HS256',
                expiresIn : duracao
            }
        ),
        expiresIn: expiracaoEmSegundos(duracao)
    }
}

// Funções responsáveis por verificar cada token utilizando exclusivamente o segredo da sua finalidade
const verificarTokenAcesso      = (token) => jwt.verify(token, obterSegredo('JWT_ACCESS_SECRET'),  { algorithms: ['HS256'] })
const verificarTokenRefresh     = (token) => jwt.verify(token, obterSegredo('JWT_REFRESH_SECRET'), { algorithms: ['HS256'] })
const verificarTokenRedefinicao = (token) => jwt.verify(token, obterSegredo('JWT_RESET_SECRET'),   { algorithms: ['HS256'] })

// ---| Middlewares de Autenticação, Autorização e Formato |---

// Middleware responsável por validar o token Bearer de acesso e confirmar se a conta permanece ativa no banco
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

        if (!usuario || Number(usuario.status_conta) !== 1 || !await validarVersaoFuncionario(usuario,payload)) {
            return enviarResposta(response, 'CONTA_INATIVA')
        }

        request.usuarioAutenticado = {
            id          : Number(usuario.id),
            nome        : usuario.nome,
            email       : usuario.email,
            tipo_perfil : usuario.tipo_perfil
        }

        return next()
    } catch (error) {
        return enviarErroInterno(response, error, 'validacao_token')
    }
}

// Middleware responsável por verificar se o perfil autenticado possui permissão para acessar o recurso
const exigirPerfil = (...perfisPermitidos) => (request, response, next) => {
    const perfilAtual = normalizarTexto(request.usuarioAutenticado && request.usuarioAutenticado.tipo_perfil)
    const autorizado  = perfisPermitidos.some((perfil) => normalizarTexto(perfil) === perfilAtual)

    if (!autorizado) return enviarResposta(response, 'NAO_AUTORIZADO')

    return next()
}

// Middleware responsável por exigir o Content-Type application/json em requisições POST
const exigirJSON = (request, response, next) => {
    if (request.method === 'POST' && !request.is('application/json')) {
        return enviarResposta(response, 'JSON_NAO_SUPORTADO')
    }

    return next()
}

// ---| Export das Funções e Middlewares |---
module.exports = {
    emitirParDeTokens,
    validarVersaoFuncionario,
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