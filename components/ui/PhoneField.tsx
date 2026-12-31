'use client'

import { useId, useState } from 'react'
import PhoneInput from 'react-phone-number-input'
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
  const hasValue = (value ?? '').trim() !== ''
  const active = labelRaised || focused || hasValue
  const isOutlined = variant === 'outlined'
  const minHeight = compact ? INPUT_HEIGHT_COMPACT : `var(--field-height, ${INPUT_HEIGHT}px)`

  return (
    <div className={`relative ${wrapperClassName}`}>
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
