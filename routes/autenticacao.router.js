/*****************************************************************************
 * Objective  : Arquivo responsável por declarar os endpoints de autenticação, cadastro, sessão e recuperação de senha e encaminhá-los aos respectivos controllers no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0.0
*****************************************************************************/

// ---| Import das Bibliotecas |---
const express       = require('express')
const { rateLimit } = require('express-rate-limit')

// ---| Import dos Controllers |---
const cadastroAlunoController        = require('../controller/cadastro/cadastroAlunoController')
const cadastroFuncionarioController  = require('../controller/cadastro/cadastroFuncionarioController')
const cadastroSocialController       = require('../controller/cadastro/cadastroSocialController')
const cadastroInstituicaoController  = require('../controller/cadastro/cadastroInstituicaoController')
const loginController                = require('../controller/login/loginController')
const loginSocialController          = require('../controller/login/loginSocialController')
const meController                   = require('../controller/sessao/meController')
const tokenController                = require('../controller/token/tokenController')
const solicitarRecuperacaoController = require('../controller/recuperacao_senha/solicitarRecuperacaoController')
const validarCodigoController        = require('../controller/recuperacao_senha/validarCodigoController')
const redefinirSenhaController       = require('../controller/recuperacao_senha/redefinirSenhaController')

// ---| Import dos Middlewares e Módulos Auxiliares |---
const { autenticar, exigirPerfil, exigirJSON } = require('../controller/modulo/seguranca')
const autenticarServicoInstituicao             = require('../middleware/autenticarServicoInstituicao')
const { enviarResposta }                       = require('../controller/modulo/configMessages')

// ---| Instância do Router |---
const router = express.Router()

// ---| Configuração dos Limitadores de Requisições (Rate Limit) |---

// Função auxiliar responsável por instanciar limitadores de requisições por janela de tempo
const criarLimitador = (limite, mensagem) => rateLimit({
    windowMs        : 15 * 60 * 1000,
    limit           : limite,
    standardHeaders : 'draft-7',
    legacyHeaders   : false,
    handler         : (request, response) => enviarResposta(response, mensagem)
})

const limiteCadastro        = criarLimitador(10, 'LIMITE_TENTATIVAS')
const limiteLogin           = criarLimitador(10, 'LIMITE_TENTATIVAS')
const limiteRecuperacao     = criarLimitador(4,  'LIMITE_RECUPERACAO')
const limiteValidacaoCodigo = criarLimitador(10, 'LIMITE_TENTATIVAS')
const limiteRedefinicao     = criarLimitador(10, 'LIMITE_TENTATIVAS')
const limiteRefresh         = criarLimitador(10, 'LIMITE_TENTATIVAS')
const limiteIntegracao      = criarLimitador(20, 'LIMITE_TENTATIVAS')

// ---| Endpoints de Integração Institucional (Servidor-Servidor) |---

// Rota responsável por criar uma conta pendente de administrador institucional mediante autenticação entre serviços
router.post(
    '/integracao/instituicao/administradores',
    limiteIntegracao,
    exigirJSON,
    autenticarServicoInstituicao,
    async (request, response) => {
        const resultado = await cadastroInstituicaoController.cadastrarAdministradorInstitucional(request)
        return response.status(resultado.status_code).json(resultado)
    }
)

// Rota responsável por ativar o administrador institucional pendente após confirmação do vínculo principal
router.patch(
    '/integracao/instituicao/administradores/:idUsuario/ativar',
    limiteIntegracao,
    autenticarServicoInstituicao,
    async (request, response) => {
        const resultado = await cadastroInstituicaoController.ativarAdministradorInstitucionalController(request)
        return response.status(resultado.status_code).json(resultado)
    }
)

// Rota responsável por cancelar e remover a conta pendente de administrador institucional em caso de rollback
router.delete(
    '/integracao/instituicao/administradores/:idUsuario/pendente',
    limiteIntegracao,
    autenticarServicoInstituicao,
    async (request, response) => {
        const resultado = await cadastroInstituicaoController.cancelarAdministradorInstitucionalController(request)
        return response.status(resultado.status_code).json(resultado)
    }
)

