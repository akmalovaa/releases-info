import { readServices } from '../../shared/services.js'

/** The web server gives the list of files and the files themselves. Null means there is no connection. */
export async function loadServices() {
  try {
    const files = await (await load('')).json()
    return await readServices(files.map((file) => file.name), async (name) => (await load(name)).text())
  } catch {
    return null
  }
}

async function load(name) {
  // no-cache: ask the server every time whether the file has changed.
  const response = await fetch(`/services/${name}`, { cache: 'no-cache', headers: { Accept: 'application/json' } })
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response
}
