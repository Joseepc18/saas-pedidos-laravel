export default function Toast({ toast }) {
  if (!toast) return null

  return (
    <div className="fixed bottom-5 right-5 z-50 max-w-md">
      <div
        className={`flex items-center gap-2.5 px-4 py-3 rounded-[8px] border shadow-lg text-sm font-medium ${
          toast.type === 'error'
            ? 'bg-red-50 border-red-200 text-red-800'
            : 'bg-[#111318] border-[#232730] text-white'
        }`}
      >
        <span className="material-symbols-outlined text-[18px]">
          {toast.type === 'error' ? 'error' : 'check_circle'}
        </span>
        <span>{toast.message}</span>
      </div>
    </div>
  )
}
