/****************************************************************************
 * Objetivo     : declarar os endpoints de autenticacao e encaminha-los aos controllers
 * Desenvolvedor: Lucas Alexandre da Silva
 * Versao       : 3.0.0
 ****************************************************************************/

const express = require('express')
const { rateLimit } = require('express-rate-limit')

const cadastroAlunoController = require('../controller/cadastro/cadastroAlunoController')
const cadastroFuncionarioController = require('../controller/cadastro/cadastroFuncionarioController')
const cadastroSocialController = require('../controller/cadastro/cadastroSocialController')
const cadastroInstituicaoController = require('../controller/cadastro/cadastroInstituicaoController')
const loginController = require('../controller/login/loginController')
const loginSocialController = require('../controller/login/loginSocialController')
const meController = require('../controller/sessao/meController')
const tokenController = require('../controller/token/tokenController')
const solicitarRecuperacaoController = require('../controller/recuperacao_senha/solicitarRecuperacaoController')
const validarCodigoController = require('../controller/recuperacao_senha/validarCodigoController')
const redefinirSenhaController = require('../controller/recuperacao_senha/redefinirSenhaController')
const { autenticar, exigirPerfil, exigirJSON } = require('../controller/modulo/seguranca')
const autenticarServicoInstituicao = require('../middleware/autenticarServicoInstituicao')
const { enviarResposta } = require('../controller/modulo/configMessages')

const router = express.Router()

const criarLimitador = (limite, mensagem) => rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: limite,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (request, response) => enviarResposta(response, mensagem)
})

const limiteCadastro = criarLimitador(10, 'LIMITE_TENTATIVAS')
const limiteLogin = criarLimitador(10, 'LIMITE_TENTATIVAS')
const limiteRecuperacao = criarLimitador(4, 'LIMITE_RECUPERACAO')
const limiteValidacaoCodigo = criarLimitador(10, 'LIMITE_TENTATIVAS')
const limiteRedefinicao = criarLimitador(10, 'LIMITE_TENTATIVAS')
const limiteRefresh = criarLimitador(10, 'LIMITE_TENTATIVAS')
const limiteIntegracao = criarLimitador(20, 'LIMITE_TENTATIVAS')

// --| Cadastro institucional servidor-servidor |--
// A conta nasce pendente e so e ativada apos a API Instituicao confirmar o vinculo principal.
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

router.patch(
    '/integracao/instituicao/administradores/:idUsuario/ativar',
    limiteIntegracao,
    autenticarServicoInstituicao,
    async (request, response) => {
        const resultado = await cadastroInstituicaoController.ativarAdministradorInstitucionalController(request)
        return response.status(resultado.status_code).json(resultado)
    }
)

router.delete(
    '/integracao/instituicao/administradores/:idUsuario/pendente',
    limiteIntegracao,
    autenticarServicoInstituicao,
    async (request, response) => {
        const resultado = await cadastroInstituicaoController.cancelarAdministradorInstitucionalController(request)
        return response.status(resultado.status_code).json(resultado)
    }
)

// --| Cadastro de aluno |--
router.post('/cadastro/aluno', limiteCadastro, exigirJSON, async (request, response) => {
    const resultado = await cadastroAlunoController.cadastrarAluno(request)
    return response.status(resultado.status_code).json(resultado)
})

// O cadastro de funcionarios exige um administrador autenticado e vinculo institucional ativo.
router.post('/cadastro/adm/funcionario', limiteCadastro, exigirJSON, autenticar, exigirPerfil('Administrador'), async (request, response) => {
    const resultado = await cadastroFuncionarioController.cadastrarFuncionario(request)
    return response.status(resultado.status_code).json(resultado)
})

router.post('/cadastro/social', limiteCadastro, exigirJSON, async (request, response) => {
    const resultado = await cadastroSocialController.cadastrarSocial(request)
    return response.status(resultado.status_code).json(resultado)
})

// --| Login |--
router.post('/login', limiteLogin, exigirJSON, async (request, response) => {
    const resultado = await loginController.login(request)
    return response.status(resultado.status_code).json(resultado)
})

router.post('/login/social', limiteLogin, exigirJSON, async (request, response) => {
    const resultado = await loginSocialController.loginSocial(request)
    return response.status(resultado.status_code).json(resultado)
})

// --| Sessao |--
router.get('/me', autenticar, async (request, response) => {
    const resultado = await meController.obterDadosUsuario(request)
    return response.status(resultado.status_code).json(resultado)
})

// Rota correta. A rota antiga permanece como alias temporario para compatibilidade com clientes V2.
const renovarToken = async (request, response) => {
    const resultado = await tokenController.renovarToken(request)
    return response.status(resultado.status_code).json(resultado)
}
router.post('/refresh-token', limiteRefresh, exigirJSON, renovarToken)
router.post('/refrash-token', limiteRefresh, exigirJSON, renovarToken)

// --| Recuperacao e redefinicao de senha |--
router.post('/recuperar-senha', limiteRecuperacao, exigirJSON, async (request, response) => {
    const resultado = await solicitarRecuperacaoController.solicitarRecuperacao(request)
    return response.status(resultado.status_code).json(resultado)
})

router.post('/recuperar-senha/validar-codigo', limiteValidacaoCodigo, exigirJSON, async (request, response) => {
    const resultado = await validarCodigoController.validarCodigoRecuperacao(request)
    return response.status(resultado.status_code).json(resultado)
})

router.post('/recuperar-senha/redefinir', limiteRedefinicao, exigirJSON, async (request, response) => {
    const resultado = await redefinirSenhaController.redefinirSenha(request)
    return response.status(resultado.status_code).json(resultado)
})

module.exports = router
