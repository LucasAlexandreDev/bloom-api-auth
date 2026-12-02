/*****************************************************************************
 * Objective  : Arquivo responsável por configurar o transporte SMTP via Nodemailer, montar templates HTML seguros e enviar e-mails transacionais no Bloom
 * Development: Lucas Alexandre da Silva
 * Version    : 1.0
*****************************************************************************/

// Segredos SMTP são sempre lidos do ambiente; nenhum segredo ou código é registrado em logs

// ---| Import das Bibliotecas |---
const nodemailer = require('nodemailer')

// ---| Import dos Arquivos e Módulos |---
const { criarErroConfiguracao } = require('./validacao')

// ---| Variáveis de Cache do Transportador SMTP |---
let transportadorCache     = null
let assinaturaConfiguracao = ''

// ---| Funções Auxiliares de Sanitização e Transporte SMTP |---

// Função responsável por escapar caracteres especiais HTML para prevenir injeção de markup nos templates
const escaparHTML = (valor) => String(valor || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

// Função responsável por validar as credenciais SMTP do ambiente e reutilizar ou criar o transportador Nodemailer
const obterTransportador = () => {
    const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS } = process.env
    const porta                                        = Number(SMTP_PORT || 587)
    const remetente                                    = process.env.SMTP_FROM_EMAIL || process.env.EMAIL_FROM || SMTP_USER

    if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !remetente || !Number.isInteger(porta)) {
        throw criarErroConfiguracao('As variáveis SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS e SMTP_FROM_EMAIL ou EMAIL_FROM precisam estar configuradas.')
    }

    const novaAssinatura = `${SMTP_HOST}:${porta}:${SMTP_USER}:${SMTP_PASS}:${remetente}`

    if (!transportadorCache || assinaturaConfiguracao !== novaAssinatura) {
        transportadorCache = nodemailer.createTransport({
            host              : SMTP_HOST,
            port              : porta,
            secure            : String(process.env.SMTP_SECURE || (porta === 465)).toLowerCase() === 'true',
            auth              : {
                user : SMTP_USER,
                pass : SMTP_PASS
            },
            connectionTimeout : 10000,
            greetingTimeout   : 10000,
            socketTimeout     : 15000
        })

        assinaturaConfiguracao = novaAssinatura
    }

    return {
        transportador : transportadorCache,
        remetente     : remetente
    }
}

// ---| Funções de Montagem de Template e Disparo Genérico |---

// Função responsável por montar o layout HTML institucional sanitizado para os e-mails transacionais
const montarTemplate = ({ titulo, saudacao, descricao, codigo, validade, rodape }) => {
    const tituloSeguro    = escaparHTML(titulo)
    const saudacaoSegura  = escaparHTML(saudacao)
    const descricaoSegura = escaparHTML(descricao)
    const codigoSeguro    = codigo ? escaparHTML(codigo) : ''
    const validadeSegura  = escaparHTML(validade || '')
    const rodapeSeguro    = escaparHTML(rodape || 'Se você não solicitou esta ação, ignore esta mensagem.')

    return `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f5f3ed;font-family:Arial,Helvetica,sans-serif;color:#24352b">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f5f3ed;padding:28px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fffdf7;border:1px solid #e4e5d9;border-radius:18px;overflow:hidden">
<tr><td style="padding:24px 32px;background:#1b603b;color:#fff9ed"><div style="font-size:12px;letter-spacing:3px;text-transform:uppercase;font-weight:bold">BLOOM</div><div style="font-size:13px;margin-top:7px;color:#e3efdf">Florescer também é cuidar de você.</div></td></tr>
<tr><td style="padding:32px"><h1 style="font-size:24px;line-height:1.3;margin:0 0 18px;color:#1b603b">${tituloSeguro}</h1><p style="font-size:16px;line-height:1.6;margin:0 0 12px">Olá, ${saudacaoSegura}.</p><p style="font-size:15px;line-height:1.7;margin:0 0 22px;color:#4a574e">${descricaoSegura}</p>
${codigoSeguro ? `<div style="text-align:center;background:#f0f3e9;border:1px solid #dbe4d5;border-radius:14px;padding:22px 14px;margin:20px 0"><div style="font-size:11px;text-transform:uppercase;letter-spacing:2px;color:#536b56;margin-bottom:10px">Seu código de segurança</div><div style="font-size:34px;letter-spacing:9px;font-weight:bold;color:#1b603b">${codigoSeguro}</div></div>` : ''}
${validadeSegura ? `<p style="font-size:13px;line-height:1.6;color:#6a756b;margin:16px 0">${validadeSegura}</p>` : ''}
<p style="font-size:13px;line-height:1.6;color:#6a756b;margin-top:26px">${rodapeSeguro}</p><p style="font-size:14px;line-height:1.6;margin:24px 0 0;color:#1b603b;font-weight:bold">Equipe Bloom</p></td></tr>
<tr><td style="padding:14px 32px;background:#f8f7f0;color:#82877c;font-size:11px;line-height:1.5">Esta é uma mensagem automática. Não responda diretamente a este e-mail.</td></tr>
</table></td></tr></table></body></html>`
}

