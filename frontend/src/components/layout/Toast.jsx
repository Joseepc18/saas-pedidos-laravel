export default function Toast({ toast }) {
  if (!toast) return null

  return (
    <div className="fixed bottom-20 left-4 right-4 lg:bottom-5 sm:left-auto sm:right-5 z-50 sm:max-w-md">
      <div
        className={`flex items-center gap-2.5 px-4 py-3 rounded-[8px] border shadow-lg text-sm font-medium ${
          toast.type === 'error'
            ? 'bg-red-50 border-red-200 text-red-800'
            : 'bg-[#111318] border-[#232730] text-white'
        }`}
      >
        <span className="material-symbols-outlined text-[18px] shrink-0">
          {toast.type === 'error' ? 'error' : 'check_circle'}
        </span>
        <span className="min-w-0 break-words">{toast.message}</span>
      </div>
    </div>
  )
}
