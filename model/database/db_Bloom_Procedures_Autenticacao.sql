-- ---------------------------------------------------------------------------
-- BLOOM | STORED PROCEDURES DA API DE AUTENTICACAO
-- Database esperado: db_senai_bloom
-- Execute depois de criar as tabelas, relacionamentos e dados de apoio.
-- As Procedures controlam suas próprias transacoes. Nao as invoque dentro de
-- uma transacao Knex aberta pela aplicacao.
-- ---------------------------------------------------------------------------

USE db_senai_bloom;

DROP PROCEDURE IF EXISTS sp_cadastrar_aluno;
DROP PROCEDURE IF EXISTS sp_primeiro_acesso_funcionario;
DROP PROCEDURE IF EXISTS sp_redefinir_senha_segura;

DELIMITER $$

-- ---------------------------------------------------------------------------
-- 1. Cadastro completo de aluno convencional
-- ---------------------------------------------------------------------------
CREATE PROCEDURE sp_cadastrar_aluno(
    IN param_nome VARCHAR(150),
    IN param_email VARCHAR(254),
    IN param_senha_hash VARCHAR(255)
)
BEGIN
    DECLARE id_novo_usuario INT;
    DECLARE id_perfil_aluno INT DEFAULT NULL;
    DECLARE id_login_padrao INT DEFAULT NULL;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    SELECT id
      INTO id_perfil_aluno
      FROM tbl_tipo_perfil
     WHERE LOWER(TRIM(nome)) = 'aluno'
     LIMIT 1;

    SELECT id
      INTO id_login_padrao
      FROM tbl_tipo_login
     WHERE LOWER(TRIM(tipo)) = 'padrao'
     LIMIT 1;

    IF id_perfil_aluno IS NULL OR id_login_padrao IS NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Perfil Aluno ou tipo de login Padrao nao cadastrado.';
    END IF;

    IF param_nome IS NULL OR TRIM(param_nome) = '' OR
       param_email IS NULL OR TRIM(param_email) = '' OR
       param_senha_hash IS NULL OR param_senha_hash = '' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Nome, e-mail e hash da senha sao obrigatorios.';
    END IF;

    INSERT INTO tbl_usuario (
        nome,
        email,
        data_de_cadastro,
        status_conta,
        id_tipo_perfil
    ) VALUES (
        TRIM(param_nome),
        LOWER(TRIM(param_email)),
        CURDATE(),
        1,
        id_perfil_aluno
    );

    SET id_novo_usuario = LAST_INSERT_ID();

    INSERT INTO tbl_credencial (
        id_usuario,
        id_tipo_login,
        senha_hash,
        id_provedor_externo,
        criado_em
    ) VALUES (
        id_novo_usuario,
        id_login_padrao,
        param_senha_hash,
        NULL,
        NOW()
    );

    INSERT INTO tbl_aluno (
        id_usuario,
        sequencia_atual_login,
        melhor_sequencia_login,
        total_de_registros
    ) VALUES (
        id_novo_usuario,
        0,
        0,
        0
    );

    COMMIT;

    SELECT id_novo_usuario AS id_usuario;
END $$

-- ---------------------------------------------------------------------------
-- 2. Provisionamento do perfil de funcionario durante o convite
-- A conta permanece pendente (status_conta = 0) ate definir a senha.
-- A API envia NULL para param_senha_hash; a senha sera definida pela
-- sp_redefinir_senha_segura apos a validacao do codigo de primeiro acesso.
-- ---------------------------------------------------------------------------
CREATE PROCEDURE sp_primeiro_acesso_funcionario(
    IN param_id_usuario INT,
    IN param_senha_hash VARCHAR(255),
    IN param_id_cargo INT
)
BEGIN
    DECLARE id_login_padrao INT DEFAULT NULL;
    DECLARE id_perfil_funcionario INT DEFAULT NULL;
    DECLARE id_perfil_usuario INT DEFAULT NULL;
    DECLARE status_conta_usuario TINYINT DEFAULT NULL;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    IF param_id_usuario IS NULL OR param_id_usuario <= 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'ID de usuario invalido para primeiro acesso.';
    END IF;

    IF param_id_cargo IS NULL OR param_id_cargo <= 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'ID de cargo invalido para primeiro acesso.';
    END IF;

    IF NOT EXISTS (
        SELECT 1
          FROM tbl_cargo
         WHERE id = param_id_cargo
           AND ativo = 1
           AND categoria = 'funcionario'
    ) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Cargo de funcionario inexistente ou inativo.';
    END IF;

    START TRANSACTION;

    SELECT id
      INTO id_login_padrao
      FROM tbl_tipo_login
     WHERE LOWER(TRIM(tipo)) = 'padrao'
     LIMIT 1;

    SELECT id
      INTO id_perfil_funcionario
      FROM tbl_tipo_perfil
     WHERE LOWER(TRIM(nome)) = 'funcionario'
     LIMIT 1;

    SELECT id_tipo_perfil, status_conta
      INTO id_perfil_usuario, status_conta_usuario
      FROM tbl_usuario
     WHERE id = param_id_usuario
     FOR UPDATE;

    IF id_login_padrao IS NULL OR id_perfil_funcionario IS NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Perfil Funcionario ou tipo de login Padrao nao cadastrado.';
    END IF;

    IF id_perfil_usuario IS NULL OR id_perfil_usuario <> id_perfil_funcionario THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Usuario inexistente ou sem perfil Funcionario.';
    END IF;

    IF status_conta_usuario <> 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'A conta do funcionario nao esta pendente de primeiro acesso.';
    END IF;

    IF param_senha_hash IS NOT NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'A senha deve ser definida pelo fluxo de primeiro acesso.';
    END IF;

    IF EXISTS (
        SELECT 1
          FROM tbl_credencial
         WHERE id_usuario = param_id_usuario
           AND id_tipo_login = id_login_padrao
    ) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Credencial convencional ja provisionada para o funcionario.';
    END IF;

    IF EXISTS (
        SELECT 1
          FROM tbl_funcionario
         WHERE id_usuario = param_id_usuario
    ) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Perfil de funcionario ja provisionado.';
    END IF;

    INSERT INTO tbl_credencial (
        id_usuario,
        id_tipo_login,
        senha_hash,
        id_provedor_externo,
        criado_em
    ) VALUES (
        param_id_usuario,
        id_login_padrao,
        NULL,
        NULL,
        NOW()
    );

    INSERT INTO tbl_funcionario (
        id_usuario,
        id_cargo
    ) VALUES (
        param_id_usuario,
        param_id_cargo
    );

    COMMIT;

    SELECT param_id_usuario AS id_usuario;
