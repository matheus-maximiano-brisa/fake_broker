No Angular, o padrão de organização por features é uma abordagem recomendada para estruturar aplicações de forma modular, escalável e fácil de manter. Em vez de agrupar arquivos apenas por tipo (components, services, etc.), esse padrão organiza o código de acordo com funcionalidades do domínio da aplicação, o que melhora a legibilidade e facilita a evolução do projeto ao longo do tempo.

Dentro dessa organização, destacam-se três pastas principais:

- Core: contém tudo o que deve existir uma única vez na aplicação. Geralmente abriga serviços globais, guards, interceptors, layouts principais e configurações essenciais. Os elementos do core são carregados uma vez e utilizados em toda a aplicação.

- Shared: reúne recursos reutilizáveis que podem ser compartilhados entre diferentes features, como componentes genéricos, pipes, diretivas e módulos comuns. Diferente do core, o shared não deve conter lógica de negócio específica.

- Feature: concentra as funcionalidades específicas da aplicação, organizadas em módulos independentes. Cada feature pode conter seus próprios componentes, serviços, rotas e modelos, promovendo baixo acoplamento e facilitando testes, manutenção e lazy loading.

### core/

Coloque em core quando:

- O código é global para a aplicação
- Deve existir uma única instância
- É necessário para a app funcionar
- Dá suporte técnico às features

Pergunta-chave:

“Isso precisa existir antes de qualquer feature?”

### shared/

Coloque em shared quando:

- O código é reutilizável
- Não conhece regra de negócio
- Não depende de fluxo de uma feature
- Pode ser usado “do jeito que está”

Pergunta-chave:

“Qualquer feature pode usar isso sem adaptação?”

### features/

Coloque em feature quando:

- O código pertence a um domínio específico

- Existe por causa de uma funcionalidade concreta

- Usa modelos, regras ou fluxos daquela feature

- Pode mudar sem impactar outras features

Pergunta-chave:

“Se eu remover essa feature, esse código ainda faz sentido existir?”
