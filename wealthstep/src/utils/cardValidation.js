import { z } from 'zod'

export function formatCardNumber(value) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 13)
  return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim()
}

export function formatCardExpiry(value) {
  const digits = String(value || '').replace(/\D/g, '').slice(0, 6)
  return digits.length > 2
    ? `${digits.slice(0, 2)}/${digits.slice(2)}`
    : digits
}

function createDemoCardDetailsSchema(getCurrentDate = () => new Date()) {
  return z.object({
    cardholderName: z.string().refine((value) => {
      const name = value.trim()
      return name.length >= 2 && /^[\p{L}\p{M} .'-]+$/u.test(name)
    }, 'Enter a valid cardholder name.'),
    cardNumber: z.string().refine(
      (value) => /^\d{13}$/.test(value.replace(/ /g, '')),
      'Enter exactly 13 digits.',
    ),
    expiry: z.string()
      .refine(
        (value) => /^(0[1-9]|1[0-2])\/(\d{2}|\d{4})$/.test(value.trim()),
        'Enter the expiry as MM/YY or MM/YYYY.',
      )
      .refine((value) => {
        const match = value.trim().match(/^(0[1-9]|1[0-2])\/(\d{2}|\d{4})$/)
        if (!match) return true

        const month = Number(match[1])
        const year = match[2].length === 2
          ? 2000 + Number(match[2])
          : Number(match[2])
        return new Date(year, month, 0, 23, 59, 59, 999) >= getCurrentDate()
      }, 'The card expiry date has passed.'),
    cvc: z.string().refine(
      (value) => /^\d{3}$/.test(value.trim()),
      'Enter the 3-digit CVC.',
    ),
  })
}

export const demoCardDetailsSchema = createDemoCardDetailsSchema()

export function validateDemoCardDetails(details, now = new Date()) {
  const result = createDemoCardDetailsSchema(() => now).safeParse({
    cardholderName: String(details.cardholderName || ''),
    cardNumber: String(details.cardNumber || ''),
    expiry: String(details.expiry || ''),
    cvc: String(details.cvc || ''),
  })
  if (result.success) return {}

  return result.error.issues.reduce((errors, issue) => {
    const field = issue.path[0]
    if (field && !errors[field]) errors[field] = issue.message
    return errors
  }, {})
}
