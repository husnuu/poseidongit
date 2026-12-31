'use client'

import { useId, useState, forwardRef } from 'react'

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
const LABEL_COLOR_FOCUS = 'var(--primary, #2168b8)'

export interface FloatingInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'placeholder'> {
  label: string
  error?: string
  /** Optional, for react-hook-form */
  wrapperClassName?: string
  /** Küçük kutu (bilet.com tarzı) */
  compact?: boolean
  /** Label border'ın üstünde (Material outlined) */
  variant?: 'default' | 'outlined'
  /** Girdinin sağına, kutunun İÇİNDE sabit bir öğe (kart marka ikonları, CVV ipucu ikonu vb.) */
  rightAdornment?: React.ReactNode
  /** rightAdornment'ın kapladığı genişlik (px) — metnin altına girmemesi için input'un sağ padding'i buna göre ayarlanır. Varsayılan 64. */
  rightAdornmentWidth?: number
  /** Etiket hep üstte dursun (tarih kutusu gibi boşken de kendi metnini gösteren alanlar). */
  labelRaised?: boolean
}

const FloatingInput = forwardRef<HTMLInputElement, FloatingInputProps>(function FloatingInput({
  label,
  id: idProp,
  value,
  defaultValue,
  error,
  className = '',
  wrapperClassName = '',
  compact = false,
  variant = 'default',
  rightAdornment,
  rightAdornmentWidth = 64,
  labelRaised = false,
  onFocus,
  onBlur,
  onChange,
  ...rest
}, ref) {
  const genId = useId()
  const id = idProp ?? genId
  const [focused, setFocused] = useState(false)
  const isControlled = value !== undefined
  const hasValue = isControlled
    ? value !== null && String(value).trim() !== ''
    : undefined
  const [uncontrolledVal, setUncontrolledVal] = useState('')
  const effectiveHasValue =
    hasValue !== undefined
      ? hasValue
      : (defaultValue != null && String(defaultValue).trim() !== '') || uncontrolledVal.trim() !== ''

  const active = labelRaised || focused || effectiveHasValue
  const isOutlined = variant === 'outlined'
  const height = compact ? INPUT_HEIGHT_COMPACT : `var(--field-height, ${INPUT_HEIGHT}px)`
  const paddingX = compact ? 11 : 14
  const paddingTop = isOutlined ? (compact ? 13 : 18) : (compact ? 12 : 'var(--field-value-top, 18px)')
  const paddingBottom = compact ? 5 : 7
  /* En az 16px: mobilde (iOS) focus’ta zoom’u engeller */
  const inputFontSize = 16
  /* Sol üstte, kutunun kenarının içinde (border içi) */
  const labelInsetTop = compact ? 7 : 9
  const labelInsetLeft = paddingX
  const labelFontSizeActive = compact ? 11 : 'var(--field-label-size-raised, 11px)'
  const labelFontSizeInactive = compact ? 13 : 'var(--field-label-size, 13px)'

  const outlinedActive = isOutlined && active

  return (
    <div className={`relative ${wrapperClassName}`}>
      <div
        className={`relative w-full transition-[border-color,box-shadow] duration-150 ${isOutlined ? 'overflow-visible' : 'overflow-hidden'}`}
        style={{
          ...WRAPPER_STYLE,
          ...(focused ? FOCUS_STYLE : {}),
          ...(error ? { borderColor: '#dc2626' } : {}),
        }}
      >
        <input
          ref={ref}
          id={id}
          value={value}
          defaultValue={defaultValue}
          className={`w-full bg-transparent text-[#475569] outline-none focus-visible:outline-none ${className}`}
          style={{
            height,
            paddingLeft: paddingX,
            paddingRight: rightAdornment ? paddingX + rightAdornmentWidth : paddingX,
            paddingTop,
            paddingBottom,
            fontSize: inputFontSize,
          }}
          onFocus={(e) => {
            setFocused(true)
            onFocus?.(e)
          }}
          onBlur={(e) => {
            setFocused(false)
            onBlur?.(e)
          }}
          onChange={(e) => {
            if (!isControlled) setUncontrolledVal(e.target.value)
            onChange?.(e)
          }}
          placeholder=" "
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          {...rest}
        />
        {rightAdornment && (
          <div
            className="absolute right-0 top-0 h-full flex items-center pointer-events-none"
            style={{ paddingRight: paddingX }}
          >
            {rightAdornment}
          </div>
        )}
        <label
          htmlFor={id}
          className="absolute pointer-events-none transition-all duration-200 origin-left"
          style={
            outlinedActive
              ? {
                  top: -9,
                  left: Math.max(labelInsetLeft - 2, 8),
                  zIndex: 2,
                  background: 'var(--floating-label-bg, #fff)',
                  padding: '0 5px',
                  fontSize: 11,
                  fontWeight: 500,
                  lineHeight: 1.2,
                  color: focused ? LABEL_COLOR_FOCUS : LABEL_COLOR,
                }
              : {
                  left: labelInsetLeft,
                  zIndex: 1,
                  color: LABEL_COLOR,
                  ...(active
                    ? {
                        top: labelInsetTop,
                        fontSize: labelFontSizeActive,
                        fontWeight: 500,
                      }
                    : {
                        top: '50%',
                        transform: 'translateY(-50%)',
                        fontSize: labelFontSizeInactive,
                      }),
                }
          }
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
})

export default FloatingInput
