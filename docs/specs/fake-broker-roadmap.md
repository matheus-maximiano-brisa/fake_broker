# Roadmap de Desenvolvimento - Fake Invenio Center

> **Versao:** 1.0.0 | **Data:** Outubro/2026 | **Baseado em:** PRD v1.0.0 + Techspec v1.0.0

---

## Visao Geral

Entrega de um simulador local do Invenio Center/Robbu em 5 fases de implementacao. A priorizacao parte do contrato que o `chatiat-connect` consome (backend primeiro, para destravar teste de integracao cedo), seguido da interface de simulacao do cliente e do fechamento com catalogacao no Backstage.

### Premissas do Roadmap

- **Equipe estimada:** A definir (estimativas abaixo assumem 1 dev full-stack; com 2 devs, backend e frontend das fases 3-4 correm em paralelo)
- **Inicio previsto:** A definir
- **Metodologia:** A definir (sugestao: Kanban leve)
- **Sprints de:** A definir (estimativas em semanas, com buffer de ~20%)
- **Testes:** sem testes unitarios (RN1); validacao por chamadas reais do `chatiat-connect` e `curl`

---

## Linha do Tempo

```
Fase 1      Fase 2        Fase 3         Fase 4        Fase 5
[====]     [=======]     [=======]      [=======]     [==]
Sem 1       Sem 2-3       Sem 4-5        Sem 6-7       Sem 8
Fundacao    API Robbu     Contatos/      Webhook +     Catalogo
            + Core        Templates UI   Conversas UI  Backstage
```

---

## Fases

### Fase 1: Fundacao (Semana 1)

**Objetivo:** Estabelecer a base tecnica de backend e frontend.

**Modulos/Entregas:**
- [ ] Setup do `server/` (Express + TypeScript, `tsx`, ESLint/Prettier, Husky/Commitlint, `.env.example`)
- [ ] Conexao SQLite (`better-sqlite3`) e `schema.sql` (contacts, conversations, protocols, messages, templates, settings)
- [ ] Middlewares base: error-handler, validacao Zod, `AppError`
- [ ] `shared/phone.ts` (normalizacao E.164 BR) e `shared/template-render.ts`
- [ ] Limpeza do scaffold `web/` (remover `features/plans`, ajustar `proxy.json` para `/admin/**` -> `localhost:8080`) e layout/menu base com Ion

**Criterio de Conclusao:**
- `server` sobe localmente e cria o banco SQLite automaticamente
- `web` sobe com layout base e proxy `/admin` funcionando
- Lint/format passam nas duas aplicacoes

**Dependencias:** Nenhuma (ponto de partida)

**Riscos:**
- Scaffold `web/` contem codigo de exemplo acoplado (auth/plans) — **mitigacao:** remover apenas o necessario e manter layout/Ion

---

### Fase 2: API Robbu e Core de Conversas (Semanas 2-3)

**Objetivo:** Tornar o fake consumivel pelo `chatiat-connect` (rotas e regras de protocolo/redirect).

**Modulos/Entregas:**
- [ ] `POST /v1/login` (token fixo) e middleware Bearer (401 sem token)
- [ ] `POST /api/v1/message` (texto e template, validacao de exclusividade, normalizacao de telefone, criacao de contato, registro na conversa, abertura de protocolo)
- [ ] CRUD de templates no backend (`/admin/templates`) e renderizacao de parametros
- [ ] `POST /api/v1/redirect` (estado `REDIRECIONADA` + resumo) e `POST /api/v1/finish` (encerra protocolos)
- [ ] Endpoints admin de contatos, historico, encerrar protocolo e remover redirecionamento
- [ ] Reconferir contratos contra `client.py`/`schemas.py` do `chatiat-connect`
- [ ] Definir pendencias: redirect/finish para contato inexistente (criar vs 404) e marcador de parametro do template

**Criterio de Conclusao:**
- `chatiat-connect` local, apontando `ROBBU_*` para o fake, completa login -> envio de texto -> envio de template -> redirect -> finish sem erro
- Mensagens e protocolos aparecem corretamente no banco

**Dependencias:** Fase 1 completa

**Riscos:**
- Divergencia entre rotas pedidas (`/api/v1/...`) e URLs configuradas no `chatiat-connect` — **mitigacao:** apontar as variaveis `ROBBU_*_URL` para o fake e documentar
- Formato de `ConversationSummary`/identificacao do contato ambiguo — **mitigacao:** `hashPessoa` com fallback por telefone

---

### Fase 3: Frontend de Contatos e Templates (Semanas 4-5)

**Objetivo:** Interface para gerenciar contatos e templates.

**Modulos/Entregas:**
- [ ] Feature `contacts`: lista com filtros (nome, telefone, ID), criar, editar, remover
- [ ] Feature `templates`: lista, criar, editar, remover (nome, texto, parametros)
- [ ] Servicos HTTP e tratamento de erros com feedback visual (Ion)

**Criterio de Conclusao:**
- CRUD completo de contatos e templates pela UI
- Filtro por nome, telefone e ID funcionando

**Dependencias:** Fase 2 (endpoints admin) e Fase 1 (layout)

