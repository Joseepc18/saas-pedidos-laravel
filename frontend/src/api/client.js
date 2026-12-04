const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api'
const TOKEN_STORAGE_KEY = 'techorders_token'

export function getStoredToken() {
  return localStorage.getItem(TOKEN_STORAGE_KEY)
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token)
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY)
  }
}

export class ApiError extends Error {
  constructor(message, status, errors = null) {
    super(message)
    this.status = status
    this.errors = errors
  }
}

async function request(path, { method = 'GET', body, token } = {}) {
  const headers = {
    Accept: 'application/json',
  }

  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  const authToken = token ?? getStoredToken()
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`
  }

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  const payload = await response.json().catch(() => ({}))

  if (!response.ok) {
    const firstValidationError = payload?.errors
      ? Object.values(payload.errors).flat()[0]
      : null
    const message =
      firstValidationError ||
      payload?.message ||
      `Error HTTP ${response.status}`
    throw new ApiError(message, response.status, payload?.errors || null)
  }

  return payload
}

export const api = {
  health: () => request('/health', { token: '' }),
  login: (email, password) =>
    request('/login', { method: 'POST', body: { email, password }, token: '' }),
  registerTenant: (data) =>
    request('/register-tenant', { method: 'POST', body: data, token: '' }),
  logout: () => request('/logout', { method: 'POST' }),
  me: () => request('/me'),
  getProducts: () => request('/products'),
  createProduct: (data) => request('/products', { method: 'POST', body: data }),
  getOrders: () => request('/orders'),
  getOrder: (id) => request(`/orders/${id}`),
  createOrder: (data) => request('/orders', { method: 'POST', body: data }),
  updateOrderStatus: (id, status) =>
    request(`/orders/${id}/status`, { method: 'PUT', body: { status } }),
  getStorefront: (slug) => request(`/store/${encodeURIComponent(slug)}`, { token: '' }),
  placeStorefrontOrder: (slug, data) =>
    request(`/store/${encodeURIComponent(slug)}/orders`, {
      method: 'POST',
      body: data,
      token: '',
    }),
  trackStorefrontOrders: (slug, email) =>
    request(
      `/store/${encodeURIComponent(slug)}/orders?email=${encodeURIComponent(email)}`,
      { token: '' },
    ),
}

export function formatCurrency(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  }).format(Number(value || 0))
}

export function formatOrderCode(id) {
  return `#${String(id).padStart(3, '0')}`
}

export function formatDateTime(isoString) {
  if (!isoString) return null
  return new Intl.DateTimeFormat('es-EC', {
    dateStyle: 'short',
    timeStyle: 'medium',
  }).format(new Date(isoString))
}
