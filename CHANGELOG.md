# Histórico de mudanças

O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), e as versões seguem o [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [1.3.1] — 2026-12-19

### Corrigido
- Tutorial: num passo com dois controles distantes (como a Régua e a aba Leitura), o destaque virava um retângulo enorme sobre a imagem. Agora cada controle ganha seu próprio destaque, e o balão procura um lugar que não cubra nenhum deles.

## [1.3.0] — 2026-12-19

### Adicionado
- Novo nome: ***Revelio*** — Revelador de manuscritos, com ícone próprio (caneta-tinteiro com luz na ponta). O site passa a ser `shuffleguy.github.io/revelio`.
- **Pincel de realce**: pinte só a palavra difícil para ver ali a imagem tratada; o resto fica como na foto. Tamanho ajustável, borracha e "Limpar"; "Salvar imagem" salva com o realce.
- **Variantes**: toque numa palavra e veja o trecho em quatro tratamentos lado a lado (contraste, cor falsa ou nitidez, preto e branco, negativo). Segurar mostra o original; "Aplicar" leva o tratamento à página inteira.
- **Tutorial guiado** na primeira visita, destacando cada controle; fica salvo em cookie e no armazenamento local, e o botão **?** abre de novo.
- **Pague-me um café**: QR Code Pix e "Pix copia e cola" gerados no próprio aparelho, com aviso de que a doação é espontânea e sem contrapartida.

### Alterado
- O executável para Windows passa a se chamar `Revelio.exe`, dentro de `Revelio-Windows.zip`.

## [1.2.0] — 2026-12-18

### Adicionado
- Páginas vizinhas dos dois lados: a foto **anterior** vai espelhada atrás da página esquerda e a **seguinte** atrás da página direita, cada uma alinhada só no seu lado da dobra.
- Aba **Verso** com alinhamento automático (com ajuste fino) ou manual (mover, escala e giro) para cada lado.
- **Sombra** das vizinhas sobre a página (vermelho para a anterior, azul para a seguinte), com intensidade ajustável, para conferir o alinhamento.

### Alterado
- O botão "Página anterior (verso)" virou dois botões: "Página anterior" e "Página seguinte".

## [1.1.0] — 2026-12-18

### Adicionado
- Versão web instalável (PWA) publicada no GitHub Pages: instala pelo Edge ou Chrome, abre em janela própria e funciona offline, sem executável.
- Botão **Instalar** no topo quando o navegador permite instalar o app.
- Janela "Salvar como" do sistema no Edge e no Chrome para imagens e PDFs.

## [1.0.0] — 2026-12-18

### Adicionado
- Filtros combináveis: canal de cor, tirar tinta do verso, remover fundo, tirar borrões, nitidez, contraste local, níveis, preto e branco, negativo e cor falsa.
- Receitas: Microfilme, Borrões, Para transcrever e Tinta desbotada.
- Alinhamento automático da página anterior para remover a tinta que atravessa o papel.
- Recorte em perspectiva, detecção de página (inclusive páginas esquerda e direita de um livro aberto) e endireitamento automático das linhas.
- Régua de leitura que para sobre as linhas detectadas e lupa.
- Transcrição com âncoras de linha, guardada no computador, e exportação em PDF.
- Aplicativo de computador para Windows, Mac e Linux com o Neutralino.
