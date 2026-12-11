/** A simple success window (modal) shown after an action completes,
 *  e.g. "Password successfully changed". It replaces the old behaviour
 *  of leaving the form on screen with only a small green line. */
export default function SuccessModal({
  title,
  message,
  buttonText,
  onClose,
}: {
  title: string
  message: string
  buttonText: string
  onClose: () => void
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-xl bg-white p-6 text-center shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          aria-hidden="true"
          className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-green-100 text-3xl text-green-700"
        >
          ✓
        </div>
        <h2 className="mt-3 text-2xl">{title}</h2>
        <p className="mt-2 text-black">{message}</p>
        <button
          type="button"
          onClick={onClose}
          autoFocus
          className="mt-5 w-full rounded-lg bg-[#6e1124] px-5 py-3 font-semibold text-white"
        >
          {buttonText}
        </button>
      </div>
    </div>
  )
}
