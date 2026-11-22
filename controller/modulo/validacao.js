/****************************************************************************
 * Objetivo     : centralizar as validacoes comuns de entrada da API Bloom
 * Desenvolvedor: Lucas Alexandre da Silva
 * Versao       : 3.0.0
 ****************************************************************************/

const normalizarEmail = (email) => String(email || '').trim().toLowerCase()

const normalizarTexto = (texto) => String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()

const validarEmail = (email) => {
    const emailNormalizado = normalizarEmail(email)
    if (!emailNormalizado || emailNormalizado.length > 254) return false
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailNormalizado)
}

const validarNome = (nome) => {
    if (typeof nome !== 'string') return false
    const nomeNormalizado = nome.trim()
    return nomeNormalizado.length > 0 && nomeNormalizado.length <= 150
}

// A senha precisa cumprir a politica do Bloom e o limite de 72 bytes do bcrypt.
const validarSenha = (senha) => {
    if (typeof senha !== 'string') return false

    // Conta caracteres Unicode, evitando que caracteres acentuados sejam contados como dois.
    if (Array.from(senha).length < 8) return false

    // O bcrypt considera no maximo 72 bytes UTF-8.
    if (Buffer.byteLength(senha, 'utf8') > 72) return false

    // Pelo menos uma letra de qualquer alfabeto.
    if (!/\p{L}/u.test(senha)) return false

    // Pelo menos um numero.
    if (!/\p{N}/u.test(senha)) return false

    // Pelo menos uma letra maiuscula.
    if (!/\p{Lu}/u.test(senha)) return false

    // Pelo menos um simbolo ou sinal de pontuacao.
    if (!/[\p{P}\p{S}]/u.test(senha)) return false

    return true
}

const validarDadosCadastro = ({ nome, email, senha }) => {
    if (!validarNome(nome)) {
        return { field: 'nome', message: 'Informe um nome com ate 150 caracteres.' }
    }

    if (!validarEmail(email)) {
        return { field: 'email', message: 'Informe um endereco de e-mail valido, com ate 254 caracteres.' }
    }

    if (!validarSenha(senha)) {
        return {
            field: 'senha',
            message: 'A senha deve conter no minimo 8 caracteres, uma letra, um numero, uma letra maiuscula e um simbolo especial, respeitando o limite de 72 bytes UTF-8.'
        }
    }

    return null
}

const validarDadosFuncionario = ({ nome, email, id_cargo }) => {

    if (!validarNome(nome)) {
        return { field: 'nome', message: 'Informe um nome com ate 150 caracteres.' }
    }

    if (!validarEmail(email)) {
        return { field: 'email', message: 'Informe um endereco de e-mail valido.' }
    }

    const idCargo = typeof id_cargo === 'string' && id_cargo.trim() !== ''
        ? Number(id_cargo)
        : id_cargo

    if (!Number.isSafeInteger(idCargo) || idCargo <= 0) {
        return { field: 'id_cargo', message: 'Informe um ID de cargo inteiro e positivo.' }
    }

    return null
}

const validarCodigo = (codigo) => typeof codigo === 'string' && /^\d{4}$/.test(codigo)

const validarProvider = (provider) => {
    const valor = normalizarTexto(provider)
    if (valor === 'google') return 'Google'
    if (valor === 'facebook') return 'Facebook'
    return null
}

const dataCadastro = () => new Date().toISOString().slice(0, 10)

const criarErroConfiguracao = (mensagem) => {
    const erro = new Error(mensagem || 'Configuracao obrigatoria ausente.')
    erro.code = 'CONFIGURACAO_AUSENTE'
    return erro
}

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
