import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { test } from 'node:test'
import { check } from '../cli/check.js'
import { formatReleases, releases } from '../cli/releases.js'

// Docker builds the page without the user's services. Keep the tests offline and self-contained.
const files = {
  'app.md': `---
name: App
description: Example
releases_url: https://github.com/example/app/releases
check: app --version
branch: 1.10
installed:
  - location: first
    version: 1.10.2
latest:
  version: 1.10.2
checked_at: 2026-12-30
---
`,
  'other.md': '---\nname: Other\nreleases_url: https://example.com/releases\n---\n',
  'broken.md': 'No header',
  '.draft.md': 'A hidden file',
  'notes.txt': 'Not a service',
}
const names = Object.keys(files)
const read = async (name) => files[name]

function runCli(...args) {
  return spawnSync(process.execPath, ['cli', ...args], {
    cwd: new URL('../', import.meta.url), encoding: 'utf8',
  })
}

test('the CLI explains both commands without reading the service directory', () => {
  const result = runCli('--help')
  assert.equal(result.status, 0)
  assert.equal(result.stderr, '')
  assert.match(result.stdout, /node frontend\/cli check/)
  assert.match(result.stdout, /node frontend\/cli releases/)
})

test('invalid CLI options return one JSON error and a nonzero exit code', () => {
  const result = runCli('releases', '--json', 'app', '--installed')
  assert.equal(result.status, 1)
  assert.equal(result.stderr, '')
  const { problems } = JSON.parse(result.stdout)
  assert.equal(problems.length, 1)
  assert.match(problems[0].message, /--installed/)
})

test('check distinguishes finished, unfinished and broken services', async () => {
  const result = await check(names, read)
  assert.deepEqual(result.finished, ['app'])
  assert.deepEqual(result.unfinished.map(({ id }) => id), ['other'])
  assert.ok(result.unfinished[0].missing.includes("'installed' is missing"))
  assert.deepEqual(result.problems.map(({ file }) => file), ['broken.md'])
})

