# Roadmap aprovado — Clube do Filme

Decisão de 2026-12-01, atualizada com a seleção adicional de 10 prêmios e 5 conteúdos do Wrapped. Este documento é a referência versionada do planejamento. Fases 1–6 mantêm o escopo já definido; não confundir implementação com validação/publicação confirmada.

## Fases 7–16

| Fase | Escopo | Prioridade |
|---|---|---|
| 7 | Novas análises e gráficos no dashboard, incluindo dendrograma | Alta |
| 8 | Enriquecimento TMDB: elenco, créditos técnicos, pôsteres e cobertura; preservar cache e revisões | Alta |
| 9 | Motor de premiação com exclusivamente as 29 categorias aprovadas abaixo | Alta |
| 10 | Os Inseparáveis | Alta |
| 11 | Arqui-inimigos | Alta |
| 12 | Advogado do Diabo | Alta |
| 13 | Pior Gosto | Média |
| 14 | Inimigo do Consenso | Pulada (solução externa em uso) |
| 15 | O Equilibrado | Adiada por tempo indeterminado; pular nesta etapa |
| 16 | Mau Coração | Aprovada; após a fase 13, pulando 14 e 15 |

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

### Progresso da implementação da fase 7

- 7.1–7.5: implementadas; testes unitários e de navegador aprovados nas execuções anteriores (incluindo 46779275299 para 7.5).
- 7.6: implementada na branch de desenvolvimento: mapa coroplético Natural Earth 1:110m, ranking de países e ranking de avaliações por categoria; testes unitários e de navegador aprovados (46779697703 e 46779688553); somente publicação online pendente.
- Mapa: frequência ponderada de visualizações, dividida entre coproduções; intensidade relativa ao maior percentual, transformação por raiz quadrada; países sem polígono permanecem na distribuição tabular. Geometrias Natural Earth incorporadas localmente (domínio público).
- Ranking de categorias: média por filme, última avaliação válida por integrante, mínimo de três filmes distintos avaliados por categoria.
- A publicação online continua bloqueada pela configuração do GitHub Pages; os artefatos de demonstração continuam independentes. Não promover para main antes da validação.

### Adiados explicitamente
Rede/grafo de conexões cinematográficas, Sankey, treemap e curva de acumulação de diversidade. Retomar apenas em fase posterior; o dendrograma e o mapa de afinidades não estão adiados.

## Fase 8 — enriquecimento de créditos
- 8.1 e 8.2: implementação inicial conjunta de elenco e equipe, deduplicados por ID TMDB. Elenco preserva personagens, ordem e código de gênero informado pelo TMDB (sem inferência por nome ou imagem); equipe preserva todos os cargos/departamentos e subconjuntos de roteiro, fotografia, montagem, produção e composição musical.
- Créditos de TV são da série, não inventário de todos os episódios. Respostas ausentes/inválidas não equivalem a elenco vazio. Cache distingue versão de créditos e mantém a identificação original; migração por endpoint de créditos do ID já resolvido, sem nova pesquisa quando o fingerprint não mudou. Falhas preservam os metadados anteriores e são relatadas. Cobertura por campo e número de migrações são contabilizados.
- 8.1–8.2: testes 12/12 e migração real concluída (run 46780824345); 1.809 créditos obtidos, zero falhas de migração, 287 obras sem identificação confirmada.
- 8.3: implementação inicial de catálogo de pôsteres a partir do posterPath já armazenado; manifesto poster-catalog.json com cobertura, miniaturas w342, imagens w780 e originais, galeria de até 12 filmes mais vistos por recorte, fallback, atribuição TMDB e testes. Sem novas buscas por filme nem download em massa das imagens; exportação local para slides fica na fase 12. Catálogo real gerado: 1.803 pôsteres para 2.096 títulos (1.809 identificados; seis identificados sem pôster válido e 287 sem identificação confirmada). Testes do catálogo, build e navegador aprovados nas execuções 46782924723, 46782935051 e 46782924710; publicação online ainda pendente. Revisão adicional: armazenar configuração de tamanhos do CDN retornada pela API na atualização normal do cache, com fallback seguro para caches legados; revisão de tamanhos aprovada (46783350737 e 46783350740).
- 8.4: atualização direta de identificações expiradas por ID (90 dias), nova tentativa de ambiguidades e não identificados (7 dias), adiamento de novas tentativas por 24h após falhas, exclusões manuais mantidas até mudança de fingerprint ou --force, --plan sem credencial, contagem de consultas lógicas e timestamp estável quando não há mudança. Cache serializado de forma compacta por entrada, com limite de segurança de 95 MiB. Revisão pendente de validação. A execução anterior já confirmou 2.096 reaproveitamentos e zero consultas por filme.
- 8.5–8.6: alterações concorrentes na branch já geraram catálogo de profissionais e auditoria inicial (metadata-audit.json); validação específica permanece pendente. Premiações (9) permanecem em etapa própria.

