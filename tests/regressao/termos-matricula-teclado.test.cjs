const test=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');
require('ts-node').register({transpileOnly:true,compilerOptions:{module:'CommonJS',moduleResolution:'node'}});
const {ajusteTeclaParagrafo,recuoEmCm}=require('../../lib/termos-matricula/teclado.ts');
test('Tab cria recuo real de primeira linha e respeita limite',()=>{let attrs={};for(let i=0;i<6;i++)attrs={...attrs,...ajusteTeclaParagrafo('Tab',false,attrs)};assert.ok(Math.abs(recuoEmCm(attrs.primeiraLinha)-5)<0.001);assert.ok(Math.abs(recuoEmCm(ajusteTeclaParagrafo('Tab',false,{}).primeiraLinha)-1.25)<0.001);});
test('Shift Tab reduz recuo sem valor negativo',()=>{assert.deepEqual(ajusteTeclaParagrafo('Tab',true,{primeiraLinha:'10pt'}),{primeiraLinha:'0pt'});});
test('Backspace remove recuos antes de devolver controle ao editor',()=>{assert.deepEqual(ajusteTeclaParagrafo('Backspace',false,{primeiraLinha:'35pt',recuoEsquerdo:'20pt'}),{primeiraLinha:'0pt'});assert.deepEqual(ajusteTeclaParagrafo('Backspace',false,{recuoEsquerdo:'20pt'}),{recuoEsquerdo:'0pt'});assert.equal(ajusteTeclaParagrafo('Backspace',false,{}),null);});
test('atalhos de termo preservam tabelas listas e selecao de texto',()=>{const s=fs.readFileSync('components/documentos/EditorTemplatePHANYX.tsx','utf8');assert.ok(s.includes('if (modoTermo && !event.isComposing'));assert.ok(s.includes('if (emTabela || emLista) return false'));assert.ok(s.includes('empty && $from.parentOffset===0'));});

test('Backspace reduz recuo em passos de 1,25 cm',()=>{let attrs={primeiraLinha:'106.3pt'};for(const cm of [2.5,1.25,0]){attrs={...attrs,...ajusteTeclaParagrafo('Backspace',false,attrs)};assert.ok(Math.abs(recuoEmCm(attrs.primeiraLinha)-cm)<0.002);}});
