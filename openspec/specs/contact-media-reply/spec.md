# contact-media-reply Specification

## Purpose
Permitir que o operador responda como contato com midia pela UI do fake (nota de voz gravada no navegador em Ogg Opus e anexo de arquivo), entregando ao webhook `message: "[arquivo]"` com a URL assinada em `file`, como a Robbu faz, e reenviar a mesma entrega para testar a deduplicacao do `chatiat-connect` e a interpretacao de audio do `ms-agent`.
## Requirements
### Requirement: Enviar midia como contato
`POST /admin/contacts/:id/messages/media?kind=AUDIO|FILE` SHALL receber o arquivo como corpo binario (ate 5 MB), validar o conteudo antes de registrar qualquer mensagem, registrar uma mensagem `INBOUND` com `content = "[arquivo]"` vinculada a midia, e acionar `WebhookPort.deliver` com `message = "[arquivo]"` e `file` igual a URL assinada da midia, retornando `201` com a mensagem (incluindo `media`) e o `WebhookResult`. Para `kind = AUDIO` o conteudo SHALL ser Ogg Opus valido; para `kind = FILE` qualquer conteudo nao vazio SHALL ser aceito.

#### Scenario: Audio valido
- **WHEN** a UI envia um Ogg Opus de 7 s com `kind=AUDIO` para uma conversa `ATIVA`
- **THEN** responde `201`, o historico ganha uma mensagem `INBOUND` `[arquivo]` com `media.kind = AUDIO` e `media.durationMs` proximo de 7000, e o webhook e enviado com `file` apontando para `/v2/file/<id>`

#### Scenario: Audio invalido
- **WHEN** o corpo com `kind=AUDIO` e WebM, vazio ou Ogg sem `OpusHead`
- **THEN** responde `400 INVALID_AUDIO` e nenhuma mensagem e criada

#### Scenario: Arquivo qualquer
- **WHEN** a UI envia um JPEG com `kind=FILE`
- **THEN** responde `201`, a midia fica com `kind = FILE` e o webhook leva `message = "[arquivo]"` e a URL do arquivo

#### Scenario: Corpo acima do limite
- **WHEN** o corpo tem mais de 5 MB
- **THEN** responde `413 MEDIA_TOO_LARGE` e nenhuma mensagem e criada

#### Scenario: Conversa redirecionada
- **WHEN** a conversa esta `REDIRECIONADA`
- **THEN** responde `409 CONVERSATION_REDIRECTED`, nenhuma mensagem e criada e nenhum arquivo permanece em disco

### Requirement: Reenviar a mesma entrega
`POST /admin/messages/:id/redeliver` SHALL reenviar o webhook de uma mensagem `INBOUND` com midia usando o mesmo caminho `/v2/file/<id>` com nova assinatura, sem criar mensagem no historico, retornando o `WebhookResult`.

#### Scenario: Reentrega de audio
- **WHEN** o operador reenvia a entrega de uma mensagem de audio
- **THEN** o webhook e enviado com `message = "[arquivo]"` e `file` com o mesmo caminho e `exp`/`sig` novos, e o historico nao muda

#### Scenario: Mensagem sem midia
- **WHEN** a mensagem nao tem midia ou e `OUTBOUND`
- **THEN** responde `400 NOT_MEDIA_MESSAGE`

#### Scenario: Mensagem inexistente
- **WHEN** o id nao existe
- **THEN** responde `404 MESSAGE_NOT_FOUND`

#### Scenario: Reentrega com conversa redirecionada
- **WHEN** a conversa da mensagem esta `REDIRECIONADA`
- **THEN** responde `200` com `{delivered:false, skipped:'REDIRECIONADA'}` e nenhum webhook e enviado

### Requirement: Gravacao de audio na UI
O detalhe do contato SHALL oferecer um botao com icone de microfone na area de resposta que, ao ser acionado, solicita acesso ao microfone e inicia a gravacao; durante a gravacao SHALL exibir indicador visual e cronometro, e SHALL permitir cancelar (descarta sem enviar) e parar (vai para a pre-escuta). Na pre-escuta SHALL permitir ouvir, descartar ou enviar. O microfone SHALL ser liberado ao cancelar, parar ou sair da tela.

#### Scenario: Fluxo completo
- **WHEN** o operador clica no microfone, autoriza, fala por 5 s, para e clica em enviar
- **THEN** o cronometro mostra a duracao, a pre-escuta toca o audio e, apos o envio, a mensagem de audio aparece no historico e o resultado do webhook e exibido

#### Scenario: Cancelar gravacao
- **WHEN** o operador cancela durante a gravacao
- **THEN** nada e enviado, o indicador do microfone do navegador apaga e a area volta ao estado inicial

