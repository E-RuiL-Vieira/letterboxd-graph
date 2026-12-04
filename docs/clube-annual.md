# Pacote anual — Wrapped + Gabi de Ouro

Edite somente o JSON da raiz clube-annual.json para cada edição:
- year: ano analisado (ano de registro no diário, não ano de lançamento).
- filmListPath: caminho ou URL da lista oficial Letterboxd, por exemplo /usuario/list/clube-2030/detail/.
- members: lista de objetos username (Letterboxd) e name (nome de exibição e pasta).
- trophyPath: caminho opcional do PNG recortado e transparente para execução local.

O clube-members.txt continua sendo a lista do dashboard. A configuração anual é isolada por CLUBE_ANNUAL_CONFIG no job; não muda o TXT, o dashboard publicado nem os dados versionados. O workflow manual usa checkout temporário e não faz push.

## Troféu privado

Como o repositório é público e o troféu contém a imagem de uma pessoa, não coloque o PNG no Git público. Uma única vez, configure o Actions repository secret CLUBE_TROPHY_BASE64 com o texto base64 do troféu recortado e transparente (PNG ou WebP, dentro do limite de 48 KB do GitHub). O script prepare-clube-trophy.py decodifica o segredo sem imprimi-lo e gera o PNG temporário. O mesmo arquivo também pode ser fornecido localmente em trophyPath. Nunca registre o conteúdo do segredo em logs. O artefato final inclui a imagem nas apresentações, portanto trate-o como documento interno.

## Gerar

1. Atualize clube-annual.json e salve na branch que contém o workflow.
2. Actions → Clube annual package → Run workflow. Se a ação não aparecer por estar somente na branch de desenvolvimento, integre a mudança à branch padrão quando estiver pronto.
3. Deixe refresh_data marcado para coletar todos os diários configurados, a lista oficial e enriquecer TMDB (usa o secret TMDB_API_READ_ACCESS_TOKEN existente). Desmarque apenas para repetir uma edição cujo snapshot já esteja no checkout. Sem snapshot válido, a execução falhará.
4. Ao terminar, baixe o único artifact Clube-do-Filme-ANO-SPOILERS. O GitHub fornece o ZIP com:

    Gabi-de-Ouro-ANO-SPOILERS.pptx
    Wrapped-ANO-Todos-os-filmes.pptx
    Wrapped-ANO-Filmes-do-Clube.pptx
    Wrapped/
      Nome/
        Wrapped-ANO-Nome.pdf
        Cartao-individual.png

O Gabi de Ouro usa a geometria da v9, com dois troféus simétricos, nome e detalhes centralizados, quatro slides por prêmio e Membro de Ouro no fim, sem áudio. Os dois Wrappeds são calculados com filtros separados; os mapas são exportados por recorte e por membro. PDF individual é convertido via LibreOffice e validado por número de páginas. O ZIP não contém PPTX individuais temporários, manifestos de spoilers separados ou dados intermediários.

O workflow não dispara em push, para evitar gerar apresentações sem solicitação. Os workflows do dashboard continuam independentes. A ação usa a configuração anual sem editar o Drive. Os dados podem incluir metadados ausentes e snapshots desatualizados quando a coleta retorna fallback; confira a cobertura e as datas nos gráficos.
