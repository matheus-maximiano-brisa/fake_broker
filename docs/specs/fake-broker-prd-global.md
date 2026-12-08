# PRD - Fake Invenio Center: Simulador local do broker de mensageria (Robbu/IDR)

> **Versao:** 1.0.0
> **Tipo:** PRD Global (Referencia de Regras de Negocio)
> **Ultima atualizacao:** Outubro/2026

---

## Visao Geral

O **Fake Invenio Center** (repositorio `fake_broker`) e uma aplicacao web (frontend + backend) que simula, em ambiente de desenvolvimento local, as funcionalidades do Invenio Center (canal Robbu/IDR Studio) necessarias para exercitar as integracoes do `chatiat-connect`. Nao reimplementa todas as regras de negocio da plataforma original: apenas o suficiente para viabilizar a simulacao.

O publico sao desenvolvedores que precisam testar fluxos de mensageria ativa e passiva (envio de mensagens/templates, respostas do cliente, redirecionamento para humano e finalizacao de atendimento) sem depender do ambiente real da Robbu.

Os contratos de API e de webhook seguem a implementacao existente do `chatiat-connect` (`projects/chatiat-connect`), que e a fonte de verdade de compatibilidade.

### Problema que Resolve

- **Dependencia do ambiente real** - testar integracoes exige acesso a Robbu, numeros reais e credenciais.
- **Falta de visibilidade** - nao ha como inspecionar facilmente o que o sistema integrado enviou ao canal.
- **Impossibilidade de simular o cliente** - responder "como se fosse o contato" e dificil sem um WhatsApp real.
- **Cenarios dificeis de reproduzir** - redirecionamento para humano, finalizacao e novos protocolos sao dificeis de provocar sob demanda.

### Proposta de Valor

- **Compatibilidade de contrato** - mesmas rotas, payloads e webhook usados pelo `chatiat-connect`.
- **Simulacao do cliente** - responder mensagens pela UI e disparar o webhook de entrada.
- **Controle de estado** - inspecionar e encerrar protocolos e redirecionamentos.
- **Setup local simples** - SQLite, sem infraestrutura externa.

### Publico-Alvo

| Segmento | Perfil | Necessidades |
|----------|--------|--------------|
| **Desenvolvedor de integracao** | Dev dos servicos `chatiat-connect`, `brisa-iata` e afins | Testar envio, resposta, handoff e finalizacao localmente |
| **QA / homologacao** | Quem valida fluxos de atendimento | Reproduzir cenarios de conversa de forma deterministica |

### Hierarquia de Entidades

```
Contato (nome, telefone normalizado)
 └── Conversa (1:1 com o contato; estado: ATIVA | REDIRECIONADA)
      ├── Protocolo (N por conversa; ABERTO | ENCERRADO)
      └── Mensagem (entrada | saida; texto livre ou template)

Template (nome, texto, parametros)   -- usado na montagem de mensagens de saida
Configuracao do Webhook (URL, segredo)
```

---

## Objetivos

### Metricas de Sucesso

| Metrica | Definicao | Meta |
|---------|-----------|------|
| **Compatibilidade de contrato** | Requisicoes reais do `chatiat-connect` aceitas sem alteracao no cliente | 100% das 3 rotas + login |
| **Cobertura de cenarios** | Fluxos suportados: envio texto, envio template, resposta, redirect, finish | 5 de 5 |
| **Tempo de setup local** | Do clone ate a aplicacao rodando | A definir (sugestao: < 10 min) |

### Objetivos de Negocio

- Eliminar a dependencia do ambiente real da Robbu durante o desenvolvimento.
- Permitir testar ponta a ponta o ciclo de atendimento (envio -> resposta -> redirect/finish).
- Manter escopo minimo: somente o necessario para a simulacao.

---

## Historias de Usuario

### Personas Primarias

#### 1. Desenvolvedor de Integracao (DEV)
> *"Quero testar minha integracao localmente como se o canal real estivesse la."*

- Como **DEV**, quero que o fake aceite as mesmas chamadas da Robbu para testar sem ambiente real
- Como **DEV**, quero ver o historico de mensagens de cada contato para validar o que foi enviado
- Como **DEV**, quero responder como o contato para disparar o webhook no sistema integrado
- Como **DEV**, quero ver e remover o redirecionamento para humano para testar o retorno ao fluxo automatico
- Como **DEV**, quero encerrar protocolos pela UI para testar a finalizacao
- Como **DEV**, quero cadastrar templates para testar envios por HSM

Nao ha controle de acesso: a ferramenta e local e de uso unico por perfil. **Matriz de permissoes: nao aplicavel.**

---

## Funcionalidades Principais

### 1. Gerenciamento de Contatos

**O que faz:** CRUD de contatos, com tela de detalhe contendo dados, historico e resposta como o contato.

**Por que e importante:** Concentra a simulacao do cliente final.

**Regras de Negocio:**

