# Integracao do cadastro institucional — Bloom V3

Este documento descreve o contrato servidor-servidor entre a API Instituicao e a API de Autenticacao. O aplicativo mobile deve chamar somente o endpoint publico de cadastro da API Instituicao; a chave de integracao nunca deve ser enviada pelo aplicativo.

## Variavel compartilhada

Configure uma chave aleatoria com pelo menos 32 bytes nos dois servidores:

- API de Autenticacao: `INTEGRACAO_INSTITUICAO_SERVICE_KEY`
- API Instituicao: configure tambem `INTEGRACAO_INSTITUICAO_SERVICE_KEY` no `.env` do servidor que faz a chamada HTTP.

As duas variaveis precisam ter exatamente o mesmo valor. Use HTTPS fora do ambiente local. Nao registre a chave em logs, respostas ou no aplicativo.

## 1. Criar o administrador pendente

Depois de validar os dados das tres etapas do formulario, a API Instituicao chama:

`POST /v1/bloom/autenticacao/integracao/instituicao/administradores`

Cabecalhos:

```http
Content-Type: application/json
X-Bloom-Service-Key: <chave-servidor-compartilhada>
```

Corpo:

```json
{
  "nome": "Nome completo do responsavel",
  "email": "responsavel@instituicao.com.br",
  "senha": "Bloom123@",
  "confirmar_senha": "Bloom123@"
}
```

A API tambem aceita `nome_completo` no lugar de `nome`. `confirmar_senha` e obrigatorio e precisa ser igual a `senha`; a API de Autenticacao repete essa verificacao como defesa adicional.

Resposta de sucesso (HTTP 201): `response.id_usuario` contem o ID que deve ser usado no vinculo institucional. A conta e criada com `status_conta = 0` e ainda nao pode fazer login. Se a API Instituicao repetir a mesma solicitacao porque perdeu a resposta HTTP, a API de Autenticacao reutiliza o mesmo ID somente quando encontrar uma conta Administrador ainda pendente, sem vinculo institucional e com a mesma senha; outros conflitos de e-mail retornam HTTP 409.

## 2. Criar instituicao e vinculo administrativo

Com o ID recebido, a API Instituicao deve criar a instituicao e inserir o vinculo em `tbl_administrador_instituicao` dentro da transacao local dela. O vinculo precisa conter:

- `id_usuario`: ID retornado pela API de Autenticacao;
- `id_instituicao`: instituicao criada;
- `id_cargo`: cargo administrativo valido;
- `administrador_principal = 1`;
- `ativo = 1`.

O cargo e a relacao com a instituicao pertencem a API Instituicao; a API de Autenticacao nao recebe nem grava esses campos.

## 3. Ativar a conta depois do commit

Somente depois do commit bem-sucedido da transacao da API Instituicao, chamar:

`PATCH /v1/bloom/autenticacao/integracao/instituicao/administradores/{id_usuario}/ativar`

Enviar novamente `X-Bloom-Service-Key`. A API de Autenticacao consulta `tbl_administrador_instituicao` e so altera `tbl_usuario.status_conta` para `1` se encontrar um vinculo principal ativo. Tambem preenche `cadastro_completo_em`.

A operacao e idempotente: se a conta ja estiver ativa e o vinculo continuar valido, uma repeticao retorna sucesso. Isso permite repetir a chamada em caso de falha de rede apos o commit institucional.

## 4. Compensacao em caso de falha

Se a transacao da API Instituicao falhar antes de criar/confirmar o vinculo, chamar:

`DELETE /v1/bloom/autenticacao/integracao/instituicao/administradores/{id_usuario}/pendente`

Enviar `X-Bloom-Service-Key`. A API de Autenticacao apaga a conta somente se ela ainda estiver pendente e nao possuir vinculo institucional. Se ja existir vinculo, o cancelamento e recusado para evitar apagar uma conta associada.

Se a API Instituicao confirmar o commit mas nao conseguir ativar a conta por indisponibilidade da API de Autenticacao, **nao** execute o cancelamento. Guarde o ID e repita a chamada de ativacao.

## Consistencia entre APIs

Nao existe uma transacao MySQL distribuida entre as duas APIs. O fluxo usa uma conta pendente, confirmacao posterior e uma acao compensatoria limitada. A API Instituicao deve manter o estado da solicitacao (por exemplo, aguardando ativacao) para conseguir retomar a operacao caso ocorra uma falha entre o commit institucional e a chamada de ativacao. O cliente HTTP da API Instituicao deve ser atualizado para enviar `X-Bloom-Service-Key` e chamar os tres caminhos de integracao documentados; o cliente V3.1 original ainda nao possui esses metodos.

## Politica de senha

A senha recebida precisa ter no minimo 8 caracteres, uma letra, um numero, uma letra maiuscula e um simbolo ou sinal de pontuacao. O limite maximo e 72 bytes UTF-8 por compatibilidade com bcrypt. A API de Autenticacao aplica a mesma politica no cadastro de aluno e na redefinicao de senha. Senhas antigas continuam aceitas no login.