// Função responsável por enviar um e-mail transacional através do transportador SMTP configurado
const enviarEmail = async ({ para, assunto, html, texto }) => {
    const { transportador, remetente } = obterTransportador()

    try {
        const info = await transportador.sendMail({
            from    : remetente,
            to      : para,
            subject : assunto,
            html    : html,
            text    : texto
        })
        if (!info.accepted?.length) throw new Error("SMTP recusou destinatario")
    } catch (error) {
        const erro = new Error('Não foi possível enviar um e-mail transacional.')
        erro.code  = 'EMAIL_ENVIO_FALHOU'

        throw erro
    }
}

// ---| Funções Específicas de Envio Transacional |---

// Função responsável por enviar o e-mail de convite com código temporário de primeiro acesso para funcionário
const enviarConviteFuncionario = async ({ email, nome, codigo, validadeMinutos = 15 }) => {
    const html = montarTemplate({
        titulo    : 'Seu acesso institucional ao Bloom',
        saudacao  : nome,
        descricao : 'Seu acesso à plataforma Bloom foi preparado. Entre no Bloom Instituição com seu e-mail cadastrado e digite o código abaixo no campo de senha. Em seguida, escolha uma nova senha pessoal.',
        codigo    : codigo,
        validade  : `O código expira em ${validadeMinutos} minutos e pode ser utilizado uma única vez.`,
        rodape    : 'Se você não esperava este convite, entre em contato com o administrador responsável pelo seu cadastro.'
    })

    return enviarEmail({
        para    : email,
        assunto : 'Bloom | Código de acesso institucional',
        html    : html,
        texto   : `Olá, ${nome}. Entre com ${email} e use ${codigo} como senha temporária. Escolha uma nova senha. O código expira em ${validadeMinutos} minutos.`
    })
}

// Função responsável por enviar o e-mail com código numérico de verificação para recuperação de senha
const enviarCodigoRecuperacao = async ({ email, nome, codigo }) => {
    const html = montarTemplate({
        titulo    : 'Recuperação de senha',
        saudacao  : nome,
        descricao : 'Recebemos uma solicitação de recuperação de senha para sua conta Bloom. Digite o código abaixo no aplicativo para continuar.',
        codigo    : codigo,
        validade  : 'Por segurança, este código expira em 15 minutos e só pode ser utilizado uma vez.',
        rodape    : 'Se você não solicitou a recuperação de senha, ignore esta mensagem. Sua senha não será alterada.'
    })

    return enviarEmail({
        para    : email,
        assunto : 'Bloom | Código de recuperação de senha',
        html    : html,
        texto   : `Olá, ${nome}. Seu código de recuperação é ${codigo}. Ele expira em 15 minutos.`
    })
}

// Função responsável por enviar o e-mail de confirmação após a alteração de senha da conta
const enviarConfirmacaoSenha = async ({ email, nome }) => {
    const html = montarTemplate({
        titulo    : 'Senha alterada com sucesso',
        saudacao  : nome,
        descricao : 'A senha da sua conta Bloom foi redefinida. A alteração foi concluída e não é necessário responder a esta mensagem.',
        validade  : '',
        rodape    : 'Se você não realizou esta alteração, procure imediatamente o suporte responsável pela plataforma.'
    })

    return enviarEmail({
        para    : email,
        assunto : 'Bloom | Confirmação de alteração de senha',
        html    : html,
        texto   : `Olá, ${nome}. A senha da sua conta Bloom foi redefinida com sucesso. Caso não tenha sido você, procure o suporte.`
    })
}

// ---| Export das Funções |---
module.exports = {
    enviarConviteFuncionario,
    enviarCodigoRecuperacao,
    enviarConfirmacaoSenha
}