import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import SettingsLayout from './SettingsLayout'

const supportEmail = 'wealthsetupsupport@gmail.com'

const faqs = [
  {
    question: 'Can I use Wealthstep in a web browser with Microsoft Teams?',
    answer: 'Wealthstep is available as a web application. Microsoft Teams integration is not configured at this time.',
  },
  {
    question: 'How do I cancel my subscription?',
    answer: 'Subscription management is not configured in the current version of Wealthstep. Check Global Settings for the latest account options.',
  },
  {
    question: 'What is your refund policy?',
    answer: 'A refund policy has not been published in the application yet. Contact support using the form below for help with a billing question.',
  },
  {
    question: 'What payment methods do you offer?',
    answer: 'Payment processing is not configured in the current version of Wealthstep, so payment methods are not currently listed.',
  },
  {
    question: 'How do I make changes to my subscription plan?',
    answer: 'Plan changes are not currently available in Wealthstep. You can check Global Settings for subscription information or contact support below.',
  },
]

const helpTopics = [
  {
    title: 'Documentation',
    description: 'Browse guides and practical articles to learn more about managing your wealth.',
    action: 'View document',
    to: '/knowledge',
    icon: (
      <>
        <path d="M6 3.75h8l4 4v12.5H6z" />
        <path d="M14 3.75v4h4M9 12h6M9 15h6" />
      </>
    ),
  },
  {
    title: 'Billing & licensing',
    description: 'Review the account and payment information currently available in Wealthstep.',
    action: 'View FAQs',
    to: '#frequently-asked-questions',
    icon: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="M3 10h18M7 15h4" />
      </>
    ),
  },
  {
    title: 'Suggestions',
    description: 'Share feedback or ask our support team a question.',
    action: 'View suggestions',
    to: '#contact-support',
    icon: (
      <>
        <path d="M12 3v3M12 18v3M4.2 4.2l2.1 2.1m11.4 11.4 2.1 2.1M3 12h3m12 0h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
        <circle cx="12" cy="12" r="5" />
      </>
    ),
  },
]

const fieldClassName =
  'min-h-10 w-full rounded-md border border-[#e4e7f0] bg-white px-3 py-2 text-xs text-[#3d4568] outline-none transition focus:border-[#7188ff] focus:ring-2 focus:ring-[#526cff]/10'