- 8.6: auditoria automática conservadora: nova busca sem filtro de ano e paginação ampliada dos pendentes, mantendo exigência de título e ano exatos e candidato único; casos de diferença de ano ou múltiplas correspondências continuam para revisão. Relatório de identidade, duplicidades e créditos; execução concluída (run 46784517194): 287 tentativas, 2.068 requisições de enriquecimento, zero novas correspondências seguras, zero falhas; 151 ambíguos e 136 sem correspondência, 1.809 identificados (86,31%). Auditoria estrutural: zero inconsistências e zero identidades TMDB duplicadas. Manter pendentes para revisão humana opcional; não forçar cobertura.

## Fases 9 e 11 — Wrapped + Gabi de Ouro
Escopo fechado de premiação (29 categorias). Somente as 29 categorias abaixo foram aprovadas: 23 prêmios de integrantes/duplas, 3 de filmes e 3 de elenco/equipe. As demais opções não selecionadas permanecem fora do escopo atual. Nenhuma premiação artística por votação foi acrescentada.

| ID | Prêmio (nome aprovado) | Critério aprovado |
|---|---|---|
| 01 | Membro de Ouro | Maior participação na temporada oficial |
| 02 | Maior Desocupado | Maior tempo acumulado assistindo a filmes |
| 03 | Maior Desocupado (em dias) | Maior quantidade de dias ativos no Letterboxd (dias com registros de diário) |
| 04 | Maior Diversidade de décadas | Maior diversidade de décadas |
| 05 | Maior Diversidade de países | Maior diversidade efetiva de países |
| 06 | Maior Diversidade de gêneros | Maior diversidade efetiva de gêneros |
| 07 | Fã De Filme Velho | Menor mediana dos anos de lançamento |
| 08 | Cérebro de TIktok | Maior mediana dos anos de lançamento |
| 09 | Almas Gêmeas | Dupla com maior correlação de notas |
| 10 | Os Inseparáveis | Dupla com maior similaridade de repertório |
| 11 | Arqui-inimigos | Dupla com menor correlação de notas |
| 12 | Advogado do Diabo | Maior diferença positiva em filmes mal avaliados pelos demais |
| 13 | Pior Gosto | Maior diferença negativa em filmes bem avaliados pelos demais |
| 14 | Inimigo do Consenso | Maior divergência média em relação aos outros membros |
| 15 | O Equilibrado | Menor dispersão das notas, com amostra suficiente |
| 16 | Mau Coração | Maior tendência de avaliar abaixo dos demais |
| 17 | Bom Coração | Maior tendência de avaliar acima dos demais |
| 18 | Maior taxa de revisualizações | Maior taxa de filmes reassistidos |
| 19 | Ator Mais Presente | Maior quantidade de filmes distintos no repertório |
| 20 | Gosto mais cult | Menor popularidade mediana dos filmes assistidos |
| 21 | Gosto mais próximo | Maior proximidade com as notas médias dos demais |
| 22 | Fã | Maior concentração do repertório em um diretor |
| 23 | Cult Classic | Filme pouco popular mais bem avaliado |
| 24 | Injustiçado pelo Público | Maior diferença positiva em relação ao TMDB |
| 25 | Superestimado pelo Público | Maior diferença negativa em relação ao TMDB |
| 26 | Atriz Mais Presente | Maior quantidade de filmes distintos no repertório |
| 27 | Profissional mais frequente no repertório | Profissional com maior frequência de aparições |
| 28 | Menor duração mediana | Menor duração mediana dos filmes assistidos |
| 29 | Maior duração mediana | Maior duração mediana dos filmes assistidos |

