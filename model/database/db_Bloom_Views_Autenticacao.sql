-- ============================================================================
-- BLOOM | VIEWS UTILIZADAS PELA API DE AUTENTICACAO V3
-- Banco: db_senai_bloom | MySQL 8.0.16+
-- Fonte estrutural: database/reference/db_Bloom_Creates.sql da API Instituicao V3.1
--
-- Execute depois do CREATE e dos INSERTS oficiais do banco compartilhado.
-- As Views sao lidas por login e consulta de sessao; nao substituem autorizacao.
-- ============================================================================

USE db_senai_bloom;

CREATE OR REPLACE VIEW vw_autenticacao_login AS
SELECT
    credencial.id AS id_credencial,
    usuario.id AS id_usuario,
    usuario.email,
    usuario.status_conta,
    usuario.id_tipo_perfil,
    perfil.nome AS nome_perfil,
    credencial.senha_hash,
    credencial.id_provedor_externo,
    credencial.id_tipo_login,
    tipo_login.tipo AS tipo_login,
    credencial.criado_em
FROM tbl_credencial AS credencial
INNER JOIN tbl_usuario AS usuario
    ON usuario.id = credencial.id_usuario
INNER JOIN tbl_tipo_perfil AS perfil
    ON perfil.id = usuario.id_tipo_perfil
INNER JOIN tbl_tipo_login AS tipo_login
    ON tipo_login.id = credencial.id_tipo_login;

CREATE OR REPLACE VIEW vw_me_aluno AS
SELECT
    usuario.id AS id_usuario,
    usuario.nome AS nome_usuario,
    usuario.email,
    usuario.id_tipo_perfil,
    perfil.nome AS nome_perfil,
    aluno.id AS id_aluno,
    aluno.foto_de_perfil AS foto_aluno,
    aluno.id_midia_foto,
    aluno.apelido,
    titulo.nome AS titulo_aluno
FROM tbl_usuario AS usuario
INNER JOIN tbl_tipo_perfil AS perfil
    ON perfil.id = usuario.id_tipo_perfil
INNER JOIN tbl_aluno AS aluno
    ON aluno.id_usuario = usuario.id
LEFT JOIN tbl_titulo AS titulo
    ON titulo.id = aluno.id_titulo_atual;

CREATE OR REPLACE VIEW vw_me_funcionario AS
SELECT
    usuario.id AS id_usuario,
    usuario.nome AS nome_usuario,
    usuario.email,
    usuario.id_tipo_perfil,
    perfil.nome AS nome_perfil,
    funcionario.id AS id_funcionario,
    funcionario.url_foto AS foto_funcionario,
    funcionario.id_midia_foto,
    funcionario.id_cargo,
    cargo.nome AS cargo_funcionario
FROM tbl_usuario AS usuario
INNER JOIN tbl_tipo_perfil AS perfil
    ON perfil.id = usuario.id_tipo_perfil
INNER JOIN tbl_funcionario AS funcionario
    ON funcionario.id_usuario = usuario.id
INNER JOIN tbl_cargo AS cargo
    ON cargo.id = funcionario.id_cargo;