END $$

-- ---------------------------------------------------------------------------
-- 3. Atualizacao segura de senha e consumo do token de redefinicao
-- param_codigo_recuperacao recebe o hash SHA-256 do token de redefinicao
-- armazenado em tbl_recuperacao_senha.codigo_hash pela API.
-- Se a conta estiver pendente e pertencer a um funcionario, ela e ativada
-- somente depois que o token valido for consumido na mesma transacao.
-- ---------------------------------------------------------------------------
CREATE PROCEDURE sp_redefinir_senha_segura(
    IN param_id_usuario INT,
    IN param_nova_senha_hash VARCHAR(255),
    IN param_codigo_recuperacao VARCHAR(255)
)
BEGIN
    DECLARE id_login_padrao INT DEFAULT NULL;
    DECLARE id_perfil_funcionario INT DEFAULT NULL;
    DECLARE id_perfil_usuario INT DEFAULT NULL;
    DECLARE status_conta_usuario TINYINT DEFAULT NULL;
    DECLARE quantidade_atualizada INT DEFAULT 0;

    DECLARE EXIT HANDLER FOR SQLEXCEPTION
    BEGIN
        ROLLBACK;
        RESIGNAL;
    END;

    START TRANSACTION;

    SELECT id
      INTO id_login_padrao
      FROM tbl_tipo_login
     WHERE LOWER(TRIM(tipo)) = 'padrao'
     LIMIT 1;

    SELECT id
      INTO id_perfil_funcionario
      FROM tbl_tipo_perfil
     WHERE LOWER(TRIM(nome)) = 'funcionario'
     LIMIT 1;

    SELECT id_tipo_perfil, status_conta
      INTO id_perfil_usuario, status_conta_usuario
      FROM tbl_usuario
     WHERE id = param_id_usuario
     FOR UPDATE;

    IF id_login_padrao IS NULL OR id_perfil_funcionario IS NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Tipo de login Padrao ou perfil Funcionario nao cadastrado.';
    END IF;

    IF id_perfil_usuario IS NULL OR status_conta_usuario IS NULL THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Usuario nao encontrado.';
    END IF;

    IF status_conta_usuario NOT IN (0, 1) OR
       (status_conta_usuario = 0 AND id_perfil_usuario <> id_perfil_funcionario) THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Conta nao elegivel para redefinicao de senha.';
    END IF;

    IF param_nova_senha_hash IS NULL OR param_nova_senha_hash = '' OR
       param_codigo_recuperacao IS NULL OR param_codigo_recuperacao = '' THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Novo hash de senha e token de recuperacao sao obrigatorios.';
    END IF;

    UPDATE tbl_credencial
       SET senha_hash = param_nova_senha_hash
     WHERE id_usuario = param_id_usuario
       AND id_tipo_login = id_login_padrao;

    SET quantidade_atualizada = ROW_COUNT();

    IF quantidade_atualizada = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Credencial convencional nao encontrada.';
    END IF;

    UPDATE tbl_recuperacao_senha
       SET usado_em = NOW()
     WHERE id_usuario = param_id_usuario
       AND codigo_hash = param_codigo_recuperacao
       AND usado_em IS NULL
       AND expira_em > NOW();

    SET quantidade_atualizada = ROW_COUNT();

    IF quantidade_atualizada = 0 THEN
        SIGNAL SQLSTATE '45000'
            SET MESSAGE_TEXT = 'Token de redefinicao invalido, expirado ou ja utilizado.';
    END IF;

    -- Ativa somente o funcionario que concluiu o primeiro acesso com token valido
    IF status_conta_usuario = 0 AND id_perfil_usuario = id_perfil_funcionario THEN
        UPDATE tbl_usuario
           SET status_conta = 1
         WHERE id = param_id_usuario
           AND status_conta = 0;
    END IF;

    -- Invalida outras solicitacoes pendentes do mesmo usuario
    UPDATE tbl_recuperacao_senha
       SET usado_em = NOW()
     WHERE id_usuario = param_id_usuario
       AND codigo_hash <> param_codigo_recuperacao
       AND usado_em IS NULL;

    COMMIT;
END $$

DELIMITER ;
