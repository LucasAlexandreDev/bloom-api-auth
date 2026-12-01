/*****************************************************************************
 * Objective  : Arquivo responsável por configurar middlewares, segurança, documentação OpenAPI/Swagger, rotas e inicializar a API de Autenticação Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0.0
*****************************************************************************/

// ---| Import das Bibliotecas |---
require('dotenv').config()
const express   = require('express')
const cors      = require('cors')
const helmet    = require('helmet')
const swaggerUi = require('swagger-ui-express')
const yaml      = require('yaml')
const fs        = require('fs')
const path      = require('path')

// ---| Import dos Arquivos, Rotas e Módulos Auxiliares |---
const autenticacaoRouter                   = require('./routes/autenticacao.router')
const { enviarResposta, enviarErroInterno } = require('./controller/modulo/configMessages')

// ---| Instância e Configuração Inicial do Servidor |---
const app   = express()
const porta = Number(process.env.PORT || 8080)

// ---| Configuração de CORS e Cabeçalhos de Segurança (Helmet) |---

// Lista de origens permitidas carregada a partir da variável de ambiente CORS_ORIGINS
const origensConfiguradas = String(process.env.CORS_ORIGINS || '*')
    .split(',')
    .map((origem) => origem.trim())
    .filter(Boolean)

const corsOptions = {
    origin         : origensConfiguradas.includes('*') ? '*' : origensConfiguradas,
    methods        : ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders : ['Content-Type', 'Authorization', 'X-Bloom-Service-Key'],
    credentials    : false,
    maxAge         : 600
}

app.disable('x-powered-by')

app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc              : ["'self'"],
            scriptSrc               : ["'self'", "'unsafe-inline'"],
            styleSrc                : ["'self'", "'unsafe-inline'"],
            imgSrc                  : ["'self'", 'data:', 'https://validator.swagger.io'],
            connectSrc              : ["'self'"],
            fontSrc                 : ["'self'", 'data:'],
            objectSrc               : ["'none'"],
            frameAncestors          : ["'self'"],
            upgradeInsecureRequests : null
        }
    }
}))

app.use(cors(corsOptions))

// ---| Middleware de Log HTTP (Ambiente de Desenvolvimento) |---

// Registra método, rota, status HTTP e tempo de resposta das requisições fora de produção
if (process.env.NODE_ENV !== 'production') {
    app.use((request, response, next) => {
        const inicio = Date.now()

        response.on('finish', () => {
            const registro = {
                metodo    : request.method,
                rota      : request.path,
                status    : response.statusCode,
                duracaoMs : Date.now() - inicio
            }

            if (response.statusCode >= 500) {
                console.error('[Bloom][API-Autenticacao][HTTP]', registro)
            } else if (response.statusCode >= 400) {
                console.warn('[Bloom][API-Autenticacao][HTTP]', registro)
            } else {
                console.log('[Bloom][API-Autenticacao][HTTP]', registro)
            }
        })

        next()
    })
}

// ---| Parser do Corpo das Requisições (JSON) |---
app.use(express.json({
    limit  : '16kb',
    strict : true
}))

// ---| Endpoints de Status e Documentação (OpenAPI / Swagger) |---

// Endpoint raiz responsável por confirmar que a API está ativa e indicar o caminho da documentação
app.get('/', (request, response) => enviarResposta(response, 'API_ATIVA', {
    nome         : 'API de Autenticação Bloom',
    status       : 'online',
    documentacao : '/docs'
}, undefined))

// Endpoint responsável por servir o arquivo bruto da especificação OpenAPI em formato YAML
app.get('/docs/openapi.yaml', (request, response) => {
    response.type('text/yaml').send(fs.readFileSync(path.join(__dirname, 'docs', 'openapi.yaml'), 'utf8'))
})

const conteudoOpenAPI = yaml.parse(fs.readFileSync(path.join(__dirname, 'docs', 'openapi.yaml'), 'utf8'))

app.use('/docs', swaggerUi.serve, swaggerUi.setup(conteudoOpenAPI, {
    explorer        : true,
    customSiteTitle : 'Bloom | API de Autenticação',
    swaggerOptions  : {
        persistAuthorization: false
    }
}))

// ---| Registro das Rotas da Aplicação |---
app.use('/v1/bloom/autenticacao', autenticacaoRouter)

// ---| Tratamento de Rotas Inexistentes e Erros Globais |---

// Middleware responsável por responder requisições para endpoints não mapeados
app.use((request, response) => enviarResposta(response, 'ROTA_NAO_ENCONTRADA', {}, undefined))

// Middleware global responsável por tratar erros de sintaxe/tamanho do JSON e falhas internas não capturadas
app.use((error, request, response, next) => {
    if (response.headersSent) return next(error)

    if (error && error.type === 'entity.parse.failed') {
        return enviarResposta(response, 'JSON_INVALIDO', {}, undefined)
    }

    if (error && error.type === 'entity.too.large') {
        return enviarResposta(response, 'CORPO_MUITO_GRANDE', {}, undefined)
    }

    return enviarErroInterno(response, error, 'middleware_global')
})

// ---| Inicialização e Encerramento Gracioso do Servidor |---
let servidor = null

if (require.main === module) {
    servidor = app.listen(porta, () => {
        console.log(`[Bloom] API de Autenticação aguardando requisições na porta ${porta}.`)
    })

    // Função responsável por encerrar o servidor HTTP e destruir o pool de conexões do banco ao receber sinais de término
    const encerrarServidor = async () => {
        if (servidor) servidor.close()

        try {
            const conexao = require('./model/database_config/knexConfig')
            await conexao.destroy()
        } catch (error) {
            // A conexão pode ainda não ter sido aberta; a finalização prossegue normalmente
        }

        process.exit(0)
    }

    process.on('SIGINT',  encerrarServidor)
    process.on('SIGTERM', encerrarServidor)
}

// ---| Export da Aplicação |---
module.exports = app