**Riscos:**
- Cobertura de componentes do Ion — **mitigacao:** usar componentes padrao e SCSS minimo

---

### Fase 4: Conversa do Contato e Webhook (Semanas 6-7)

**Objetivo:** Simular o cliente respondendo e controlar protocolos/redirect pela UI.

**Modulos/Entregas:**
- [ ] Tela de detalhe do contato: dados, historico de mensagens, protocolos e estado da conversa
- [ ] Campo de resposta como contato (bloqueado quando `REDIRECIONADA`)
- [ ] Servico de webhook (`POST` com `Authorization`, timeout, retorno do status a UI)
- [ ] Tela de configuracao do webhook (URL/segredo; valor inicial por env)
- [ ] Acoes: encerrar protocolo; remover redirecionamento e encerrar conversa
- [ ] Teste ponta a ponta manual com `chatiat-connect` (`/robbu/inbound`)

**Criterio de Conclusao:**
- Resposta enviada pela UI chega ao `chatiat-connect` no formato `{contact{...}, message, file}`
- Com conversa redirecionada: webhook nao e disparado e a UI bloqueia a resposta
- Remover redirecionamento libera o webhook e encerra protocolos abertos

**Dependencias:** Fases 2 e 3 completas

**Riscos:**
- Falha/timeout do webhook mascarando o estado — **mitigacao:** registrar a mensagem e exibir o resultado do webhook
- Comportamento do canal real ao receber nao-200 (redirect automatico) — **mitigacao:** exibir o status; simulacao automatica fica como item futuro

---

### Fase 5: Catalogo Backstage (Semana 8)

**Objetivo:** Registrar o sistema no Software Catalog (Location/Component/API/Resource) a partir do estado real do codigo.

**Modulos/Entregas:**
- [ ] Executar a skill `catalogar-backstage` no repositorio
- [ ] `catalog-info.yaml` (e YAML por componente: `web` e `server`) no git
- [ ] Relacoes `consumesApis` / `dependsOn` batendo com APIs e bancos reais

**Criterio de Conclusao:**
- Descritores no git, sem segredos, owner/system confirmados (fail closed)

**Dependencias:** Implementacao concluida neste repositorio (Fases 1-4). Executar **antes** de qualquer go-live/uso compartilhado.

**Skills:** `catalogar-backstage`

---

## Marcos (Milestones)

| Marco | Fase | Entrega |
|-------|------|---------|
| **Fake consumivel** | Fase 2 | `chatiat-connect` roda login/message/redirect/finish contra o fake |
| **MVP** | Fase 4 | Simulacao completa: UI de contatos/templates, resposta do cliente e webhook |
| **v1.0** | Fase 5 | MVP catalogado no Backstage |

---

## Matriz de Dependencias

| Modulo | Depende de |
|--------|-----------|
| Banco/Schema | Setup do server |
| API Robbu (`message`/`redirect`/`finish`) | Schema, normalizacao de telefone, auth Bearer |
| Templates (backend) | Schema, renderizacao |
| `message` com template | Templates (backend) |
| UI Contatos/Templates | Endpoints admin, layout |
| Conversa do contato | UI Contatos, historico, regras de protocolo |
| Webhook | Configuracao (settings), estado da conversa |
| Catalogo Backstage | Fases 1-4 concluidas |

---

## Priorizacao por Valor

| Prioridade | Modulos | Justificativa |
|------------|---------|---------------|
| **P0 - Critico** | Login/Bearer, `message`, `redirect`, `finish`, persistencia | Sem isso o `chatiat-connect` nao integra |
| **P1 - Importante** | Webhook de saida, tela de conversa, CRUD de contatos | Simula o cliente e fecha o ciclo |
| **P2 - Desejavel** | CRUD de templates na UI, configuracao do webhook na UI | Facilita uso; templates tambem podem ser semeados |
| **P3 - Futuro** | Invalidar token sob demanda, simulacao de nao-200, anexos (`file`) | Aprimoram testes avancados |

---

## Riscos Globais

| Risco | Probabilidade | Impacto | Mitigacao |
|-------|--------------|---------|-----------|
| Contratos do `chatiat-connect` mudarem | Media | Alto | Reconferir `client.py`/`schemas.py` antes de cada fase |
| Rotas do fake diferirem das URLs configuradas no cliente | Media | Medio | Documentar variaveis `ROBBU_*` apontando ao fake |
| Regras ambiguas (contato inexistente, marcador de template) | Media | Baixo | Decidir na Fase 2 e registrar no techspec do modulo |
| Equipe/prazo indefinidos | Alta | Medio | Revisar estimativas ao definir a equipe |
| Sem testes unitarios (RN1) | Media | Baixo | Roteiro manual de verificacao com chamadas reais |

---

## Notas

- Estimativas assumem 1 dev full-stack e podem cair com 2 devs (backend/frontend em paralelo nas Fases 3-4).
- A Fase 5 depende de a implementacao existir; o `catalog-info.yaml` **nao** e gerado nesta etapa de documentacao.
- Itens P3 podem entrar antes se a equipe do `chatiat-connect` precisar testar renovacao de token ou o comportamento de nao-200.
- Os documentos nao foram publicados no Confluence (projeto interno, sem Confluence).
