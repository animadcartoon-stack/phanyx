#!/usr/bin/env node
// Inventário local: não abre .env, não conecta ao banco, não grava no repositório.
const {spawnSync}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const root=process.cwd();
const result=spawnSync('git',['ls-files','-z','app','lib','components','prisma'],{cwd:root,encoding:'utf8',maxBuffer:32*1024*1024});
if(result.status!==0)throw Error('Execute dentro do repositório PHANYX.');
const patterns={brlFixo:/currency\s*:\s*["']BRL["']|toLocaleString\(\s*["']pt-BR["']|R\$/g,escritaFinanceira:/\b(?:matricula|lancamentoFinanceiro|pagamento|caixa|movimentoCaixa|cobrancaFinanceira|cobranca|contrato|curso)\.(?:createMany|create|upsert|updateMany|update)\s*\(/g,agregacaoFinanceira:/\b(?:lancamentoFinanceiro|pagamento|caixa|movimentoCaixa|cobrancaFinanceira)\.(?:aggregate|groupBy)\s*\(/g};
const achados=[];
for(const file of result.stdout.split('\0').filter(f=>/\.(?:ts|tsx|js|jsx|prisma)$/.test(f))){const s=fs.readFileSync(path.join(root,file),'utf8');for(const [tipo,re] of Object.entries(patterns)){re.lastIndex=0;const n=[...s.matchAll(re)].length;if(n)achados.push({tipo,arquivo:file,ocorrencias:n});}}
console.log(JSON.stringify({observacao:'Inventário heurístico: cada caminho precisa ser revisado; não comprova cobertura integral.',totalArquivos:new Set(achados.map(x=>x.arquivo)).size,achados},null,2));
