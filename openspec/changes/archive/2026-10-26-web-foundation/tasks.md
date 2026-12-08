## 1. Limpeza do scaffold

- [x] 1.1 Remover `src/app/features/plans` e suas referencias (rotas, menu, imports)
- [x] 1.2 Atualizar `proxy.json` para `/admin/**` -> `http://localhost:8080` e alinhar/remover `proxy-p.json`

## 2. Shell e roteamento

- [x] 2.1 Criar layout principal com menu (Contatos, Templates, Configuracoes) usando Ion
- [x] 2.2 Reescrever `app.routes.ts` com redirect `/` -> `/contacts` e `loadChildren` para as 3 features
- [x] 2.3 Criar stubs `features/{contacts,templates,settings}/<feature>.routes.ts` com componente placeholder

## 3. Core e shared

- [x] 3.1 Implementar `core/api.service.ts` (prefixo `/admin`)
- [x] 3.2 Implementar interceptor de erro + `ApiError` + notificacao Ion
- [x] 3.3 Criar `shared/utils` (`formatDateTime`, `formatPhone`)
- [x] 3.4 Ajustar `app.config.ts` (providers HTTP, interceptor, rotas)

## 4. Verificacao

- [x] 4.1 `npm run lint` e `npm run build` sem erros
- [x] 4.2 `npm start` abre o shell com navegacao entre as 3 rotas placeholder
- [x] 4.3 Atualizar `web/README.md` (proxy `/admin`, estrutura e regra de ownership de arquivos)
