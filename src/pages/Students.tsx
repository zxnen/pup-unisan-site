import { Link } from 'react-router-dom'
import { PageShell } from '../components/Layout'

/**
 * Students guide — intentionally ONLY content that does not live on other
 * pages: how to pick a request type, what happens after sending, comment /
 * reaction rules, and the appearance setting. No quick-link grid, program
 * list, announcement list, or contact directory (those have their own pages).
 */

const REQUEST_TYPES = [
  {
    name: 'Admission',
    who: 'You are not a PUP Unisan student yet and want to apply or ask about applying.',
    examples: ['“How do I apply for BSIT?”', '“What should a transferee prepare?”'],
  },
  {
    name: 'Enrollment',
    who: 'You are enrolling or already enrolled and your question is about enrollment itself.',
    examples: ['“I cannot finish my enrollment, what should I do?”', '“How do I change my enrolled program?”'],
  },
  {
    name: 'General',
    who: 'Everything else — campus services, documents, schedules, or you are not sure which type fits.',
    examples: ['“Where do I ask about my school records?”', '“Who can I talk to about my concern?”'],
  },
]

const AFTER_SENDING = [
  {
    title: 'Your request lands in the campus inbox',
    body: 'Staff see it in their dashboard with the type you chose, so picking the right type above helps it reach the right people first.',
  },
  {
    title: 'Staff review and reply by email',
    body: 'There is no tracking page and no account to log into — the reply and status updates come to the email address you gave. Use an inbox you actually open.',
  },
  {
    title: 'One concern per request gets a clearer answer',
    body: 'If you have two unrelated questions, send them as separate requests with different subjects, so each one can be answered and closed on its own.',
  },
]

const FAQS = [
  {
    q: 'I sent a request but heard nothing. What should I do?',
    a: 'First check the spam or promotions folder of the email you used. If still nothing, send a follow-up as a General request and mention the subject and date of your first request — do not resend the exact same request right away, because the form treats repeats within an hour as duplicates.',
  },
  {
    q: 'Can I comment on announcements and articles?',
    a: 'Yes. Give your name and email, then write your comment (up to 1,000 characters). Only your name appears publicly — your email stays hidden. Comments show right away, and you can also react with Like, Love, and the other reactions.',
  },
  {
    q: 'What happens if a comment is offensive or spam?',
    a: 'Use the Report button under the comment and pick a reason. A comment reported by three people is hidden automatically, and campus staff can also hide or remove comments.',
  },
  {
    q: 'How do I switch the site to dark mode?',
    a: 'Use the sun / moon / monitor buttons in the header: Light, Dark, or System (follows your device). Your choice is remembered on that device, so set it once per phone or computer you use.',
  },
  {
    q: 'Do I get notified about new announcements?',
    a: 'Not by email — announcements and faculty articles are posted on the site for everyone. Bookmark the announcements page and check it regularly, especially near enrollment periods.',
  },
]

export default function Students() {
  return (
    <PageShell>
      <h1 className="text-3xl md:text-4xl">Student Guide</h1>
      <p className="text-black">
        This page explains the parts of the website students ask about most: choosing the right
        request type, what happens after you send one, and how commenting and the appearance
        setting work.
      </p>

      <h2 className="mt-10 text-2xl">Which request type do I choose?</h2>
      <p className="text-black">
        The <Link to="/admission">Admissions</Link> and <Link to="/contact">Contact</Link> forms
        ask for a request type. Picking the right one routes your message correctly:
      </p>
      <div className="mt-4 grid gap-4 md:grid-cols-3">
        {REQUEST_TYPES.map((t) => (
          <section key={t.name} className="rounded-xl bg-white/85 p-5 shadow-sm">
            <h3 className="text-lg font-bold">{t.name}</h3>
            <p className="mt-1 text-sm text-black">{t.who}</p>
            <ul className="mt-3 list-disc pl-5 text-sm text-black/80">
              {t.examples.map((ex) => (
                <li key={ex}>{ex}</li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <p className="mt-3 text-sm text-black/80">
        Still unsure? Choose <strong>General</strong> — staff can still answer or forward it.
      </p>

      <h2 className="mt-10 text-2xl">Writing a request that gets answered faster</h2>
      <ul className="list-disc pl-5 text-black">
        <li>
          Use a clear subject, like “Enrollment concern — BSIT” instead of “Help”.
        </li>
        <li>
          Pick your program of interest in the form when your question is about a specific
          program.
        </li>
        <li>
          Say what you already tried and what exactly you need — one or two short paragraphs is
          enough.
        </li>
        <li>
          Double-check your email address before sending; a typo means the reply cannot reach
          you.
        </li>
      </ul>

      <h2 className="mt-10 text-2xl">What happens after you send a request</h2>
      <ol className="mt-4 space-y-4">
        {AFTER_SENDING.map((step, i) => (
          <li key={step.title} className="flex gap-4 rounded-xl bg-white/85 p-5 shadow-sm">
            <span
              aria-hidden="true"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#6e1124] font-bold text-white"
            >
              {i + 1}
            </span>
            <span>
              <strong className="block text-black">{step.title}</strong>
              <span className="text-sm text-black/80">{step.body}</span>
            </span>
          </li>
        ))}
      </ol>

      <h2 className="mt-10 text-2xl">Student questions</h2>
      <div className="mt-4 space-y-3">
        {FAQS.map((f) => (
          <details key={f.q} className="rounded-xl bg-white/85 p-5 shadow-sm">
            <summary className="cursor-pointer font-semibold text-black">{f.q}</summary>
            <p className="mt-2 text-sm text-black/85">{f.a}</p>
          </details>
        ))}
      </div>
    </PageShell>
  )
}
