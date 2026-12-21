# API de integração JCN (v1)

A API permite consultar usuários, clientes, fretes e imagens, criar e atualizar clientes e fretes, e enviar imagens de fretes. Use-a apenas no servidor do ERP, por HTTPS. A chave única da JCN dá acesso de escrita a todos os clientes e fretes; mantenha-a fora do navegador e de logs.

Envie `Authorization: Bearer SUA_CHAVE` em todas as chamadas. Nas escritas, envie também `X-Actor-User-Id: UUID_DO_USUARIO_JCN`, obtido em `/usuarios`. Esse cabeçalho atribui a criação ao usuário responsável; é a chave que autentica o ERP. `/usuarios` não autentica usuários e continua somente para leitura.

Base: `https://app.jcntransportes.com/api/integracao/v1`

| Recurso | Métodos |
| --- | --- |
| `/usuarios` | GET |
| `/clientes` | GET, POST |
| `/clientes/{id}` | PATCH |
| `/fretes` | GET, POST |
| `/fretes/{id}` | PATCH |
| `/fretes/{id}/imagens` | GET, POST |

`{id}` é o UUID retornado nas listas. Não há exclusão pela API.

## Leitura e paginação

As listas aceitam `page` (1 a 10000) e `limit` (1 a 100, padrão 50). Clientes, fretes e usuários também aceitam `updated_since` em ISO 8601. Respostas bem-sucedidas têm `data` e, nas listas, `pagination`; **não há campo `message` no sucesso**. Avance enquanto `pagination.has_more` for `true`. Para editar, guarde o `id` e o `updated_at` do registro.

`GET /usuarios` também retorna `role`, o cargo atual do usuário. O cliente da API deve tratar cargos desconhecidos como sem privilégio até que sejam mapeados explicitamente.

Em clientes e fretes, `created_by_user_id` corresponde ao `id` de `/usuarios`. Registros antigos podem não ter esse valor. Em imagens, `frete_created_by_user_id` indica o criador do frete e `uploaded_by_user_id` identifica quem enviou imagens pela API; anexos antigos podem não ter essa identificação. As URLs temporárias expiram em dez minutos. PDFs anexados não aparecem na lista de imagens.

```bash
curl -H 'Authorization: Bearer SUA_CHAVE' \
  'https://app.jcntransportes.com/api/integracao/v1/usuarios?page=1&limit=100'
```

## Criar cliente

`POST /clientes` com `Content-Type: application/json`. Obrigatórios: `company_name` e `cnpj` válido. Opcionais: `responsible`, `whatsapp`, `email`, `address`, `extension`, `city`, `neighborhood`, `state` (UF) e `id` (UUID gerado pelo ERP para evitar duplicação em tentativas repetidas). O mesmo CNPJ para o mesmo usuário responsável responde `409`.

```json
{"company_name":"Empresa Exemplo Ltda","cnpj":"11.222.333/0001-81","responsible":"Maria","whatsapp":"(11) 99999-9999","email":"maria@exemplo.com","city":"São Paulo","state":"SP"}
```

## Criar frete

`POST /fretes` com JSON. Obrigatórios: `origin`, `origin_state`, `destination`, `destination_state`, `weight` (kg), `company_name`, `company_cnpj` válido, `freight_type` (`Dedicado` ou `Fracionado`) e `freight_value` maior que zero. Opcionais: `id` (UUID gerado pelo ERP), `origin_address`, `destination_address`, `pickup_date`, `estimated_delivery`, `cubage_m3`, `material_type`, `distance_km`, `company_responsible`, `company_phone`, `company_email`, `company_address`, `company_city`, `company_state`, `driver_value`, `nf_value`, `cte_value`, `vale_pedagio`, `vale_pedagio_incluso`, `taxes_percent`, `seguro_percent`, `payment_status`, `payment_type`, `driver_name`, `driver_phone`, `driver_payment_status`, `driver_payment_type` e `observation`.

Datas usam `AAAA-MM-DD`. Valores monetários, distância e cubagem são **números JSON com ponto decimal**, por exemplo `1250.75`; `weight` aceita número ou texto decimal. Tributos são 18% e seguro 0,2% por padrão; somente um usuário JCN administrador pode enviar zero para isenção. O banco calcula tributos, seguro, líquido e comissão. O frete começa com status `pending`; a resposta `201` contém `data` com `id` e `freight_id`.

```json
{"origin":"São Paulo","origin_state":"SP","destination":"Campinas","destination_state":"SP","weight":1000,"cubage_m3":8,"company_name":"Empresa Exemplo Ltda","company_cnpj":"11.222.333/0001-81","freight_type":"Fracionado","freight_value":2500.00,"pickup_date":"2026-12-15","nf_value":10000.00}
```

Envie só os campos necessários. Campos calculados pelo banco, como `taxes_value`, `seguro_value`, `net_freight_value` e `commission_value`, não podem ser enviados. `vehicle` e `plate` recebem os valores neutros usados pelo formulário atual.

## Atualizar cliente ou frete

Use `PATCH /clientes/{id}` ou `PATCH /fretes/{id}` com JSON contendo somente os campos a alterar. Envie `X-Expected-Updated-At` com o `updated_at` **exato** da última consulta. Se outro processo já editou o registro, a API responde `409`; consulte-o novamente antes de tentar. A ausência do cabeçalho responde `428`. Alterar valor do frete, nota fiscal ou percentuais força o recálculo dos campos financeiros derivados.

O PATCH de frete também aceita `status`: `pending`, `inTransit`, `pickedUp`, `delivered`, `documentation` ou `cancelled`. `payment_status` e `driver_payment_status` aceitam `Pendente`, `50%`, `70%` e `100%`; `payment_type` aceita `Pix`, `Link de Pagamento` e `Boleto`.

## Enviar imagem

`POST /fretes/{id}/imagens` com `multipart/form-data`, campo `file`, e os dois cabeçalhos de autenticação. Aceita JPG, PNG, WEBP, HEIC e HEIF até 20 MB. O retorno `201` contém caminho, URL temporária e `uploaded_by_user_id`. O GET da mesma rota lista as imagens. Para PDF, use o fluxo atual do sistema; este endpoint aceita apenas imagens.

```bash
curl -X POST -H 'Authorization: Bearer SUA_CHAVE' \
  -H 'X-Actor-User-Id: UUID_DO_USUARIO_JCN' -F 'file=@foto.jpg' \
  'https://app.jcntransportes.com/api/integracao/v1/fretes/UUID_DO_FRETE/imagens'
```

Erros usam `{ "error": "..." }`. Status usuais: `400` entrada inválida, `401` chave inválida, `403` usuário responsável inválido, `404` registro não encontrado, `409` duplicação ou conflito, `413` corpo grande, `415` tipo incorreto, `428` versão ausente, `429` limite de chamadas, `502` falha no banco e `503` integração indisponível.

## Configuração na VPS

1. Gere uma chave aleatória com ao menos 32 caracteres, por exemplo `openssl rand -base64 48 | tr '+/' '-_' | tr -d '='`.
2. Calcule o SHA-256 hexadecimal com `printf '%s' 'SUA_CHAVE' | sha256sum`.
3. Coloque somente `INTEGRATION_API_KEY_SHA256=...` em `/home/ubuntu/transporteja.env`. Guarde a chave original em um gerenciador de segredos.
4. Execute `/home/ubuntu/deploy-transporteja.sh --force` para recriar o contêiner.

Para revogar, troque o hash e recrie o contêiner. `SUPABASE_SERVICE_ROLE_KEY` fica apenas no servidor e nunca deve ser entregue ao ERP.
