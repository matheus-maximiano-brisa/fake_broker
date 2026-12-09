# PRD — MSIB-3238 — Simular envio de áudio e arquivos pelo chat do simulador da Robbu (fake_broker)

| Campo | Valor |
|---|---|
| Status | Aprovado |
| Versão | 1.0 |
| Jira | MSIB-3238 |
| Tipo | Tarefa |
| Última atualização | 2026-12-09 |
| Responsável pelo refinamento | Matheus Maximiano |

## Contexto

O simulador local da Invenio Center (Robbu), o `fake_broker`, substitui a Robbu nos ambientes de desenvolvimento: ele recebe as mensagens enviadas pelo `chatiat-connect` e permite que o operador responda como se fosse o cliente, entregando cada resposta ao webhook do `chatiat-connect` no mesmo formato da Robbu.

A MSIB-3234 passa a interpretar mensagens de voz do WhatsApp. Na Robbu real, quando o cliente envia uma mídia, o webhook traz o texto literal `[arquivo]` e, em um campo separado, o endereço assinado do arquivo, que a solução baixa, identifica como nota de voz (Ogg Opus) e transcreve.

Hoje o simulador só envia mensagens de texto, sempre com o campo de arquivo vazio. Não há como gravar um áudio, anexar um arquivo nem disponibilizar um endereço de download. Com isso, a interpretação de áudio, as mensagens de orientação (áudio inaudível ou longo demais), o tratamento de outros arquivos e a deduplicação de entregas não podem ser validados em desenvolvimento.

## Objetivo

Permitir que o operador do simulador grave e envie mensagens de voz pelo chat, com uma experiência semelhante à do WhatsApp Web, e anexe arquivos, de modo que o simulador entregue essas mídias ao `chatiat-connect` exatamente como a Robbu entrega, viabilizando a validação ponta a ponta da MSIB-3234 em desenvolvimento.

## Regras de negócio

- **RN01** — O detalhe do contato DEVE oferecer, na área de resposta, um botão com ícone de microfone. Ao acioná-lo, o simulador DEVE solicitar acesso ao microfone, caso ainda não exista autorização, e iniciar a gravação após a autorização.
- **RN02** — Durante a gravação, o simulador DEVE exibir um indicador de gravação em andamento e o tempo decorrido. O operador DEVE poder cancelar (descarta sem enviar) ou parar a gravação. Ao parar, o simulador DEVE oferecer a pré-escuta, com as ações de ouvir, descartar e enviar.
- **RN03** — O áudio enviado DEVE estar no formato da nota de voz do WhatsApp (Ogg Opus). Os navegadores Chrome e Firefox DEVEM ser suportados; em navegador sem suporte, o simulador DEVE informar que a gravação não é suportada e sugerir Chrome ou Firefox.
- **RN04** — Gravações vazias ou com menos de 1 segundo NÃO DEVEM ser enviadas; o simulador DEVE avisar o operador.
- **RN05** — O simulador NÃO DEVE limitar a gravação a 60 segundos, pois esse limite é regra da solução que interpreta o áudio e precisa ser testado. Há um teto técnico de 5 minutos ou 5 MB; ao atingi-lo, a gravação DEVE parar sozinha e seguir para a pré-escuta, com aviso.
- **RN06** — Ao enviar uma mídia, o simulador DEVE registrar a mensagem do contato no histórico e entregar ao webhook o texto `[arquivo]` e o endereço assinado do arquivo, com validade de 24 horas. Mensagens de texto DEVEM continuar sendo entregues como hoje, com o campo de arquivo vazio.
- **RN07** — O endereço do arquivo DEVE se comportar como o da Robbu: assinatura inválida ou expirada DEVE ter o acesso negado; DEVE aceitar leitura parcial do arquivo; NÃO DEVE redirecionar; e DEVE informar o tipo de conteúdo que a Robbu informaria (áudio como `audio/ogg`, imagem como `image/jpeg`, vídeo como `video/mp4`, figurinha e tipos desconhecidos como `application/octet-stream`).
- **RN08** — O operador DEVE poder anexar um arquivo qualquer de até 5 MB, entregue ao webhook da mesma forma que o áudio (texto `[arquivo]` e endereço do arquivo). Arquivo acima de 5 MB DEVE ser recusado antes do envio, com aviso.
- **RN09** — Mensagens do contato com mídia DEVEM oferecer a ação "Reenviar entrega", que entrega novamente ao webhook a mesma mídia, com o mesmo arquivo e uma nova assinatura, SEM criar nova mensagem no histórico.
- **RN10** — Um áudio que não esteja no formato Ogg Opus, ou que não contenha som gravado, DEVE ser recusado pelo simulador, sem registrar mensagem nem entregar o webhook.
- **RN11** — Quando a conversa estiver redirecionada para atendimento humano, a gravação e o anexo DEVEM ficar bloqueados, da mesma forma que a resposta por texto.
- **RN12** — O histórico DEVE exibir as mensagens com mídia no padrão visual das demais mensagens, identificando o áudio (ícone, rótulo "Áudio", duração e reprodutor) e o arquivo (rótulo "Arquivo", tipo e tamanho, com acesso para abrir). Quando o arquivo não estiver mais disponível, DEVE exibir "Áudio indisponível" ou "Arquivo indisponível".
- **RN13** — Os arquivos de mídia são guardados em armazenamento temporário (`/tmp/audio`) e PODEM ser perdidos quando o ambiente é reiniciado; nesse caso, vale o comportamento de indisponibilidade de RN12.
- **RN14** — O simulador DEVE apresentar feedback específico para: navegador sem suporte, permissão do microfone negada, microfone inexistente, microfone em uso por outro aplicativo, falha na gravação, falha na conversão e falha no envio. Em falha de envio, a pré-escuta DEVE ser mantida para nova tentativa.