| # | Regra |
|---|-------|
| 1.1 | A aplicacao disponibiliza criar, consultar, editar e remover contatos |
| 1.2 | Todo contato possui, no minimo, nome e numero de telefone |
| 1.3 | Todo contato possui uma conversa associada (criada junto com o contato) |
| 1.4 | A listagem pode ser filtrada por nome, telefone ou ID |
| 1.5 | O detalhe do contato exibe seus dados e o historico de mensagens trocadas |
| 1.6 | No detalhe, o usuario pode responder como se fosse o contato; a resposta e registrada e enviada ao sistema integrado pelo webhook de envio de mensagem |
| 1.7 | Telefone normalizado apenas com digitos no padrao E.164 BR (ex.: `5585999998888`); o telefone normalizado identifica o contato de forma unica |
| 1.8 | Quando a conversa estiver redirecionada para humano, o envio de resposta na UI fica bloqueado |

**Modelo de Contato (`Contact`):**

| Campo | Tipo | Descricao |
|-------|------|-----------|
| `id` | identificador | ID do contato (tambem usado como `contact.id` / `hashPessoa` no webhook) |
| `name` | texto | Nome (obrigatorio) |
| `phone` | texto | Telefone normalizado (obrigatorio, unico) |
| `document` | texto | Documento CPF/CNPJ (opcional, enviado no webhook; padrao vazio) |
| `email` | texto | E-mail (opcional, enviado no webhook; padrao vazio) |

### 2. Gerenciamento de Templates

**O que faz:** CRUD de templates (HSM) de mensagens.

**Por que e importante:** Permite simular envios por template com parametros dinamicos.

**Regras de Negocio:**

| # | Regra |
|---|-------|
| 2.1 | A aplicacao disponibiliza criar, consultar, editar e remover templates |
| 2.2 | Cada template possui nome, texto e os parametros necessarios para preenchimento dinamico |
| 2.3 | Ao enviar mensagem por template pela rota de envio, o texto do template preenchido com os parametros informados e registrado na conversa do contato |
| 2.4 | O template e localizado pelo `templateName` recebido na rota |
| 2.5 | Template inexistente ou parametro faltante: resposta de erro; formato exato a definir com base no `chatiat-connect` |

**Modelo de Template (`Template`):**

| Campo | Tipo | Descricao |
|-------|------|-----------|
| `id` | identificador | Identificador interno |
| `name` | texto | Nome unico, equivalente ao `templateName` |
| `text` | texto | Texto com marcadores de parametros (formato do marcador: a definir no Techspec; o `chatiat-connect` envia `parameterName` como `Coringa1`, `Coringa2`...) |
| `parameters` | lista | Nomes dos parametros esperados |

### 3. Conversas e Protocolos

**O que faz:** Mantem o estado da conversa de cada contato e seus protocolos de atendimento.

**Por que e importante:** Reproduz o ciclo de vida do atendimento (abertura, redirect, encerramento).

**Regras de Negocio:**

| # | Regra |
|---|-------|
| 3.1 | Todo contato possui uma conversa; uma conversa pode ter varios protocolos |
| 3.2 | Um protocolo e criado quando a primeira mensagem e enviada ao contato via API, caso nao exista protocolo aberto |
| 3.3 | Protocolos podem ser encerrados na tela do contato ou pela rota de finalizacao |
| 3.4 | Apos encerrar o protocolo, a proxima mensagem enviada via API cria um novo protocolo |
| 3.5 | Ao redirecionar para atendimento humano, a conversa passa ao estado `REDIRECIONADA` e o webhook de envio e interrompido |
| 3.6 | A UI oferece "remover redirecionamento e encerrar conversa": limpa o redirect (webhook liberado) e finaliza os protocolos abertos |
| 3.7 | O redirecionamento recebe o resumo da conversa (`ConversationSummary`), que fica registrado/visivel na conversa |

**Fluxo de Status da Conversa:**

| Status | Descricao | Transicoes |
|--------|-----------|------------|
| `ATIVA` | Webhook habilitado | -> `REDIRECIONADA` (rota de redirect) |
| `REDIRECIONADA` | Atendimento humano; webhook desabilitado e resposta na UI bloqueada | -> `ATIVA` (remover redirecionamento e encerrar) |

**Fluxo de Status do Protocolo:**

| Status | Descricao | Transicoes |
|--------|-----------|------------|
| `ABERTO` | Atendimento em andamento | -> `ENCERRADO` (UI, rota de finish ou remocao do redirect) |
| `ENCERRADO` | Finalizado | (terminal) |

**Modelo de Mensagem (`Message`):**

| Campo | Tipo | Descricao |
|-------|------|-----------|
| `id` | identificador | Identificador |
| `direction` | enum | `OUTBOUND` (sistema -> contato) ou `INBOUND` (contato -> sistema) |
| `content` | texto | Texto final (livre ou template preenchido) |
| `templateName` | texto | Nome do template, quando aplicavel |
| `protocolId` | referencia | Protocolo associado |
| `createdAt` | data/hora | Data/hora do registro |

### 4. API compativel com a Robbu

**O que faz:** Expoe as rotas consumidas pelo `chatiat-connect`.