Metodologia proposta (parâmetros a validar): temporada como janela de observação; MVP sobre lista oficial, demais sobre diário da temporada, oferecer recortes claros; dias únicos, duração conhecida somada por visualização com cobertura; décadas por diversidade efetiva Shannon; pares com ao menos 10 notas comuns para Pearson, Jaccard sobre filmes distintos; viés usando última nota por filme/membro e média leave-one-out; diferença positiva/negativa em filmes com média dos outros abaixo/acima de limiares definidos antes de calcular; taxa de revisualização com denominador explícito; elenco identificado por ID TMDB e contagem de filmes distintos, não de visualizações; preservar empates e ausência de elegíveis, não forçar vencedores. Nomes editoriais aprovados no checkpoint anterior à fase 11; critérios preservados, limites estatísticos ainda configuráveis.

### Fase 9 — implementação inicial do motor

Motor determinístico das 29 categorias, com saída anual awards.json, fonte do cache/diários, amostras, cobertura, empates e ausência de elegíveis; sem interface de premiação (fase 11). Parâmetros provisórios configuráveis: 20 filmes e 70% de cobertura de metadados, 10 notas em comum para Pearson, 10 comparações leave-one-out, 5 comparações condicionais (notas dos pares <=2,5 ou >=4), 4 avaliadores por filme, 100 votos TMDB, 3 filmes por profissional. Cult Classic: quartil inferior de popularidade no repertório da temporada; não forçar diferença positiva/negativa inexistente. Diversidade e medianas por filme distinto, tempo por visualização, revisualizações a partir do histórico disponível e flag. Profissional mais frequente no repertório: profissional com mais filmes distintos do repertório coletivo, independentemente de múltiplos cargos; definição operacional provisória. Metadados marcados stale excluídos. Resultados ainda sujeitos a validação; não declarar vencedores definitivos antes da auditoria.

### Complemento metodológico para os novos prêmios (propostas a validar)
- Popularidade TMDB: registrar data do snapshot e cobertura; definir limiar de baixa popularidade para Cult Classic e amostra mínima de avaliações.
- Injustiçado pelo Público e Superestimado pelo Público: comparar notas na mesma escala (TMDB dividido por dois), exigir amostra mínima de avaliações/votos; não forçar vencedor se não houver diferença no sentido requerido.
- Gosto mais próximo: menor diferença absoluta média em relação à média dos outros membros sobre os mesmos filmes, excluindo a própria nota.
- Fã: concentração por diretor no repertório, com denominador, cobertura e regra de codireção explícitos.
- Gosto mais cult, Menor duração mediana e Maior duração mediana: medianas de metadados válidos; explicitar amostra e cobertura.
- Ator/Atriz Mais Presente: contar filmes distintos por ID TMDB; Profissional mais frequente no repertório: frequência de aparições/créditos, com regra de deduplicação a validar. Não inferir gênero por nome ou imagem; explicitar classificação e dados ausentes.

## Wrapped, Gabi de Ouro e slides
Checkpoint editorial aprovado: 2026 na apresentação, todas as temporadas no site. A fase 10 passou nos testes gerais e de navegador (46785997034, job preview); publicação ainda bloqueada.

Retrospectiva anual coletiva e individual: números do ano, participação, frequência mensal, distribuição de notas, décadas, países, gêneros, diretores, DNA, correlação, afinidades/dendrograma, comparação clube vs fora, descobertas, filmes consensuais/controversos como análises (não premiação), revelação das 29 categorias aprovadas. Exportação automatizada para slides e cartões em fase própria. Não usar dados inventados.

### Conteúdos adicionais aprovados (sem premiação)

| Conteúdo | Descrição |
|---|---|
| Calendário de atividade coletiva | Heatmap diário das visualizações durante o ano |
| O filme mais antigo e o mais recente | Extremos cronológicos do repertório |
| Tempo médio de duração dos filmes | Perfil de duração do repertório |
| Nossa relação com o cinema popular | Distribuição da popularidade dos filmes |
| Pôsteres dos filmes mais marcantes | Galeria visual da retrospectiva |

As cinco adições integram também a apresentação anual quando aplicáveis. Pôsteres dependem de metadados e atribuição apropriada do TMDB. Nenhuma outra sugestão foi incluída; as análises sofisticadas continuam adiadas.

## Fase 10 — páginas individuais

Implementar página compartilhável por integrante do roster, com seleção de temporada e escopo (clube, fora do clube, ambos ou histórico completo), indicadores, participação oficial, distribuição de notas, atividade mensal, décadas, diversidade de gêneros/países/diretores, filmes favoritos e pôsteres, comparação com demais integrantes e navegação entre perfis e dashboard. Usar dados reais, cobertura explícita e estados vazios; não divulgar vencedores das premiações nesta fase.

