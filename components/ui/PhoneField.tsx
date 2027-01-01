'use client'

import { useId, useRef, useState, type FormEvent } from 'react'
import PhoneInput, { getCountryCallingCode, parsePhoneNumber, type Country } from 'react-phone-number-input'
import 'react-phone-number-input/style.css'
import styles from './PhoneField.module.css'

const WRAPPER_STYLE = {
  backgroundColor: '#fff',
  borderWidth: 'var(--field-border-width, 1px)',
  borderStyle: 'solid',
  borderColor: 'var(--field-border, #e2e8f0)',
  borderRadius: 'var(--field-radius, 10px)',
  boxShadow: 'none',
}
const FOCUS_STYLE = {
  borderColor: 'var(--field-border-focus, var(--primary, #2168b8))',
  boxShadow: 'var(--field-focus-ring, 0 0 0 2px rgba(var(--primary-rgb, 33, 104, 184), 0.1))',
}
const INPUT_HEIGHT = 52
const INPUT_HEIGHT_COMPACT = 42
const LABEL_COLOR = 'var(--field-label, #94a3b8)'

/**
 * Ülke kodu olmadan gelen numarayı (otomatik doldurma, yapıştırma, kutu silinip
 * yeniden yazma) seçili ülkenin numarası sayar. Yoksa kütüphane başına yalnızca
 * "+" koyar: 532… → +53 2… (Küba). "+" ile başlayan yabancı numaralara dokunmaz.
 */
function withCallingCode(raw: string, country: Country): string {
  const text = raw.trim()
  // +90'dan sonra alışkanlıkla yazılan 0: +90 0532… → +90532…
  // Ülke kodu ikinci kez yazılırsa (+90 90532…) tekrarı atılır; Türkiye'de 902–905 ile başlayan numara yoktur.
  if (text.startsWith('+')) return text.replace(/^(\+90)\D*0+/, '$1').replace(/^(\+90)\D*90\D*(?=[2-5])/, '$1')
  const digits = text.replace(/\D/g, '')
  if (!digits) return raw
  const parsed = parsePhoneNumber(digits, country)
  if (parsed?.isPossible()) return parsed.number
  return `+${getCountryCallingCode(country)}${country === 'TR' ? digits.replace(/^0+/, '') : digits}`
}

export interface PhoneFieldProps {
  label?: string
  value?: string
  onChange?: (value: string | undefined) => void
  onBlur?: () => void
  error?: string
  id?: string
  name?: string
  disabled?: boolean
  wrapperClassName?: string
  defaultCountry?: 'TR' | 'US' | 'GB' | string
  /** Küçük kutu (Bilgileriniz formu ile uyumlu) */
  compact?: boolean
  /** Label border'ın üstünde (Material outlined) */
  variant?: 'default' | 'outlined'
  /** Etiket hep üstte, ülke seçiminin yanında ince çizgi (iletişim formu). */
  labelRaised?: boolean
}

export default function PhoneField({
  label = 'Phone Number',
  value = '',
  onChange,
  onBlur,
  error,
  id: idProp,
  name,
  disabled,
  wrapperClassName = '',
  defaultCountry = 'TR',
  compact = false,
  variant = 'default',
  labelRaised = false,
}: PhoneFieldProps) {
  const genId = useId()
  const id = idProp ?? genId
  const [focused, setFocused] = useState(false)
  const countryRef = useRef(defaultCountry as Country)

  /* Değer, kütüphanenin kendi onChange'inden önce (capture) düzeltilir. Tarayıcının
     asıl setter'ı kullanılır: input.value = … ile React değişikliği görmez, onChange çalışmaz. */
  const fixCallingCode = (e: FormEvent<HTMLDivElement>) => {
    const input = e.target
    if (!(input instanceof HTMLInputElement)) return
    const fixed = withCallingCode(input.value, countryRef.current)
    if (fixed === input.value.trim()) return
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, fixed)
  }
  const hasValue = (value ?? '').trim() !== ''
  const active = labelRaised || focused || hasValue
  const isOutlined = variant === 'outlined'
  const minHeight = compact ? INPUT_HEIGHT_COMPACT : `var(--field-height, ${INPUT_HEIGHT}px)`

  return (
    <div className={`relative ${wrapperClassName}`} onInputCapture={fixCallingCode}>
      <div
        className={`${styles.wrapper} ${compact ? styles.wrapperCompact : ''} ${isOutlined ? styles.wrapperOutlined : ''} ${active && !isOutlined && !compact ? styles.wrapperFloating : ''} ${labelRaised ? styles.wrapperDivided : ''}`}
        style={{
          ...WRAPPER_STYLE,
          ...(focused ? FOCUS_STYLE : {}),
          ...(error ? { borderColor: '#dc2626' } : {}),
          // "Bilgileriniz" formundaki diğer kutucuklarla (Ad/Soyad/E-posta)
          // birebir aynı boyutta olsun diye min-height değil sabit height —
          // react-phone-number-input'un kendi iç içeriği (bayrak + ok)
          // min-height'ı görmezden gelip kutuyu birkaç piksel şişiriyordu.
          height: compact ? minHeight : undefined,
          minHeight: compact ? undefined : minHeight,
        }}
      >
        <PhoneInput
          international
          defaultCountry={defaultCountry as 'TR'}
          value={value || undefined}
          onChange={(v) => onChange?.(v ?? undefined)}
          onCountryChange={(c) => {
            countryRef.current = c ?? (defaultCountry as Country)
          }}
          onFocus={() => setFocused(true)}
          onBlur={() => {
            setFocused(false)
            onBlur?.()
          }}
          disabled={disabled}
          numberInputProps={{
            id,
            name,
            'aria-invalid': !!error,
            'aria-describedby': error ? `${id}-error` : undefined,
          }}
        />
        <label
          htmlFor={id}
          className={`${styles.label} ${active ? styles.labelActive : styles.labelInactive} ${compact ? styles.labelCompact : ''} ${isOutlined && active ? styles.labelOutlined : ''}`}
          style={{
            color: active && isOutlined ? 'var(--primary, #2168b8)' : LABEL_COLOR,
          }}
        >
          {label}
        </label>
      </div>
      {error && (
        <p id={`${id}-error`} className="mt-1.5 text-[11px] leading-snug text-red-700" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
