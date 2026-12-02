# Roadmap aprovado — Clube do Filme

Decisão de 2026-12-01. Este documento é a referência versionada do planejamento. Fases 1–6 mantêm o escopo já definido; não confundir implementação com validação/publicação confirmada.

## Fases 7–15

| Fase | Escopo | Prioridade |
|---|---|---|
| 7 | Novas análises e gráficos no dashboard, incluindo dendrograma | Alta |
| 8 | Enriquecimento TMDB: elenco, créditos técnicos e cobertura; preservar cache e revisões | Alta |
| 9 | Motor de premiação com exclusivamente as 19 categorias aprovadas abaixo | Alta |
| 10 | Páginas individuais dos membros | Alta |
| 11 | Clube do Filme Wrapped + Awards: retrospectiva coletiva e página de premiação | Alta |
| 12 | Geração automatizada da apresentação anual de slides | Alta |
| 13 | Cartões individuais compartilháveis | Média |
| 14 | Sistema de votação, separado dos prêmios estatísticos; não criar categorias adicionais sem aprovação | Média |
| 15 | Recomendações personalizadas | Média |

## Fase 7 — análises aprovadas

Preservar os gráficos atuais e os filtros de temporada, escopo, integrante, década, diretor, país e gênero. Manter a interface sem os três textos explicativos removidos a pedido do usuário.

- Perfil/DNA cinematográfico: radar de diversidade de gêneros, países, diretores, décadas, exigência e frequência.
- Mapa de afinidades por MDS ou PCA, com distância explicitada.
- Dendrograma hierárquico do grupo (adicional aprovado); usar distância coerente com a afinidade, indicar método e amostra. Sugestão: Jaccard de repertório e distância 1−Jaccard, ligação média; não imputar correlações ausentes.
- Matrizes membro × gênero, diretor e país, em proporção ao repertório.
- Comparação antes/depois do clube: diversidade, décadas, preferências. Descritiva, sem alegar causalidade; requer histórico anterior suficiente e definição transparente do marco inicial.
- Viés individual de avaliação (diferença em relação às notas dos outros membros sobre os mesmos filmes).
- Distribuição de notas por integrante (violino).
- Correlação de Spearman para notas em comum.
- Nota do clube × nota do público TMDB (converter escala 0–10 para 0–5, mostrar votos).
- Nota × popularidade; nota × duração.
- Reavaliações: frequência, mudanças de nota após reassistir.
- Taxa de descoberta de diretores, países e gêneros inéditos no histórico observado.
- Exclusividade de repertório.
- Afinidade com o gosto coletivo (média dos outros membros, excluindo o próprio).
- Gráficos auxiliares para slides: filmes por década, distribuição geográfica por país, rankings de frequência e avaliação.

### Adiados explicitamente
Rede/grafo de conexões cinematográficas, Sankey, treemap e curva de acumulação de diversidade. Retomar apenas em fase posterior; o dendrograma e o mapa de afinidades não estão adiados.

## Fases 9 e 11 — Wrapped + Awards
Escopo fechado de premiação (19 categorias). Não acrescentar prêmios de filmes ou de equipe técnica; somente o prêmio de elenco abaixo foi aprovado.

| ID | Prêmio (nome editorial sugerido) | Critério aprovado |
|---|---|---|
| 01 | MVP do Clube | Maior participação na temporada oficial |
| 02 | Mestre do Tempo | Maior tempo acumulado assistindo a filmes |
| 03 | Cinéfilo de Carteirinha | Maior quantidade de dias ativos no Letterboxd (dias com registros de diário) |
| 04 | Historiador do Cinema | Maior diversidade de décadas |
| 05 | Cidadão do Mundo | Maior diversidade efetiva de países |
| 06 | Camaleão Cinematográfico | Maior diversidade efetiva de gêneros |
| 07 | Arqueólogo do Cinema | Menor mediana dos anos de lançamento |
| 08 | Viajante do Futuro | Maior mediana dos anos de lançamento |
| 09 | Almas Gêmeas Cinematográficas | Dupla com maior correlação de notas |
| 10 | Os Inseparáveis | Dupla com maior similaridade de repertório |
| 11 | Opostos Cinematográficos | Dupla com menor correlação de notas |
| 12 | Advogado do Diabo | Maior diferença positiva em filmes mal avaliados pelos demais |
| 13 | Destruidor de Hypes | Maior diferença negativa em filmes bem avaliados pelos demais |
| 14 | Inimigo do Consenso | Maior divergência média em relação aos outros membros |
| 15 | O Equilibrado | Menor dispersão das notas, com amostra suficiente |
| 16 | Crítico Implacável | Maior tendência de avaliar abaixo dos demais |
| 17 | Coração Generoso | Maior tendência de avaliar acima dos demais |
| 18 | O Nostálgico | Maior taxa de filmes reassistidos |
| 19 | Ator Mais Presente | Maior quantidade de filmes distintos no repertório |

Metodologia proposta (parâmetros a validar): temporada como janela de observação; MVP sobre lista oficial, demais sobre diário da temporada, oferecer recortes claros; dias únicos, duração conhecida somada por visualização com cobertura; décadas por diversidade efetiva Shannon; pares com ao menos 10 notas comuns para Pearson, Jaccard sobre filmes distintos; viés usando última nota por filme/membro e média leave-one-out; diferença positiva/negativa em filmes com média dos outros abaixo/acima de limiares definidos antes de calcular; taxa de revisualização com denominador explícito; elenco identificado por ID TMDB e contagem de filmes distintos, não de visualizações; preservar empates e ausência de elegíveis, não forçar vencedores. Nomes editoriais e limites são sugestões, critérios acima são a decisão do usuário.

## Wrapped e slides
Retrospectiva anual coletiva e individual: números do ano, participação, frequência mensal, distribuição de notas, décadas, países, gêneros, diretores, DNA, correlação, afinidades/dendrograma, comparação clube vs fora, descobertas, filmes consensuais/controversos como análises (não premiação), revelação das 19 categorias aprovadas. Exportação automatizada para slides e cartões em fase própria. Não usar dados inventados.
