"use client";

import { Download, Loader2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  PageHeader,
  Segmented,
  Stats,
  formatTL,
  istanbulToday,
  shiftDate,
  ui,
} from "@/components/staff/staffUi";
import { categoryLabel } from "@/lib/qrMenu/config";
import type { QrReport, ReportGroup } from "@/lib/qrMenu/reports";

type Preset = "today" | "week" | "month" | "season" | "custom";

/** Tek seri, büyüklük: marka mavisi (beyaz zeminde doğrulandı). */
const BAR = "#2168b8";

function presetRange(
  p: Preset,
  today: string,
): { from: string; to: string; group: ReportGroup } {
  const d = new Date(`${today}T12:00:00Z`);
  if (p === "today") return { from: today, to: today, group: "day" };
  if (p === "week")
    return {
      from: shiftDate(today, -((d.getUTCDay() + 6) % 7)),
      to: today,
      group: "day",
    };
  if (p === "month")
    return { from: `${today.slice(0, 8)}01`, to: today, group: "day" };
  return { from: `${today.slice(0, 4)}-01-01`, to: today, group: "month" };
}

const pct = (part: number, whole: number) =>
  whole > 0 ? (part / whole) * 100 : 0;
const pctText = (part: number, whole: number) =>
  `%${pct(part, whole).toLocaleString("tr-TR", { maximumFractionDigits: 1 })}`;
const minText = (m: number | null) =>
  m == null
    ? "—"
    : `${m.toLocaleString("tr-TR", { maximumFractionDigits: 1 })} dk`;

/** Satır içi pay çubuğu: ince, ucu yuvarlak, sıfırdan başlar. */
function ShareBar({ value, max }: { value: number; max: number }) {
  const w = max > 0 ? Math.max(2, (value / max) * 100) : 0;
  return (
    <span
      className="block h-2 w-full min-w-[80px] rounded-r-[4px] bg-transparent"
      aria-hidden
    >
      <span
        className="block h-2 rounded-r-[4px]"
        style={{ width: `${w}%`, background: BAR }}
      />
    </span>
  );
}

