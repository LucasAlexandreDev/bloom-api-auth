/****************************************************************************
 * Objetivo     : verificar a sintaxe de todos os arquivos JavaScript do projeto
 * Desenvolvedor: Lucas Alexandre da Silva
 * Versao       : 3.0.0
 ****************************************************************************/

const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')

const raizProjeto = path.resolve(__dirname, '..')
const pastasIgnoradas = new Set(['node_modules', '.git', 'coverage'])
const arquivosJavaScript = []

const percorrerDiretorio = (diretorio) => {
    for (const item of fs.readdirSync(diretorio, { withFileTypes: true })) {
        const caminho = path.join(diretorio, item.name)
        if (item.isDirectory()) {
            if (!pastasIgnoradas.has(item.name)) percorrerDiretorio(caminho)
            continue
        }
        if (item.isFile() && item.name.endsWith('.js')) arquivosJavaScript.push(caminho)
    }
}

percorrerDiretorio(raizProjeto)

let falhas = 0
for (const arquivo of arquivosJavaScript) {
    try {
        execFileSync(process.execPath, ['--check', arquivo], { stdio: 'pipe' })
    } catch (error) {
        falhas += 1
        process.stderr.write(`\nFalha de sintaxe: ${path.relative(raizProjeto, arquivo)}\n`)
        if (error.stderr) process.stderr.write(error.stderr.toString())
    }
}

if (falhas > 0) {
    console.error(`\nVerificacao concluida com ${falhas} arquivo(s) com erro.`)
    process.exitCode = 1
} else {
    console.log(`Sintaxe validada em ${arquivosJavaScript.length} arquivo(s) JavaScript.`)
}