## Solução esperada

- O operador abre o detalhe de um contato, clica no microfone, autoriza o acesso, fala, acompanha o tempo de gravação, para, ouve o áudio e envia; o áudio aparece no histórico com sua duração e o resultado da entrega ao webhook é exibido.
- O `chatiat-connect` recebe o áudio do simulador da mesma forma que receberia da Robbu e consegue baixá-lo pelo endereço informado.
- O operador consegue reproduzir, a partir do simulador, os cenários da MSIB-3234: áudio válido, áudio inaudível, áudio acima do limite, outros tipos de arquivo, dois áudios seguidos e reentrega da mesma mídia.
- As mensagens de orientação enviadas pela solução em resposta ao áudio aparecem no histórico do simulador como qualquer outra mensagem recebida.
- Quem usa o simulador só com texto não percebe nenhuma mudança.

## Critérios de aceite

### CA01 — Gravar e enviar áudio no Chrome

- Dado que a conversa está ativa e o operador usa o Chrome;
- quando ele clica no microfone, autoriza o acesso, grava 5 segundos, para e envia;
- então o histórico mostra uma mensagem do contato identificada como áudio, com duração de 0:05, e o webhook recebe `[arquivo]` e o endereço do arquivo em formato Ogg Opus.

### CA02 — Gravar e enviar áudio no Firefox

- Dado que a conversa está ativa e o operador usa o Firefox;
- quando ele grava e envia um áudio;
- então o resultado é o mesmo de CA01.

### CA03 — Cancelar a gravação

- Dado que uma gravação está em andamento;
- quando o operador cancela;
- então nada é enviado, o microfone é liberado e a área de resposta volta ao estado inicial.

### CA04 — Descartar na pré-escuta

- Dado que o operador parou a gravação e está na pré-escuta;
- quando ele descarta o áudio;
- então nada é enviado e a área de resposta volta ao estado inicial.

### CA05 — Gravação curta

- Dado que uma gravação está em andamento;
- quando o operador para antes de 1 segundo;
- então nada é enviado e o simulador avisa que a gravação foi muito curta.

### CA06 — Áudio acima de 60 segundos

- Dado que a conversa está ativa;
- quando o operador grava 70 segundos e envia;
- então o envio é aceito e o webhook é entregue normalmente.

### CA07 — Teto técnico

- Dado que uma gravação está em andamento;
- quando ela atinge 5 minutos;
- então a gravação para sozinha e segue para a pré-escuta com aviso de limite.

### CA08 — Permissão negada

- Dado que o operador clica no microfone;
- quando ele nega o acesso ao microfone;
- então o simulador informa que a permissão foi negada e volta ao estado inicial.

### CA09 — Navegador sem suporte

- Dado que o navegador não oferece gravação em Opus;
- quando o operador tenta gravar;
- então o simulador informa que a gravação não é suportada e sugere Chrome ou Firefox.

