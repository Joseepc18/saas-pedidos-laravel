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

export function getStorefrontUrl(slug) {
  const port = window.location.port ? `:${window.location.port}` : ''
  return `${window.location.protocol}//${slug}.localhost${port}/`
}

export function getCentralAppUrl() {
  const port = window.location.port ? `:${window.location.port}` : ''
  return `${window.location.protocol}//localhost${port}/`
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
