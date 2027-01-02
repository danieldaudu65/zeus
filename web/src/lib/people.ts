export type Line = { slot: number; name: string; phone: string; problem?: string }

const MONTHS = 'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?'

// Reads a list copied from WhatsApp, such as "1) James - 14th Jan 0803 123 4567" or "1 James - Jan 14th 0803...".
// Lines without a slot number at the start, like a title, are passed over.
export function readPeople(text: string, slots: number): Line[] {
  const lines: Line[] = []
  for (const raw of text.split('\n')) {
    const m = raw.normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufe0f\u20e3]/g, '').match(/^[^\p{L}\d]*(\d{1,2})(?!\d|[,.]\d)\s*(?![\d₦]|st\b|nd\b|rd\b|th\b)(.*)$/iu)
    if (!m) continue
    const slot = Number(m[1])
    const found = m[2].match(/(?:\+?\s?234|0)(?:[\s().-]*\d){10}(?!\d)/)
    const phone = found ? found[0].replace(/\D/g, '') : ''
    const name = m[2].replace(found?.[0] ?? '', ' ')
      .replace(new RegExp(`\\d{1,2}\\s*(?:st|nd|rd|th)?\\s*(?:of\\s+)?\\b(?:${MONTHS})\\b|\\b(?:${MONTHS})\\b\\.?\\s*\\d{1,2}(?:\\s*(?:st|nd|rd|th)\\b)?`, 'gi'), ' ')
      .replace(/[^\p{L}\p{M}'’. ]/gu, ' ').replace(/\s+/g, ' ').replace(/^[ .]+|[ .]+$/g, '')
    if (!name && !phone) continue // an empty slot
    const problem = slot < 1 || slot > slots ? `there is no slot ${slot}` : lines.some((l) => l.slot === slot) ? 'this slot is in the list twice'
      : !name ? 'no name' : !phone ? 'no phone number' : undefined
    lines.push({ slot, name, phone, problem })
  }
  return lines
}
