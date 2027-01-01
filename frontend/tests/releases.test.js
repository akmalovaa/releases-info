import assert from 'node:assert/strict'
import { test } from 'node:test'
import { compareReleases, findApi, loadPage, loadReleases } from '../cli/releases.js'
import { compareVersions } from '../shared/versions.js'

const RELEASES = [
  ['2.7.1', '2026-10-01'], ['2.6.4', '2026-10-01'], ['2.7.0', '2026-09-23'], ['2.6.1', '2026-07-22'], ['2.6.0', '2026-07-14'],
  ['2.5.5', '2026-06-17'], ['2.5.0', '2026-02-04'],
].map(([version, released_at]) => ({ version, released_at, url: `https://example.com/${version}` }))
const listVersions = (items) => items.map((item) => item.version)

test('versions are compared by numbers', () => {
  assert.ok(compareVersions('1.10.0', '1.9.0') > 0)
  assert.equal(compareVersions('1.10', '1.10.0'), 0)
  assert.equal(compareVersions('1.10.0-alpine', '1.10.0'), 0)
  assert.equal(compareVersions('1.35.12+build', 'v1.35.12+build.0'), 0)
  assert.ok(compareVersions('1.35.12+build.1', '1.35.12+build') > 0)
})

test('numbered release candidates sort before the stable release', () => {
  const versions = ['1.0.0', '1.0.0-rc10', 'v1.0.0-rc2']
  assert.deepEqual(versions.toSorted(compareVersions), ['v1.0.0-rc2', '1.0.0-rc10', '1.0.0'])
})

test('every release on the way is listed, backports are not', () => {
  const result = compareReleases(RELEASES, '2.5.0', null)
  assert.equal(result.latest.version, '2.7.1')
  assert.deepEqual(listVersions(result.toRead), ['2.5.5', '2.6.0', '2.6.1', '2.7.0', '2.7.1'])
  assert.equal(result.sameBranch.version, '2.5.5')
  assert.equal(result.isInstalledFound, true)
})

test('backports use the first release date of any newer branch within the pin', () => {
  const items = [
    ['1.0.1', '2026-01-05'], ['1.0.2', '2026-01-10'], ['1.0.3', '2026-01-25'],
    ['1.1.1', '2026-01-20'], ['1.2.0', '2026-01-10'], ['1.2.1', '2026-01-12'],
  ].map(([version, released_at]) => ({ version, released_at }))
  const result = compareReleases(items, '1.0.0')
  assert.deepEqual(listVersions(result.toRead), ['1.0.1', '1.2.0', '1.2.1'])
  assert.equal(result.sameBranch.version, '1.0.3')
  assert.equal(result.latestByBranch['1.1'].version, '1.1.1')
  assert.deepEqual(listVersions(compareReleases(items, '1.0.0', '1.1').toRead), ['1.0.1', '1.0.2', '1.1.1'])
})

test('a branch limits the latest version', () => {
  const result = compareReleases(RELEASES, '2.6.0', '2.6')
  assert.equal(result.latest.version, '2.6.4')
  assert.deepEqual(listVersions(result.toRead), ['2.6.1', '2.6.4'])
  assert.deepEqual(result.newerBranches, ['2.7'])
  assert.equal(compareReleases(RELEASES, '2.6.0', '2').latest.version, '2.7.1')
  assert.equal(compareReleases(RELEASES, '2.6.0', '9').latest, null)
})

test('branch releases include backports and exact newer versions even when the pin is current', () => {
  const result = compareReleases(RELEASES, '2.5.5', '2.5')
  assert.equal(result.latest.version, '2.5.5')
  assert.deepEqual(result.toRead, [])
  assert.deepEqual(result.newerBranches, ['2.6', '2.7'])
  assert.deepEqual(result.latestByBranch, { '2.5': RELEASES[5], '2.6': RELEASES[1], '2.7': RELEASES[0] })
})

test('an installed branch at its last patch is visible alongside the unpinned latest', () => {
  const result = compareReleases(RELEASES, '2.6.4', null)
  assert.equal(result.latest.version, '2.7.1')
  assert.equal(result.sameBranch, null)
  assert.equal(result.latestByBranch['2.6'].version, '2.6.4')
  assert.equal(result.latestByBranch['2.7'].version, '2.7.1')
})

test('build metadata stays on the release but does not change its branch', () => {
  const release = { version: '1.10+build.2' }
  const result = compareReleases([release, { version: '1.11.0' }], '1.10', '1.10')
  assert.equal(result.latest, release)
  assert.equal(result.latestByBranch['1.10'], release)
})

test('numbered builds of a release are ordered even when the number follows a letter', () => {
  const items = ['1.30.0+k3s10', '1.30.0+k3s2', '1.30.0+k3s1'].map((version) => ({ version }))
  const result = compareReleases(items, 'v1.30.0+k3s1', '1.30')
  assert.equal(result.latest.version, '1.30.0+k3s10')
  assert.equal(result.latestByBranch['1.30'], result.latest)
  assert.deepEqual(listVersions(result.toRead), ['1.30.0+k3s2', '1.30.0+k3s10'])
  assert.equal(compareReleases(items.slice(0, 2), '1.30.0+k3s1').isInstalledFound, false)
})

test('a tag with the same sort rank cannot stand in for the installed version', async () => {
  const pages = ['v1.0.0', 'v1.0']
  const items = await loadReleases('https://example.com/?n=1', ['1.0'], async () => {
    const tag_name = pages.shift()
    return tag_name ? [{ tag_name, published_at: '2026-01-01' }] : []
  })
  assert.deepEqual(listVersions(items), ['1.0.0', '1.0'])
  assert.equal(compareReleases(items.slice(0, 1), '1.0').isInstalledFound, false)
  assert.equal(compareReleases(items, '1.0').isInstalledFound, true)
})

test('only known sites have an API', () => {
  assert.equal(findApi('https://github.com/a/b/releases'), 'https://api.github.com/repos/a/b/releases?per_page=100')
  assert.equal(findApi('https://codeberg.org/a/b/releases'), 'https://codeberg.org/api/v1/repos/a/b/releases?limit=50')
  assert.equal(findApi('https://example.com/releases'), null)
})

test('pages are read until the installed version, drafts and test releases are skipped', async () => {
  const make = (tag_name, more) => ({ tag_name, published_at: '2026-12-01T10:00:00Z', html_url: 'https://example.com', draft: false, prerelease: false, ...more })
  const pages = [[make('v3.0.0', { prerelease: true }), make('v2.1.0-rc.1'), make('untagged-ce7'), make('v2.0.0')], [make('v1.0.0')], [make('v0.9.0')]]
  const loaded = []
  const releases = await loadReleases('https://api.example.com/?n=1', ['1.0.0'], async (url) => {
    loaded.push(url)
    return pages[loaded.length - 1]
  })
  assert.deepEqual(listVersions(releases), ['2.0.0', '1.0.0'])
  assert.equal(loaded.length, 2)
})

test('a request limit says when to retry, other failures keep the status', async (t) => {
  const responses = [
    new Response('', { status: 403, headers: { 'x-ratelimit-remaining': '0', 'x-ratelimit-reset': '1798818592' } }),
    new Response('', { status: 404, headers: { 'x-ratelimit-remaining': '59', 'x-ratelimit-reset': '1798818592' } }),
  ]
  t.mock.method(globalThis, 'fetch', async () => responses.shift())
  await assert.rejects(loadPage('https://api.example.com'), /limit reached\. Retry after 2027-01-01T15:49:52/)
  await assert.rejects(loadPage('https://api.example.com'), /^Error: HTTP 404$/)
})
