---
name: openspec-parallel-apply
description: Orquestra a implementacao paralela das changes do OpenSpec do fake_broker. O agente principal atua como coordenador (nao escreve codigo) e dispara um subagente por change, em ondas respeitando dependencias. Usar quando o usuario pedir para "implementar as changes em paralelo", "executar o openspec em paralelo", "aplicar todas as changes" ou invocar /openspec-parallel-apply.
license: MIT
compatibility: Requires openspec CLI. Projeto fake_broker (openspec/changes/*).
metadata:
  author: fake_broker
  version: "1.0"
---

Implementa varias changes do OpenSpec em paralelo: **o agente principal coordena; cada subagente executa exatamente uma change**.

**Input** (opcional): lista de changes separadas por espaco/virgula (ex.: `templates-module robbu-api`). Sem argumento, usa todas as changes ativas em `openspec/changes/` (exceto `archive/`).

## Papeis

- **Coordenador (voce, a sessao que recebeu o comando)**: planeja ondas, dispara subagentes, acompanha, verifica e consolida. **NAO implementa tarefas de change** e nao edita codigo de feature; so le, roda comandos de verificacao e atualiza o status.
- **Subagente de change** (um por change, tipo `general-purpose`): le os artefatos da change, implementa as tasks, marca `- [x]` e devolve um relatorio. Subagentes nao criam outros subagentes.

## Passos

1. **Descobrir as changes**
   ```bash
   openspec list --json
   openspec status --change "<name>" --json   # para cada uma
   ```
   Descartar changes sem `tasks` pronto (estado `blocked`) e informar o usuario. Changes com `all_done` sao ignoradas.

2. **Montar o grafo de dependencias**
   Ler `proposal.md` de cada change (secao **Impact**, linhas "Depende de" / "Consumido por"). Padrao conhecido deste projeto:

   | Onda | Changes (rodam em paralelo entre si) |
   |------|--------------------------------------|
   | 0 | `server-foundation`, `web-foundation` |
   | 1 | `templates-module`, `contacts-conversations`, `webhook-settings`, `robbu-api` |

   Se o proposal indicar dependencia diferente da tabela, o proposal prevalece. Se o usuario passou so algumas changes, manter a ordem relativa das ondas (e avisar se uma dependencia nao selecionada ainda nao foi implementada: verificar `openspec status`/arquivos existentes).

3. **Anunciar o plano e confirmar** (uma unica vez, antes de gastar tokens): ondas, changes por onda, numero de tasks (`openspec instructions apply --change <n> --json` -> progress) e a regra de ownership. Prosseguir apos o OK do usuario; se ele ja pediu para executar sem perguntar, seguir direto.

4. **Executar por onda** — para cada onda, em ordem:
   - Disparar **todos os subagentes da onda numa unica mensagem** (varias chamadas `Agent` em paralelo), `run_in_background` implicito do Agent. Use o prompt-modelo abaixo, um por change.
   - Aguardar as notificacoes de conclusao. Nao fazer polling nem implementar enquanto espera.
   - Ao fim da onda, **verificar** (passo 5) antes de iniciar a proxima. Onda seguinte so comeca se a verificacao passar.

5. **Verificar cada onda (coordenador)**
   - `openspec status --change "<n>"` e `openspec instructions apply --change "<n>" --json`: tasks completas conforme o relatorio.
   - Build/lint conforme o que a onda tocou: `cd server && npm run build && npm run lint`; `cd web && npm run build && npm run lint`.
   - Conferir que nenhum subagente editou arquivos fora do seu ownership (ver abaixo).
   - Falha de uma change: reenviar a **mesma** change a um novo subagente (`SendMessage` ao subagente original se ainda existir) com o erro; as demais changes da onda nao sao afetadas. Maximo de 2 tentativas, depois reportar ao usuario.

6. **Relatorio final** ao usuario: tabela change -> tasks concluidas/total -> status build/lint -> pendencias/decisoes tomadas. Sugerir `/opsx:verify` por change e `/opsx:archive` (nao arquivar automaticamente).

## Regra de ownership (evita conflitos no mesmo diretorio)

Nao ha git nem worktrees neste projeto: todos os subagentes escrevem na mesma arvore. Por isso:

- Cada subagente so cria/edita os arquivos listados na secao **Impact** do proprio `proposal.md` e nas suas `tasks.md`.
- Arquivos **congelados** pelas fundacoes (`app.ts`, `http/admin/index.ts`, `http/robbu/index.ts`, `db/schema.sql`, `app.routes.ts`, `core/**`, `shared/**` do web) so sao editados pela change dona. Outras changes apenas **preenchem o stub do proprio arquivo**.
- `services/contracts.ts` aceita apenas adicoes (nunca remover/renomear) e so se imprescindivel; o subagente deve avisar no relatorio.
- Instalacao de dependencias (`npm install`) fica por conta da change dona do projeto (`server-foundation` / `web-foundation`). Subagentes da onda 1 que precisem de um pacote novo o reportam em vez de rodar `npm install` concorrente, salvo se for o unico a mexer em `package.json` naquele diretorio.
- Dependencia ainda nao implementada (ex.: `robbu-api` antes de `contacts-conversations`): usar dobles em memoria das portas de `contracts.ts` conforme o design da change, sem implementar o modulo alheio.

## Prompt-modelo do subagente (preencher `<name>`)

```
Voce implementa UMA change do OpenSpec: "<name>", no projeto /home/matheus.maximiano/Projects/opah/.internal/fake_broker.
Outros agentes implementam outras changes em paralelo na mesma arvore; voce NAO e o coordenador.

1. Carregue e siga a skill `openspec-apply-change` para a change "<name>" (use `openspec instructions apply --change "<name>" --json` e leia todos os contextFiles: proposal, design, specs, tasks).
2. Implemente TODAS as tasks pendentes, na ordem, marcando `- [x]` em tasks.md imediatamente apos cada uma.
3. Respeite o ownership: edite apenas os arquivos da secao Impact do proposal.md desta change. Nunca edite arquivos congelados das fundacoes alem de preencher o stub do seu proprio arquivo. Nao implemente modulos de outras changes; use dobles em memoria das portas de services/contracts.ts quando precisar.
4. Convencoes: TypeScript, kebab-case com sufixo (contact.service.ts), SQL parametrizado, Zod nos payloads, AppError para erros. Sem testes unitarios obrigatorios (RN1). Rode lint/build do diretorio que voce alterou antes de concluir.
5. Se uma task for ambigua ou revelar problema de design, NAO adivinhe: pare e descreva no relatorio.
6. Nao faca commit, nao arquive a change.

Relatorio final (curto): tasks concluidas N/M, arquivos criados/alterados, resultado de build/lint, desvios/decisoes, pendencias/bloqueios, e qualquer adicao feita em services/contracts.ts.
```

## Guardrails

- O coordenador nao implementa tarefas; se um subagente falhar, reenviar, nao assumir o trabalho.
- Sempre disparar os subagentes de uma onda **juntos**, na mesma mensagem.
- Nao iniciar a onda N+1 com falha de build/lint na onda N.
- Nao arquivar, nao commitar e nao alterar artefatos (proposal/design/specs) sem pedido do usuario; se um subagente indicar problema de design, apresentar as opcoes ao usuario.
- Respostas e relatorios em portugues.
