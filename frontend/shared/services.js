/** Reads services/*.md. The file format is in docs/services.md. */
import { parse } from 'yaml'
import { isInBranch, isNewerVersion, isSameVersion } from './versions.js'

const FILE_PARTS = /^---\n([\s\S]*?\n)---(?:\n([\s\S]*))?$/
const VERDICTS = ['update_now', 'can_wait', 'skip']
const SECTIONS = {
  security: 'security', breaking: 'breaking', highlights: 'highlights', sources: 'sources',
  безопасность: 'security', 'что сломается': 'breaking', полезное: 'highlights', источники: 'sources',
}

/** The page and the CLI read the same visible Markdown files. */
export function serviceFiles(names) {
  return names.filter((name) => name.endsWith('.md') && !name.startsWith('.')).toSorted()
}

export function isServiceFilename(name) {
  return /^[a-z0-9][a-z0-9-]*\.md$/.test(name)
}

/** Read every file with `read(name)`. A broken one becomes a problem and does not hide the others. */
export async function readServices(names, read) {
  const results = await Promise.all(serviceFiles(names).map(async (file) => {
    try {
      expect(isServiceFilename(file), "name the file with a-z, 0-9 and '-', e.g. home-assistant.md")
      return { product: parseService(file.slice(0, -'.md'.length), await read(file)) }
    } catch (error) {
      return { problem: { file, message: error.message } }
    }
  }))
  return {
    products: results.map((result) => result.product).filter(Boolean),
    problems: results.map((result) => result.problem).filter(Boolean),
  }
}

export function parseService(id, text) {
  const parts = text.replaceAll('\r\n', '\n').match(FILE_PARTS)
  expect(parts, "the file must start with a YAML header between two '---' lines")
  // The failsafe schema keeps every value as text: otherwise version 1.10 becomes the number 1.1.
  const header = parseHeader(parts[1])
  checkHeader(header)
  const product = {
    id,
    name: header.name,
    description: header.description ?? null,
    icon: header.icon ?? null,
    check: header.check?.trim() || null,
    branch: header.branch ?? null,
    notes: header.notes ?? [],
    releases_url: header.releases_url ?? null,
    installations: (header.installed ?? []).map((item) => ({ ...item, released_at: item.released_at ?? null })),
    latest: header.latest ? { released_at: null, url: null, ...header.latest } : null,
    checked_at: header.checked_at ?? null,
    review: parseReview(header.verdict, parts[2] ?? ''),
  }
  return { ...product, status: findStatus(product) }
}

function parseHeader(text) {
  try {
    return parse(text, { schema: 'failsafe' })
  } catch (error) {
    // The most common mistake, and the parser's own message does not explain it.
    if (error.code === 'BLOCK_AS_IMPLICIT_KEY') throw new Error(`put the text with ': ' in quotes, header line ${error.linePos[0].line}`)
    throw error
  }
}

/** What is still to be done in a file with a correct format. The page shows such a file anyway. */
export function findUnfinished(product) {
  const isFilled = {
    description: product.description, releases_url: product.releases_url, check: product.check,
    installed: product.installations.length, latest: product.latest, checked_at: product.checked_at,
  }
  const missing = Object.keys(isFilled).filter((field) => !isFilled[field]).map((field) => `'${field}' is missing`)
  const issue = targetProblem(product)
  if (issue === 'branch') missing.push(`'latest.version' is outside the pinned branch ${product.branch}`)
  else if (issue === 'ahead') missing.push(`an installation is newer than ${product.latest.version}: verify the target or split the service by branch`)
  else if (product.latest && product.installations.length) {
    const current = product.installations.every((item) => isSameVersion(item.version, product.latest.version))
    if (current && product.review) missing.push("the versions are the same: remove 'verdict' and the review")
    if (!current && !product.review) missing.push('the versions differ: write the review')
  }
  return missing
}

export function targetProblem({ latest, branch, installations }) {
  if (!latest) return null
  if (!isInBranch(latest.version, branch)) return 'branch'
  if (installations.some(({ version }) => isNewerVersion(version, latest.version))) return 'ahead'
  return null
}

