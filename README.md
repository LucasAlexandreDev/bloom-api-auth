# Bloom — API de Autenticação V3

API responsável por autenticar estudantes, funcionários e administradores do Bloom, emitir e validar tokens, recuperar senhas e atender, por comunicação segura entre servidores, o cadastro institucional iniciado pela API Instituição.

- **Versão:** 3.0.0
- **Runtime:** Node.js 18.18 ou superior
- **Banco:** MySQL 8.0.16 ou superior
- **Porta local padrão:** 8080
- **Prefixo:** `/v1/bloom/autenticacao`
- **Módulos:** CommonJS, Express, Knex e MySQL2

## 1. Principais mudanças da V3

- Removido o cadastro público direto de Administrador (`POST /cadastro/adm`). Administradores institucionais são criados somente pela integração autenticada com a API Instituição.
- Novo fluxo em duas fases: criação da conta administrativa pendente e ativação somente depois de existir vínculo principal ativo em `tbl_administrador_instituicao`.
- Incluída chave compartilhada de serviço no cabeçalho `X-Bloom-Service-Key`, usada somente entre servidores.
- Incluída ação compensatória para remover uma conta administrativa ainda pendente e sem vínculo institucional.
- Cadastro de funcionário agora exige que o administrador autenticado tenha vínculo institucional ativo.
- Política de senha reforçada nos cadastros com senha e na redefinição de senha.
- Redefinição exige `confirmar_nova_senha`.
- Corrigida a rota de renovação para `/refresh-token`. O caminho legado `/refrash-token` permanece temporariamente como alias depreciado.
- Removidos logs de diagnóstico que exibiam metadados dos campos enviados no cadastro de aluno.
- Incluídos testes automatizados de validação e script de verificação de sintaxe.
- Incluído `.env.example`; nenhum segredo real do ambiente V2 é distribuído neste pacote.

## 2. Política de senha Bloom V3

A senha deve conter:

1. No mínimo 8 caracteres Unicode.
2. Pelo menos uma letra.
3. Pelo menos um número.
4. Pelo menos uma letra maiúscula.
5. Pelo menos um símbolo ou sinal de pontuação.
6. No máximo 72 bytes em UTF-8, limite de compatibilidade do bcrypt utilizado pela API.

Exemplo válido: `Bloom123@`.

A validação central está em `controller/modulo/validacao.js` e é reutilizada pelos cadastros que recebem senha. A redefinição chama a mesma função. O login não aplica a política nova retroativamente: senhas já cadastradas continuam funcionando até que o usuário escolha redefini-las.

## 3. Configuração local

Na pasta do projeto:

```bash
npm ci
```

Crie o arquivo `.env` copiando `.env.example` e preencha as variáveis do seu ambiente:

```bash
cp .env.example .env
```

No Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

Gere segredos criptograficamente aleatorios, por exemplo, com Node.js:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

Gere um valor diferente para cada segredo JWT e outro valor para a chave servidor-servidor.

Configure especialmente:

- `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` e `DB_NAME`;
- `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET` e `JWT_RESET_SECRET` — cada um com pelo menos 32 caracteres, aleatório e diferente dos outros;
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS` e `SMTP_FROM_EMAIL` para e-mails transacionais;
- `GOOGLE_CLIENT_ID` e `FACEBOOK_APP_ID` / `FACEBOOK_APP_SECRET`, caso os logins sociais estejam habilitados;
- `INTEGRACAO_INSTITUICAO_SERVICE_KEY`, chave aleatória compartilhada com o servidor da API Instituição.

Não use os textos de exemplo como segredos reais. Gere os valores em cada ambiente. Não envie a chave de integração ao app Android, não a publique no Git e não a registre em logs.

## 4. Preparação do banco compartilhado

A API utiliza o banco compartilhado `db_senai_bloom`. A estrutura oficial completa deve ser a mesma utilizada pela API Instituição V3.1. Esta API não cria novamente as tabelas principais.

Confira se o banco possui, pelo menos, estas estruturas e campos usados pelo fluxo institucional:

- `tbl_usuario`: `id`, `nome`, `email`, `data_de_cadastro`, `status_conta`, `cadastro_completo_em`, `id_tipo_perfil`;
- `tbl_credencial`: `id_usuario`, `id_tipo_login`, `senha_hash`, `id_provedor_externo`, `criado_em`;
- `tbl_tipo_perfil` com os registros `Aluno`, `Funcionario` e `Administrador`;
- `tbl_tipo_login` com os registros `Padrao`, `Google` e `Facebook`;
- `tbl_administrador_instituicao`: `id_usuario`, `id_instituicao`, `id_cargo`, `administrador_principal` e `ativo`;
- `tbl_recuperacao_senha` e tabelas de perfil de aluno e funcionário.

A tabela `tbl_administrador_instituicao` deve possuir a restrição de unicidade por `id_usuario`, conforme o esquema consolidado.

Na pasta `model/database` estão os arquivos de apoio específicos de autenticação:

- `db_Bloom_Inserts_Autenticacao.sql`: inclui registros básicos de perfil e tipo de login sem duplicá-los;
- `db_Bloom_Procedures_Autenticacao.sql`: Procedures de cadastro de aluno, primeiro acesso de funcionário e redefinição segura da senha;
- `db_Bloom_Views_Autenticacao.sql`: Views de login e dados de sessão;
- `db_Bloom_Constraints_Autenticacao.sql`: restrições adicionais de integridade.

Execute o `db_Bloom_Creates.sql` e o `db_Bloom_Inserts.sql` da versão consolidada do banco antes dos scripts acima. Depois, execute os arquivos específicos desta pasta. Se o banco já possuir as Procedures e Views equivalentes da versão consolidada, confira as definições antes de reaplicar scripts.

## 5. Executar e validar

Iniciar a API:

```bash
npm start
```

Documentação Swagger:

`http://localhost:8080/docs`

