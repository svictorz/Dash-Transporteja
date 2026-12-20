import { authorizeIntegration, integrationClient, integrationJson, integrationPage } from '@/lib/integration/read-api'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const IMAGE_EXTENSION = /\.(?:jpe?g|png|webp|gif|heic|heif|avif)$/i
const UUID = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i
const SIGNED_URL_SECONDS = 600

export async function GET(request: Request, { params }: { params: { id: string } }) {
  const denied = authorizeIntegration(request)
  if (denied) return denied
  if (!UUID.test(params.id)) return integrationJson({ error: 'ID do frete inválido.' }, 400)
  const pagination = integrationPage(request.url)
  if (!pagination) return integrationJson({ error: 'Use page de 1 a 10000 e limit de 1 a 100.' }, 400)
  const client = integrationClient()
  if (!client) return integrationJson({ error: 'Banco de dados não configurado.' }, 503)

  const { data: route, error: routeError } = await client.from('routes').select('id,created_by_user_id').eq('id', params.id).maybeSingle()
  if (routeError) return integrationJson({ error: 'Não foi possível consultar o frete.' }, 502)
  if (!route) return integrationJson({ error: 'Frete não encontrado.' }, 404)

  const start = (pagination.page - 1) * pagination.limit
  const folder = `documents/${route.id}`
  const bucket = client.storage.from('checkin-photos')
  const { data, error } = await bucket.list(folder, { limit: pagination.limit + 1, offset: start, sortBy: { column: 'created_at', order: 'asc' } })
  if (error) return integrationJson({ error: 'Não foi possível consultar os anexos do frete.' }, 502)
  const entries = data || []
  const images = entries.slice(0, pagination.limit)
    .filter(item => item.name.startsWith('freteDocs-') && IMAGE_EXTENSION.test(item.name))
  const paths = images.map(item => `${folder}/${item.name}`)
  const signed = paths.length ? await bucket.createSignedUrls(paths, SIGNED_URL_SECONDS) : { data: [], error: null }
  if (signed.error || signed.data.length !== images.length || signed.data.some(item => item.error || !item.signedUrl)) {
    return integrationJson({ error: 'Não foi possível gerar links temporários das imagens.' }, 502)
  }
  const dataWithUrls = images.map((item, index) => ({
    id: item.id,
    nome: item.name,
    path: paths[index],
    url: signed.data[index].signedUrl,
    url_expira_em: new Date(Date.now() + SIGNED_URL_SECONDS * 1000).toISOString(),
    criado_em: item.created_at,
  }))
  return integrationJson({ frete_created_by_user_id: route.created_by_user_id, data: dataWithUrls, pagination: { page: pagination.page, limit: pagination.limit, has_more: entries.length > pagination.limit } })
}