## Fase 11 — implementação

Retrospectiva e página anual de premiações implementadas no site (commit 70106941); nomes aprovados e dados recalculados com o snapshot TMDB final de 2026-12-02T01:11:50.864Z, 29 categorias elegíveis em cada temporada. Página coletiva e individual com escopo, calendário, extremos, duração, popularidade, pôsteres, DNA, correlações, dendrograma e revelação por cartão. Ocultação visual de vencedores não equivale a sigilo do JSON estático. Verificação de navegador e publicação final ainda pendentes.

## Fase 12 — slides e exportação independente dos gráficos

**Checkpoint aprovado antes da fase 11:** apresentação de 2026 somente; site com todas as temporadas disponíveis, separadas por ano. Os 29 nomes aprovados constam na tabela acima. Preservar IDs, critérios e parâmetros; não gerar slides de outros anos nem criar categorias adicionais sem aprovação.

Manter a geração automática da apresentação anual, conforme o planejamento anterior. Além dos slides, gerar uma pasta independente com os gráficos da retrospectiva anual, coletivos e individuais quando aplicável, para reutilização manual em outras plataformas (Canva, Google Slides, PowerPoint etc.). A pasta deve ser gerada mesmo sem montar a apresentação automática.

### 12.1 — identidade visual aprovada

Wrapped 2026: identidade editorial Letterboxd, fundo #14181C, verde #00E054, laranja #FF8000, azul #40BCF4; logo oficial para fundo escuro (https://letterboxd.com/about/brand/), link para Letterboxd e aviso de não afiliação. Gabi de Ouro: gala Oscar/Globo de Ouro, tapete vermelho, dourado, festa e balada com brilho e neon; nomes dos vencedores em letras garrafais. Nomes de exibição apenas nas apresentações e seus gráficos: gabimac_/gabimacs_ = Gabi, PrinceOfUnivers = Prince, unterk = Cath, zade = Helô, pzv = Pedro, foxdie_ = Thiago, ruielv = Ruri, Arjuna196 = Arjuna. Não alterar usernames do roster.

### 12.2 — exportação independente (implementação inicial)

Workflow Clube chart exports, padrão 2026, tema claro ou escuro. Captura os gráficos reais do dashboard, Wrapped e páginas individuais em PNG 2x, SVG autônomo para gráficos vetoriais existentes, pasta coletiva e por integrante, manifesto com fontes, títulos, recortes e textos de cobertura, e pasta separada de premiações SPOILERS. Geração do ZIP pelo artefato de Actions, sem criar slides. Galerias de pôsteres e recursos visuais remotos permanecem para 12.3. Exportação validada (run 46787557399): 284 PNG, 43 SVG, 8 integrantes, 2 painéis vazios; ZIP de 23.473.011 bytes, artifact 15559264200. Testes de navegador da fase 11 aprovados (run 46787557218, job preview); publicação ainda bloqueada.

### 12.3 — recursos visuais (implementação inicial)

Workflow Clube visual assets, padrão 2026: pôsteres individuais de alta resolução w780 quando disponível, catálogo de arquivos deduplicados, listas coletivas (lista oficial, destaques, extremos, consenso e controvérsia) e individuais (mais vistos, favoritos e extremos), recursos dos três prêmios de filmes em pasta SPOILERS separada. Download somente do CDN TMDB validado, dimensões e origem no manifesto, falhas/ausências registradas sem imagens inventadas. ZIP independente dos gráficos e dos slides; validado no run 46788225900: 144/164 pôsteres regulares baixados, 20 ausentes, zero falhas; 3/3 pôsteres de prêmios baixados; artifact 15558634571.

### 12.4 e 12.5 — geração conjunta (implementação inicial)

Workflow Clube presentations 2026 gera dois PPTX 16:9 separados, com o mesmo snapshot de dados/gráficos/recursos visuais. Wrapped: estética Letterboxd, logo oficial, retrospectiva coletiva e perfis dos oito membros, gráficos e pôsteres. Gabi de Ouro: capa e exatamente dois slides por categoria (categoria sem resultado, depois revelação), total 59 slides; Membro de Ouro obrigatoriamente último (ID 01), sem slide posterior. Nas revelações, nome(s) em destaque, ranking do critério exato e gráfico correspondente reutilizado do Wrapped, explicitamente contextual quando mede outra grandeza; preservar empates e sem elegíveis. Resultado separado em artefato SPOILERS. Validar arquivo, quantidade e ordenação; revisão visual e automação final 12.6 pendentes.