Verificar sintaxe de todos os arquivos JavaScript:

```bash
npm run check
```

Executar testes automatizados:

```bash
npm test
```

## 6. Rotas principais

Base local: `http://localhost:8080/v1/bloom/autenticacao`

| Método | Rota | Acesso | Finalidade |
|---|---|---|---|
| POST | `/cadastro/aluno` | Público | Cadastrar aluno |
| POST | `/cadastro/social` | Público | Criar/vincular cadastro social |
| POST | `/login` | Público | Login convencional |
| POST | `/login/social` | Público | Login social |
| GET | `/me` | JWT | Consultar sessão |
| POST | `/refresh-token` | Refresh token no corpo | Renovar tokens |
| POST | `/recuperar-senha` | Público | Solicitar código |
| POST | `/recuperar-senha/validar-codigo` | Público | Validar código de quatro dígitos |
| POST | `/recuperar-senha/redefinir` | Token de redefinição | Definir nova senha |
| POST | `/cadastro/adm/funcionario` | JWT de Administrador com vínculo institucional ativo | Cadastrar funcionário |
| POST | `/integracao/instituicao/administradores` | Chave servidor-servidor | Criar Administrador pendente |
| PATCH | `/integracao/instituicao/administradores/:idUsuario/ativar` | Chave servidor-servidor | Ativar após o vínculo principal |
| DELETE | `/integracao/instituicao/administradores/:idUsuario/pendente` | Chave servidor-servidor | Cancelar cadastro pendente sem vínculo |

O endpoint público legado `/cadastro/adm` foi removido.

## 7. Fluxo do cadastro institucional

O aplicativo envia o formulário completo somente à API Instituição. A API Instituição valida os três blocos de dados e chama internamente a API de Autenticação:

1. `POST /integracao/instituicao/administradores` cria o usuário com `status_conta = 0`.
2. A API Instituição cria instituição, endereço, segmentos e o vínculo em `tbl_administrador_instituicao` com `administrador_principal = 1` e `ativo = 1`, em sua transação local.
3. Depois do commit, chama `PATCH .../{idUsuario}/ativar`.
4. Se a transação institucional falhar antes de gravar o vínculo, chama `DELETE .../{idUsuario}/pendente` para compensar.

A ativação verifica o vínculo diretamente no banco compartilhado. Repetir uma ativação depois de uma falha de rede é seguro: a operação é idempotente enquanto o vínculo continuar ativo e principal. Não chame o cancelamento depois do commit institucional; nesse cenário, repita a ativação.

O contrato detalhado está em `docs/INTEGRACAO_CADASTRO_INSTITUICAO.md`.

### Cabeçalho servidor-servidor

```http
X-Bloom-Service-Key: <chave-configurada-nos-dois-servidores>
```

A chave deve ter pelo menos 32 bytes, ser aleatória e compartilhada somente entre os backends. Em produção, use HTTPS.

## 8. Segurança e operação

- Não retorne nem registre senha, hash, JWT, código de recuperação ou chave de integração.
- Senhas são armazenadas como hash bcrypt; o app e a API Instituição enviam senha em trânsito apenas por HTTPS nos ambientes publicados.
- O cadastro institucional não depende de JWT de um administrador anterior.
- A conta do administrador permanece bloqueada até existir vínculo principal ativo.
- A integração entre duas APIs não é uma transação distribuída. A API Instituição deve manter estado suficiente para repetir a ativação se a chamada falhar após o commit local.
- A API deve ser publicada atrás de HTTPS e CORS deve ser configurado para as origens necessárias. A chave de serviço não substitui TLS.
- Segredos incluídos no `.env` do pacote V2 devem ser revogados/rotacionados antes de reutilização, pois foram distribuídos no arquivo original.

## 9. Limites desta entrega

A V3 foi revisada para compatibilidade estática com o esquema consolidado fornecido e para o contrato de integração descrito. Os testes automatizados cobrem a política de senha e a verificação de sintaxe. O fluxo ponta a ponta depende de banco MySQL, SMTP e da atualização correspondente do cliente servidor da API Instituição; esses serviços não são executados durante a geração deste pacote.
"# bloom-api-auth" 
