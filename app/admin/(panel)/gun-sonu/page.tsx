'use client'

import DailyReportView from '@/components/staff/DailyReportView'
import { PageHeader } from '@/components/staff/staffUi'

/** Gün sonu: web / biletçi cirosu, biletçi bazında nakit-kart-kapora ve menü sayıları. */
export default function AdminDailyReportPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-8 sm:py-8">
      <PageHeader
        title="Gün sonu"
        subtitle="Ciro, tahsilat, açık bakiye ve menü sayıları. Biletçi satışları kişi bazında ayrı gösterilir."
      />
      <DailyReportView />
    </div>
  )
}
