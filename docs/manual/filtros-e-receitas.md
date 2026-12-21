# Filtros e receitas

Os filtros ficam na aba **Filtros** e são aplicados **de cima para baixo**, na ordem da lista. Ligue um de cada vez e veja o efeito; ao ligar, aparecem os ajustes de intensidade daquele filtro.

## Receitas

Combinações prontas, aplicadas com um toque:

| Receita | Filtros | Quando usar |
| --- | --- | --- |
| **Microfilme** | Tirar tinta do verso (Destacar) | Livros em microfilme, como os de batismo. A escrita da frente fica intacta e o vazamento das páginas vizinhas aparece em traço branco. |
| **Carta (frente e verso)** | Tirar tinta do verso (Apagar), Remover fundo, Preto e branco | Carta ou folha solta fotografada dos dois lados: separa as faces e devolve o papel. |
| **Borrões** | Tirar borrões e manchas, Níveis | Página com manchas de umidade ou sujeira. |
| **Para transcrever** | Remover fundo, Tirar borrões e manchas, Preto e branco | Texto bem nítido, em preto sobre branco, para ler com calma. |
| **Tinta desbotada** | Remover fundo, Cor falsa | Fotos coloridas com tinta muito apagada. Só aparece em fotos coloridas. |
| **Limpar** | nenhum | Volta para a foto original. |

A tinta do verso só é tratada quando a página anterior ou a seguinte estiver aberta.

## Os filtros, um a um

| Filtro | O que faz | Ajustes |
| --- | --- | --- |
| **Canal de cor** | Mostra um só canal de cor; o automático escolhe o de maior contraste. | Canal |
| **Tirar tinta do verso** | Usa as fotos de trás para tratar a tinta que atravessou o papel. **Destacar** deixa a escrita da frente intacta e pinta o vazamento de branco; **Apagar** separa as duas faces e devolve o papel, melhor para o preto e branco. Veja [Tirar a tinta do verso](tirar-a-tinta-do-verso.md). | Método, Força, Só onde alinhou |
| **Remover fundo** | Divide a imagem por uma estimativa do papel: somem sombra, manchas claras e luz desigual. | — |
| **Tirar borrões e manchas** | Apaga manchas mais grossas que o traço da pena, com uma janela quase redonda (as manchas não deixam restos quadrados). Se as letras sumirem, aumente o ajuste. | Tamanho máximo do traço |
| **Nitidez** | Realça as bordas do traço, sem criar auréola clara ou escura em volta das letras. | Força, Raio |
| **Contraste local** | Ajusta o contraste região por região, útil quando parte da página está escura. Regiões de papel liso são poupadas, para o grão não virar ruído. | Regiões, Limite |
| **Níveis** | Define o que vira preto e o que vira branco; o gama clareia ou escurece os tons médios. O preto nunca alcança o branco: ao mexer em um, o outro cede. | Preto, Branco, Gama |
| **Preto e branco** | Deixa a tinta preta e o papel branco, decidindo pela vizinhança de cada ponto. **Contorno suave** tira a escadinha das letras (**Seco** mantém o preto e branco puro); **Ignorar tinta clara** apaga restos claros do verso (use menos em escrita fraca); **Tirar pontinhos** apaga sujeira solta; **Recuperar traço fraco** traz de volta a parte apagada de uma letra quando ela está ligada a uma parte bem escura, e descarta manchas fracas soltas (0 desliga). | Janela, Sensibilidade, Contorno, Ignorar tinta clara, Tirar pontinhos, Recuperar traço fraco |
| **Negativo** | Inverte as cores, como no leitor de microfilme. | — |
| **Cor falsa** | Exagera as diferenças de cor (no estilo DStretch) para revelar tinta desbotada em fotos coloridas. | Intensidade |

**Resolução**, no fim da lista, troca velocidade por detalhe. Em aparelhos mais lentos, use a resolução menor enquanto testa e aumente para salvar. **Original** usa todos os pixels da foto (até 20 megapixels): é a mais nítida e a mais lenta.

Com o **Preto e branco** ligado, dê zoom de 2× ou 4×: depois que você para de rolar, a parte à vista é refeita em alta definição, com o contorno das letras mais liso. O quadro *Preto e branco* do mosaico também sai em alta definição. Nesse filtro, a imagem é salva em PNG, que não borra as letras como o JPEG.

## Dicas

- Menos é mais: dois ou três filtros bem ajustados costumam ler melhor do que todos ligados.
- Se uma letra some, desligue os filtros um a um para descobrir qual a apagou.
- Para ver só uma palavra com outro tratamento, use o [Pincel de realce](pincel-de-realce.md) ou as [Variantes](variantes.md).


---
[← Voltar ao índice do manual](README.md)

Os ajustes medidos em pixels (raio da nitidez, tamanho do traço, janela e pontinhos do preto e branco) acompanham o tamanho da página: o mesmo valor age igual nas resoluções Rápida, Normal, Alta e Original, e também no mosaico e nas áreas vistas com zoom.
