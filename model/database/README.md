# Scripts SQL da API de Autenticacao V3

O Bloom utiliza um unico banco compartilhado: `db_senai_bloom`. A estrutura principal deve ser a versao consolidada do banco utilizada pelas APIs Bloom; nao execute um CREATE de banco antigo sobre um banco ja em uso.

## Arquivos desta pasta

| Arquivo | Finalidade |
|---|---|
| `db_Bloom_Inserts_Autenticacao.sql` | Garante os tipos de perfil e tipos de login usados pela autenticacao. |
| `db_Bloom_Procedures_Autenticacao.sql` | Instala as Procedures usadas pelo cadastro de aluno, primeiro acesso do funcionario e redefinicao segura de senha. |
| `db_Bloom_Views_Autenticacao.sql` | Instala as Views consumidas pela camada de login e consulta de sessao. |
| `db_Bloom_Constraints_Autenticacao.sql` | Confere e adiciona as restricoes adicionais de autenticacao. |
| `db_Bloom_Inserts_Testes_Autenticacao.sql` | Dados auxiliares de teste; nao executar em producao sem revisar o conteudo. |

## Ordem recomendada

1. Execute `db_Bloom_Creates.sql` e `db_Bloom_Inserts.sql` oficiais do banco consolidado Bloom.
2. Caso utilize os arquivos gerais `db_Bloom_Procedures.sql` e `db_Bloom_Views.sql`, execute-os antes dos scripts especificos de autenticacao.
3. Execute `db_Bloom_Inserts_Autenticacao.sql`.
4. Execute `db_Bloom_Procedures_Autenticacao.sql` por ultimo entre as Procedures. Ele substitui as tres rotinas de autenticacao e inclui a verificacao de cargo ativo da categoria `funcionario` no primeiro acesso.
5. Execute `db_Bloom_Views_Autenticacao.sql`. As tres Views correspondem as Views de autenticacao ja presentes no arquivo consolidado; este script apenas as recria com as mesmas colunas utilizadas pela API.
6. Execute `db_Bloom_Constraints_Autenticacao.sql` depois de conferir os resultados das consultas de duplicidade.

Este pacote nao contem o CREATE completo das tabelas compartilhadas; a fonte oficial continua sendo o pacote SQL consolidado do Bloom. Nao reaplique o script geral de Procedures depois do script especifico de autenticacao sem revisar as definicoes, pois ele pode substituir a validacao adicional do primeiro acesso.

## Campos exigidos pelo fluxo institucional V3

A tabela `tbl_administrador_instituicao` deve possuir `id_usuario`, `id_instituicao`, `id_cargo`, `administrador_principal` e `ativo`. A API de Autenticacao cria o registro em `tbl_usuario` com `status_conta = 0` e a credencial padrao. A API Instituicao cria o vinculo, com `administrador_principal = 1` e `ativo = 1`; so entao a API de Autenticacao atualiza `status_conta = 1` e `cadastro_completo_em`.
