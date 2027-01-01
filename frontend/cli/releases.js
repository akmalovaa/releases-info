import { readServices, serviceFiles } from '../shared/services.js'
import { compareVersions, isInBranch, isNewerVersion, isSameVersion, STABLE_TAG } from '../shared/versions.js'

const PAGE_SIZE = { 'github.com': 100, 'codeberg.org': 50 }
const MAX_PAGES = 7

/** Limit both parsing and network requests to the requested service IDs. */
export async function releases(names, read, ids, installed, load = loadPage) {
  if (installed && (ids.length !== 1 || installed.some((version) => !version.trim()))) {
    throw new Error('Use --installed with a non-empty version and exactly one service ID')
  }
  const files = serviceFiles(names)
  const chosen = [...new Set(ids.map((id) => `${id}.md`))]
  const { products, problems } = await readServices(chosen.length ? files.filter((file) => chosen.includes(file)) : files, read)
  for (const file of chosen) if (!files.includes(file)) problems.push({ file, message: 'does not exist in services/' })

  const reports = await Promise.all(products.map((product) => describe(product, installed, load)))
  for (const report of reports) {
    if (report.error) problems.push({ file: `${report.id}.md`, message: report.error })
  }
  return { reports, problems }
}

async function describe(product, installed, load) {
  const { id, branch, releases_url } = product
  const versions = [...new Set(installed ?? product.installations.map((item) => item.version))]
  const oldestInstalled = versions.toSorted(compareVersions)[0] ?? null
  const base = { id, branch, releases_url, oldestInstalled, latest: null }
  const api = releases_url && findApi(releases_url)
  if (!api) return { ...base, manual: releases_url ? 'Unsupported site' : 'Missing releases_url' }
  try {
    const items = await loadReleases(api, versions, load)
    const result = compareReleases(items, oldestInstalled, branch)
    const missingInstalled = missingVersions(items, versions)
    if (missingInstalled.length) {
      result.isInstalledFound = false
      result.missingInstalled = missingInstalled
    }
    if (result.latest) {
      const newer = versions.find((version) => isNewerVersion(version, result.latest.version))
      if (newer) result.manual = `Installed ${newer} is newer than ${result.latest.version}. Verify the target branch.`
    } else {
      result.manual = branch ? `No stable release found in branch ${branch}` : 'No stable release found'
    }
    return { ...base, ...result }
  } catch (error) {
    return { ...base, manual: 'Could not load releases', error: error.message }
  }
}

/** The API address of a releases page, or null if the site has to be read by hand. */
export function findApi(releasesUrl) {
  const { host, pathname } = new URL(releasesUrl)
  const [owner, repo, page] = pathname.split('/').filter(Boolean)
  if (!Object.hasOwn(PAGE_SIZE, host) || page !== 'releases') return null
  return host === 'github.com'
    ? `https://api.github.com/repos/${owner}/${repo}/releases?per_page=${PAGE_SIZE[host]}`
    : `https://${host}/api/v1/repos/${owner}/${repo}/releases?limit=${PAGE_SIZE[host]}`
}

export async function loadPage(url) {
  const response = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'releases-info' }, signal: AbortSignal.timeout(20_000) })
  if (!response.ok) throw new Error(describeFailure(response))
  return response.json()
}

/** GitHub allows 60 requests an hour without a token. A bare 403 does not tell the agent when to retry. */
function describeFailure({ status, headers }) {
  const reset = Number(headers.get('x-ratelimit-reset'))
  if (headers.get('x-ratelimit-remaining') !== '0' || !reset) return `HTTP ${status}`
  return `HTTP ${status}: hourly request limit reached. Retry after ${new Date(reset * 1000).toISOString()} or open releases_url`
}

function missingVersions(releases, versions) {
  return versions.filter((version) => !releases.some((item) => isSameVersion(item.version, version)))
}

/** A backport can appear before an installed release on a newer branch. Look for each version. */
export async function loadReleases(api, versions, load) {
  const releases = []
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const items = await load(`${api}&page=${page}`)
    releases.push(...items.filter((item) => !item.draft && !item.prerelease && STABLE_TAG.test(item.tag_name)).map((item) => ({
      version: item.tag_name.replace(/^v/, ''),
      released_at: item.published_at.slice(0, 10),
      url: item.html_url,
    })))
    if (!items.length || !missingVersions(releases, versions).length) break
  }
  return releases
}

