## Purpose

Permitir consultar e editar pela UI a URL e o segredo do webhook, persistindo a configuracao.

## Requirements

### Requirement: Leitura e edicao da configuracao do webhook
O sistema SHALL expor `GET /admin/settings/webhook` e `PUT /admin/settings/webhook` para ler e editar URL e segredo, persistidos em `settings`.

#### Scenario: Leitura inicial
- **WHEN** o servidor iniciou com `WEBHOOK_URL=http://localhost:3000/robbu/inbound` e nada foi editado
- **THEN** `GET` retorna essa URL

#### Scenario: Edicao persistida
- **WHEN** `PUT` salva nova URL e o servidor reinicia
- **THEN** `GET` retorna a URL salva, nao a do ambiente

### Requirement: Validacao da URL
O sistema SHALL aceitar apenas URL `http` ou `https` valida, ou vazia para desabilitar o envio.

#### Scenario: URL invalida
- **WHEN** `PUT` recebe `url = "abc"`
- **THEN** responde `400 VALIDATION_ERROR` sem alterar a configuracao

### Requirement: Tela de configuracao
A UI SHALL fornecer tela em `/settings` para editar URL e segredo com confirmacao de sucesso.

#### Scenario: Salvar configuracao
- **WHEN** o usuario altera a URL e salva
- **THEN** a UI exibe confirmacao e o proximo envio usa a nova URL
