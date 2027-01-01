import { parseArgs } from 'node:util'
import { listFiles, readService } from '../shared/inventory.js'
import { check, formatCheck } from './check.js'
import { releases, formatReleases } from './releases.js'

const [command, ...args] = process.argv.slice(2)
const usage = `Run from the repository root. Both commands are read-only.
  node frontend/cli check [--json]
  node frontend/cli releases [id ...] [--json]
  node frontend/cli releases id --installed VERSION [--installed VERSION ...] [--json]

check validates services/*.md offline. Neither command runs saved commands.
releases looks up stable releases for the selected IDs or all services.
branch limits latest. latestByBranch lists the highest final version per major.minor
in the fetched pages. Verify named channels such as Stable and LTS with the publisher.
Use --installed to compare observed versions without editing the file.
--json writes one object. A nonempty problems list sets exit code 1.
Check unfinished (check) and reports[].manual (releases) even on success.
If missingInstalled lists any versions, verify the release range manually.`

async function main() {
  const options = { json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } }
  if (command === 'releases') options.installed = { type: 'string', multiple: true }
  const { values, positionals } = parseArgs({ args, options, allowPositionals: command === 'releases' })
  if (values.help || command === '--help' || command === '-h') return console.log(usage)
  if (command !== 'check' && command !== 'releases') throw new Error('Expected check or releases')

  const names = await listFiles()
  const result = command === 'check'
    ? await check(names, readService)
    : await releases(names, readService, positionals, values.installed)
  if (values.json) console.log(JSON.stringify(result))
  else {
    for (const { file, message } of result.problems) console.error(`${file}: ${message}`)
    console.log(command === 'check' ? formatCheck(result) : formatReleases(result))
  }
  // An unfinished check is not an error. Sometimes a version cannot be found today.
  if (result.problems.length) process.exitCode = 1
}

try {
  await main()
} catch (error) {
  if (args.includes('--json')) console.log(JSON.stringify({ problems: [{ message: error.message }] }))
  else console.error(`${error.message}\n${usage}`)
  process.exitCode = 1
}
