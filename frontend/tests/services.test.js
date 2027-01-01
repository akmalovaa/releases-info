import assert from 'node:assert/strict'
import { test } from 'node:test'
import { findUnfinished, parseService, readServices } from '../shared/services.js'
import { findBehind, findMissing, findVerdict } from '../src/lib/products.js'

const makeHeader = (latest, branch = '1') => `---
name: App
description: Finds things
releases_url: https://example.com/releases
branch: ${branch}
notes:
  - Keep the old config
check: |
  docker ps --format '{{.Names}}: {{.Image}}' # all
installed:
  - location: server
    version: 1.10
    released_at: 2026-11-01
latest:
  version: ${latest}
checked_at: 2026-12-30
`
const REVIEW = `verdict: can_wait
---
Faster search.

## Security
- CVE-2026-1234, high:
  fixed.

## Полезное
- One
- Two

## Sources
- https://example.com/1.11
`

const readAll = (files) => readServices(Object.keys(files), async (name) => files[name])

test('a full file is read', () => {
  assert.deepEqual(parseService('app', makeHeader('1.11') + REVIEW), {
    id: 'app',
    name: 'App',
    description: 'Finds things', icon: null,
    check: "docker ps --format '{{.Names}}: {{.Image}}' # all",
    branch: '1',
    notes: ['Keep the old config'],
    releases_url: 'https://example.com/releases',
    installations: [{ location: 'server', version: '1.10', released_at: '2026-11-01' }],
    latest: { version: '1.11', released_at: null, url: null },
    checked_at: '2026-12-30',
    review: {
      verdict: 'can_wait', headline: 'Faster search.', security: ['CVE-2026-1234, high: fixed.'],
      breaking: [], highlights: ['One', 'Two'], sources: ['https://example.com/1.11'],
    },
    status: 'outdated',
  })
})

test('without a review the status is current or unknown', () => {
  assert.equal(parseService('app', `${makeHeader('v1.10')}---\n`).status, 'current')
  assert.equal(parseService('app', `${makeHeader('1.11')}---\n`).status, 'unknown')
  assert.equal(parseService('app', '---\nname: App\n---\n').status, 'unknown')
})

test('unfinished files are found', () => {
  assert.deepEqual(findUnfinished(parseService('app', makeHeader('1.11') + REVIEW)), [])
  assert.deepEqual(findUnfinished(parseService('app', `${makeHeader('1.10')}---\n`)), [])
  assert.match(findUnfinished(parseService('app', `${makeHeader('1.11')}---\n`)).join(), /write the review/)
  assert.match(findUnfinished(parseService('app', makeHeader('1.10') + REVIEW)).join(), /remove 'verdict'/)
  assert.equal(findUnfinished(parseService('app', '---\nname: App\n---\n')).length, 6)
})

test('the dashboard marks drafts as incomplete even when the versions match or a review exists', () => {
  for (const text of [makeHeader('1.10') + '---\n', makeHeader('1.11') + REVIEW]) {
    for (const field of ['description', 'check', 'releases_url', 'checked_at']) {
      const draft = parseService('app', text.replace(new RegExp('^' + field + ':.*(?:\\n  .*)?\\n', 'm'), ''))
      assert.deepEqual(findUnfinished(draft), [`'${field}' is missing`])
      assert.equal(findVerdict(draft), 'unknown')
      assert.equal(findMissing(draft), 'details')
    }
  }
})

test('Windows line ends are read too', () => {
  assert.equal(parseService('app', (makeHeader('1.11') + REVIEW).replaceAll('\n', '\r\n')).status, 'outdated')
})

test('a saved target outside the pinned branch needs a new check, even with a review', () => {
  for (const body of [REVIEW, '---\n']) {
    const product = parseService('app', makeHeader('1.11.0', '1.1') + body)
    assert.equal(product.status, 'unknown')
    assert.deepEqual(findUnfinished(product), ["'latest.version' is outside the pinned branch 1.1"])
  }
  const pinned = parseService('app', makeHeader('v1.10.2+build.1', '1.10') + REVIEW)
  assert.deepEqual(findUnfinished(pinned), [])
})