Organização técnica:
- Pasta por temporada, por exemplo `exports/wrapped/2026/graficos/`, com subpastas de gráficos coletivos, individuais (por integrante) e de premiações quando aplicável.
- Exportar cada gráfico separadamente em PNG de alta resolução e SVG quando o gráfico for vetorial e o formato for compatível; preservar títulos, legendas, unidades e legibilidade.
- Usar nomes descritivos e consistentes, registrar recorte, fonte, parâmetros e cobertura em um índice/manifesto; considerar disponibilizar a pasta também em ZIP como artefato do workflow.
- Usar os mesmos dados e cálculos dos slides e do dashboard, sem inventar resultados; gráficos sem amostra suficiente devem ser identificados como tais.
- Incluir todos os gráficos pertinentes já aprovados para o Wrapped, sem antecipar as quatro análises sofisticadas adiadas. Não exigir que o usuário utilize os slides automáticos para acessar os gráficos.

## Fases 14 e 15 — alteração de prioridade aprovada

- Fase 14: pular a implementação do sistema próprio de votação de premiações, pois a votação já está em curso usando Google Forms. Manter os 29 prêmios estatísticos aprovados nas fases 9 e 11; não pressupor integração automática com o Forms nem alterar a votação existente.
- Fase 15: pular recomendações personalizadas por enquanto; manter apenas o registro histórico da fase para eventual retomada mediante nova aprovação.
- Preservar a numeração original para evitar ambiguidades com commits e referências anteriores. A sequência ativa após a fase 13 passa diretamente à fase 16. A votação temática semanal da fase 16 é distinta da votação de premiações e continua aprovada.

## Fase 16 — Sistema de indicação de filmes e votação temática

Escopo aprovado em 2026-12-01. Fase futura, independente da votação de premiações atualmente realizada no Google Forms (fase 14 pulada). Não altera as 29 categorias aprovadas nem antecipa implementação.

### Participantes e permissões

- Clube com centenas de pessoas: cadastro livre, sujeito à aprovação; autenticação por link individual enviado ao e-mail (magic link). Qualquer integrante aprovado pode indicar filmes e votar, inclusive na própria indicação.
- Apenas administradores autorizados podem criar temas/enquetes. Esta regra final prevalece sobre a opção inicial de criação por qualquer integrante cadastrado. Não pressupor que o proprietário do projeto seja administrador das enquetes.
- Administradores podem delegar ou compartilhar a administração da enquete com outros integrantes autorizados; definir regras, moderar candidatos, abrir/encerrar votação e resolver empates. Aprovação de cadastros e atribuição de permissões devem ser controladas por administradores autorizados.
- Os administradores compartilham manualmente os links das enquetes no grupo do Telegram. Não implementar notificações automáticas de abertura ou encerramento nesta fase.
- Não exigir acesso ao GitHub, código ou credenciais TMDB para administrar ou participar.

### Fluxo semanal

1. Administrador cria o tema, descreve critérios, define prazos de indicação/votação, limite de duração e limite de indicações, quando aplicável.
2. Integrantes pesquisam filmes pelo TMDB, selecionam a obra correta e registram indicações, com justificativa opcional. Deduplicar por ID TMDB (filmes), independentemente do idioma do título.
3. Administrador revisa os filmes, aprova os elegíveis, rejeita ou retira os que não se adequam ao tema, registra justificativa de rejeição e verifica o limite de duração. Alertar ou bloquear filmes já exibidos pelo clube conforme a configuração.
4. Administrador seleciona os candidatos aprovados, define número de votos por integrante de acordo com a quantidade de filmes, modalidade e demais regras e abre a enquete.
5. Integrantes votam em uma interface responsiva. Permitir alteração do voto até o encerramento e voto na própria indicação.
6. Encerrar manualmente ou no prazo definido; apurar votos. Se houver empate, o administrador escolhe naquele momento o método de desempate (não exigir escolha antecipada): segundo turno, sorteio automático, decisão administrativa, menor duração ou maior avaliação TMDB. Registrar método, decisão e resultado no histórico, sem alterar os votos originais.
7. Exibir resultado final, permitir exportação como imagem e preservar histórico de temas, candidatos e vencedores. Incluir vencedor na lista oficial do clube somente após confirmação administrativa; vitória não equivale a exibição efetiva.

