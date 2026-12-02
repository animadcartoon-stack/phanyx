# Progressao academica das turmas

## Objetivo

Permitir que a mesma turma acompanhe os alunos
durante todas as etapas curriculares do curso.

## Regras obrigatorias

1. Preservar o identificador original da turma.
2. Preservar todas as ofertas academicas anteriores.
3. Preservar notas, frequencias, aulas e avaliacoes.
4. Preservar professores e horarios historicos.
5. Criar uma nova TurmaSemestre para cada etapa.
6. Vincular novas ofertas a respectiva etapa.
7. Validar a matriz curricular do curso.
8. Validar o isolamento entre instituicoes.
9. Permitir professores individuais por disciplina.
10. Executar a progressao em transacao atomica.
11. Impedir duplicacao de etapas.
12. Preservar as regras de cursos avulsos.
13. Internacionalizar a interface nos cinco idiomas.
14. Integrar a etapa de destino com a rematricula.
15. Preservar as protecoes de historico existentes.

## Restricao atual

TurmaDisciplina possui unicidade por turmaId e
disciplinaId. Repeticoes da mesma disciplina exigem
tratamento especifico para nao alterar historicos.

## Estrategia

Separar a operacao de progressao da edicao
convencional da turma.

Nao remover ofertas anteriores durante a progressao.

Nao alterar o banco de producao antes da homologacao.

## Condicoes obrigatorias para liberacao

- Manter PHANYX_PROGRESSAO_ACADEMICA desabilitada.
- Validar o encerramento efetivo das ofertas anteriores.
- Validar concorrencia real no PostgreSQL de teste.
- Validar reservas e ofertas compartilhadas.
- Revisar a protecao de exclusao e edicao de turmas.
- Validar compatibilidade dos portais existentes.
- Completar a internacionalizacao dos erros.
- Homologar em turma dedicada antes da liberacao geral.
- Nao executar migracoes destrutivas.
- Nao realizar merge sem validar o isolamento das alteracoes.
