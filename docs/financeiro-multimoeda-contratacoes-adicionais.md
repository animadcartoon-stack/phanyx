# Etapa 3B1 — cursos livres e combos/modalidades

Estende a moeda aos novos vínculos de cursos livres, à renovação de períodos e aos combos/modalidades, inclusive ofertas avulsas por vínculo direto. Cada oferta usa curso > polo da turma > instituição. Combos com moedas divergentes (inclusive mistura de BRL e legado não classificado) são recusados. Renovação preserva a moeda original, inclusive null; não reclassifica históricos. Moedas diferentes de BRL permanecem bloqueadas. A gravação de matrícula e lançamentos permanece na transação original. A configuração monetária não converte preços. Não altera regras de desconto, precisão ou parcelas atuais.

Sem migração, sem mudança de Asaas/PIX. Checkout online, rematrícula semestral, edição e reatribuição financeira, contratos e demais rotinas permanecem pendentes; não há bloqueio universal de operação estrangeira. Testes unitários do novo núcleo não substituem testes gerais de integração e compilação. Revisar antes de merge.
