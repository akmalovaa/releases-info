import { targetProblem } from '../../shared/services.js'
import { compareVersions, isNewerVersion, isSameVersion } from '../../shared/versions.js'

const DAY_MS = 24 * 60 * 60 * 1000
const STALE_AFTER_DAYS = 7

export function findVerdict(product) {
  return product.status === 'outdated' ? product.review.verdict : product.status
}

/** Most urgent first. An unfinished check comes before the products that need nothing. */
const VERDICT_ORDER = ['update_now', 'can_wait', 'unknown', 'skip', 'current']

/** A date in the page header applies to the whole list, even when filters hide some rows. */
export function commonCheckDate(products) {
  const date = products[0]?.checked_at
  return date && products.every((product) => product.checked_at === date) ? date : null
}

/** Counts describe the search results before the status filter is applied. */
export function filterServices(products, query, filter) {
  const term = query.trim().toLowerCase()
  const matches = term ? products.filter((product) =>
    product.name.toLowerCase().includes(term) ||
    product.installations.some(({ location }) => location.toLowerCase().includes(term))
  ) : products
  const counts = { all: matches.length }
  for (const product of matches) {
    const verdict = findVerdict(product)
    counts[verdict] = (counts[verdict] ?? 0) + 1
  }
  const filters = ['all', ...VERDICT_ORDER.filter((key) => key === filter || products.some((product) => findVerdict(product) === key))]
  const rows = filter === 'all' ? matches : matches.filter((product) => findVerdict(product) === filter)
  return { rows, counts, filters }
}

/** The order of files is kept between products with the same verdict. */
export function sortByUrgency(products) {
  const rank = (product) => VERDICT_ORDER.indexOf(findVerdict(product))
  return products.toSorted((left, right) => rank(left) - rank(right))
}

/** What the agent still has to find when the check is not finished, or null. */
export function findMissing(product) {
  if (product.status !== 'unknown') return null
  const issue = targetProblem(product)
  if (issue) return issue
  if (!product.installations.length) return 'installed'
  if (!product.latest) return 'latest'
  if (!product.review && findBehind(product).length) return 'review'
  return 'details'
}

/** Split agent text into parts, so that `code` and CVE numbers can look different. */
export function splitText(text) {
  return text.split(/(`[^`]+`|CVE-\d{4}-\d+)/).filter(Boolean).map((part) => {
    if (/^`[^`]+`$/.test(part)) return { kind: 'code', text: part.slice(1, -1) }
    return { kind: /^CVE-\d{4}-\d+$/.test(part) ? 'cve' : 'text', text: part }
  })
}

/** Different installed versions, in the order they are listed. */
function listVersions(product) {
  return [...new Set(product.installations.map((item) => item.version))]
}

/** Exclude installations already at or above the target. */
export function findBehind(product) {
  if (!product.latest) return product.installations
  const target = product.latest.version
  return product.installations.filter(({ version }) => !isSameVersion(version, target) && !isNewerVersion(version, target))
}

/** The installation to compare with the latest version: the oldest one that is behind, or null. */
export function findOldest(product) {
  return findBehind(product).toSorted((left, right) => compareVersions(left.version, right.version))[0] ?? null
}

const PARTS = ['major', 'minor', 'patch']
const FIRST_YEAR = 1990

/**
 * Difference in the first part of the version that changed: { part, count }, or null.
 * It is not the number of releases: that one is not stored. Versions made of dates are not compared.
 */
export function countVersionsBehind(installed, latest) {
  const [from, to] = [installed, latest].map((version) => version.trim().match(/^v?(\d+)\.(\d+)(?:\.(\d+))?/i)?.slice(1).map((part) => Number(part ?? 0)))
  if (!from || !to || to[0] >= FIRST_YEAR) return null
  const index = to.findIndex((part, position) => part !== from[position])
  if (index === -1 || to[index] < from[index]) return null
  return { part: PARTS[index], count: to[index] - from[index] }
}

/** Days between two release dates, or null if one is unknown or the order is reversed. */
export function countDaysBehind(installedDate, latestDate) {
  if (!installedDate || !latestDate) return null
  const days = Math.round((new Date(latestDate) - new Date(installedDate)) / DAY_MS)
  return days >= 0 ? days : null
}

/** Join places that run the same version: [{ version, released_at, locations }]. */
export function groupInstallations(installations) {
  return listVersions({ installations }).map((version) => {
    const same = installations.filter((item) => item.version === version)
    return {
      version,
      released_at: same.find((item) => item.released_at)?.released_at ?? null,
      locations: same.map((item) => item.location),
    }
  })
}

const TINTS = 5

/** Number of the color for a product without an icon. The same id always gets the same one. */
export function pickTint(id) {
  return [...id].reduce((sum, char) => (sum * 31 + char.codePointAt(0)) % 9973, 0) % TINTS
}

export function isStale(product, now = Date.now()) {
  return product.checked_at !== null && now - new Date(product.checked_at) > STALE_AFTER_DAYS * DAY_MS
}
