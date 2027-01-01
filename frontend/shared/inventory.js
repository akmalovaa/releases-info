// Node only. The CLI and Vite use the same local files, regardless of the working directory.
import { constants, readdir, readFile } from 'node:fs/promises'
import { isServiceFilename, serviceFiles } from './services.js'

const folder = new URL('../../services/', import.meta.url)

export async function listFiles() {
  const entries = await readdir(folder, { withFileTypes: true })
  return serviceFiles(entries.filter((entry) => entry.isFile()).map((entry) => entry.name))
}

export async function readService(name) {
  if (!isServiceFilename(name)) throw new Error('Invalid service filename')
  return readFile(new URL(name, folder), { encoding: 'utf8', flag: constants.O_RDONLY | constants.O_NOFOLLOW })
}
