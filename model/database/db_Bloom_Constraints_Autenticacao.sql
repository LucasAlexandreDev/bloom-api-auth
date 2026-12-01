-- ---------------------------------------------------------------------------
-- BLOOM | RESTRICOES DE INTEGRIDADE DA AUTENTICACAO
-- Execute uma vez depois dos INSERTS oficiais e antes de iniciar a API.
-- Primeiro confira os resultados das consultas de duplicidade. Se houver
-- linhas retornadas, corrija os dados manualmente antes de aplicar os indices.
-- O uso de SQL dinamico permite executar este arquivo novamente sem recriar
-- indices que ja existam.
-- ---------------------------------------------------------------------------

USE db_senai_bloom;

-- Auditoria: cada usuario deve ter no maximo uma credencial de cada tipo.
SELECT id_usuario, id_tipo_login, COUNT(*) AS quantidade
  FROM tbl_credencial
 GROUP BY id_usuario, id_tipo_login
HAVING COUNT(*) > 1;

-- Auditoria: cada usuario deve possuir no maximo um perfil de aluno.
SELECT id_usuario, COUNT(*) AS quantidade
  FROM tbl_aluno
 GROUP BY id_usuario
HAVING COUNT(*) > 1;

-- Auditoria: cada usuario deve possuir no maximo um perfil de funcionario.
SELECT id_usuario, COUNT(*) AS quantidade
  FROM tbl_funcionario
 GROUP BY id_usuario
HAVING COUNT(*) > 1;

-- UNIQUE: uma credencial por usuario e tipo de login.
SET @indice_existe = (
    SELECT COUNT(*)
      FROM information_schema.statistics
     WHERE table_schema = DATABASE()
       AND table_name = 'tbl_credencial'
       AND index_name = 'uq_credencial_usuario_tipo_login'
);
SET @comando_sql = IF(
    @indice_existe = 0,
    'ALTER TABLE tbl_credencial ADD UNIQUE INDEX uq_credencial_usuario_tipo_login (id_usuario, id_tipo_login)',
    'SELECT ''Indice uq_credencial_usuario_tipo_login ja existe'' AS resultado'
);
PREPARE comando FROM @comando_sql;
EXECUTE comando;
DEALLOCATE PREPARE comando;

-- UNIQUE: um perfil de aluno por usuario.
SET @indice_existe = (
    SELECT COUNT(*)
      FROM information_schema.statistics
     WHERE table_schema = DATABASE()
       AND table_name = 'tbl_aluno'
       AND index_name = 'uq_aluno_usuario'
);
SET @comando_sql = IF(
    @indice_existe = 0,
    'ALTER TABLE tbl_aluno ADD UNIQUE INDEX uq_aluno_usuario (id_usuario)',
    'SELECT ''Indice uq_aluno_usuario ja existe'' AS resultado'
);
PREPARE comando FROM @comando_sql;
EXECUTE comando;
DEALLOCATE PREPARE comando;

-- UNIQUE: um perfil de funcionario por usuario.
SET @indice_existe = (
    SELECT COUNT(*)
      FROM information_schema.statistics
     WHERE table_schema = DATABASE()
       AND table_name = 'tbl_funcionario'
       AND index_name = 'uq_funcionario_usuario'
);
SET @comando_sql = IF(
    @indice_existe = 0,
    'ALTER TABLE tbl_funcionario ADD UNIQUE INDEX uq_funcionario_usuario (id_usuario)',
    'SELECT ''Indice uq_funcionario_usuario ja existe'' AS resultado'
);
PREPARE comando FROM @comando_sql;
EXECUTE comando;
DEALLOCATE PREPARE comando;