export default function Help() {
  const { user, profile } = useAuth()
  const [faqSearch, setFaqSearch] = useState('')
  const [email, setEmail] = useState(user?.email || profile?.email || '')
  const [subject, setSubject] = useState('')
  const [message, setMessage] = useState('')
  const [formStatus, setFormStatus] = useState('')

  const visibleFaqs = useMemo(() => {
    const query = faqSearch.trim().toLowerCase()
    if (!query) return faqs
    return faqs.filter(({ question, answer }) =>
      `${question} ${answer}`.toLowerCase().includes(query),
    )
  }, [faqSearch])

  function handleContactSubmit(event) {
    event.preventDefault()
    const mailto = new URL(`mailto:${supportEmail}`)
    mailto.searchParams.set('subject', subject)
    mailto.searchParams.set('body', `From: ${email}\n\n${message}`)
    window.location.href = mailto.toString()
    setFormStatus('Your email app should open with your message ready to review and send. The message is not sent until you send it from your email app.')
  }

  return (
    <SettingsLayout showPageHeading={false}>
      <div>
        <h1 className="mb-4 text-xs font-bold uppercase tracking-wide text-[#30375e]">Help</h1>
        <section className="rounded-xl border border-[#eceef5] bg-white px-5 py-6 shadow-[0_2px_12px_rgba(42,49,86,0.04)] sm:px-8 sm:py-7">
          <div className="text-center">
            <h2 className="text-sm font-bold tracking-wide text-[#343b63]">HOW CAN WE HELP?</h2>
            <p className="mt-2 text-xs text-[#596383]">Find answers to common questions or explore our guides.</p>
            <label className="mx-auto mt-5 flex h-10 max-w-md items-center gap-2 rounded-md border border-[#e8ebf3] px-3 text-xs text-[#596383] focus-within:border-[#7188ff] focus-within:ring-2 focus-within:ring-[#526cff]/10">
              <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-4-4" />
              </svg>
              <input
                type="search"
                aria-label="Search help questions"
                value={faqSearch}
                onChange={(event) => setFaqSearch(event.target.value)}
                placeholder="Search help questions..."
                className="w-full bg-transparent text-[#3d4568] outline-none placeholder:text-[#596383]"
              />
            </label>
          </div>

          <div className="mt-7 flex flex-col gap-5 text-left sm:flex-row sm:gap-6">
            {helpTopics.map(({ title, description, action, to, icon }) => (
              <article key={title} className="flex min-w-0 flex-1 flex-col items-start">
                <div className="flex items-center gap-2">
                  <svg className="h-5 w-5 shrink-0 text-[#4059e8]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                    {icon}
                  </svg>
                  <h3 className="text-xs font-bold uppercase tracking-wide text-[#343b63]">{title}</h3>
                </div>
                <p className="mt-2 min-h-10 text-xs leading-5 text-[#596383]">{description}</p>
                {to.startsWith('#') ? (
                  <a href={to} className="mt-2 inline-flex min-h-9 items-center rounded-full border border-[#526cff] px-3 text-xs font-semibold text-[#4059e8] transition hover:bg-[#4059e8] hover:text-white">
                    {action}
                  </a>
                ) : (
                  <Link to={to} className="mt-2 inline-flex min-h-9 items-center rounded-full border border-[#526cff] px-3 text-xs font-semibold text-[#4059e8] transition hover:bg-[#4059e8] hover:text-white">
                    {action}
                  </Link>
                )}
              </article>
            ))}
          </div>

          <div id="frequently-asked-questions" className="mt-8 scroll-mt-24">
            <h2 className="text-center text-sm font-bold text-[#343b63]">FREQUENTLY ASKED QUESTIONS</h2>
            <div className="mt-4 space-y-1">
              {visibleFaqs.length ? visibleFaqs.map(({ question, answer }, index) => (
                <details key={question} open={index === 0} className="group rounded-md px-3 py-2.5 open:bg-[#f7f8fc]">
                  <summary className="flex cursor-pointer list-none items-start gap-3 text-xs font-semibold text-[#3d4568] marker:hidden focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#526cff]">
                    <span aria-hidden="true" className="flex h-4 w-4 shrink-0 items-center justify-center rounded-sm bg-white text-[#4059e8] group-open:bg-white">
                      <svg className="h-3 w-3 transition-transform group-open:rotate-45" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.7">
                        <path d="M8 3v10M3 8h10" />
                      </svg>
                    </span>
                    {question}
                  </summary>
                  <p className="ml-7 mt-2 text-xs leading-5 text-[#596383]">{answer}</p>
                </details>
              )) : (
                <p className="py-5 text-center text-xs text-[#596383]">No help questions match your search.</p>
              )}
            </div>
          </div>
        </section>

        <section id="contact-support" className="mt-5 scroll-mt-24 rounded-xl border border-[#eceef5] bg-white p-5 shadow-[0_2px_12px_rgba(42,49,86,0.04)] sm:p-7">
          <div className="text-center">
            <h2 className="text-sm font-bold text-[#343b63]">STILL HAVE MORE QUESTIONS?</h2>
            <p className="mt-2 text-xs text-[#596383]">Fill out the form below to let us know anything you couldn’t find in the support hub.</p>
          </div>
          <form onSubmit={handleContactSubmit} className="mx-auto mt-5 max-w-3xl">
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-xs font-medium text-[#596383]">
                Your email address
                <input
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className={`${fieldClassName} mt-1.5`}
                  placeholder="you@example.com"
                />
              </label>
              <label className="block text-xs font-medium text-[#596383]">
                Subject
                <select
                  required
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                  className={`${fieldClassName} mt-1.5`}
                >
                  <option value="" disabled>Please select</option>
                  <option value="Documentation">Documentation</option>
                  <option value="Billing and subscription">Billing and subscription</option>
                  <option value="Account access">Account access</option>
                  <option value="Suggestion or feedback">Suggestion or feedback</option>
                  <option value="Other">Other</option>
                </select>
              </label>
            </div>
            <label className="mt-4 block text-xs font-medium text-[#596383]">
              Message
              <textarea
                required
                rows="4"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                className={`${fieldClassName} mt-1.5 resize-y`}
                placeholder="Write your message..."
              />
            </label>
            {formStatus && <p role="status" className="mt-3 text-center text-xs leading-5 text-[#596383]">{formStatus}</p>}
            <div className="mt-4 flex justify-center">
              <button type="submit" className="min-h-9 rounded-full bg-[#4059e8] px-7 text-xs font-semibold text-white shadow-[0_4px_12px_rgba(82,108,255,0.25)] transition hover:bg-[#4059e8]">
                Send
              </button>
            </div>
          </form>
        </section>
      </div>
    </SettingsLayout>
  )
}
