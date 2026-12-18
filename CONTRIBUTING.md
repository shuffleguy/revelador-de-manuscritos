# Como contribuir

1. Crie um ramo a partir de `main` (`git switch -c minha-mudanca`).
2. Faça a mudança respeitando as camadas descritas em [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): o domínio não pode depender de DOM nem da plataforma.
3. Inclua ou atualize testes em `tests/unit`.
4. Rode `npm run check` antes de enviar.
5. Abra um pull request; o fluxo de verificação roda lint e testes.

## Convenções

- JavaScript moderno (módulos ES), sem framework e sem etapa de compilação.
- Um módulo por responsabilidade; classes para objetos com estado ou contrato, funções puras para algoritmos.
- Nomes de código em inglês; textos da interface, comentários e documentação em português.
- Textos vindos de arquivos ou da pessoa usuária entram no DOM sempre como texto (`textContent`), nunca como HTML.
- Mensagens de commit curtas no imperativo: "Adiciona filtro de nitidez", "Corrige alinhamento do verso".
