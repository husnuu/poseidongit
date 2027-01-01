/** "05334173656" → "+90 533 417 36 56". Türkiye numarası değilse olduğu gibi kalır. */
export function displayPhone(value: string): string {
  const digits = value.replace(/\D/g, '').replace(/^(?:0090|90|0)(?=\d{10}$)/, '')
  const m = /^(\d{3})(\d{3})(\d{2})(\d{2})$/.exec(digits)
  return m ? `+90 ${m[1]} ${m[2]} ${m[3]} ${m[4]}` : value
}
