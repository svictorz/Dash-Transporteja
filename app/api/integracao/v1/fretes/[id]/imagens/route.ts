import { authorizeIntegration, integrationClient, integrationJson, integrationPage } from '@/lib/integration/read-api'
import { authorizeIntegrationWrite, UUID_PATTERN } from '@/lib/integration/write-api'
import { randomBytes } from 'node:crypto'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const IMAGE_EXTENSION = /\.(?:jpe?g|png|webp|gif|heic|heif|avif)$/i
const UUID = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i
const SIGNED_URL_SECONDS = 600
const MAX_IMAGE_BYTES = 20 * 1024 * 1024
const IMAGE_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/heic': 'heic',
  'image/heif': 'heif',
}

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
    uploaded_by_user_id: item.metadata?.uploaded_by_user_id ?? item.metadata?.user_metadata?.uploaded_by_user_id ?? null,
  }))
  return integrationJson({ frete_created_by_user_id: route.created_by_user_id, data: dataWithUrls, pagination: { page: pagination.page, limit: pagination.limit, has_more: entries.length > pagination.limit } })
}

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const access = await authorizeIntegrationWrite(request)
  if (access.response) return access.response
  if (!UUID_PATTERN.test(params.id)) return integrationJson({ error: 'ID do frete inválido.' }, 400)
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('multipart/form-data')) {
    return integrationJson({ error: 'Envie multipart/form-data com o campo file.' }, 415)
  }
  if (Number(request.headers.get('content-length')) > MAX_IMAGE_BYTES + 1024 * 1024) {
    return integrationJson({ error: 'Imagem acima de 20 MB.' }, 413)
  }

  const { client, actor } = access.value
  const { data: route, error: routeError } = await client.from('routes').select('id').eq('id', params.id).maybeSingle()
  if (routeError) return integrationJson({ error: 'Não foi possível consultar o frete.' }, 502)
  if (!route) return integrationJson({ error: 'Frete não encontrado.' }, 404)

  let file: FormDataEntryValue | null
  try { file = (await request.formData()).get('file') }
  catch { return integrationJson({ error: 'Formulário de imagem inválido.' }, 400) }
  if (!file || typeof file === 'string') return integrationJson({ error: 'Envie uma imagem no campo file.' }, 400)
  const extension = IMAGE_TYPES[file.type.toLowerCase()]
  if (!extension || file.size < 1 || file.size > MAX_IMAGE_BYTES) return integrationJson({ error: 'Envie JPG, PNG, WEBP, HEIC ou HEIF com até 20 MB.' }, 400)
  const baseName = file.name.replace(/\.[^.]+$/, '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80) || 'imagem'
  const path = `documents/${route.id}/freteDocs-${Date.now()}-${randomBytes(6).toString('hex')}-${baseName}.${extension}`
  const bucket = client.storage.from('checkin-photos')
  const content = Buffer.from(await file.arrayBuffer())
  const { error } = await bucket.upload(path, content, {
    contentType: file.type,
    cacheControl: '3600',
    upsert: false,
    metadata: { uploaded_by_user_id: actor.id },
  })
  if (error) {
    console.error('Erro ao enviar imagem pela integração:', error)
    return integrationJson({ error: 'Não foi possível enviar a imagem.' }, 502)
  }
  const signed = await bucket.createSignedUrl(path, SIGNED_URL_SECONDS)
  return integrationJson({ data: {
    path,
    nome: file.name,
    uploaded_by_user_id: actor.id,
    url: signed.error ? null : signed.data.signedUrl,
    url_expira_em: signed.error ? null : new Date(Date.now() + SIGNED_URL_SECONDS * 1000).toISOString(),
  } }, 201)
}
