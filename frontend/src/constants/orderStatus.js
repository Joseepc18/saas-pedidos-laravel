export const ORDER_STATUS_META = {
  pendiente: {
    label: 'Pendiente',
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    bar: 'bg-amber-500',
    nextActionLabel: 'Marcar Pagado',
  },
  pagado: {
    label: 'Pagado',
    badge: 'bg-blue-50 text-blue-800 border-blue-200',
    bar: 'bg-blue-600',
    nextActionLabel: 'Procesar',
  },
  procesando: {
    label: 'Procesando',
    badge: 'bg-teal-50 text-teal-800 border-teal-200',
    bar: 'bg-teal-600',
    nextActionLabel: 'Marcar Enviado',
  },
  enviado: {
    label: 'Enviado',
    badge: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    bar: 'bg-emerald-600',
  },
  cancelado: {
    label: 'Cancelado',
    badge: 'bg-red-50 text-red-700 border-red-200',
    bar: 'bg-red-500',
  },
}

export const ORDER_FLOW_STEPS = ['pendiente', 'pagado', 'procesando', 'enviado']

export const ORDER_FILTER_OPTIONS = [
  'all',
  'pendiente',
  'pagado',
  'procesando',
  'enviado',
  'cancelado',
]

export const ORDER_STATUS_ROWS = [
  'pendiente',
  'pagado',
  'procesando',
  'enviado',
  'cancelado',
].map((key) => ({
  key,
  ...ORDER_STATUS_META[key],
}))