### CA10 — Áudio inválido

- Dado que um áudio que não está em Ogg Opus é enviado ao simulador como mensagem de voz;
- quando o simulador o recebe;
- então o envio é recusado, nenhuma mensagem é registrada e nenhum webhook é entregue.

### CA11 — Anexar arquivo

- Dado que a conversa está ativa;
- quando o operador anexa uma imagem JPEG de 22 KB;
- então o histórico mostra uma mensagem do contato identificada como arquivo, com tipo e tamanho, e o webhook recebe `[arquivo]` e o endereço do arquivo.

### CA12 — Arquivo acima de 5 MB

- Dado que o operador escolhe um arquivo com mais de 5 MB;
- quando tenta anexá-lo;
- então o simulador recusa antes do envio e avisa sobre o limite.

### CA13 — Reenviar entrega

- Dado que existe uma mensagem do contato com áudio;
- quando o operador aciona "Reenviar entrega";
- então o webhook recebe novamente `[arquivo]` e um endereço com o mesmo arquivo e nova assinatura, e o histórico não ganha nova mensagem.

### CA14 — Conversa redirecionada

- Dado que a conversa está redirecionada para atendimento humano;
- quando o operador abre o detalhe do contato;
- então o microfone e o anexo ficam desabilitados, como o campo de texto.

### CA15 — Acesso ao endereço do arquivo

- Dado que o simulador entregou um áudio com endereço assinado;
- quando o endereço é acessado com a assinatura correta dentro da validade;
- então o arquivo é entregue com o tipo `audio/ogg`;
- e quando a assinatura é alterada ou a validade expirou;
- então o acesso é negado.

### CA16 — Arquivo indisponível

- Dado que o arquivo de uma mensagem foi removido do armazenamento temporário;
- quando o operador abre o histórico;
- então a mensagem mostra "Áudio indisponível" (ou "Arquivo indisponível").

### CA17 — Falha no envio

- Dado que o operador está na pré-escuta;
- quando o envio falha;
- então o simulador exibe o erro e mantém a pré-escuta para nova tentativa.

### CA18 — Regressão da resposta por texto

- Dado que o operador responde como contato por texto;
- quando a mensagem é enviada;
- então o comportamento é idêntico ao atual, com o campo de arquivo vazio no webhook.

## Escopo

- Gravação, pré-escuta e envio de áudio pelo chat do simulador (Chrome e Firefox).
- Anexo de arquivos de até 5 MB.
- Armazenamento temporário dos arquivos e endereço de download assinado no formato da Robbu.
- Entrega ao webhook com `[arquivo]` e endereço do arquivo; reentrega da mesma mídia.
- Exibição de áudio e arquivo no histórico do simulador.
- Projetos envolvidos: `fake_broker` (server e web).

## Fora do escopo

- Suporte a Safari ou a outros navegadores sem gravação em Opus.
- Exibir no simulador a transcrição do áudio.
- Mensagens de áudio enviadas pelo agente ao cliente.
- Servir o endereço do arquivo por conexão segura (https) ou com o host da Robbu; em desenvolvimento, a solução aceita conexão não segura por configuração (MSIB-3234 v1.1, RN13/RN14).
- Alterações no `chatiat-connect` e no `ms-agent`.
- Armazenamento permanente ou limpeza programada dos arquivos.

## Handoff para implementação

A implementação DEVE manter rastreabilidade com esta demanda.

Ao abrir a PR de implementação, o responsável DEVE:

- Referenciar a issue Jira `MSIB-3238` e este PRD.
- Referenciar o TDD `docs/technical-designs/MSIB-3238-simular-audio-arquivos-simulador-robbu.md` e registrar qualquer desvio técnico justificado.
- Informar contratos alterados ou preservados, como endpoints, eventos, schema ou permissões.
- Registrar os testes executados e a evidência de atendimento aos critérios de aceite.
- Registrar qualquer lacuna encontrada para novo refinamento; não decidir mudança de regra de negócio durante a implementação.

## Histórico de alterações

| Versão | Data | Alteração |
|---|---|---|
| 1.0 | 2026-12-09 | Requisito inicial aprovado, a partir da exploração e das changes OpenSpec `media-storage` e `audio-reply` do `fake_broker`. |