**Por que e importante:** E o ponto de integracao; qualquer divergencia quebra a simulacao.

**Regras de Negocio:**

| # | Regra |
|---|-------|
| 4.1 | `POST /v1/login`: recebe `{Company, Username, Password}` e retorna `{access_token, token_type}`; token fixo simulado |
| 4.2 | As demais rotas exigem `Authorization: Bearer <token>`; sem token valido, respondem 401 (exercita a renovacao de token do cliente) |
| 4.3 | `POST /api/v1/message`: aceita texto livre (`text`) **ou** template (`templateName` + `templateParameters`), mutuamente exclusivos; no template, `text` vem vazio |
| 4.4 | Campos de `/api/v1/message`: `destination{countryCode, phoneNumber}`, `contact{name, updateIfExists}`, `invenioPrivateToken`, `channel`, `source{countryCode, phoneNumber, prospect}` (camelCase) |
| 4.5 | O telefone e normalizado; se o contato existir, a mensagem entra na sua conversa, senao um contato novo e criado antes |
| 4.6 | Mensagem por template registra o texto do template preenchido com os parametros |
| 4.7 | `POST /api/v1/redirect`: body plano `{hashPessoa, Name, CPFCNPJ, PhoneNumber, Email, ConversationSummary}`; marca a conversa como `REDIRECIONADA` |
| 4.8 | `POST /api/v1/finish`: body plano `{hashPessoa, Name, CPFCNPJ, PhoneNumber, Email}`; encerra o protocolo do contato |
| 4.9 | Sucesso: 2xx (200/204 aceitos pelo cliente; `/message` retorna JSON, ex.: `{"status": "sent"}`) |
| 4.10 | Os caminhos exatos (`/api/v1/...` conforme a solicitacao) podem diferir das URLs configuradas no `chatiat-connect` (`ROBBU_SEND_MESSAGE_URL`, `ROBBU_HANDOFF_URL`, `ROBBU_FINISH_URL`); basta apontar essas variaveis para o fake |
| 4.11 | Identificacao do contato em redirect/finish: por `hashPessoa` (ID) e/ou telefone; precedencia a definir no Techspec |

### 5. Webhook de Envio de Mensagem

**O que faz:** Envia ao sistema integrado as mensagens do contato (respostas da UI), no formato do webhook "Receber Mensagem" do IDR Studio.

**Por que e importante:** E o caminho de volta que aciona o fluxo passivo do `chatiat-connect`.

**Regras de Negocio:**

| # | Regra |
|---|-------|
| 5.1 | `POST` para a URL configurada, com header `Authorization` igual ao segredo configurado (se houver) |
| 5.2 | Body: `{contact{id, name, document, channel{phone, email}}, message, file}` |
| 5.3 | Se a conversa esta `REDIRECIONADA`, nada e enviado pelo webhook |
| 5.4 | Resposta diferente de 200 do sistema integrado deve ser exibida ao usuario (no canal real isso causaria redirect para humano; simulacao automatica disso: a definir) |
| 5.5 | URL e segredo sao editaveis em tela de configuracao; valor inicial vem de variavel de ambiente |

---

## Integracoes Externas

| Integracao | Proposito | Prioridade |
|------------|-----------|------------|
| **chatiat-connect** (consumidor das rotas e receptor do webhook) | Sistema integrado a ser testado | P0 |

---

## Restricoes e Premissas

### Restricoes
- Frontend: Angular 21, TypeScript, Ion Design System, Vitest, ESLint + Prettier, Husky + Commitlint.
- Backend: Node.js, Express, SQLite.
- Contratos devem seguir o `chatiat-connect`.
- RN1: nao ha obrigatoriedade de testes unitarios.

### Premissas
- Uso exclusivamente local, por desenvolvedores; sem multi-tenancy.
- Sem controle de acesso/perfis.
- Autenticacao simulada: login retorna token fixo e as rotas validam apenas a presenca do Bearer.
- Os valores de `invenioPrivateToken`, `channel` e `source` sao aceitos sem validacao de negocio.

### Fora de Escopo (v1)
- Regras de negocio completas do Invenio Center/Robbu.
- Envio real de WhatsApp/Robbu.
- Testes unitarios (RN1).
- Anexos/arquivos (campo `file` do webhook fica vazio) - a confirmar.
- Multi-usuario, perfis de acesso e deploy em producao.

---

## Glossario

| Termo | Definicao |
|-------|-----------|
| **Invenio Center** | Plataforma de atendimento simulada por este projeto |
| **Robbu / IDR Studio** | Provedor do canal; origem dos contratos de API e webhook |
| **Chatiat / chatiat-connect** | Sistema integrado cujo contrato o fake replica |
| **HSM / Template** | Mensagem pre-aprovada com parametros dinamicos |
| **Protocolo** | Registro de um atendimento dentro de uma conversa |
| **Redirect (handoff)** | Transferencia da conversa para atendente humano |
| **Webhook de envio** | Chamada do fake ao sistema integrado com a mensagem do contato |
| **Normalizacao de telefone** | Reducao do numero a digitos em E.164 BR |
