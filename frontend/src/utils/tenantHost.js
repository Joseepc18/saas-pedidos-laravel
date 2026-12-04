export function getSubdomainSlug() {
  const params = new URLSearchParams(window.location.search)
  const queryStore = params.get('store')
  if (queryStore) {
    return queryStore.trim().toLowerCase()
  }

  const host = window.location.hostname.toLowerCase()
  if (host.endsWith('.localhost') && host !== 'localhost') {
    return host.slice(0, -'.localhost'.length)
  }

  return null
}

export function isAdminPath() {
  return window.location.pathname.startsWith('/admin')
}

export function getStorefrontUrl(slug) {
  const port = window.location.port ? `:${window.location.port}` : ''
  return `${window.location.protocol}//${slug}.localhost${port}/`
}

export function getTenantAdminUrl(slug, token = null) {
  const port = window.location.port ? `:${window.location.port}` : ''
  const hash = token ? `#token=${encodeURIComponent(token)}` : ''
  return `${window.location.protocol}//${slug}.localhost${port}/admin${hash}`
}

export function getCentralAppUrl() {
  const port = window.location.port ? `:${window.location.port}` : ''
  return `${window.location.protocol}//localhost${port}/`
}

export function consumeTokenFromHash() {
  const hash = window.location.hash || ''
  if (!hash.startsWith('#token=')) {
    return null
  }
  const token = decodeURIComponent(hash.slice('#token='.length))
  window.history.replaceState(null, '', window.location.pathname + window.location.search)
  return token || null
}

export function slugify(text) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}
