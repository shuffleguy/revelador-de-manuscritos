# Revelador de manuscritos

[![Verificação](https://github.com/shuffleguy/revelador-de-manuscritos/actions/workflows/ci.yml/badge.svg)](https://github.com/shuffleguy/revelador-de-manuscritos/actions/workflows/ci.yml)

Programa para ler fotos e microfilmes de documentos antigos, como assentos paroquiais. Funciona **offline**: nenhuma imagem sai do computador.

- **Filtros combináveis:** tirar a tinta do verso (com alinhamento automático da página anterior), remover fundo, tirar borrões e manchas, nitidez, contraste local, níveis, preto e branco, negativo e cor falsa.
- **Recorte:** detecta a página (ou cada página de um livro aberto), corrige a perspectiva e endireita as linhas.
- **Leitura:** régua que para sobre cada linha de texto e lupa.
- **Transcrição:** texto ao lado da imagem, com a régua acompanhando cada linha; exporta PDF com a imagem tratada e a transcrição.

## Usar no Windows

1. Na página **[Releases](https://github.com/shuffleguy/revelador-de-manuscritos/releases)**, baixe `Revelador-Windows.zip`.
2. Descompacte e abra `Revelador de manuscritos.exe`. Não há instalação.

Na primeira vez, o Windows pode mostrar "O Windows protegeu o computador", porque o executável não tem assinatura digital: clique em **Mais informações → Executar assim mesmo**. O programa usa o Microsoft Edge WebView2, que já vem no Windows 10 e 11 atualizados; se a janela não abrir, instale o [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/).

## Estrutura

```
src/
  index.html                 casca da página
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
      alignment/             alinhamento da página anterior
      reading/               detecção de linhas
      transcription/         âncoras de linha
    services/                sessão de processamento, cliente do Worker, leitura de imagens
    workers/                 Web Worker de processamento
    infrastructure/          salvar arquivos, PDF, armazenamento, plataforma
    controllers/             casos de uso (AppController)
    ui/                      componentes e painéis
    sample/                  imagem de exemplo
tests/unit/                  testes (node --test)
scripts/                     servidor de desenvolvimento
docs/                        arquitetura e desenvolvimento
```

## Documentação

- [Arquitetura e padrões de projeto](docs/ARCHITECTURE.md)
- [Desenvolvimento, testes e versões](docs/DEVELOPMENT.md)
- [Como contribuir](CONTRIBUTING.md)
- [Histórico de mudanças](CHANGELOG.md)
- [Componentes de terceiros](THIRD_PARTY_NOTICES.md)
