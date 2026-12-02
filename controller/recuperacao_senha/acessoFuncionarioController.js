const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');
const db = require('../../model/database_config/knexConfig');
const usuarios = require('../../model/DAO/usuario/usuario');
const credenciais = require('../../model/DAO/credencial/credencial');
const tipos = require('../../model/DAO/tipo_login/tipo_login');
const recuperacoes = require('../../model/DAO/recuperacao_senha/recuperacao_senha');
const { enviarConviteFuncionario } = require('../modulo/emailUtils');
const { criarResposta, criarErroInterno } = require('../modulo/configMessages');
const VALIDADE_MINUTOS = 1440;
const gerarCodigo = () => crypto.randomInt(0, 100000000).toString().padStart(8, '0');

async function gerarNovoCodigo(request) {
    const idInstituicao = Number(request.body?.id_instituicao);
    const idFuncionario = Number(request.params?.idFuncionario);
    const idAdm = Number(request.usuarioAutenticado?.id);
    if (![idInstituicao,idFuncionario,idAdm].every(x => Number.isSafeInteger(x) && x > 0)) return criarResposta('DADOS_INVALIDOS');
    try {
        const codigo = gerarCodigo();
        const codigoHash = await bcrypt.hash(codigo, 12);
        const resultado = await db.transaction(async trx => {
            const adm = await trx('tbl_administrador_instituicao').where({ id_usuario:idAdm, id_instituicao:idInstituicao, ativo:1 }).first();
            if (!adm) return null;
            const vinculo = await trx('tbl_funcionario_instituicao as v').join('tbl_funcionario as f','f.id','v.id_funcionario').where({'v.id_instituicao':idInstituicao,'v.id_funcionario':idFuncionario,'v.ativo':1}).first('f.id_usuario');
            if (!vinculo) return null;
            const usuario = await usuarios.buscarPorId(vinculo.id_usuario,trx,true);
            if (!usuario || ![0,1].includes(Number(usuario.status_conta)) || String(usuario.tipo_perfil).toLowerCase() !== 'funcionario') return null;
            const tipo = await tipos.buscarIdPorTipo('Padrao',trx);
            if (!tipo || !await credenciais.buscarPorUsuarioETipo(usuario.id,tipo.id,trx,true)) return null;
            const agora = new Date();
            await recuperacoes.invalidarPendentes(usuario.id,trx,agora);
            await credenciais.atualizarSenha(usuario.id,tipo.id,null,trx);
            await trx('tbl_usuario').where({id:usuario.id}).update({status_conta:0});
            const id = await recuperacoes.inserirRecuperacao({id_usuario:usuario.id,codigo_hash:codigoHash,criado_em:agora,expira_em:new Date(+agora+VALIDADE_MINUTOS*60000),finalidade:'primeiro_acesso',canal:'email_pendente'},trx);
            return {id,usuario};
        });
        if (!resultado) return criarResposta('NAO_AUTORIZADO');
        try {
            await enviarConviteFuncionario({email:resultado.usuario.email,nome:resultado.usuario.nome,codigo,validadeMinutos:VALIDADE_MINUTOS});
            const atualizado = await db('tbl_recuperacao_senha').where({id:resultado.id,canal:'email_pendente'}).whereNull('usado_em').update({canal:'email'});
            if (!atualizado) return criarResposta('CODIGO_FUNCIONARIO_SUBSTITUIDO');
        } catch (_) {
            await recuperacoes.marcarComoUsada(resultado.id).catch(()=>{});
            return criarResposta('CODIGO_FUNCIONARIO_EMAIL_FALHOU');
        }
        return criarResposta('CODIGO_FUNCIONARIO_ENVIADO',{codigo_enviado:true,validade_minutos:VALIDADE_MINUTOS});
    } catch (erro) { return criarErroInterno(erro,'codigo_funcionario'); }
}
module.exports = {gerarNovoCodigo,gerarCodigo,VALIDADE_MINUTOS};
