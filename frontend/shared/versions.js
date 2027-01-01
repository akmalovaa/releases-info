export const STABLE_TAG = /^v?\d+(\.\d+)+(\+[\w.-]+)?$/

/** Leave project-specific tags to the agent. Only flag a downgrade for comparable releases. */
export function isNewerVersion(version, target) {
  if (!STABLE_TAG.test(normalize(target))) return false
  if (!STABLE_TAG.test(normalize(version)) && !parts(version).prerelease) return false
  return compareVersions(version, target) > 0
}

/** 'v1.35.12+build.0' and '1.35.12+build' identify the same release. */
function normalize(version) {
  return version.trim().replace(/^v(?=\d)/i, '').replace(/(\+.+)\.0$/, '$1')
}

export function isSameVersion(left, right) {
  return normalize(left) === normalize(right)
}

/** A pin of 1.1 matches 1.1.2 and 1.1+build, but excludes 1.10. */
export function isInBranch(version, branch) {
  if (!branch) return true
  const tag = normalize(version)
  const pin = normalize(branch)
  return tag === pin || tag.startsWith(`${pin}.`) || tag.startsWith(`${pin}+`)
}

function parts(version) {
  const [text, build = ''] = normalize(version).split('+', 2)
  // Image variants such as '-alpine' keep the rank of the stable release.
  const match = text.match(/^(\d+(?:\.\d+)*)-((?:alpha|beta|rc)[.-]?\d*)$/i)
  const base = match?.[1] ?? text
  const numbers = (base.match(/(?<![a-z\d])\d+/gi) ?? []).map(Number)
  return { numbers, prerelease: match?.[2], build }
}

/** Order installations and releases numerically, e.g. rc2 before rc10 before stable. */
export function compareVersions(left, right) {
  const a = parts(left)
  const b = parts(right)
  for (let index = 0; index < Math.max(a.numbers.length, b.numbers.length); index += 1) {
    const difference = (a.numbers[index] ?? 0) - (b.numbers[index] ?? 0)
    if (difference) return difference
  }
  // Some projects publish numbered builds of the same upstream release, e.g. +k3s2 and +k3s10.
  if (!a.prerelease && !b.prerelease) return a.build.localeCompare(b.build, 'en', { numeric: true })
  if (!a.prerelease) return 1
  if (!b.prerelease) return -1
  return a.prerelease.localeCompare(b.prerelease, 'en', { numeric: true })
}
