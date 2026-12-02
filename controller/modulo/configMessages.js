/*****************************************************************************
 * Objective  : Arquivo responsável por centralizar metadados da API, mensagens padronizadas, status HTTP e construtores de resposta da API de Autenticação Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0.0
*****************************************************************************/

// ---| Metadados da API e Mensagens de Política Base |---
const API_DESCRIPTION = 'API de Autenticacao do projeto Bloom'
const API_VERSION     = '3.0.0'
const API_DEVELOPMENT = 'Equipe Bloom - SENAI'

const MENSAGEM_POLITICA_SENHA = 'A senha deve conter no minimo 8 caracteres, pelo menos uma letra, um numero, uma letra maiuscula e um simbolo especial, respeitando o limite de 72 bytes UTF-8.'

// ---| Catálogo de Respostas e Status HTTP Padronizados |---
const RESPOSTAS = {
    API_ATIVA                              : { status_code: 200, message: 'API de Autenticacao Bloom ativa.' },
    SUCESSO                                : { status_code: 200, message: 'Operacao concluida com sucesso.' },
    CADASTRO_REALIZADO                     : { status_code: 201, message: 'Cadastro realizado com sucesso.' },
    CADASTRO_FUNCIONARIO                   : { status_code: 201, message: 'Funcionario cadastrado e convite de primeiro acesso enviado.' },
    CADASTRO_INSTITUICAO_PENDENTE          : { status_code: 201, message: 'Administrador criado. A conta sera ativada apos a confirmacao do vinculo institucional.' },
    ADMINISTRADOR_INSTITUICAO_ATIVADO      : { status_code: 200, message: 'Conta do administrador institucional ativada com sucesso.' },
    ADMINISTRADOR_INSTITUICAO_CANCELADO    : { status_code: 200, message: 'Cadastro institucional pendente cancelado com sucesso.' },
    CODIGO_FUNCIONARIO_ENVIADO : { status_code: 200, message: 'Codigo enviado ao funcionario.' },
    CODIGO_FUNCIONARIO_EMAIL_FALHOU : { status_code: 503, message: 'Credencial anterior invalidada; nao foi possivel enviar o codigo. Gere outro codigo.' },
    CODIGO_FUNCIONARIO_SUBSTITUIDO : { status_code: 409, message: 'Codigo substituido por outra solicitacao.' },
    LOGIN_REALIZADO                        : { status_code: 200, message: 'Autenticacao realizada com sucesso.' },
    LOGIN_SOCIAL_REALIZADO                 : { status_code: 200, message: 'Autenticacao social realizada com sucesso.' },
    TOKENS_RENOVADOS                       : { status_code: 200, message: 'Tokens renovados com sucesso.' },
    RECUPERACAO_SOLICITADA                 : { status_code: 200, message: 'Se houver uma conta elegivel para recuperacao com esse e-mail, as instrucoes serao enviadas.' },
    CODIGO_VALIDADO                        : { status_code: 200, message: 'Codigo validado com sucesso. Utilize o token recebido para redefinir a senha.' },
    SENHA_ATUALIZADA                       : { status_code: 200, message: 'Senha redefinida com sucesso.' },
    EMAIL_DUPLICADO                        : { status_code: 409, message: 'Ja existe uma conta cadastrada com este e-mail.' },
    CONTA_SOCIAL_DUPLICADA                 : { status_code: 409, message: 'Esta conta social ja esta cadastrada.' },
    CADASTRO_ADM_DESABILITADO              : { status_code: 403, message: 'O cadastro publico de administradores esta desabilitado. Utilize a integracao institucional.' },
    NAO_AUTORIZADO                         : { status_code: 403, message: 'Voce nao possui autorizacao para realizar esta operacao.' },
    INTEGRACAO_NAO_AUTORIZADA              : { status_code: 403, message: 'A integracao informada nao possui autorizacao para realizar esta operacao.' },
    NAO_AUTENTICADO                        : { status_code: 401, message: 'Nao foi possivel autenticar a requisicao.' },
    TOKEN_ACESSO_AUSENTE                   : { status_code: 401, message: 'Informe um token de acesso valido no cabecalho Authorization.' },
    TOKEN_ACESSO_INVALIDO                  : { status_code: 401, message: 'Token de acesso invalido ou expirado.' },
    TOKEN_ACESSO_FINALIDADE                : { status_code: 401, message: 'O token informado nao pode ser utilizado para acessar este recurso.' },
    CONTA_INATIVA                          : { status_code: 401, message: 'A conta nao existe ou esta inativa.' },
    CREDENCIAIS_INVALIDAS                  : { status_code: 401, message: 'E-mail, senha ou credenciais sociais invalidos.' },
    TOKEN_REFRESH_INVALIDO                 : { status_code: 401, message: 'Token de renovacao invalido ou expirado.' },
    TOKEN_REFRESH_FINALIDADE               : { status_code: 401, message: 'O token informado nao pode renovar a sessao.' },
    TOKEN_REFRESH_CONTA_INATIVA            : { status_code: 401, message: 'Token de renovacao invalido ou associado a uma conta inativa.' },
    TOKEN_REDEFINICAO_INVALIDO             : { status_code: 401, message: 'Token de redefinicao invalido ou expirado.' },
    TOKEN_REDEFINICAO_FINALIDADE           : { status_code: 401, message: 'O token informado nao pode ser utilizado para redefinir a senha.' },
    TOKEN_REDEFINICAO_USADO                : { status_code: 401, message: 'Token de redefinicao invalido, expirado ou ja utilizado.' },
    CODIGO_RECUPERACAO_INVALIDO            : { status_code: 400, message: 'Codigo invalido, expirado ou ja utilizado.' },
    PROVIDER_INVALIDO                      : { status_code: 400, message: 'O campo provider deve ser Google ou Facebook.' },
    TOKEN_GOOGLE_OBRIGATORIO               : { status_code: 400, message: 'O campo id_token e obrigatorio para o Google.' },
    TOKEN_FACEBOOK_OBRIGATORIO             : { status_code: 400, message: 'O campo access_token e obrigatorio para o Facebook.' },
    TOKEN_REFRESH_OBRIGATORIO              : { status_code: 400, message: 'Informe o campo refresh_token.' },
    TOKEN_REDEFINICAO_OBRIGATORIO          : { status_code: 400, message: 'Informe token_redefinicao.' },
    EMAIL_INVALIDO                         : { status_code: 400, message: 'Informe um endereco de e-mail valido.' },
    SENHA_OBRIGATORIA                      : { status_code: 400, message: 'Informe a senha.' },
    SENHA_INVALIDA                         : { status_code: 400, message: MENSAGEM_POLITICA_SENHA },
    SENHAS_DIFERENTES                      : { status_code: 400, message: 'A senha e a confirmacao de senha devem ser iguais.' },
    CODIGO_FORMATO_INVALIDO                : { status_code: 400, message: 'O codigo deve conter exatamente quatro digitos.' },
    DADOS_INVALIDOS                        : { status_code: 400, message: 'Os dados enviados sao invalidos.' },
    IDENTIDADE_SOCIAL_INVALIDA             : { status_code: 401, message: 'Nao foi possivel validar a identidade junto ao provedor social.' },
    CONVITE_NAO_ENVIADO                    : { status_code: 503, message: 'Nao foi possivel enviar o convite neste momento. Nenhum cadastro parcial foi mantido.' },
    CONFIGURACAO_AUSENTE                   : { status_code: 503, message: 'A API nao esta configurada para concluir esta operacao.' },
    SERVICO_INDISPONIVEL                   : { status_code: 503, message: 'Um servico externo necessario esta indisponivel.' },
    REDEFINICAO_CONFIGURACAO_AUSENTE       : { status_code: 503, message: 'A redefinicao de senha nao esta configurada corretamente.' },
    RENOVACAO_CONFIGURACAO_AUSENTE         : { status_code: 503, message: 'A renovacao de sessao nao esta configurada corretamente.' },
    ATIVACAO_INSTITUICAO_NAO_PERMITIDA     : { status_code: 409, message: 'A conta ainda nao possui um vinculo institucional principal ativo e nao pode ser ativada.' },
    CANCELAMENTO_INTEGRACAO_NAO_PERMITIDO  : { status_code: 409, message: 'O cadastro nao pode ser cancelado porque ja possui vinculo institucional ou nao esta pendente.' },
    NAO_ENCONTRADO                         : { status_code: 404, message: 'O recurso solicitado nao foi encontrado.' },
    ROTA_NAO_ENCONTRADA                    : { status_code: 404, message: 'A rota solicitada nao foi encontrada.' },
    JSON_NAO_SUPORTADO                     : { status_code: 415, message: 'Formato de dados nao suportado. Envie a requisicao utilizando JSON.' },
    JSON_INVALIDO                          : { status_code: 400, message: 'O corpo da requisicao contem JSON invalido.' },
    CORPO_MUITO_GRANDE                     : { status_code: 413, message: 'O corpo da requisicao excede o limite permitido.' },
    LIMITE_TENTATIVAS                      : { status_code: 429, message: 'Limite de tentativas excedido. Aguarde antes de tentar novamente.' },
    LIMITE_RECUPERACAO                     : { status_code: 429, message: 'Limite de solicitacoes de recuperacao excedido. Aguarde 15 minutos.' },
    ERRO_INTERNO                           : { status_code: 500, message: 'Nao foi possivel concluir a operacao devido a um erro interno.' }
}

