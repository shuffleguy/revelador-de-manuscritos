# *Revelio* — Revelador de manuscritos

[![Versão web](https://github.com/shuffleguy/revelador-de-manuscritos/actions/workflows/pages.yml/badge.svg)](https://shuffleguy.github.io/revelador-de-manuscritos/)
[![Verificação](https://github.com/shuffleguy/revelador-de-manuscritos/actions/workflows/ci.yml/badge.svg)](https://github.com/shuffleguy/revelador-de-manuscritos/actions/workflows/ci.yml)

Programa para ler fotos e microfilmes de documentos antigos, como assentos paroquiais. Funciona **offline**: nenhuma imagem sai do computador.

- **Filtros combináveis:** tirar a tinta que atravessa o papel usando a página anterior (atrás da página esquerda) e a seguinte (atrás da direita), alinhadas sozinhas, com sombra para conferir e ajuste manual; remover fundo, tirar borrões e manchas, nitidez, contraste local, níveis, preto e branco, negativo e cor falsa.
- **Recorte:** detecta a página (ou cada página de um livro aberto), corrige a perspectiva e endireita as linhas.
- **Leitura:** régua que para sobre cada linha de texto e lupa.
- **Pincel de realce:** pinte só a palavra difícil para ver ali a imagem tratada, com o resto da página como na foto.
- **Variantes:** selecione um trecho arrastando (ou toque numa palavra) e veja a seleção em quatro tratamentos lado a lado.
- **Transcrição:** texto numa folha pautada ao lado da imagem, com a régua acompanhando cada linha; exporta PDF com a imagem tratada e a transcrição.
- **Tutorial guiado** na primeira visita, que pode ser revisto pelo botão **?**.

**[Manual de uso, com capturas de tela](docs/manual/README.md)**

## Usar e instalar (recomendado)

1. Abra **https://shuffleguy.github.io/revelador-de-manuscritos/** no Edge ou no Chrome.
2. Clique em **Instalar** (no topo do app ou no ícone de instalação da barra de endereço).

Pronto: o *Revelio* ganha ícone no menu Iniciar e na área de trabalho, abre em janela própria e funciona **sem internet**. Para desinstalar, use **Configurações → Aplicativos** como em qualquer programa. Não há executável para baixar, então o Controle Inteligente de Aplicativos e o SmartScreen não interferem. As atualizações chegam sozinhas na próxima vez que o app abrir com internet.

## Executável para Windows (alternativa)

A página **[Releases](https://github.com/shuffleguy/revelador-de-manuscritos/releases/latest)** também traz `Revelio-Windows.zip`, um `.exe` que abre sem instalação. Ele ainda não tem assinatura digital: em computadores com o Controle Inteligente de Aplicativos ligado, o Windows bloqueia a execução; nos demais, aparece o aviso "O Windows protegeu o computador" (**Mais informações → Executar assim mesmo**).

## Estrutura

```
src/
  index.html                 casca da página
  manifest.webmanifest       dados do app instalável (nome, ícones, cores)
  sw.js                      service worker: uso offline e atualização
  styles/                    tokens, base, layout e componentes
  assets/                    fontes e ícone (uso offline)
  vendor/                    bibliotecas de terceiros (jsPDF)
  app/
    main.js                  raiz de composição
    state.js                 estado inicial
    config/                  receitas e configurações
    core/                    Store, eventos, debounce
    domain/
      imaging/               Raster e algoritmos de imagem
      filters/               contrato, estratégias, registro, pipeline
      geometry/              recorte, homografia, página, inclinação
      alignment/             alinhamento das páginas anterior e seguinte
      reading/               detecção de linhas
      transcription/         âncoras de linha
    services/                sessão de processamento, cliente do Worker, leitura de imagens
    workers/                 Web Worker de processamento
    infrastructure/          salvar arquivos, PDF, armazenamento, plataforma
    controllers/             casos de uso (AppController)
    ui/                      componentes e painéis
    sample/                  imagem de exemplo
tests/unit/                  testes (node --test)
scripts/                     servidor de desenvolvimento e lista de arquivos offline
docs/                        arquitetura e desenvolvimento
```

## Documentação

- [Arquitetura e padrões de projeto](docs/ARCHITECTURE.md)
- [Desenvolvimento, testes e versões](docs/DEVELOPMENT.md)
- [Como contribuir](CONTRIBUTING.md)
- [Histórico de mudanças](CHANGELOG.md)
- [Componentes de terceiros](THIRD_PARTY_NOTICES.md)
