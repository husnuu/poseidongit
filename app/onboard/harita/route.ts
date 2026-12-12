/**
 * GET /onboard/harita — VesselFinder'ın resmî aismap.js betiğini çalıştıran yalın sayfa.
 *
 * aismap.js haritayı document.write ile yazar; bu yüzden React sayfasının içinde değil, portalın
 * iframe ile açtığı bu ayrı sayfada çalışır. Sandbox kullanılmaz: sandbox kuralları VesselFinder'ın
 * kendi iframe'ine de geçer ve haritanın kendi sunucusuna yaptığı istekleri bozabilir. Betik,
 * VesselFinder'ın tarif ettiği standart kullanımdaki gibi sitenin kendi alan adında çalışır.
 *
 * Sayfa yalnızca resmî ayarları verir (MMSI, yakınlık, isimler, iz). Konum, hız veya rota üretmez.
 * Yüklenince / yüklenemezse portala postMessage ile haber verir ({ source, type: 'ready'|'error' }).
 */
import { ONBOARD_VESSEL, VESSEL_MAP_OPTIONS } from '@/lib/onboard/config'

export const dynamic = 'force-static'

const vars = Object.entries(VESSEL_MAP_OPTIONS)
  .map(([k, v]) => `var ${k} = ${JSON.stringify(v)};`)
  .join('\n')

const HTML = `<!DOCTYPE html>
<html lang="tr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>${ONBOARD_VESSEL.name} – VesselFinder</title>
<style>
html, body { margin: 0; padding: 0; width: 100%; height: 100%; overflow: hidden; background: #e6edf5; }
/* Resmî iframe portalın verdiği alanı doldurur (satır içi 450 px, tam ekranda ekranın tamamı). */
#vesselfinder { display: block; border: 0; width: 100% !important; height: 100vh !important; }
</style>
</head>
<body>
<script>
${vars}
function poseidonNotify(type) {
  try { window.parent.postMessage({ source: 'poseidon-vesselfinder', type: type }, '*'); } catch (e) {}
}
</script>
<script src="https://www.vesselfinder.com/aismap.js" onerror="poseidonNotify('error')"></script>
<script>
(function () {
  var frame = document.getElementById('vesselfinder');
  if (!frame) { poseidonNotify('error'); return; }
  frame.setAttribute('title', ${JSON.stringify(`${ONBOARD_VESSEL.name} – VesselFinder AIS`)});
  frame.addEventListener('load', function () { poseidonNotify('ready'); });
  frame.addEventListener('error', function () { poseidonNotify('error'); });
})();
</script>
</body>
</html>
`

export function GET() {
  return new Response(HTML, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'public, max-age=300',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  })
}