test('a newer installation is never shown as behind the pinned target', () => {
  for (const version of ['1.11', 'V1.11', '" 1.11 "']) {
    const header = makeHeader('1.10', '1.10').replace('installed:', `installed:\n  - location: second\n    version: ${version}`)
    const product = parseService('app', header + REVIEW)
    assert.equal(product.status, 'unknown')
    assert.match(findUnfinished(product).join(), /newer than/)
    assert.equal(findMissing(product), 'ahead')
    assert.deepEqual(findBehind(product), [])
  }
})

test('a prerelease can be ahead of stable, but not of its own final version', () => {
  const card = (version) => parseService('app', makeHeader('2.2.0', '2').replace('version: 1.10', 'version: ' + version) + REVIEW)
  for (const version of ['3.0.0-rc.1', 'v2.3.0-beta2', '2.2.1-alpha.1+build']) {
    const product = card(version)
    assert.equal(product.status, 'unknown')
    assert.match(findUnfinished(product).join(), /newer than/)
    assert.equal(findMissing(product), 'ahead')
    assert.deepEqual(findBehind(product), [])
  }
  assert.equal(card('2.2.0-rc.1').status, 'outdated')
})

test('missing version placeholders cannot produce an up-to-date review', () => {
  for (const value of ['"   "', 'null', '~', 'unknown']) {
    const header = makeHeader('1.10')
    assert.throws(() => parseService('app', header.replace('version: 1.10', 'version: ' + value) + '---\n'), /installed.0.version/)
    assert.throws(() => parseService('app', makeHeader(value) + '---\n'), /latest.version/)
  }
})

const BROKEN = [
  ['# App', /YAML header/],
  ['---\nname: [App\n---\n', /flow sequence/i],
  ['---\nname: App\ndescription: Git: server\n---\n', /in quotes, header line 2/],
  ['---\nreleases_url: https://example.com\n---\n', /'name' is missing/],
  ['---\nname: App\nverison: 1\n---\n', /verison/],
  ['---\nname: App\nreleases_url: javascript:alert(1)\n---\n', /releases_url/],
  ['---\nname: App\nchecked_at: 2026-02-30\n---\n', /checked_at/],
  ['---\nname: App\nlatest: 1.0\n---\n', /latest/],
  ['---\nname: App\nnotes: text\n---\n', /notes: write it as a list/],
  ['---\nname: App\nverdict: later\n---\n', /verdict/],
  ['---\nname: App\n---\nText', /verdict/],
  ['---\nname: App\nverdict: skip\n---\nText', /sources/],
  ['---\nname: App\nverdict: skip\n---\n## Sources\n- https://example.com', /one sentence/],
  ['---\nname: App\nverdict: skip\n---\nText\n## Sources\n- javascript:alert(1)', /sources/],
  [makeHeader('1.11') + REVIEW + 'https://example.com/1.12\n', /sources/],
  ['---\nname: App\nverdict: skip\n---\nText\n## Other\n- a', /Other.*use Security, Breaking/],
  ['---\nname: App\nverdict: skip\n---\nText\n## Security\nnot a list', /not a list/],
  ['---\nname: App\ninstalled:\n  - {location: a, version: 1}\n  - {location: a, version: 2}\n---\n', /once/],
]

test('a broken file is named and does not hide others', async () => {
  for (const [text, message] of BROKEN) {
    const { products, problems } = await readAll({ 'broken.md': text, 'good.md': '---\nname: Good\n---\n' })
    assert.deepEqual(products.map((product) => product.id), ['good'])
    assert.deepEqual(problems.map((problem) => problem.file), ['broken.md'])
    assert.match(problems[0].message, message)
  }
})

test('file names are checked, other files are skipped', async () => {
  const { products, problems } = await readAll({ 'My App.md': '---\nname: App\n---\n', '.gitkeep': '', '.draft.md': '' })
  assert.deepEqual(products, [])
  assert.deepEqual(problems.map((problem) => problem.file), ['My App.md'])
})

test('the icon is an optional http(s) link', () => {
  const withIcon = (line) => parseService('app', `---\nname: App\n${line}---\n`)
  assert.equal(withIcon('').icon, null)
  assert.equal(withIcon('icon: https://example.com/app.svg\n').icon, 'https://example.com/app.svg')
  assert.throws(() => withIcon('icon: app.svg\n'), /icon: 'app.svg' is not an http\(s\) link/)
})
