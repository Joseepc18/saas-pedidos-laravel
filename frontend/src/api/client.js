const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:8000/api'
const OWNER_TOKEN_KEY = 'techorders_owner_token'
const CUSTOMER_TOKEN_KEY = 'techorders_customer_token'

export function getStoredToken() {
  return localStorage.getItem(OWNER_TOKEN_KEY)
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(OWNER_TOKEN_KEY, token)
  } else {
    localStorage.removeItem(OWNER_TOKEN_KEY)
  }
}

export function getCustomerToken() {
  return localStorage.getItem(CUSTOMER_TOKEN_KEY)
}

export function setCustomerToken(token) {
  if (token) {
    localStorage.setItem(CUSTOMER_TOKEN_KEY, token)
  } else {
    localStorage.removeItem(CUSTOMER_TOKEN_KEY)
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

  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData

  if (body !== undefined && !isFormData) {
    headers['Content-Type'] = 'application/json'
  }

  const authToken = token !== undefined ? token : getStoredToken()
  if (authToken) {
    headers.Authorization = `Bearer ${authToken}`
  }

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers,
    body:
      body === undefined
        ? undefined
        : isFormData
          ? body
          : JSON.stringify(body),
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

  // Dueño de tienda (RBAC: owner)
  login: (email, password, slug = null) =>
    request('/login', {
      method: 'POST',
      body: slug ? { email, password, slug } : { email, password },
      token: '',
    }),
  registerTenant: (data) =>
    request('/register-tenant', { method: 'POST', body: data, token: '' }),
  logout: () => request('/logout', { method: 'POST' }),
  me: () => request('/me'),
  updateTenant: (data) => {
    if (data instanceof FormData) {
      data.append('_method', 'PUT')
      return request('/tenant', { method: 'POST', body: data })
    }
    return request('/tenant', { method: 'PUT', body: data })
  },
  getProducts: () => request('/products'),
  createProduct: (data) => request('/products', { method: 'POST', body: data }),
  updateProduct: (id, data) => {
    if (data instanceof FormData) {
      data.append('_method', 'PUT')
      return request(`/products/${id}`, { method: 'POST', body: data })
    }
    return request(`/products/${id}`, { method: 'PUT', body: data })
  },
  getCustomers: () => request('/customers'),
  getOrders: () => request('/orders'),
  getOrder: (id) => request(`/orders/${id}`),
  createOrder: (data) => request('/orders', { method: 'POST', body: data }),
  updateOrderStatus: (id, status) =>
    request(`/orders/${id}/status`, { method: 'PUT', body: { status } }),

  // Tienda pública y cuentas de cliente por subdominio (RBAC: customer)
  getStorefront: (slug) =>
    request(`/store/${encodeURIComponent(slug)}`, { token: '' }),
  customerRegister: (slug, data) =>
    request(`/store/${encodeURIComponent(slug)}/register`, {
      method: 'POST',
      body: data,
      token: '',
    }),
  customerLogin: (slug, email, password) =>
    request(`/store/${encodeURIComponent(slug)}/login`, {
      method: 'POST',
      body: { email, password },
      token: '',
    }),
  customerMe: (slug) =>
    request(`/store/${encodeURIComponent(slug)}/me`, {
      token: getCustomerToken() || '',
    }),
  customerLogout: (slug) =>
    request(`/store/${encodeURIComponent(slug)}/logout`, {
      method: 'POST',
      token: getCustomerToken() || '',
    }),
  placeCustomerOrder: (slug, data) =>
    request(`/store/${encodeURIComponent(slug)}/orders`, {
      method: 'POST',
      body: data,
      token: getCustomerToken() || '',
    }),
  getCustomerOrders: (slug) =>
    request(`/store/${encodeURIComponent(slug)}/my-orders`, {
      token: getCustomerToken() || '',
    }),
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
