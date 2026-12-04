'use client'

import type { BookingsStats } from '@/types/adminBookings'
import { Stats } from '@/components/staff/staffUi'

export default function BookingsSummaryCards({ stats }: { stats: BookingsStats }) {
  return (
    <Stats
      items={[
        {
          label: 'Toplam rezervasyon',
          value: stats.totalBookings.toLocaleString('tr-TR'),
          sub:
            typeof stats.onlineBookings === 'number' && typeof stats.manualBookings === 'number'
              ? `${stats.onlineBookings} online, ${stats.manualBookings} manuel`
              : undefined,
        },
        { label: 'Bugünkü rezervasyon', value: stats.todayBookings.toLocaleString('tr-TR') },
        { label: 'Bugünkü katılımcı', value: `${stats.todayOccupancy.toLocaleString('tr-TR')} kişi` },
      ]}
    />
  )
}
