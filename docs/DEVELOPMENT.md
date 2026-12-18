# Desenvolvimento

## Requisitos

- [Node.js](https://nodejs.org) 22 ou mais recente
- [Git](https://git-scm.com)

## Primeira vez

```bash
npm install      # ESLint e a ferramenta do Neutralino
npm run setup    # baixa os binários e o cliente do Neutralino (src/lib/neutralino, fora do Git)
```

## Comandos

| Comando | O que faz |
|---|---|
| `npm run dev` | Abre um servidor em http://localhost:5173 para desenvolver no navegador. |
| `npm start` | Abre o aplicativo de computador em modo de desenvolvimento. |
| `npm test` | Testes unitários (`node --test`). |
| `npm run lint` | ESLint. |
| `npm run check` | Lint e testes. |
| `npm run build` | Gera os executáveis em `dist/revelador/` (Windows, Mac e Linux). |

O arquivo `index.html` não funciona aberto direto do disco (`file://`): módulos ES e o Web Worker precisam de um servidor. Use `npm run dev`.

## Testes

Os testes ficam em `tests/unit` e cobrem a camada `domain`, a `ProcessingSession`, o `Store` e o repositório de transcrições. Como o domínio não usa DOM, tudo roda no Node, sem navegador.

## Versões

1. Atualize `version` em `package.json` e em `neutralino.config.json`, e registre as mudanças em `CHANGELOG.md`.
2. Faça o commit e envie para `main`.

O fluxo `release.yml` percebe que a versão ainda não foi publicada, roda lint e testes, gera os executáveis, cria a tag `vX.Y.Z` e publica `Revelador-Windows.zip` na página Releases. Enviar para `main` sem mudar a versão não gera nada. Também dá para rodar o fluxo à mão em **Actions → Gerar executáveis → Run workflow**.