/**
 * latest: the highest version, inside `branch` if there is one.
 * latestByBranch: the highest final release per major.minor in the loaded pages, regardless of the pin.
 * toRead: releases after the installed one up to the latest, oldest first, excluding likely backports.
 * sameBranch: the last release of the installed branch, when the latest is in another one.
 * newerBranches: branches above the latest version, only when `branch` holds the user back.
 */
export function compareReleases(releases, installed, branch) {
  const sorted = releases.toSorted((left, right) => compareVersions(left.version, right.version))
  const latestByBranch = Object.fromEntries(sorted.map((item) => [findBranch(item.version), item]))
  const latest = sorted.findLast((item) => isInBranch(item.version, branch)) ?? null
  const isInstalledFound = sorted.some((item) => installed && isSameVersion(item.version, installed))
  if (!latest) return { latest, latestByBranch, toRead: [], sameBranch: null, newerBranches: [], isInstalledFound }
  const upToLatest = sorted.filter((item) => compareVersions(item.version, latest.version) <= 0)
  const after = installed ? upToLatest.filter((item) => compareVersions(item.version, installed) > 0) : []
  const sameBranch = after.findLast((item) => findBranch(item.version) === findBranch(installed)) ?? null
  return {
    latest,
    latestByBranch,
    toRead: withoutBackports(after),
    sameBranch: sameBranch === latest ? null : sameBranch,
    newerBranches: Object.keys(latestByBranch).filter((key) => compareVersions(latestByBranch[key].version, latest.version) > 0),
    isInstalledFound,
  }
}

// Walk newest branches first. Once a newer branch exists, later patches on an
// older branch are probable backports. Keep them in latestByBranch and sameBranch.
function withoutBackports(sorted) {
  const result = []
  let branch, earliest, newerBranchStart
  for (const item of sorted.toReversed()) {
    const current = findBranch(item.version)
    if (current !== branch) {
      branch = current
      newerBranchStart = earliest
    }
    const date = item.released_at
    if (!date || !newerBranchStart || date < newerBranchStart) result.push(item)
    if (date && (!earliest || date < earliest)) earliest = date
  }
  return result.reverse()
}

function findBranch(version) {
  return version.replace(/^v/i, '').split(/[.+-]/, 2).join('.')
}

export function formatReleases({ reports, problems }) {
  if (!reports.length && !problems?.length) return 'No services yet. Add a Markdown file to services/ or see docs/services.md.'
  return reports.map(formatReport).join('\n\n')
}

function formatReport(report) {
  const { id, branch, releases_url, oldestInstalled, manual, latest, latestByBranch, toRead, sameBranch, missingInstalled } = report
  const lines = [`=== ${id}`]
  const versions = Object.values(latestByBranch ?? {}).map((item) => item.version)
  if (versions.length > 1 || (manual && versions.length)) lines.push(`latest by branch in fetched releases: ${versions.join(', ')}`)
  if (missingInstalled?.length) lines.push(`Missing from the release list: ${missingInstalled.join(', ')}. Check the range manually.`)
  if (manual) return [...lines, manual, releases_url && `Open ${releases_url}`].filter(Boolean).join('\n')
  lines.push(`oldest installed: ${oldestInstalled ?? 'unknown'}${branch ? `, branch ${branch}` : ''}`)
  lines.push('latest:', `  version: ${latest.version}`, `  released_at: ${latest.released_at}`, `  url: ${latest.url}`)
  if (!oldestInstalled) return lines.join('\n')
  if (!toRead.length) return [...lines, branch ? `No newer release found in branch ${branch}.` : 'No newer release found in the list.'].join('\n')
  if (sameBranch) lines.push(`last release of the installed branch: ${sameBranch.version}, ${sameBranch.released_at}, ${sameBranch.url}`)
  lines.push(`read all ${toRead.length}:`, ...toRead.map((item) => `- ${item.version}, ${item.released_at}, ${item.url}`))
  return lines.join('\n')
}