#### Scenario: Conversa redirecionada
- **WHEN** a conversa esta `REDIRECIONADA`
- **THEN** o botao de microfone fica desabilitado, como o campo de texto

### Requirement: Formato do audio gravado
A UI SHALL enviar somente Ogg Opus: SHALL usar `audio/ogg;codecs=opus` do `MediaRecorder` quando suportado, senao SHALL gravar `audio/webm;codecs=opus` e converter para Ogg Opus no navegador sem recodificar, preservando o `OpusHead` e granule positions em 48 kHz.

#### Scenario: Firefox
- **WHEN** o navegador suporta `audio/ogg;codecs=opus`
- **THEN** o arquivo gravado e enviado sem conversao

#### Scenario: Chrome
- **WHEN** o navegador so suporta `audio/webm;codecs=opus`
- **THEN** o arquivo e convertido para Ogg Opus e a duracao calculada pelo servidor corresponde a duracao gravada (tolerancia de 100 ms)

#### Scenario: Navegador sem suporte
- **WHEN** nao ha `MediaRecorder`, `getUserMedia` ou suporte a Opus (ex.: Safari)
- **THEN** o botao de microfone informa que a gravacao nao e suportada neste navegador e sugere Chrome ou Firefox

### Requirement: Erros e limites da gravacao
A UI SHALL apresentar feedback especifico para permissao negada, microfone inexistente, microfone ocupado, falha de gravacao, falha de conversao e falha de envio; SHALL descartar gravacoes vazias ou com menos de 1 s com aviso; e SHALL encerrar a gravacao automaticamente ao atingir 5 min ou 5 MB, levando a pre-escuta com aviso. A UI NAO SHALL limitar a gravacao a 60 s.

#### Scenario: Permissao negada
- **WHEN** o operador nega o acesso ao microfone
- **THEN** a UI exibe que a permissao foi negada e como libera-la, e volta ao estado inicial

#### Scenario: Gravacao curta
- **WHEN** o operador para a gravacao antes de 1 s
- **THEN** nada e enviado e a UI avisa que a gravacao foi muito curta

#### Scenario: Teto tecnico
- **WHEN** a gravacao chega a 5 min
- **THEN** a gravacao para sozinha e vai para a pre-escuta com aviso de limite

#### Scenario: Audio acima de 60 s
- **WHEN** o operador grava 70 s
- **THEN** o envio e permitido (o limite de duracao e regra do `ms-agent`)

#### Scenario: Falha de envio
- **WHEN** o servidor responde erro ao envio
- **THEN** a UI exibe o erro e mantem a pre-escuta para nova tentativa

### Requirement: Anexar arquivo na UI
O detalhe do contato SHALL oferecer acao de anexar arquivo (ate 5 MB) que envia o arquivo com `kind=FILE`.

#### Scenario: Anexar imagem
- **WHEN** o operador anexa um JPEG de 22 KB
- **THEN** a mensagem aparece no historico como arquivo e o resultado do webhook e exibido

#### Scenario: Arquivo grande
- **WHEN** o arquivo escolhido tem mais de 5 MB
- **THEN** a UI recusa antes do envio com aviso de limite

### Requirement: Midia no historico da UI
O historico SHALL exibir mensagens com midia no padrao visual das demais, identificando audio (icone, rotulo "Audio", duracao e player) e arquivo (rotulo "Arquivo", tipo e tamanho, link para abrir), e SHALL oferecer a acao "Reenviar entrega" em mensagens `INBOUND` com midia, desabilitada quando a conversa estiver `REDIRECIONADA`. Quando o arquivo nao estiver mais disponivel, SHALL exibir "Audio indisponivel" (ou "Arquivo indisponivel").

#### Scenario: Exibir audio
- **WHEN** o historico contem uma mensagem de audio de 7 s
- **THEN** a bolha mostra "Audio", "0:07" e um player que toca a partir de `/admin/media/<id>`

#### Scenario: Audio removido do disco
- **WHEN** o player recebe `404` ao carregar o audio
- **THEN** a bolha mostra "Audio indisponivel"

#### Scenario: Reenviar entrega pela UI
- **WHEN** o operador clica em "Reenviar entrega"
- **THEN** o resultado do webhook e exibido e o historico nao ganha nova mensagem

#### Scenario: Reenviar com conversa redirecionada
- **WHEN** a conversa esta `REDIRECIONADA`
- **THEN** o botao "Reenviar entrega" fica desabilitado (a API, se chamada diretamente, responde `200` com `skipped: 'REDIRECIONADA'`)

