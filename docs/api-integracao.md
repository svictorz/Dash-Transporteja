# API de integração JCN (v1)

A API disponibiliza fretes, clientes, usuários e imagens vinculadas aos fretes. Todas as rotas aceitam apenas `GET`, exigem HTTPS e uma chave enviada no cabeçalho `Authorization: Bearer SUA_CHAVE`. Use a chave no servidor do sistema parceiro, nunca em JavaScript entregue ao navegador.

## Consultas

| Recurso | Endpoint |
| --- | --- |
| Fretes | `GET https://app.jcntransportes.com/api/integracao/v1/fretes` |
| Clientes | `GET https://app.jcntransportes.com/api/integracao/v1/clientes` |
| Usuários | `GET https://app.jcntransportes.com/api/integracao/v1/usuarios` |
| Imagens anexadas a um frete | `GET https://app.jcntransportes.com/api/integracao/v1/fretes/{id}/imagens` |

`{id}` é o UUID recebido na lista de fretes. Os anexos PDF ficam fora da lista de imagens.

As listas aceitam `page` (começa em 1) e `limit` (1 a 100; padrão 50). Fretes, clientes e usuários também aceitam `updated_since` em ISO 8601, por exemplo `2026-12-14T00:00:00Z`. A resposta usa `data` e `pagination.has_more`; avance a página até `has_more` ser `false`. Os registros são ordenados por data de criação e ID. Uma página de anexos pode ter menos imagens que `limit` quando há PDFs na mesma pasta.

Em fretes e clientes, `created_by_user_id` corresponde ao `id` da lista de usuários. Na resposta de imagens, `frete_created_by_user_id` identifica quem cadastrou o frete. Esses campos não identificam quem fez a última edição ou enviou cada anexo; o banco atual não registra essa autoria individual na API. Registros antigos podem ter `created_by_user_id` vazio.

`GET /usuarios` também retorna `role`, o cargo atual do usuário. O cliente da API deve tratar cargos desconhecidos como sem privilégio até que sejam mapeados explicitamente.

```bash
curl -H 'Authorization: Bearer SUA_CHAVE' \
  'https://app.jcntransportes.com/api/integracao/v1/fretes?page=1&limit=50'
```

As URLs de imagem geradas pela API valem por 10 minutos; use `url_expira_em` para saber quando consultar novamente. No Supabase usado atualmente pelo app, o bucket `checkin-photos` é público, portanto arquivos cujo caminho já seja conhecido também podem ser abertos diretamente pelo Storage. A API não lista o bucket `avatars` nem permite modificar o Supabase.

## Configuração na VPS

1. Gere uma chave aleatória com ao menos 32 caracteres, por exemplo `openssl rand -base64 48 | tr '+/' '-_' | tr -d '='`.
2. Calcule o SHA-256 hexadecimal dela, por exemplo `printf '%s' 'SUA_CHAVE' | sha256sum`.
3. Coloque apenas `INTEGRATION_API_KEY_SHA256=...` em `/home/ubuntu/transporteja.env`, junto das variáveis já usadas pelo app. A chave original deve ser guardada em um gerenciador de segredos e entregue somente ao responsável pela integração.
4. Execute `/home/ubuntu/deploy-transporteja.sh --force` para recriar o contêiner com a variável.

Para revogar o acesso, remova ou troque o hash e recrie o contêiner. A chave administrativa `SUPABASE_SERVICE_ROLE_KEY` permanece somente no servidor e nunca deve ser entregue ao sistema parceiro.
