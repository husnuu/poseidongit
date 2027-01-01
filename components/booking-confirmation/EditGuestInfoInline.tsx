'use client'

import { useState } from 'react'
import ticket from './Ticket.module.css'

interface TravelerName {
  firstName: string
  lastName: string
}

interface EditGuestInfoInlineProps {
  bookingId: string
  email: string
  primaryFirstName: string
  primaryLastName: string
  additionalTravelers: TravelerName[]
  onSuccess: (firstName: string, lastName: string, additionalTravelers: TravelerName[]) => void
  onCancel: () => void
}

export default function EditGuestInfoInline({
  bookingId,
  email,
  primaryFirstName,
  primaryLastName,
  additionalTravelers,
  onSuccess,
  onCancel,
}: EditGuestInfoInlineProps) {
  const [firstName, setFirstName] = useState(primaryFirstName)
  const [lastName, setLastName] = useState(primaryLastName)
  const [travelers, setTravelers] = useState<TravelerName[]>(additionalTravelers)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const updateTraveler = (i: number, field: 'firstName' | 'lastName', value: string) => {
    setTravelers((prev) => prev.map((t, idx) => (idx === i ? { ...t, [field]: value } : t)))
  }

  const handleSave = async () => {
    if (!firstName.trim() || !lastName.trim()) {
      setError('Ad ve soyad zorunludur.')
      return
    }
    for (const t of travelers) {
      if (!t.firstName.trim() || !t.lastName.trim()) {
        setError('Tüm yolcular için ad ve soyad girilmelidir.')
        return
      }
    }
    setSaving(true)
    setError(null)
    try {
      const res = await fetch('/api/booking/update-guests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bookingId,
          email,
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          additionalTravelers: travelers.map((t) => ({ firstName: t.firstName.trim(), lastName: t.lastName.trim() })),
        }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(data.error || 'Bilgiler güncellenemedi.')
        return
      }
      onSuccess(firstName.trim(), lastName.trim(), travelers.map((t) => ({ firstName: t.firstName.trim(), lastName: t.lastName.trim() })))
    } catch {
      setError('Bağlantı hatası.')
    } finally {
      setSaving(false)
    }
  }

  const people = [
    { title: null, firstName, lastName, setFirst: setFirstName, setLast: setLastName },
    ...travelers.map((t, i) => ({
      title: `Misafir ${i + 2}`,
      firstName: t.firstName,
      lastName: t.lastName,
      setFirst: (v: string) => updateTraveler(i, 'firstName', v),
      setLast: (v: string) => updateTraveler(i, 'lastName', v),
    })),
  ]

  return (
    <div className={ticket.panel} style={{ marginBottom: 0 }}>
      <div className={ticket.panelHead}>
        <p className={ticket.panelTitle}>Misafir bilgilerini düzenleyin</p>
        <button type="button" onClick={onCancel} className={ticket.link}>
          Vazgeç
        </button>
      </div>

      {people.map((p, i) => (
        <div key={i} className={ticket.fields}>
          <label className={ticket.field}>
            {p.title ? `${p.title} adı` : 'Ad'}
            <input type="text" value={p.firstName} onChange={(e) => p.setFirst(e.target.value)} className={ticket.input} />
          </label>
          <label className={ticket.field}>
            {p.title ? `${p.title} soyadı` : 'Soyad'}
            <input type="text" value={p.lastName} onChange={(e) => p.setLast(e.target.value)} className={ticket.input} />
          </label>
        </div>
      ))}

      {error && (
        <p className={ticket.error} role="alert">
          {error}
        </p>
      )}

      <div className={ticket.buttons}>
        <button type="button" onClick={handleSave} disabled={saving} className={ticket.button}>
          {saving ? 'Kaydediliyor…' : 'Kaydet'}
        </button>
      </div>
    </div>
  )
}
