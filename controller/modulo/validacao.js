/*****************************************************************************
 * Objective  : Arquivo responsável por centralizar a normalização e as validações comuns de entrada da API Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 3.0.0
*****************************************************************************/

// ---| Funções de Normalização de Dados |---

// Função responsável por remover espaços e converter o e-mail para letras minúsculas
const normalizarEmail = (email) => String(email || '').trim().toLowerCase()

// Função responsável por remover acentos, espaços extras e converter o texto para letras minúsculas
const normalizarTexto = (texto) => String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()

// ---| Funções de Validação de Campos Individuais |---

// Função responsável por validar o formato e o tamanho máximo (254 caracteres) de um endereço de e-mail
const validarEmail = (email) => {
    const emailNormalizado = normalizarEmail(email)

    if (!emailNormalizado || emailNormalizado.length > 254) return false

    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNormalizado)
}

// Função responsável por validar se o nome é uma string não vazia com no máximo 150 caracteres
const validarNome = (nome) => {
    if (typeof nome !== 'string') return false

    const nomeNormalizado = nome.trim()

    return nomeNormalizado.length > 0 && nomeNormalizado.length <= 150
}

// Função responsável por validar a política de senha do Bloom (mínimo 8 caracteres, letra, número, maiúscula, símbolo e limite de 72 bytes UTF-8 do bcrypt)
const validarSenha = (senha) => {
    if (typeof senha !== 'string') return false

    // Conta caracteres Unicode, evitando que caracteres acentuados sejam contados como dois
    if (Array.from(senha).length < 8) return false

    // O bcrypt considera no máximo 72 bytes UTF-8
    if (Buffer.byteLength(senha, 'utf8') > 72) return false

    // Pelo menos uma letra de qualquer alfabeto
    if (!/\p{L}/u.test(senha)) return false

    // Pelo menos um número
    if (!/\p{N}/u.test(senha)) return false

    // Pelo menos uma letra maiúscula
    if (!/\p{Lu}/u.test(senha)) return false

    // Pelo menos um símbolo ou sinal de pontuação
    if (!/[\p{P}\p{S}]/u.test(senha)) return false

    return true
}

// Função responsável por verificar se o código de verificação possui exatamente 4 dígitos numéricos
const validarCodigo = (codigo) => typeof codigo === 'string' && /^\d{4}$/.test(codigo)

// Função responsável por normalizar e validar se o provedor social informado é Google ou Facebook
const validarProvider = (provider) => {
    const valor = normalizarTexto(provider)

    if (valor === 'google')   return 'Google'
    if (valor === 'facebook') return 'Facebook'

    return null
}

// ---| Funções de Validação Composta de Cadastros |---

// Função responsável por validar os dados obrigatórios de cadastro padrão (nome, e-mail e senha)
const validarDadosCadastro = ({ nome, email, senha }) => {
    if (!validarNome(nome)) {
        return {
            field   : 'nome',
            message : 'Informe um nome com ate 150 caracteres.'
        }
    }

    if (!validarEmail(email)) {
        return {
            field   : 'email',
            message : 'Informe um endereco de e-mail valido, com ate 254 caracteres.'
        }
    }

    if (!validarSenha(senha)) {
        return {
            field   : 'senha',
            message : 'A senha deve conter no minimo 8 caracteres, uma letra, um numero, uma letra maiuscula e um simbolo especial, respeitando o limite de 72 bytes UTF-8.'
        }
    }

    return null
}

// Função responsável por validar os dados de cadastro de funcionário (nome, e-mail e ID do cargo)
const validarDadosFuncionario = ({ nome, email, id_cargo }) => {
    if (!validarNome(nome)) {
        return {
            field   : 'nome',
            message : 'Informe um nome com ate 150 caracteres.'
        }
    }

    if (!validarEmail(email)) {
        return {
            field   : 'email',
            message : 'Informe um endereco de e-mail valido.'
        }
    }

    const idCargo = typeof id_cargo === 'string' && id_cargo.trim() !== ''
        ? Number(id_cargo)
        : id_cargo

    if (!Number.isSafeInteger(idCargo) || idCargo <= 0) {
        return {
            field   : 'id_cargo',
            message : 'Informe um ID de cargo inteiro e positivo.'
        }
    }

    return null
}

// ---| Funções Auxiliares de Data e Erro de Configuração |---

// Função responsável por retornar a data atual formatada em YYYY-MM-DD para registro de cadastro
const dataCadastro = () => new Date().toISOString().slice(0, 10)

// Função responsável por construir um erro padronizado de ausência de variável de configuração obrigatória
const criarErroConfiguracao = (mensagem) => {
    const erro = new Error(mensagem || 'Configuracao obrigatoria ausente.')
    erro.code  = 'CONFIGURACAO_AUSENTE'

    return erro
}

// ---| Export das Funções |---
module.exports = {
    normalizarEmail,
    normalizarTexto,
    validarEmail,
    validarNome,
    validarSenha,
    validarDadosCadastro,
    validarDadosFuncionario,
    validarCodigo,
    validarProvider,
    dataCadastro,
    criarErroConfiguracao
}