### Configuração por enquete

| Configuração | Decisão |
|---|---|
| Modalidade | Voto único ou múltiplo, escolhas de peso igual; voto preferencial fora do escopo inicial |
| Quantidade de votos | Administrador escolhe N após conhecer os candidatos, podendo definir até N ou exatamente N; validar N contra a quantidade de candidatos |
| Duração máxima | Configurável; ausência de duração exige revisão, não presumir elegibilidade |
| Número de indicações e vencedores | Configurável pelo administrador |
| Prazos | Indicação e votação, com encerramento automático |
| Resultados | Administrador escolhe visibilidade em tempo real ou após encerramento |
| Identidade dos votantes | Administrador escolhe votos individuais secretos ou públicos |
| Identidade de quem indicou | Administrador escolhe visível ou oculta |
| Filme já exibido | Administrador escolhe alerta ou bloqueio |
| Desempate | Escolhido pelo administrador somente quando houver empate; registrar resolução |
| Alteração de voto | Permitida até o encerramento |
| Voto na própria indicação | Permitido |
| Justificativa de indicação | Opcional |

Proposta de integridade a validar na implementação: publicar regras e congelar candidatos/regras ao abrir a votação; se alteração essencial for necessária, reiniciar a votação com registro e aviso na interface. Não revelar identidade em votação secreta nem permitir inferência por resultados intermediários.

### Interface de indicação e votação

- Pesquisa TMDB com títulos traduzidos, originais e alternativos; cards com pôster, ano, título em português brasileiro, título em inglês e título original. Não inventar traduções; sinalizar campos ausentes e utilizar fallback identificado.
- Detalhes expansíveis: diretor, sinopse, nota do público TMDB, número de votos no TMDB, duração, gêneros, países, justificativa de indicação e responsável pela indicação quando autorizado.
- Disponibilidade em serviços de streaming: incluir, considerando região (Brasil como padrão sugerido), atualização, atribuição e ausência de dados; não prometer disponibilidade em tempo real.
- Mostrar quais integrantes já assistiram a cada filme, quando houver histórico vinculado e autorizado, distinguindo ausência de registro de confirmação de que não assistiu. Reutilizar histórico do dashboard sem limitar participação aos membros originalmente monitorados.
- Interface mobile-first, seleção visível e contador de votos, revisão e confirmação da escolha, resultados e histórico. Exportar resultado em imagem respeitando configurações de privacidade.

### Arquitetura e segurança

Frontend integrado ao site; backend e banco persistente necessários para autenticação, autorização, indicações, votos e apuração. Avaliar Supabase/PostgreSQL e funções de backend, sem decisão definitiva de fornecedor nesta etapa. TMDB acessado por servidor com credencial protegida, cache, limites de requisição e atribuição de dados, imagens e disponibilidade de streaming conforme termos aplicáveis.

Permissões validadas no servidor, um voto lógico por conta/enquete (atualizável até o prazo), restrições contra duplicatas, validação transacional das escolhas e dos prazos, proteção contra abuso, trilha de auditoria administrativa, privacidade de e-mails e votos secretos, testes de concorrência e capacidade para centenas de participantes. O link compartilhado no Telegram não substitui autenticação nem autorização.

### Subfases aprovadas

| Subfase | Implementação |
|---|---|
| 16.1 | Arquitetura, banco de dados e autenticação por magic link; cadastro e aprovação |
| 16.2 | Permissões, administração descentralizada e delegação |
| 16.3 | Criação dos temas semanais por administradores e configuração das regras |
| 16.4 | Pesquisa TMDB e indicação de filmes, deduplicação, justificativas e metadados |
| 16.5 | Curadoria, aprovação e rejeição de candidatos, limites de duração e regras temáticas |
| 16.6 | Interface visual de votação responsiva, detalhes, streaming e compartilhamento por link no Telegram |
| 16.7 | Motor de voto único/múltiplo, edição até encerramento, integridade e desempate escolhido após empate |
| 16.8 | Apuração, visibilidade configurável, histórico, confirmação do vencedor e exportação de resultados em imagem |
| 16.9 | Integração com estatísticas e histórico de filmes assistidos, lista oficial após confirmação |
| 16.10 | Testes de segurança, concorrência, usabilidade, escala e publicação |

Status: somente planejamento aprovado. Nenhuma implementação de fase 16 iniciada. Notificações automáticas e votação preferencial não fazem parte desta fase.
