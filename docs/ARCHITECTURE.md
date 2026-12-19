# Arquitetura

O *Revelio* — Revelador de manuscritos é um aplicativo web sem framework. A mesma pasta `src/` é distribuída de duas formas: como aplicativo web instalável (PWA) no GitHub Pages, com service worker para uso offline, e como programa de computador com o [Neutralino](https://neutralino.js.org), que só abre uma janela e serve essa pasta. `infrastructure/platform` detecta o ambiente.

## Camadas

```mermaid
flowchart TB
  UI["ui/ — componentes e painéis<br/>(leem o Store, chamam o controlador)"]
  CTRL["controllers/AppController<br/>(casos de uso, Mediator)"]
  STORE["core/Store<br/>(estado único, Observer)"]
  SVC["services/ProcessingClient<br/>(Facade assíncrona)"]
  WORKER["workers/processing.worker<br/>(Command)"]
  SESSION["services/ProcessingSession"]
  DOMAIN["domain/ — imagem, filtros, geometria,<br/>alinhamento, leitura, transcrição<br/>(funções puras, sem DOM)"]
  INFRA["infrastructure/ — salvar, PDF,<br/>armazenamento, plataforma (Adapters)"]

  UI -->|ações| CTRL
  STORE -->|mudanças| UI
  CTRL -->|setState| STORE
  CTRL --> SVC
  CTRL --> INFRA
  SVC -->|postMessage| WORKER
  WORKER --> SESSION
  SESSION --> DOMAIN
```

| Pasta | Responsabilidade | Depende de |
|---|---|---|
| `src/app/domain` | Processamento de imagem, filtros, geometria, alinhamento, detecção de linhas, âncoras da transcrição, variantes do mosaico (`inspection`), código Pix (`donation`). Puro: sem DOM, sem rede, testável no Node. | nada fora de `domain` |
| `src/app/services` | Casos de uso do processamento (`ProcessingSession`), transporte para o Worker (`ProcessingClient`), leitura de arquivos (`ImageLoader`). | `domain` |
| `src/app/workers` | Roda a `ProcessingSession` fora da linha da interface. | `services`, `domain` |
| `src/app/infrastructure` | Tudo que toca o ambiente: salvar arquivos, gerar PDF, `localStorage` e cookie do tutorial (`TourMemory`), Neutralino. | APIs do navegador e da plataforma |
| `src/app/controllers` | Orquestra as ações da pessoa usuária e atualiza o estado. | `services`, `infrastructure`, `domain`, `core` |
| `src/app/ui` | Componentes da tela. Só leem o estado e chamam o controlador. | `core`, `controllers` (por injeção) |
| `src/app/core` | `Store`, `EventEmitter`, `debounce`. | nada |
| `src/app/config` | Receitas, configurações (inclui a chave Pix) e passos do tutorial (`tour.js`). | nada |
| `src/app/main.js` | Raiz de composição: cria tudo e injeta as dependências. | todas |

O pincel de realce (`ui/components/BrushLayer`) compõe a imagem tratada sobre a original por uma máscara em canvas, sem passar pelo Worker; o mosaico (`VariantInspector`) pede ao Worker `processRegion`, que processa só a área tocada, com margem de contexto.

A regra de dependência aponta para dentro: `domain` não conhece ninguém, e a interface nunca chama o domínio diretamente.

## Fluxo de uma mudança

1. A pessoa liga um filtro → `FilterPanel` chama `controller.toggleFilter(id)`.
2. O controlador aplica a regra de exclusividade (`FilterSelection`) e grava os filtros no `Store`.
3. O controlador observa os campos que afetam a imagem e agenda o processamento (com `debounce`).
4. `ProcessingClient.process()` manda o comando ao Worker; a `ProcessingSession` roda o `FilterPipeline`, aplica o recorte e detecta as linhas.
5. O resultado volta como RGBA (transferido, sem cópia), vira JPEG e é gravado no `Store`.
6. `Viewer`, `ReadingRuler` e os painéis reagem às partes do estado que assinaram.

Respostas atrasadas são descartadas por número de sequência: só a última requisição chega à tela.

## Padrões de projeto

| Padrão | Onde | Para quê |
|---|---|---|
| **Strategy** | `domain/filters/strategies/*`, `infrastructure/save/*` (Neutralino, Claude, File System Access, download do navegador) | Cada filtro e cada forma de salvar é intercambiável atrás do mesmo contrato. |
| **Registry** | `FilterRegistry` | Filtros novos entram sem mudar o pipeline nem a interface (aberto/fechado). |
| **Factory** | `createDefaultRegistry`, `createFileSaver` | Ponto único que decide as implementações concretas. |
| **Pipeline** | `FilterPipeline` | Aplica os filtros em ordem e adapta cor/cinza entre eles. |
| **Value Object** | `Raster`, `Quad`, `FilterSelection` | Objetos imutáveis, comparáveis por valor. |
| **Observer** | `EventEmitter`, `Store.select` | Componentes reagem só ao pedaço do estado que usam. |
| **Mediator / Controller** | `AppController` | Concentra os casos de uso; os componentes não conversam entre si. |
| **Facade + Proxy** | `ProcessingClient` | Esconde se o processamento roda num Worker ou na própria página. |
| **Command** | mensagens do Worker | Cada operação é um comando nomeado com dados, fácil de registrar e testar. |
| **Adapter** | `PdfExporter`, `ClaudeFileSaver`, `NeutralinoFileSaver` | Isolam bibliotecas e plataformas do resto do código. |
| **Repository** | `TranscriptionRepository` | Persistência atrás de uma interface; o armazenamento é injetado. |
| **Composition Root / Injeção de dependência** | `main.js` | Só ele conhece as classes concretas; o resto recebe dependências pelo construtor. |

## Como incluir um filtro

1. Crie `src/app/domain/filters/strategies/MeuFiltro.js` estendendo `Filter`, com `id`, `label`, `description`, `input` (`'gray'`, `'any'` ou `'color'`) e `params`.
2. Implemente `apply(raster, params, context)` devolvendo um novo `Raster`.
3. Registre-o em `createDefaultRegistry()` na posição em que deve ser aplicado.
4. Escreva um teste em `tests/unit`.

A interface (interruptor, controles deslizantes, descrição) é gerada sozinha.

## Algoritmos

| Recurso | Técnica |
|---|---|
| Remover fundo | Máximo por bloco, suavização e divisão da imagem pelo papel estimado. |
| Tirar borrões | Fechamento morfológico (van Herk/Gil-Werman, O(n)) e diferença: só sobra o que é mais fino que a janela. |
| Contraste local | CLAHE com interpolação bilinear entre regiões. |
| Preto e branco | Sauvola com imagens integrais. |
| Cor falsa | Estiramento de decorrelação em YCbCr (autovetores por Jacobi). |
| Tirar o verso | A foto anterior e a seguinte são espelhadas; a anterior age só à esquerda da dobra e a seguinte só à direita (`BackingPageAligner`). Cada uma é alinhada por correlação cruzada normalizada em três escalas (1/16, 1/4, 1/2) com campo de deslocamento por blocos, ou à mão. A tinta medida é subtraída, ponderada pela confiança local; a mesma tinta gera a sombra colorida que aparece sobre a página. |
| Detectar página | Limiar de Otsu, componentes conexos e cantos extremos. |
| Recorte | Homografia de quatro pontos com giro fino. |
| Endireitar linhas | Perfil de projeção: o ângulo certo maximiza a variância das somas por linha. |
| Régua | Perfil horizontal de tinta suavizado; picos são as linhas. |