// ---| Mensagens Específicas de Validação por Campo |---
const MENSAGENS_VALIDACAO = {
    nome                 : 'Informe um nome com ate 150 caracteres.',
    email                : 'Informe um endereco de e-mail valido, com ate 254 caracteres.',
    senha                : MENSAGEM_POLITICA_SENHA,
    nova_senha           : MENSAGEM_POLITICA_SENHA,
    confirmar_senha      : 'A senha e a confirmacao de senha devem ser iguais.',
    confirmar_nova_senha : 'A nova senha e a confirmacao devem ser iguais.',
    codigo               : 'O codigo deve conter exatamente quatro digitos.',
    provider             : 'O campo provider deve ser Google ou Facebook.',
    id_token             : 'O campo id_token e obrigatorio para o Google.',
    access_token         : 'O campo access_token e obrigatorio para o Facebook.',
    id_cargo             : 'Informe um ID de cargo inteiro, positivo e previamente cadastrado em tbl_cargo.',
    refresh_token        : 'Informe o campo refresh_token.',
    token_redefinicao    : 'Informe token_redefinicao.',
    id_usuario           : 'Informe um ID de usuario inteiro e positivo.'
}

// ---| Aliases de Compatibilidade de Mensagens |---
const MESSAGES = {
    CADASTRO_REALIZADO : RESPOSTAS.CADASTRO_REALIZADO.message,
    CONFLITO_EMAIL     : RESPOSTAS.EMAIL_DUPLICADO.message,
    SUCESSO            : RESPOSTAS.SUCESSO.message
}

