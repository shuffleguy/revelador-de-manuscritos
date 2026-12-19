# Tirar a tinta do verso

Em livros antigos, a tinta costuma atravessar o papel: a escrita da outra face da folha aparece, espelhada, por baixo do texto que você quer ler. O *Revelio* usa as fotos da **página anterior** e da **página seguinte** do livro para saber exatamente onde está essa tinta e apagá-la.

## Livro aberto ou página única

O app reconhece sozinho o tipo de foto. Você pode trocar na aba **Verso**, em **Tipo de foto**.

- **Livro aberto (duas páginas):** a tinta que aparece na **página esquerda** vem da página direita da foto **anterior**; a que aparece na **página direita** vem da página esquerda da foto **seguinte**. Cada foto vizinha age só na sua metade.
- **Página única** (uma carta, uma folha avulsa ou a foto de uma só página do livro): a tinta vem da **outra face da mesma folha**. Basta uma foto, que age na página inteira. O botão do topo passa a se chamar **Outra face**.

Em ambos os casos, o app espelha a foto de trás, coloca no lugar certo e alinha sozinho.

## Passo a passo

1. Abra a página que você quer ler em **Abrir foto**.
2. Livro aberto: abra a foto anterior em **Página anterior** e a seguinte em **Página seguinte** (pode ser só uma). Página única: abra a foto da outra face em **Outra face**.
3. Ligue **Tirar tinta do verso** na aba Filtros, ou use a receita **Microfilme**.

## Conferir o alinhamento

Na aba **Verso**, ligue **Mostrar sombra das vizinhas** (ou **da outra face**). A página anterior, ou a outra face, aparece em vermelho; a seguinte, em azul. A sombra deve cair exatamente sobre os riscos atravessados.

![Sombra vermelha e azul das páginas vizinhas sobre a página principal](imagens/03-verso-sombra.jpg)

Se não cair, troque **Alinhamento** para **Manual** e ajuste mover, escala e giro até encaixar. **Zerar ajuste** volta ao automático.

## Resultado

![Página tratada: a escrita espelhada da outra face foi apagada](imagens/04-verso-resultado.jpg)

## Ajustes do filtro

- **Força:** quanto desfazer a tinta do verso. Se ainda sobrar sombra, suba; se a escrita da frente clarear demais, volte um pouco. O resultado nunca fica mais branco que o papel.
- **Só onde alinhou:** trata apenas as regiões em que o alinhamento ficou confiável.

## Dicas

- As três fotos devem ter o mesmo tamanho e enquadramento parecido. Fotos do mesmo rolo de microfilme funcionam melhor.
- Se só a página esquerda tem tinta atravessada, basta abrir a página anterior.
- Se o app limpar só metade de uma carta ou folha avulsa, confira se **Tipo de foto** está em **Página única**.


---
[← Voltar ao índice do manual](README.md)
