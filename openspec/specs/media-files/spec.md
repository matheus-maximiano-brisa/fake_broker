# media-files Specification

## Purpose
Armazenar as midias enviadas como contato (audio Ogg Opus e arquivos) e servi-las por URL assinada no formato do storage da Robbu, para que o `chatiat-connect` e o `ms-agent` baixem e processem os arquivos como em producao; inclui a validacao e a medicao de duracao de Ogg Opus com o mesmo algoritmo do `ms-agent`.
## Requirements
### Requirement: Armazenamento de midia
O sistema SHALL persistir os bytes de cada midia em `MEDIA_DIR` (padrao `/tmp/audio`), criando o diretorio se nao existir, com nome `<id>.ogg` para `kind = AUDIO` e `<id>.<ext>` para `kind = FILE`, e SHALL registrar na tabela `media` o `id` (opaco, nao sequencial), `message_id`, `kind`, `mime_type`, `size_bytes`, `duration_ms` (somente audio) e `created_at`. O tamanho maximo SHALL ser 5 MB.

#### Scenario: Salvar audio
- **WHEN** um audio Ogg Opus valido de 3 s e salvo para a mensagem 10
- **THEN** existe `MEDIA_DIR/<id>.ogg` com os mesmos bytes e um registro `media` com `kind = AUDIO`, `message_id = 10` e `duration_ms` proximo de 3000

#### Scenario: Diretorio inexistente
- **WHEN** `MEDIA_DIR` nao existe no momento do salvamento
- **THEN** o diretorio e criado e o arquivo e gravado

#### Scenario: Arquivo acima do limite
- **WHEN** o conteudo tem mais de 5 MB
- **THEN** nada e gravado e o erro `413 MEDIA_TOO_LARGE` e retornado

#### Scenario: Arquivo vazio
- **WHEN** um conteudo vazio e enviado com `kind = FILE`
- **THEN** nada e gravado e o erro `400 VALIDATION_ERROR` e retornado

### Requirement: Validacao e duracao de Ogg Opus
O sistema SHALL reconhecer audio Ogg Opus pelos bytes (pagina iniciando com `OggS` e cabecalho `OpusHead`), ignorando o `content-type` informado, e SHALL calcular a duracao como `(granule position da ultima pagina - pre-skip) / 48000`, o mesmo metodo usado pelo `ms-agent`.

#### Scenario: Ogg Opus valido
- **WHEN** os bytes comecam com `OggS` e o primeiro pacote e `OpusHead`
- **THEN** o arquivo e aceito como audio e a duracao calculada e retornada em milissegundos

#### Scenario: Container nao Ogg
- **WHEN** os bytes sao WebM, MP4, JPEG ou estao vazios
- **THEN** o arquivo nao e aceito como audio e o erro `400 INVALID_AUDIO` e retornado

#### Scenario: Audio sem amostras
- **WHEN** o Ogg Opus tem duracao calculada menor ou igual a zero
- **THEN** o erro `400 INVALID_AUDIO` e retornado

### Requirement: URL assinada no formato da Robbu
O sistema SHALL gerar para cada midia a URL `{FILE_PUBLIC_BASE_URL}/v2/file/<id>?exp=<unix-segundos>&sig=<assinatura>`, com `exp = agora + FILE_URL_TTL_SECONDS` (padrao 86400) e `sig = HMAC-SHA256(FILE_URL_SECRET, "<id>.<exp>")` em base64url. Uma nova assinatura da mesma midia SHALL manter o mesmo caminho `/v2/file/<id>` e SHALL produzir `exp`/`sig` diferentes da anterior, inclusive quando gerada no mesmo segundo (nesse caso `exp` avanca 1 s alem do ultimo emitido).

#### Scenario: Formato da URL
- **WHEN** a URL de uma midia e gerada com `FILE_PUBLIC_BASE_URL=http://fake-broker-server:8080`
- **THEN** ela comeca com `http://fake-broker-server:8080/v2/file/<id>?exp=` e contem `sig`

#### Scenario: Reassinatura preserva o caminho
- **WHEN** a URL da mesma midia e gerada duas vezes em instantes diferentes
- **THEN** o caminho e identico e `exp`/`sig` diferem

#### Scenario: Reassinatura no mesmo segundo
- **WHEN** a URL da mesma midia e gerada varias vezes no mesmo segundo
- **THEN** todas tem o mesmo caminho, cada uma com `exp` maior que a anterior e `sig` propria

### Requirement: Download publico imitando o storage da Robbu
`GET /v2/file/:id` SHALL ser publico (sem Bearer), SHALL validar `sig` e `exp`, e SHALL responder o arquivo com o `content-type` da Robbu (`audio/ogg` para audio, `image/jpeg`, `video/mp4`, e `application/octet-stream` para WebP e tipos desconhecidos), aceitando `Range`. Assinatura ausente, malformada, invalida ou expirada SHALL responder `403 INVALID_FILE_SIGNATURE` (nunca `400`, como o storage da Robbu); `id` fora do formato (hex de 32 caracteres) SHALL responder `400 VALIDATION_ERROR`. A rota SHALL nunca responder com redirecionamento.

#### Scenario: Download valido
- **WHEN** a URL assinada e valida e nao expirada
- **THEN** responde `200` com os bytes e `content-type: audio/ogg`

#### Scenario: Assinatura invalida
- **WHEN** `sig` nao confere ou esta ausente
- **THEN** responde `403 INVALID_FILE_SIGNATURE` sem o conteudo

#### Scenario: Parametros malformados
- **WHEN** `exp` nao e numerico ou esta ausente
- **THEN** responde `403 INVALID_FILE_SIGNATURE`, e nao `400`

#### Scenario: Identificador invalido
- **WHEN** o `id` do caminho nao e hex de 32 caracteres (ex.: `../etc`)
- **THEN** responde `400 VALIDATION_ERROR` sem acessar o disco

#### Scenario: Link expirado
- **WHEN** `exp` e anterior ao instante atual
- **THEN** responde `403 INVALID_FILE_SIGNATURE` sem o conteudo

#### Scenario: Requisicao parcial
- **WHEN** a requisicao valida traz `Range: bytes=0-99`
- **THEN** responde `206` com os 100 primeiros bytes

#### Scenario: Arquivo removido do disco
- **WHEN** o registro existe mas o arquivo foi apagado de `MEDIA_DIR`
- **THEN** responde `404 MEDIA_NOT_FOUND`

#### Scenario: Figurinha WebP
- **WHEN** a midia e um WebP
- **THEN** o `content-type` e `application/octet-stream`

### Requirement: Download administrativo
`GET /admin/media/:id` SHALL servir o arquivo para a UI, sem assinatura, com o `content-type` real do arquivo e suporte a `Range`, e SHALL responder `404 MEDIA_NOT_FOUND` quando o registro ou o arquivo nao existir.

#### Scenario: Tocar audio na UI
- **WHEN** a UI requisita `/admin/media/<id>` de um audio existente
- **THEN** responde `200` com `content-type: audio/ogg`

#### Scenario: Midia indisponivel
- **WHEN** o arquivo nao esta mais em `MEDIA_DIR`
- **THEN** responde `404 MEDIA_NOT_FOUND`

#### Scenario: MEDIA_DIR dentro de pasta oculta
- **WHEN** `MEDIA_DIR` aponta para um caminho com pasta iniciada por ponto (ex.: `.internal/fake_broker/server/data/media`)
- **THEN** `/admin/media/<id>` e `/v2/file/<id>` servem o arquivo normalmente

