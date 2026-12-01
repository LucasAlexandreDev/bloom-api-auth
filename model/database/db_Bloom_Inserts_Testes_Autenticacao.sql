-- ---------------------------------------------------------------------------
-- BLOOM | DADOS DE TESTE DE AUTENTICACAO (SOMENTE DESENVOLVIMENTO)
-- Execute depois de db_Bloom_Inserts.sql.
-- Senhas correspondentes aos hashes abaixo:
-- manoel@bloom.com    -> BloomTeste2026!
-- joaopedro@bloom.com -> BloomJoao2026!
-- Nao utilize essas contas ou senhas em producao.
-- ---------------------------------------------------------------------------

USE db_senai_bloom;

UPDATE tbl_credencial AS credencial
INNER JOIN tbl_usuario AS usuario
        ON usuario.id = credencial.id_usuario
INNER JOIN tbl_tipo_login AS tipo_login
        ON tipo_login.id = credencial.id_tipo_login
   SET credencial.senha_hash = CASE usuario.email
       WHEN 'manoel@bloom.com' THEN '$2b$12$T311nv1SiRP6bQ6XOm2Q8.jKznLJTwRq0xhbL2Hu/C75qqlUgs3WC'
       WHEN 'joaopedro@bloom.com' THEN '$2b$12$Q3VIQHAZhBejZHTVRPnk9ehzabhpIsn9JyoIyw7WMLYkz6OWdSbwe'
       ELSE credencial.senha_hash
   END
 WHERE usuario.email IN ('manoel@bloom.com', 'joaopedro@bloom.com')
   AND LOWER(TRIM(tipo_login.tipo)) = 'padrao';

-- As recuperacoes de exemplo do INSERT oficial usam hashes ilustrativos.
-- Marca esses registros como consumidos para que nao sejam confundidos com codigos reais.
UPDATE tbl_recuperacao_senha AS recuperacao
INNER JOIN tbl_usuario AS usuario
        ON usuario.id = recuperacao.id_usuario
   SET recuperacao.usado_em = COALESCE(recuperacao.usado_em, NOW())
 WHERE usuario.email IN ('manoel@bloom.com', 'ana@bloom.com', 'joaopedro@bloom.com')
   AND recuperacao.codigo_hash NOT LIKE '$2a$%'
   AND recuperacao.codigo_hash NOT LIKE '$2b$%'
   AND recuperacao.codigo_hash NOT LIKE '$2y$%'
   AND recuperacao.codigo_hash NOT LIKE 'sha256:%';
