/** Honeypot anti-spam field: invisible to people, tempting to bots that
 *  auto-fill every input. Humans never see or tab into it, so a filled
 *  value means the submission is automated — the form silently pretends
 *  success and drops it (see RequestForm / Comments), and the Edge
 *  Functions drop direct API submissions carrying a filled `website`. */
export default function Honeypot({
  id,
  value,
  onChange,
}: {
  id: string
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px] top-auto h-px w-px overflow-hidden">
      <label htmlFor={id}>Leave this field empty</label>
      <input
        id={id}
        name="website"
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
      />
    </div>
  )
}
