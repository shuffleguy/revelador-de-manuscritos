# Histórico de mudanças

O formato segue o [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/), e as versões seguem o [Versionamento Semântico](https://semver.org/lang/pt-BR/).

## [1.9.0] — 2026-12-21

### Adicionado
- **Método** no filtro *Tirar tinta do verso*:
  - **Destacar o verso em branco** (padrão): o método da versão 1.5. A escrita da frente fica intacta e o vazamento aparece em traço branco. Nos batismos em microfilme, o resultado é idêntico ao da 1.5, pixel por pixel.
  - **Apagar o verso (separar as faces)**: limpa as duas faces juntas (tira da foto de trás a escrita da frente que vazou para lá) e devolve o tom do papel. Na base pública de Dublin (50 faces com a escrita marcada à mão), o preto e branco passou de 85,5 para 86,6 de acerto, perto do máximo de 87,8.
- Receita **Carta (frente e verso)**: Tirar tinta do verso (Apagar), Remover fundo e Preto e branco.
- **Prévia rápida**: ao mexer nos controles, a imagem muda em uma fração de segundo numa cópia reduzida; o tamanho cheio vem logo depois de parar.

### Alterado
- Receita **Microfilme**: agora liga só *Tirar tinta do verso* no método *Destacar*, o visual da 1.5.
- **Força** do verso vai de 0 a 2; 1 é o valor de referência dos dois métodos.
- Processamento bem mais rápido: cada etapa fica guardada (mexer num filtro não refaz os anteriores), a separação das faces roda em meia resolução em fotos grandes, e desfoque, preto e branco e *Tirar borrões* ficaram de 2 a 6 vezes mais rápidos, com o mesmo resultado.

### Corrigido
- Mudanças feitas em sequência (como arrastar um controle) às vezes não apareciam ou demoravam muito: agora roda um processamento por vez, e o último pedido sempre vence.

## [1.8.0] — 2026-12-20

### Adicionado
- **Recuperar traço fraco** no *Preto e branco*: a tinta bem escura é marcada primeiro, e os pontos fracos ligados a ela também viram tinta. A parte apagada de uma letra volta, e manchas fracas soltas ficam de fora. Começa em 50; em 0, o filtro funciona como antes.

### Corrigido
- Filtros que distorciam a imagem nos extremos:
  - **Níveis:** o preto não passa mais do branco (a imagem não fica chapada); ao mexer em um, o outro controle cede.
  - **Nitidez:** sem a auréola clara e escura em volta das letras.
  - **Contraste local:** regiões de papel liso não são mais esticadas, e o grão do papel não vira ruído.
  - **Tirar borrões e manchas:** janela quase redonda; borrões grandes não deixam mais restos quadrados.
  - Faixas dos controles mais curtas onde os extremos estragavam a imagem (nitidez, contraste local, cor falsa, força do verso, tamanho do traço, gama).
- Os ajustes medidos em pixels acompanham o tamanho da página: o mesmo valor age igual em qualquer resolução, no mosaico e nas áreas vistas com zoom.

## [1.7.0] — 2026-12-19

### Adicionado
- **Preto e branco em alta definição** no zoom e no mosaico: com o *Preto e branco* ligado e o zoom em 2× ou 4×, a parte à vista é refeita numa grade duas vezes mais fina, cerca de um segundo depois de parar de rolar. O contorno das letras fica liso em vez de em degraus. O quadro *Preto e branco* do mosaico também sai com o dobro de pixels. A ampliação é interpolação bicúbica: só reorganiza o que já está na foto, sem inventar traço.
- **Resolução original**: nova opção no seletor de Resolução, que usa todos os pixels da foto (até 20 megapixels). Mais nítida, mas pode ficar lenta em aparelhos simples.

### Alterado
- A foto é reduzida em etapas e com suavização alta, e as bordas das letras deixam de sair serrilhadas antes mesmo dos filtros.
- Com o *Preto e branco* ligado, a imagem é mostrada e salva em **PNG**, sem os chuviscos que o JPEG cria em volta das letras. O PDF da transcrição também leva a imagem em PNG.

## [1.6.0] — 2026-12-19

### Adicionado
- **Preto e branco mais nítido**, com três ajustes novos no filtro:
  - **Contorno suave** (padrão): cada pixel da borda recebe um meio-tom fino, e as letras deixam de ficar em escadinha, sobretudo em imagens pequenas. A opção **Seco** mantém o preto e branco puro, para imprimir ou para leitura automática.
  - **Ignorar tinta clara**: só vira preto o que for bem mais escuro que o papel da página. Limpa os restos claros da tinta do verso, que antes viravam traços pretos onde não havia letra por perto. Em documentos de escrita fraca, use valores menores.
  - **Tirar pontinhos**: apaga manchas de tinta soltas menores que o tamanho escolhido, sem tocar nas letras.

### Alterado
- **Tirar tinta do verso** passou a desfazer a tinta de trás por proporção, como ela age no papel, em vez de somar claridade. Onde só há tinta de trás, o pixel volta ao tom do papel; onde ela cruza a escrita da frente, a escrita continua escura.

### Corrigido
- A remoção do verso deixava riscos mais brancos que o papel quando a tinta de trás era mais larga que o vazamento; agora o resultado nunca passa do tom do papel em volta.
- Onde a tinta de trás cruzava a escrita da frente, as letras ficavam falhadas.

## [1.5.0] — 2026-12-19

### Adicionado
- **Página única ou livro aberto**: o app reconhece o tipo de foto (duas páginas detectadas ou a sombra da dobra no meio) e, na aba Verso, permite trocar em **Tipo de foto**. Numa página única (carta, folha avulsa), basta a foto da **outra face da folha**, que age na página inteira; o botão do topo passa a se chamar **Outra face**. No livro aberto, nada muda: a anterior age na metade esquerda e a seguinte na direita. Abrir as duas vizinhas no automático indica livro aberto.

### Corrigido
- Numa página única com só uma foto de trás, a tinta do verso era tirada de apenas metade da página.
- Ao abrir outra foto sem recarregar a página, sobravam coisas do documento anterior: a pintura do pincel (em fotos do mesmo tamanho), o quadro das variantes, o tipo de foto escolhido à mão e a sombra das vizinhas. Agora tudo isso é zerado a cada **Abrir foto**; filtros e receitas continuam.
- Uma foto aberta logo depois de outra podia ser substituída pela anterior, se esta terminasse de carregar por último; e uma foto de trás ainda carregando podia ir parar no documento novo. Agora vale sempre a última escolha.
- Imagens temporárias (sombra das vizinhas e mosaico fechado durante a montagem) não eram liberadas ao trocar de documento, e a memória crescia a cada troca.

## [1.4.0] — 2026-12-19

### Alterado
- Visual novo, "mesa de leitura": interface em papel almaço (branco frio, pautas azuis como divisórias) e visor grafite embutido, neutro para não competir com o documento. Violeta da tinta de anilina como cor principal; âmbar (a luz da caneta do ícone) só no que está ligado.
- Folha de transcrição pautada como papel almaço, com margem vermelha e as pautas no passo das linhas do texto.
- Fontes: Newsreader nos títulos e na transcrição; Atkinson Hyperlegible Next, feita para leitura com baixa visão, no restante. Versão escura automática.
- **Variantes** por seleção: arraste sobre o trecho para escolher a área; o toque simples continua valendo.

### Corrigido
- Selos e links do README apontavam para um endereço de repositório que ainda não existia.

## [1.3.1] — 2026-12-19

### Corrigido
- Tutorial: num passo com dois controles distantes (como a Régua e a aba Leitura), o destaque virava um retângulo enorme sobre a imagem. Agora cada controle ganha seu próprio destaque, e o balão procura um lugar que não cubra nenhum deles.

## [1.3.0] — 2026-12-19

### Adicionado
- Novo nome: ***Revelio*** — Revelador de manuscritos, com ícone próprio (caneta-tinteiro com luz na ponta).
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
