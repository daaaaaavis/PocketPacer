// Build the logo's Latvia outline from Natural Earth (public domain), as an SVG path in a 708×432 box.
// Usage: node latvia-path.mjs <ne_50m_admin_0_countries.geojson> [tolerance]
import { readFileSync } from 'node:fs'

const [file, tol = '1.6'] = process.argv.slice(2)
const geo = JSON.parse(readFileSync(file, 'utf8'))
const lv = geo.features.find((f) => f.properties.ISO_A3 === 'LVA' || f.properties.ADM0_A3 === 'LVA')
if (!lv) throw new Error('Latvia not found')
const polys = lv.geometry.type === 'Polygon' ? [lv.geometry.coordinates] : lv.geometry.coordinates
// Largest polygon's outer ring
const area = (ring) => Math.abs(ring.reduce((s, [x1, y1], i) => { const [x2, y2] = ring[(i + 1) % ring.length]; return s + x1 * y2 - x2 * y1 }, 0) / 2)
const ring = polys.map((p) => p[0]).sort((a, b) => area(b) - area(a))[0]

// Equirectangular with longitudes scaled by cos(mid latitude)
const lats = ring.map((p) => p[1])
const k = Math.cos(((Math.min(...lats) + Math.max(...lats)) / 2) * Math.PI / 180)
const pts = ring.map(([lon, lat]) => [lon * k, -lat])
const xs = pts.map((p) => p[0]); const ys = pts.map((p) => p[1])
const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys)
const W = 708, H = 432
const s = Math.min(W / (maxX - minX), H / (maxY - minY))
const ox = (W - (maxX - minX) * s) / 2, oy = (H - (maxY - minY) * s) / 2
let xy = pts.map(([x, y]) => [(x - minX) * s + ox, (y - minY) * s + oy])

// Douglas–Peucker
function dp(points, eps) {
  if (points.length < 3) return points
  const [a, b] = [points[0], points[points.length - 1]]
  let max = 0, idx = 0
  for (let i = 1; i < points.length - 1; i++) {
    const [px, py] = points[i]
    const dx = b[0] - a[0], dy = b[1] - a[1]
    const len = Math.hypot(dx, dy) || 1
    const d = Math.abs(dy * px - dx * py + b[0] * a[1] - b[1] * a[0]) / len
    if (d > max) { max = d; idx = i }
  }
  if (max <= eps) return [a, b]
  return [...dp(points.slice(0, idx + 1), eps).slice(0, -1), ...dp(points.slice(idx), eps)]
}
if (xy.length > 2 && xy[0][0] === xy.at(-1)[0] && xy[0][1] === xy.at(-1)[1]) xy = xy.slice(0, -1)
const simple = dp(xy, Number(tol))
const d = 'M' + simple.map(([x, y]) => `${Math.round(x)} ${Math.round(y)}`).join(' ') + 'Z'
console.error(`source points ${ring.length}, simplified ${simple.length}, box ${Math.round((maxX - minX) * s)}×${Math.round((maxY - minY) * s)}`)
console.log(d)