test('a fresh checkout needs no inventory or extra files', async () => {
  const files = ['.gitkeep', '.draft.md', 'notes.txt']
  const unexpected = () => assert.fail('unexpected read or network request')
  assert.deepEqual(await check(files, unexpected), { finished: [], unfinished: [], problems: [] })
  const result = await releases(files, unexpected, [], undefined, unexpected)
  assert.deepEqual(result, { reports: [], problems: [] })
  assert.match(formatReleases(result), /services\//)
})

test('check only reads visible Markdown files', async () => {
  const reads = []
  await check(names, (name) => {
    reads.push(name)
    return read(name)
  })
  assert.deepEqual(reads, ['app.md', 'broken.md', 'other.md'])
})

test('releases compares the oldest supplied version without editing the saved one', async () => {
  const load = async () => ['1.11.0', '1.10.2', '1.10.1', '1.10.0'].map((version) => ({
    tag_name: 'v' + version, published_at: '2026-12-20', html_url: 'https://example.com/' + version,
  }))
  const result = await releases(names, read, ['app'], ['1.10.2', '1.10.0'], load)
  assert.deepEqual(result.problems, [])
  assert.equal(result.reports.length, 1)
  const [report] = result.reports
  assert.equal(report.oldestInstalled, '1.10.0')
  assert.equal(report.isInstalledFound, true)
  assert.equal(report.latest.version, '1.10.2')
  assert.deepEqual(report.newerBranches, ['1.11'])
  assert.deepEqual(report.toRead.map(({ version }) => version), ['1.10.1', '1.10.2'])
  const saved = await releases(names, read, ['app'], undefined, load)
  assert.equal(saved.reports[0].oldestInstalled, '1.10.2')
  assert.deepEqual(saved.reports[0].toRead, [])
})

test('a missing installation is reported even when the oldest version was found', async () => {
  const pages = [['v1.10.2', 'v1.10.0'], []]
  const load = async () => pages.shift().map((tag_name) => ({ tag_name, published_at: '2026-12-20' }))
  const result = await releases(names, read, ['app'], ['1.10.1', '1.10.0', '1.10.1'], load)
  const [report] = result.reports
  assert.equal(report.isInstalledFound, false)
  assert.deepEqual(report.missingInstalled, ['1.10.1'])
  assert.equal(report.oldestInstalled, '1.10.0')
  assert.deepEqual(report.toRead.map(({ version }) => version), ['1.10.2'])
  assert.match(formatReleases(result), /missing.*1\.10\.1/i)
})

test('an installed release candidate ahead of the target requires a branch check', async () => {
  const pages = [['v1.10.2', 'v1.11.0-rc.1'], []]
  const load = async () => pages.shift().map((tag_name) => ({ tag_name, published_at: '2026-12-20' }))
  const result = await releases(names, read, ['app'], ['1.10.2', '1.11.0-rc.1'], load)
  const [report] = result.reports
  assert.equal(report.latest.version, '1.10.2')
  assert.match(report.manual, /1\.11\.0-rc\.1.*newer than.*1\.10\.2/)
  assert.doesNotMatch(formatReleases(result), /No newer release/)
})

test('a current pin still reports the newest final release per branch in JSON and text', async () => {
  const load = async () => ['1.12.0-rc.1', '1.11.9', '1.10.2', '1.11.10', '1.13.0', '1.14.0'].map((version) => ({
    tag_name: 'v' + version, published_at: '2026-12-20', html_url: 'https://example.com/' + version,
    prerelease: version === '1.13.0', draft: version === '1.14.0',
  }))
  const result = await releases(names, read, ['app'], undefined, load)
  const [report] = result.reports
  assert.equal(report.latest.version, '1.10.2')
  assert.deepEqual(report.toRead, [])
  assert.deepEqual(Object.keys(report.latestByBranch), ['1.10', '1.11'])
  assert.equal(report.latestByBranch['1.11'].url, 'https://example.com/1.11.10')
  const output = formatReleases(result)
  assert.match(output, /1\.11\.10/)
  assert.match(output, /No newer release found in branch 1\.10\./)
  assert.doesNotMatch(output, /1\.11\.9|1\.12\.0|1\.13\.0|1\.14\.0/)
})

test('a missing pin requires manual verification and never promotes another branch', async () => {
  const load = async () => [{ tag_name: 'v1.11.0', published_at: '2026-12-20', html_url: 'https://example.com/1.11.0' }]
  const result = await releases(names, read, ['app'], ['1.11.0'], load)
  const [report] = result.reports
  assert.equal(report.latest, null)
  assert.equal(report.isInstalledFound, true)
  assert.match(report.manual, /branch 1\.10/)
  assert.equal(report.latestByBranch['1.11'].version, '1.11.0')
  assert.match(formatReleases(result), /1\.11\.0/)
})

test('a newer installation on a later page flags a conflicting pin', async () => {
  const pages = ['1.10.2', '1.11.0']
  const load = async () => [{ tag_name: pages.shift(), published_at: '2026-12-20' }]
  const result = await releases(names, read, ['app'], ['1.10.2', '1.11.0'], load)
  const [report] = result.reports
  assert.equal(report.latest.version, '1.10.2')
  assert.deepEqual(report.newerBranches, ['1.11'])
  assert.match(report.manual, /1\.11\.0.*newer than.*1\.10\.2/)
  assert.doesNotMatch(formatReleases(result), /No newer release/)
})

test('an installed version override needs one service and a value for every version', async () => {
  const load = async () => []
  for (const ids of [[], ['app', 'other']]) {
    await assert.rejects(releases(names, read, ids, ['1.10.0'], load), /exactly one service ID/)
  }
  await assert.rejects(releases(names, read, ['app'], ['1.10.0', ' '], load), /non-empty version/)
})

test('a manual lookup and a failed request retain their URLs alongside invalid service IDs', async () => {
  const load = async () => { throw new Error('HTTP 503') }
  const result = await releases(names, read, ['other', 'missing', 'app'], undefined, load)
  const [app, other] = result.reports
  assert.equal(app.latest, null)
  assert.equal(app.releases_url, 'https://github.com/example/app/releases')
  assert.equal(other.latest, null)
  assert.equal(other.releases_url, 'https://example.com/releases')
  assert.deepEqual(result.problems.map(({ file }) => file).sort(), ['app.md', 'missing.md'])
  assert.ok(result.problems.some(({ message }) => message.includes('503')))
})
