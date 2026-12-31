'use client'

import { useState, useCallback, useMemo, type CSSProperties } from 'react'
import { useForm, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import Script from 'next/script'
import { Turnstile } from '@marsidev/react-turnstile'
import { Check, Loader2 } from 'lucide-react'
import DateField from '@/components/ui/DateField'
import FloatingInput from '@/components/ui/FloatingInput'
import FloatingTextarea from '@/components/ui/FloatingTextarea'
import PhoneField from '@/components/ui/PhoneField'
import type { SiteLocale } from '@/lib/i18n/config'
import type { ContactPageUiStrings } from '@/lib/i18n/strings/contactPage'

const DEFAULT_SCRIPT_ID = 'cf-turnstile-script'
const SCRIPT_URL = 'https://challenges.cloudflare.com/turnstile/v0/api.js'

/** Bugünün tarihi (YYYY-AA-GG), ziyaretçinin kendi saatine göre. */
function todayISO() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

function buildContactSchema(s: Pick<
  ContactPageUiStrings,
  'valNameMin' | 'valGroupMin' | 'valTourDatePast' | 'valEmail' | 'valMessageMin'
>) {
  return z.object({
    name: z.string().min(2, s.valNameMin),
    groupSize: z.coerce.number().min(1, s.valGroupMin),
    tourDate: z.string().refine((v) => !v || v >= todayISO(), s.valTourDatePast),
    email: z.string().email(s.valEmail),
    phone: z.string().optional(),
    message: z.string().min(10, s.valMessageMin),
  })
}

type ContactFormValues = z.infer<ReturnType<typeof buildContactSchema>>

export type ContactFormProps = ContactPageUiStrings & {
  locale: SiteLocale
  submitLabel: string
  successMessage: string
}

export default function ContactForm(props: ContactFormProps) {
  const {
    locale,
    submitLabel,
    successMessage,
    labelFullName,
    labelGroupSize,
    labelTourDate,
    labelEmail,
    labelPhone,
    labelMessage,
    sending,
    turnstileError,
    submitErrorGeneric,
    submitErrorNetwork,
    valNameMin,
    valGroupMin,
    valTourDatePast,
    valEmail,
    valMessageMin,
  } = props
  const [status, setStatus] = useState<'idle' | 'sending' | 'success' | 'error'>('idle')
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null)

  const schema = useMemo(
    () =>
      buildContactSchema({
        valNameMin,
        valGroupMin,
        valTourDatePast,
        valEmail,
        valMessageMin,
      }),
    [valNameMin, valGroupMin, valTourDatePast, valEmail, valMessageMin],
  )

  const {
    register,
    handleSubmit,
    formState: { errors },
    setValue,
    watch,
  } = useForm<ContactFormValues>({
    resolver: zodResolver(schema) as Resolver<ContactFormValues>,
    defaultValues: {
      name: '',
      // Boş başlar; ziyaretçi kendisi yazar.
      groupSize: '' as unknown as number,
      tourDate: '',
      email: '',
      phone: '',
      message: '',
    },
  })

  const groupSizeValue = watch('groupSize')
  const phoneValue = watch('phone')
  const tourDateValue = watch('tourDate')

  const onSuccessTurnstile = useCallback((token: string) => {
    setTurnstileToken(token)
  }, [])

  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? ''

  const onSubmit = async (data: ContactFormValues) => {
    if (siteKey && !turnstileToken) {
      setSubmitError(turnstileError)
      return
    }
    setStatus('sending')
    setSubmitError(null)
    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: data.name,
          groupSize: Number(data.groupSize),
          tourDate: data.tourDate || undefined,
          email: data.email,
          phone: data.phone?.trim() || undefined,
          message: data.message,
          turnstileToken,
        }),
      })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) {
        setStatus('error')
        setSubmitError(json.error ?? submitErrorGeneric)
        return
      }
      setStatus('success')
    } catch {
      setStatus('error')
      setSubmitError(submitErrorNetwork)
    }
  }

  if (status === 'success') {
    return (
      <div
        className="flex flex-col items-center gap-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-6 py-10 text-center text-emerald-800"
        style={{ fontFamily: 'var(--font-family)' }}
        role="status"
      >
        <span className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-600 text-white">
          <Check className="h-7 w-7" strokeWidth={2.8} />
        </span>
        <p className="m-0 max-w-md text-[16px] font-semibold leading-relaxed">{successMessage}</p>
      </div>
    )
  }

  return (
    <>
      <Script
        id={DEFAULT_SCRIPT_ID}
        src={SCRIPT_URL}
        strategy="afterInteractive"
      />
      <form
        onSubmit={handleSubmit(onSubmit)}
        className="space-y-6"
        style={
          {
            fontFamily: 'var(--font-family)',
            '--field-border': '#e2e2e5',
            '--field-border-width': '2px',
            '--field-border-focus': '#7b8794',
            '--field-focus-ring': 'none',
            '--field-radius': '8px',
            '--field-label': '#64748b',
            '--field-height': '52px',
            '--field-value-top': '22px',
            '--field-label-size': '16px',
            '--field-label-size-raised': '12px',
          } as CSSProperties
        }
        noValidate
      >
        <FloatingInput
          label={labelFullName}
          autoComplete="name"
          error={errors.name?.message}
          {...register('name')}
        />

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <FloatingInput
            label={labelGroupSize}
            type="number"
            inputMode="numeric"
            min={1}
            value={groupSizeValue ?? ''}
            error={errors.groupSize?.message}
            {...register('groupSize')}
          />
          <DateField
            label={labelTourDate}
            value={tourDateValue}
            onChange={(v) => setValue('tourDate', v, { shouldValidate: true })}
            locale={locale}
            error={errors.tourDate?.message}
          />
        </div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <FloatingInput
            label={labelEmail}
            type="email"
            autoComplete="email"
            error={errors.email?.message}
            {...register('email')}
          />
          <PhoneField
            label={labelPhone}
            name="phone"
            value={phoneValue ?? ''}
            onChange={(v) => setValue('phone', v ?? '', { shouldValidate: true })}
            onBlur={() => {}}
            error={errors.phone?.message}
            defaultCountry="TR"
            labelRaised
          />
        </div>

        <FloatingTextarea
          label={labelMessage}
          rows={4}
          className="min-h-[132px]"
          error={errors.message?.message}
          {...register('message')}
        />

        {siteKey && (
          <div>
            <Turnstile
              siteKey={siteKey}
              onSuccess={onSuccessTurnstile}
              onExpire={() => setTurnstileToken(null)}
              onError={() => setTurnstileToken(null)}
              options={{
                theme: 'light',
                size: 'flexible',
              }}
              injectScript={false}
            />
          </div>
        )}

        <button
          type="submit"
          disabled={status === 'sending' || (!!siteKey && !turnstileToken)}
          className="inline-flex h-[52px] w-full items-center justify-center gap-2 rounded-lg bg-[linear-gradient(to_right,#5b8bc4_0%,var(--primary,#2168b8)_50%,#5b8bc4_100%)] bg-[length:200%_auto] px-8 text-[17px] font-extrabold uppercase text-white transition-[background-position] duration-500 hover:bg-[position:right_center] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {status === 'sending' ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              {sending}
            </>
          ) : (
            submitLabel
          )}
        </button>

        {submitError && (
          <p className="mt-3 text-sm text-red-600" role="alert">
            {submitError}
          </p>
        )}
      </form>
    </>
  )
}
