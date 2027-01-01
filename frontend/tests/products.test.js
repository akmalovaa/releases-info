import assert from 'node:assert/strict'
import { test } from 'node:test'
import { commonCheckDate, countDaysBehind, countVersionsBehind, filterServices, findBehind, findMissing, findOldest, findVerdict, groupInstallations, isStale, pickTint, sortByUrgency, splitText } from '../src/lib/products.js'

test('only a check shared by every service can be shown once in the header', () => {
  const checked = { checked_at: '2026-12-30' }
  assert.equal(commonCheckDate([]), null)
  assert.equal(commonCheckDate([checked, { ...checked }]), checked.checked_at)
  assert.equal(commonCheckDate([checked, { checked_at: null }]), null)
  assert.equal(commonCheckDate([checked, { checked_at: '2026-12-29' }]), null)
})

test('search by name or location counts each service once before filtering by urgency', () => {
  const grafana = { name: 'Grafana', status: 'outdated', review: { verdict: 'update_now' }, installations: [{ location: 'server' }] }
  const alloy = { name: 'Grafana Alloy', status: 'current', installations: [{ location: 'server-1' }, { location: 'server-2' }] }
  const services = [grafana, { name: 'Caddy', status: 'unknown', installations: [] }, alloy]
  const list = filterServices(services, ' SERVER ', 'current')
  assert.deepEqual(list.filters, ['all', 'update_now', 'unknown', 'current'])
  assert.deepEqual(list.counts, { all: 2, update_now: 1, current: 1 })
  assert.deepEqual(list.rows, [alloy])
  assert.deepEqual(filterServices(services, 'grafana', 'all').rows, [grafana, alloy])
  assert.deepEqual(filterServices(services, 'server-2', 'all').rows, [alloy])
  assert.deepEqual(filterServices(services, '   ', 'all').rows, services)
})

test('an active filter stays visible if a refresh clears the last matching review', () => {
  const list = filterServices([{ name: 'Example', status: 'current', installations: [] }], '', 'skip')
  assert.deepEqual(list.filters, ['all', 'skip', 'current'])
  assert.deepEqual(list.rows, [])
})

test('verdict comes from the review only when an update is available', () => {
  assert.equal(findVerdict({ status: 'outdated', review: { verdict: 'can_wait' } }), 'can_wait')
  assert.equal(findVerdict({ status: 'unknown', review: null }), 'unknown')
  assert.equal(findVerdict({ status: 'current', review: null }), 'current')
})

test('installation groups preserve complete version labels including build metadata', () => {
  const versions = ['1.17.1', '1.17.10', 'v1.17.10+build.2']
  const groups = groupInstallations(versions.map((version, index) => ({ location: String(index), version })))
  assert.deepEqual(groups.map((group) => group.version), versions)
})

test('a check gets old after a week', () => {
  const product = { checked_at: '2026-12-01' }
  assert.equal(isStale(product, Date.parse('2026-12-05T00:00:00Z')), false)
  assert.equal(isStale(product, Date.parse('2026-12-09T00:00:00Z')), true)
  assert.equal(isStale({ checked_at: null }), false)
})

test('places with the same version are joined', () => {
  const groups = groupInstallations([
    { location: 'a', version: '1.0', released_at: null },
    { location: 'b', version: '1.1', released_at: '2026-12-01' },
    { location: 'c', version: '1.0', released_at: '2026-11-01' },
  ])
  assert.deepEqual(groups, [
    { version: '1.0', released_at: '2026-11-01', locations: ['a', 'c'] },
    { version: '1.1', released_at: '2026-12-01', locations: ['b'] },
  ])
})

test('an unfinished check names what is missing', () => {
  const installations = [{ location: 'a', version: '1.0', released_at: null }]
  const latest = { version: '1.1' }
  assert.equal(findMissing({ status: 'unknown', installations: [], latest: null }), 'installed')
  assert.equal(findMissing({ status: 'unknown', installations, latest: null }), 'latest')
  assert.equal(findMissing({ status: 'unknown', installations, latest, review: null }), 'review')
  assert.equal(findMissing({ status: 'unknown', installations, latest, branch: '1.0' }), 'branch')
  assert.equal(findMissing({ status: 'current', installations, latest }), null)
})

test('code and CVE numbers are separated from the text', () => {
  assert.deepEqual(splitText('CVE-2026-1234: set `a.b`.'), [
    { kind: 'cve', text: 'CVE-2026-1234' },
    { kind: 'text', text: ': set ' },
    { kind: 'code', text: 'a.b' },
    { kind: 'text', text: '.' },
  ])
  assert.deepEqual(splitText('one ` only'), [{ kind: 'text', text: 'one ` only' }])
})

test('the most urgent products come first, others keep their order', () => {
  const outdated = (id, verdict) => ({ id, status: 'outdated', review: { verdict } })
  const sorted = sortByUrgency([
    { id: 'a', status: 'current' }, outdated('b', 'can_wait'), { id: 'c', status: 'unknown' }, outdated('d', 'update_now'), outdated('e', 'can_wait'),
  ])
  assert.deepEqual(sorted.map((product) => product.id), ['d', 'b', 'e', 'c', 'a'])
})

test('only installations behind the latest version are found', () => {
  const installations = [{ version: '9.3.1' }, { version: '9.2.11' }, { version: 'v9.3.1' }]
  assert.deepEqual(findBehind({ installations, latest: { version: '9.3.1' } }), [{ version: '9.2.11' }])
  assert.deepEqual(findBehind({ installations, latest: null }), installations)
})

test('the lag is counted in the first part of the version that changed', () => {
  assert.deepEqual(countVersionsBehind('1.17.0', 'v1.23.0'), { part: 'minor', count: 6 })
  assert.deepEqual(countVersionsBehind('2.9.1', '3.2.0'), { part: 'major', count: 1 })
  assert.deepEqual(countVersionsBehind('1.35.11+build', '1.35.12+build'), { part: 'patch', count: 1 })
  assert.equal(countVersionsBehind('2026.9.1', '2026.12.0'), null)
  assert.equal(countVersionsBehind('1.5.0', '1.4.9'), null)
  assert.equal(countVersionsBehind('stable', '1.0.0'), null)
})

test('the lag in days needs both dates in the right order', () => {
  assert.equal(countDaysBehind('2026-12-01', '2026-12-23'), 22)
  assert.equal(countDaysBehind(null, '2026-12-23'), null)
  assert.equal(countDaysBehind('2026-12-23', '2026-12-01'), null)
})

test('the oldest installation is compared as numbers', () => {
  const installations = [{ version: '1.10.0' }, { version: '1.9.0' }, { version: '1.11.0' }]
  assert.deepEqual(findOldest({ installations, latest: { version: '1.11.0' } }), { version: '1.9.0' })
  assert.equal(findOldest({ installations: [{ version: '1.0' }], latest: { version: '1.0' } }), null)
})

test('the page finds the oldest version even when only some tags start with v', () => {
  const installations = [{ version: '1.10.2' }, { version: 'v1.9.0' }]
  assert.equal(findOldest({ installations, latest: { version: '1.11.0' } }).version, 'v1.9.0')
})

test('the color without an icon depends only on the id and is one of five', () => {
  assert.equal(pickTint('grafana'), pickTint('grafana'))
  for (const id of ['a', 'web', 'home-assistant', 'photos']) assert.ok([0, 1, 2, 3, 4].includes(pickTint(id)))
})