function findStatus(product) {
  if (findUnfinished(product).length) return 'unknown'
  return product.review ? 'outdated' : 'current'
}

function parseReview(verdict, body) {
  if (verdict === undefined) {
    expect(!body.trim(), "there is a review below the header, but no 'verdict' in it")
    return null
  }
  const headline = []
  const sections = { security: [], breaking: [], highlights: [], sources: [] }
  let points = null
  for (const line of body.split('\n').map((line) => line.trim()).filter(Boolean)) {
    const bullet = line.match(/^[-*]\s+(.*)$/)
    if (line.startsWith('#')) {
      const title = line.replace(/^#+/, '').trim()
      const key = title.toLowerCase()
      expect(Object.hasOwn(SECTIONS, key), `unknown section '${title}': use Security, Breaking, Highlights or Sources`)
      points = sections[SECTIONS[key]]
    } else if (!points) {
      headline.push(line)
    } else if (bullet) {
      points.push(bullet[1])
    } else {
      expect(points.length, `write sections as lists, one '- ' per point: '${line}'`)
      points.push(`${points.pop()} ${line}`) // a long point continues on the next line
    }
  }
  expect(headline.length, 'start the review with one sentence that helps to decide')
  expect(sections.sources.length, 'sources: add at least one link')
  for (const url of sections.sources) checkUrl(url, 'sources')
  return { verdict, headline: headline.join(' '), ...sections }
}

function checkHeader(header) {
  checkFields(header, 'header', { name: checkText }, {
    description: checkText,
    icon: checkUrl,
    releases_url: checkUrl,
    branch: checkVersion,
    notes: checkNotes,
    check: (value, where) => expect(typeof value === 'string', `${where}: write it as text`),
    installed: checkInstalled,
    latest: (value, where) => checkFields(value, where, { version: checkVersion }, { released_at: checkDate, url: checkUrl }),
    verdict: (value, where) => expect(VERDICTS.includes(value), `${where}: use one of ${VERDICTS.join(', ')}`),
    checked_at: checkDate,
  })
}

function checkNotes(items, where) {
  expect(Array.isArray(items), `${where}: write it as a list`)
  items.forEach((item, index) => checkText(item, `${where}.${index}`))
}

function checkInstalled(items, where) {
  expect(Array.isArray(items), `${where}: write it as a list`)
  items.forEach((item, index) => checkFields(item, `${where}.${index}`, { location: checkText, version: checkVersion }, { released_at: checkDate }))
  expect(new Set(items.map((item) => item.location)).size === items.length, `${where}: each location must appear once`)
}

/** A misspelled field is an error, not a silently lost value. */
function checkFields(value, where, required, optional) {
  expect(value && typeof value === 'object' && !Array.isArray(value), `${where}: write it as 'field: value' lines`)
  const checks = { ...required, ...optional }
  for (const field of Object.keys(required)) expect(Object.hasOwn(value, field), `${where}: '${field}' is missing`)
  for (const [field, content] of Object.entries(value)) {
    expect(Object.hasOwn(checks, field), `${where}: unknown field '${field}'`)
    checks[field](content, where === 'header' ? field : `${where}.${field}`)
  }
}

function checkText(value, where) {
  expect(typeof value === 'string' && value.trim(), `${where}: must be text and not empty`)
}

function checkVersion(value, where) {
  checkText(value, where)
  expect(!/^(?:null|~|unknown|n\/a)$/i.test(value.trim()), `${where}: omit unknown versions`)
}

function checkDate(value, where) {
  const date = new Date(value)
  expect(!Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value, `${where}: write the date as 2026-12-30`)
}

/** Only http(s), so that the page can link to it. */
function checkUrl(value, where) {
  expect(typeof value === 'string' && /^https?:\/\/\S+$/i.test(value) && URL.canParse(value), `${where}: '${value}' is not an http(s) link`)
}

function expect(condition, message) {
  if (!condition) throw new Error(message)
}