// ---| Funções Construtoras e Emissoras de Resposta HTTP |---

// Função responsável por montar o objeto padronizado de resposta da API
const criarResposta = (chave, dados = {}, field = undefined) => {
    const configuracao  = RESPOSTAS[chave] || RESPOSTAS.ERRO_INTERNO
    const mensagemCampo = field && MENSAGENS_VALIDACAO[field]
        && (chave === 'DADOS_INVALIDOS' || chave === 'SENHA_INVALIDA' || chave === 'SENHAS_DIFERENTES')
        ? MENSAGENS_VALIDACAO[field]
        : configuracao.message

    const corpoResposta = {
        api_description      : API_DESCRIPTION,
        development          : API_DEVELOPMENT,
        version              : API_VERSION,
        status               : configuracao.status_code >= 200 && configuracao.status_code < 400,
        status_code          : configuracao.status_code,
        data_hora_requisicao : new Date().toISOString(),
        message              : mensagemCampo,
        response             : dados === undefined || dados === null ? {} : dados
    }

    if (field) corpoResposta.field = field

    return corpoResposta
}

// Função responsável por construir e enviar a resposta HTTP padronizada ao cliente
const enviarResposta = (response, chave, dados = {}, field = undefined) => {
    const resultado = criarResposta(chave, dados, field)

    return response.status(resultado.status_code).json(resultado)
}

// Função responsável por registrar erro interno de forma segura (sem vazar dados sensíveis) e montar resposta de falha
const criarErroInterno = (error, contexto = 'operacao') => {
    // Nunca registrar corpo da requisição, senha, token, hash ou chave de integração
    console.error(`[Bloom][${contexto}]`, error && error.code ? error.code : 'ERRO_NAO_CLASSIFICADO')

    if (error && error.code === 'CONFIGURACAO_AUSENTE') return criarResposta('CONFIGURACAO_AUSENTE')
    if (error && error.code === 'SERVICO_EXTERNO_INDISPONIVEL') return criarResposta('SERVICO_INDISPONIVEL')

    return criarResposta('ERRO_INTERNO')
}

// Função responsável por construir e enviar a resposta HTTP de erro interno ao cliente
const enviarErroInterno = (response, error, contexto = 'operacao') => {
    const resultado = criarErroInterno(error, contexto)

    return response.status(resultado.status_code).json(resultado)
}

// Função responsável por construir a resposta padronizada de erro de validação de campo
const criarErroValidacao = (erro) => criarResposta('DADOS_INVALIDOS', {}, erro && erro.field)

// Função responsável por enviar a resposta HTTP de erro de validação ao cliente
const enviarErroValidacao = (response, erro) => {
    const resultado = criarErroValidacao(erro)

    return response.status(resultado.status_code).json(resultado)
}

// ---| Export das Constantes e Funções |---
module.exports = {
    API_DESCRIPTION,
    API_VERSION,
    API_DEVELOPMENT,
    RESPOSTAS,
    MESSAGES,
    criarResposta,
    enviarResposta,
    criarErroInterno,
    criarErroValidacao,
    enviarErroInterno,
    enviarErroValidacao
}