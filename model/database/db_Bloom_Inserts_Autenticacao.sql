-- ---------------------------------------------------------------------------
-- BLOOM | DADOS DE APOIO DA API DE AUTENTICACAO
-- Execute depois do script oficial de CREATE TABLE do banco Bloom.
-- O script oficial de INSERTS ja inclui estes registros; os INSERTs abaixo
-- verificam a existencia dos nomes antes de inserir para evitar duplicidades.
-- Este arquivo nao cria tabelas nem cadastra usuarios de demonstracao.
-- ---------------------------------------------------------------------------

USE db_senai_bloom;

INSERT INTO tbl_tipo_perfil (nome)
SELECT apoio.nome
  FROM (
      SELECT 'Aluno' AS nome
      UNION ALL SELECT 'Funcionario'
      UNION ALL SELECT 'Administrador'
  ) AS apoio
 WHERE NOT EXISTS (
      SELECT 1
        FROM tbl_tipo_perfil AS perfil
       WHERE LOWER(TRIM(perfil.nome)) = LOWER(TRIM(apoio.nome))
  );

INSERT INTO tbl_tipo_login (tipo)
SELECT apoio.tipo
  FROM (
      SELECT 'Padrao' AS tipo
      UNION ALL SELECT 'Google'
      UNION ALL SELECT 'Facebook'
  ) AS apoio
 WHERE NOT EXISTS (
      SELECT 1
        FROM tbl_tipo_login AS tipo_login
       WHERE LOWER(TRIM(tipo_login.tipo)) = LOWER(TRIM(apoio.tipo))
  );