function AggTable({
  title,
  head,
  rows,
  total,
}: {
  title: string;
  head: string;
  rows: {
    key: string;
    label: string;
    orders: number;
    revenue: number;
    avgBasket: number;
  }[];
  total: number;
}) {
  const max = Math.max(0, ...rows.map((r) => r.revenue));
  return (
    <section>
      <h2 className={ui.sectionTitle}>{title}</h2>
      <table className="mt-2 w-full text-[14px]">
        <thead className="border-b border-[#e9ebee]">
          <tr>
            <th className={ui.th}>{head}</th>
            <th className={`${ui.th} ${ui.num}`}>Sipariş</th>
            <th className={`${ui.th} ${ui.num}`}>Ciro</th>
            <th className={`${ui.th} ${ui.num}`}>Ort. sepet</th>
            <th className={`${ui.th} w-[22%]`}>Pay</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-[#eef0f2]">
          {rows.length === 0 && (
            <tr>
              <td colSpan={5} className="py-4 text-[#8a919a]">
                Veri yok.
              </td>
            </tr>
          )}
          {rows.map((r) => (
            <tr key={r.key}>
              <td className={ui.td}>{r.label}</td>
              <td className={`${ui.td} ${ui.num}`}>{r.orders}</td>
              <td className={`${ui.td} ${ui.num}`}>{formatTL(r.revenue)}</td>
              <td className={`${ui.td} ${ui.num}`}>{formatTL(r.avgBasket)}</td>
              <td className={ui.td}>
                <div className="flex items-center gap-2">
                  <ShareBar value={r.revenue} max={max} />
                  <span className="w-12 shrink-0 text-right text-[12px] tabular-nums text-[#646b75]">
                    {pctText(r.revenue, total)}
                  </span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

/** Saatlik yoğunluk: 24 sütun, tek seri (sipariş sayısı); üzerine gelince saat, sipariş, ciro. */
function HourlyChart({ hours }: { hours: QrReport["hours"] }) {
  const [hover, setHover] = useState<number | null>(null);
  const [asTable, setAsTable] = useState(false);
  const max = Math.max(1, ...hours.map((h) => h.orders));
  const active = hours.filter((h) => h.orders > 0);
  const first = active.length ? active[0].hour : 9;
  const last = active.length ? active[active.length - 1].hour : 20;
  const shown = hours.filter(
    (h) => h.hour >= Math.min(first, 9) && h.hour <= Math.max(last, 20),
  );
  const peak = active.reduce<QrReport["hours"][number] | null>(
    (a, h) => (!a || h.orders > a.orders ? h : a),
    null,
  );
  const label = (h: number) => `${String(h).padStart(2, "0")}:00`;
  return (
    <section>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className={ui.sectionTitle}>Saatlik sipariş yoğunluğu</h2>
        <button
          type="button"
          onClick={() => setAsTable((v) => !v)}
          className={ui.btnGhost}
        >
          {asTable ? "Grafik" : "Tablo"}
        </button>
      </div>
      {peak && (
        <p className="mt-0.5 text-[13px] text-[#646b75]">
          En yoğun saat {label(peak.hour)}–
          {label(peak.hour + 1 > 23 ? 0 : peak.hour + 1)} · {peak.orders}{" "}
          sipariş
        </p>
      )}
      {asTable ? (
        <table className="mt-3 w-full max-w-md text-[14px]">
          <thead className="border-b border-[#e9ebee]">
            <tr>
              <th className={ui.th}>Saat</th>
              <th className={`${ui.th} ${ui.num}`}>Sipariş</th>
              <th className={`${ui.th} ${ui.num}`}>Ciro</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#eef0f2]">
            {shown.map((h) => (
              <tr key={h.hour}>
                <td className={ui.td}>{label(h.hour)}</td>
                <td className={`${ui.td} ${ui.num}`}>{h.orders}</td>
                <td className={`${ui.td} ${ui.num}`}>{formatTL(h.revenue)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="relative mt-4">
          <div
            className="flex h-44 items-end gap-[2px] border-b border-[#d4d8dd]"
            role="img"
            aria-label="Saatlik sipariş sayısı"
          >
            {shown.map((h) => (
              <div
                key={h.hour}
                className="relative flex h-full flex-1 cursor-default items-end justify-center"
                onMouseEnter={() => setHover(h.hour)}
                onMouseLeave={() => setHover(null)}
                onFocus={() => setHover(h.hour)}
                onBlur={() => setHover(null)}
                tabIndex={0}
                aria-label={`${label(h.hour)}: ${h.orders} sipariş, ${formatTL(h.revenue)}`}
              >
                {hover === h.hour && (
                  <span
                    className="absolute inset-0 rounded-sm bg-[#f1f3f5]"
                    aria-hidden
                  />
                )}
                <span
                  className="relative w-full max-w-[24px] rounded-t-[4px]"
                  style={{
                    height: `${(h.orders / max) * 100}%`,
                    minHeight: h.orders ? 2 : 0,
                    background: BAR,
                    opacity: hover == null || hover === h.hour ? 1 : 0.55,
                  }}
                />
                {hover === h.hour && (
                  <span className="pointer-events-none absolute bottom-full z-10 mb-2 whitespace-nowrap rounded-md border border-[#e3e6ea] bg-white px-2.5 py-1.5 text-[12px] text-[#16191d] shadow-md">
                    <span className="font-semibold">{label(h.hour)}</span> ·{" "}
                    {h.orders} sipariş · {formatTL(h.revenue)}
                  </span>
                )}
              </div>
            ))}
          </div>
          <div className="mt-1 flex gap-[2px] text-[11px] tabular-nums text-[#8a919a]">
            {shown.map((h) => (
              <span key={h.hour} className="flex-1 text-center">
                {h.hour % 2 === 0 ? String(h.hour).padStart(2, "0") : ""}
              </span>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

export default function AdminQrReports() {
  const today = istanbulToday();
  const [preset, setPreset] = useState<Preset>("today");
  const [range, setRange] = useState(() => presetRange("today", today));
  const [report, setReport] = useState<QrReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [setupRequired, setSetupRequired] = useState(false);

  const query = `from=${range.from}&to=${range.to}&group=${range.group}`;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/admin/qr-menu/reports?${query}`, {
        credentials: "include",
        cache: "no-store",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSetupRequired(!!data.setupRequired);
        setError(data.error || "Rapor alınamadı.");
        return;
      }
      setReport(data.report);
    } catch {
      setError("Bağlantı hatası.");
    } finally {
      setLoading(false);
    }
  }, [query]);

  useEffect(() => {
    void load();
  }, [load]);

  const choosePreset = (p: Preset) => {
    setPreset(p);
    if (p !== "custom") setRange(presetRange(p, today));
  };

  const s = report?.summary;
  const t = report?.timing;
  const topProducts = report?.products.slice(0, 15) ?? [];
  const maxProductQty = Math.max(0, ...topProducts.map((p) => p.qty));

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-6 sm:px-8 sm:py-8">
      <PageHeader
        title="QR menü satış raporları"
        subtitle="Yalnızca QR menü siparişleri; tur bileti satışları burada yer almaz. Tarih ve saatler ödeme anına göredir (İstanbul)."
        right={
          <a
            href={`/api/admin/qr-menu/reports?${query}&format=xlsx`}
            className={`${ui.btnSecondary} h-10`}
          >
            <Download className="h-4 w-4" /> Excel’e aktar
          </a>
        }
      />

      <div className="flex flex-wrap items-end gap-3">
        <Segmented<Preset>
          fit
          value={preset}
          onChange={choosePreset}
          options={[
            { value: "today", label: "Bugün" },
            { value: "week", label: "Bu hafta" },
            { value: "month", label: "Bu ay" },
            { value: "season", label: "Sezon (bu yıl)" },
            { value: "custom", label: "Tarih aralığı" },
          ]}
        />
        <label>
          <span className={ui.label}>Başlangıç</span>
          <input
            type="date"
            className={`${ui.input} h-10 w-[160px]`}
            value={range.from}
            max={range.to}
            onChange={(e) => {
              setPreset("custom");
              setRange((r) => ({ ...r, from: e.target.value || r.from }));
            }}
          />
        </label>
        <label>
          <span className={ui.label}>Bitiş</span>
          <input
            type="date"
            className={`${ui.input} h-10 w-[160px]`}
            value={range.to}
            min={range.from}
            max={today}
            onChange={(e) => {
              setPreset("custom");
              setRange((r) => ({ ...r, to: e.target.value || r.to }));
            }}
          />
        </label>
        <div>
          <span className={ui.label}>Dönem</span>
          <Segmented<ReportGroup>
            value={range.group}
            onChange={(g) => setRange((r) => ({ ...r, group: g }))}
            options={[
              { value: "day", label: "Gün" },
              { value: "week", label: "Hafta" },
              { value: "month", label: "Ay" },
            ]}
          />
        </div>
        {loading && (
          <Loader2 className="mb-3 h-5 w-5 animate-spin text-[#646b75]" />
        )}
      </div>

      {setupRequired && (
        <Alert tone="warn">
          Supabase SQL Editor’de{" "}
          <code className="rounded bg-white/70 px-1 py-0.5 text-[13px]">
            docs/supabase-qr-menu.sql
          </code>{" "}
          dosyasını bir kez çalıştırın.
        </Alert>
      )}
      {error && !setupRequired && <Alert>{error}</Alert>}

      {report && s && t && (
        <>
          <div>
            <Stats
              items={[
                {
                  label: "Ciro",
                  value: formatTL(s.revenue),
                  sub: "iptaller hariç",
                },
                {
                  label: "Sipariş",
                  value: s.orders.toLocaleString("tr-TR"),
                  sub: `${s.itemsSold.toLocaleString("tr-TR")} ürün`,
                },
                { label: "Ortalama sepet", value: formatTL(s.avgBasket) },
                {
                  label: "İptal",
                  value: formatTL(s.cancelledAmount),
                  sub: `${s.cancelledOrders} sipariş · iade ${formatTL(s.refundedAmount)}${s.pendingRefundAmount ? ` · bekleyen ${formatTL(s.pendingRefundAmount)}` : ""}`,
                  tone: s.pendingRefundAmount ? "bad" : "default",
                },
              ]}
            />
            <Stats
              className="border-t-0"
              items={[
                {
                  label: "Ortalama hazırlama",
                  value: minText(t.prepAvgMin),
                  sub: "ödeme → teslime hazır",
                },
                {
                  label: "Ortalama teslimat",
                  value: minText(t.deliveryAvgMin),
                  sub: "hazır → teslim edildi",
                },
                { label: "Ödemeden teslime", value: minText(t.totalAvgMin) },
                {
                  label: "Tahsilat − iade",
                  value: formatTL(s.grossCollected),
                  sub: "iptal edilip iade edilmeyenler dahil",
                },
              ]}
            />
          </div>

          <section>
            <h2 className={ui.sectionTitle}>Dönem bazlı satış</h2>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[560px] text-[14px]">
                <thead className="border-b border-[#e9ebee]">
                  <tr>
                    <th className={ui.th}>
                      {range.group === "day"
                        ? "Gün"
                        : range.group === "week"
                          ? "Hafta"
                          : "Ay"}
                    </th>
                    <th className={`${ui.th} ${ui.num}`}>Sipariş</th>
                    <th className={`${ui.th} ${ui.num}`}>Ciro</th>
                    <th className={`${ui.th} ${ui.num}`}>Ort. sepet</th>
                    <th className={`${ui.th} ${ui.num}`}>İptal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef0f2]">
                  {report.periods.length === 0 && (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-6 text-center text-[#646b75]"
                      >
                        Bu aralıkta sipariş yok.
                      </td>
                    </tr>
                  )}
                  {report.periods.map((p) => (
                    <tr key={p.key}>
                      <td className={ui.td}>{p.label}</td>
                      <td className={`${ui.td} ${ui.num}`}>{p.orders}</td>
                      <td className={`${ui.td} ${ui.num}`}>
                        {formatTL(p.revenue)}
                      </td>
                      <td className={`${ui.td} ${ui.num}`}>
                        {formatTL(p.avgBasket)}
                      </td>
                      <td className={`${ui.td} ${ui.num} text-[#646b75]`}>
                        {p.cancelledAmount ? formatTL(p.cancelledAmount) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
                {report.periods.length > 1 && (
                  <tfoot className="border-t border-[#d4d8dd] font-semibold">
                    <tr>
                      <td className={ui.td}>Toplam</td>
                      <td className={`${ui.td} ${ui.num}`}>{s.orders}</td>
                      <td className={`${ui.td} ${ui.num}`}>
                        {formatTL(s.revenue)}
                      </td>
                      <td className={`${ui.td} ${ui.num}`}>
                        {formatTL(s.avgBasket)}
                      </td>
                      <td className={`${ui.td} ${ui.num}`}>
                        {s.cancelledAmount ? formatTL(s.cancelledAmount) : "—"}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </section>

          <AggTable
            title="Bölüm karşılaştırması (Eco, Premium, First Class…)"
            head="Bölüm"
            rows={report.sections}
            total={s.revenue}
          />

          <div className="grid gap-8 lg:grid-cols-2">
            <AggTable
              title="Kat bazlı"
              head="Kat"
              rows={report.decks}
              total={s.revenue}
            />
            <AggTable
              title="Loca, yatak, masa…"
              head="Konum türü"
              rows={report.kinds}
              total={s.revenue}
            />
          </div>

          <HourlyChart hours={report.hours} />

          <div className="grid gap-8 lg:grid-cols-2">
            <section>
              <h2 className={ui.sectionTitle}>En çok satan ürünler</h2>
              <table className="mt-2 w-full text-[14px]">
                <thead className="border-b border-[#e9ebee]">
                  <tr>
                    <th className={ui.th}>Ürün</th>
                    <th className={`${ui.th} ${ui.num}`}>Adet</th>
                    <th className={`${ui.th} ${ui.num}`}>Ciro</th>
                    <th className={`${ui.th} w-[24%]`} />
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef0f2]">
                  {topProducts.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-4 text-[#8a919a]">
                        Veri yok.
                      </td>
                    </tr>
                  )}
                  {topProducts.map((p) => (
                    <tr key={p.key}>
                      <td className={ui.td}>
                        {p.label}
                        <span className="block text-[12px] text-[#8a919a]">
                          {categoryLabel(p.category)}
                        </span>
                      </td>
                      <td className={`${ui.td} ${ui.num}`}>{p.qty}</td>
                      <td className={`${ui.td} ${ui.num}`}>
                        {formatTL(p.revenue)}
                      </td>
                      <td className={ui.td}>
                        <ShareBar value={p.qty} max={maxProductQty} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {report.products.length > topProducts.length && (
                <p className="mt-2 text-[13px] text-[#646b75]">
                  Tüm ürünler Excel dosyasında.
                </p>
              )}
            </section>
            <section>
              <h2 className={ui.sectionTitle}>Kategori bazlı</h2>
              <table className="mt-2 w-full text-[14px]">
                <thead className="border-b border-[#e9ebee]">
                  <tr>
                    <th className={ui.th}>Kategori</th>
                    <th className={`${ui.th} ${ui.num}`}>Adet</th>
                    <th className={`${ui.th} ${ui.num}`}>Ciro</th>
                    <th className={`${ui.th} ${ui.num}`}>Pay</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eef0f2]">
                  {report.categories.length === 0 && (
                    <tr>
                      <td colSpan={4} className="py-4 text-[#8a919a]">
                        Veri yok.
                      </td>
                    </tr>
                  )}
                  {report.categories.map((c) => (
                    <tr key={c.key}>
                      <td className={ui.td}>{c.label}</td>
                      <td className={`${ui.td} ${ui.num}`}>{c.qty}</td>
                      <td className={`${ui.td} ${ui.num}`}>
                        {formatTL(c.revenue)}
                      </td>
                      <td className={`${ui.td} ${ui.num} text-[#646b75]`}>
                        {pctText(c.revenue, s.revenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </div>

          <AggTable
            title="Konum bazlı (ilk 20)"
            head="Konum"
            rows={report.locations.slice(0, 20)}
            total={s.revenue}
          />
        </>
      )}
    </div>
  );
}
