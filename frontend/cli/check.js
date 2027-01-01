import { findUnfinished, readServices } from '../shared/services.js'

export async function check(names, read) {
  const { products, problems } = await readServices(names, read)
  const finished = []
  const unfinished = []
  for (const product of products) {
    const missing = findUnfinished(product)
    if (missing.length) unfinished.push({ id: product.id, missing })
    else finished.push(product.id)
  }
  return { finished, unfinished, problems }
}

export function formatCheck({ finished, unfinished, problems }) {
  const lines = unfinished.map(({ id, missing }) => `${id}.md: not finished: ${missing.join('; ')}`)
  lines.push(`${finished.length} finished, ${unfinished.length} not finished, ${problems.length} with problems`)
  return lines.join('\n')
}