router.post('/cadastro/adm/funcionario/:idFuncionario/codigo', limiteCadastro, exigirJSON, autenticar, exigirPerfil('Administrador'), async (request,response) => {
    const resultado = await require('../controller/recuperacao_senha/acessoFuncionarioController').gerarNovoCodigo(request);
    return response.status(resultado.status_code).json(resultado);
});

// ---| Endpoints de Cadastro |---

// Rota responsável por realizar o cadastro convencional de um novo aluno
router.post('/cadastro/aluno', limiteCadastro, exigirJSON, async (request, response) => {
    const resultado = await cadastroAlunoController.cadastrarAluno(request)
    return response.status(resultado.status_code).json(resultado)
})

// Rota responsável por realizar o cadastro de funcionários por um administrador autenticado com vínculo ativo
router.post('/cadastro/adm/funcionario', limiteCadastro, exigirJSON, autenticar, exigirPerfil('Administrador'), async (request, response) => {
    const resultado = await cadastroFuncionarioController.cadastrarFuncionario(request)
    return response.status(resultado.status_code).json(resultado)
})

// Rota responsável por realizar o cadastro de usuário via autenticação social (Google/OAuth)
router.post('/cadastro/social', limiteCadastro, exigirJSON, async (request, response) => {
    const resultado = await cadastroSocialController.cadastrarSocial(request)
    return response.status(resultado.status_code).json(resultado)
})

// ---| Endpoints de Login |---

// Rota responsável por autenticar usuários via e-mail e senha convencional
router.post('/login', limiteLogin, exigirJSON, async (request, response) => {
    const resultado = await loginController.login(request)
    return response.status(resultado.status_code).json(resultado)
})

// Rota responsável por autenticar usuários via provedor social (Google/OAuth)
router.post('/login/social', limiteLogin, exigirJSON, async (request, response) => {
    const resultado = await loginSocialController.loginSocial(request)
    return response.status(resultado.status_code).json(resultado)
})

// ---| Endpoints de Sessão e Renovação de Token |---

// Rota responsável por retornar os dados completos da sessão do usuário autenticado
router.get('/me', autenticar, async (request, response) => {
    const resultado = await meController.obterDadosUsuario(request)
    return response.status(resultado.status_code).json(resultado)
})

// Handler compartilhado responsável por validar o refresh token e emitir um novo par de tokens
const renovarToken = async (request, response) => {
    const resultado = await tokenController.renovarToken(request)
    return response.status(resultado.status_code).json(resultado)
}

// Rota oficial de renovação de token e alias legado (/refrash-token) mantido para compatibilidade com clientes V2
router.post('/refresh-token', limiteRefresh, exigirJSON, renovarToken)
router.post('/refrash-token', limiteRefresh, exigirJSON, renovarToken)

// ---| Endpoints de Recuperação e Redefinição de Senha |---

// Rota responsável por gerar e enviar o código de recuperação de senha para o e-mail informado
router.post('/recuperar-senha', limiteRecuperacao, exigirJSON, async (request, response) => {
    const resultado = await solicitarRecuperacaoController.solicitarRecuperacao(request)
    return response.status(resultado.status_code).json(resultado)
})

// Rota responsável por validar o código de recuperação e emitir o token temporário de redefinição
router.post('/recuperar-senha/validar-codigo', limiteValidacaoCodigo, exigirJSON, async (request, response) => {
    const resultado = await validarCodigoController.validarCodigoRecuperacao(request)
    return response.status(resultado.status_code).json(resultado)
})

// Rota responsável por redefinir a senha do usuário utilizando o token de redefinição validado
router.post('/recuperar-senha/redefinir', limiteRedefinicao, exigirJSON, async (request, response) => {
    const resultado = await redefinirSenhaController.redefinirSenha(request)
    return response.status(resultado.status_code).json(resultado)
})

// ---| Export do Router |---
module.exports = router