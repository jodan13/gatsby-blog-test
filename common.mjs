import { fileURLToPath } from "node:url"
process.chdir(fileURLToPath(new URL(".", import.meta.url)))
import { build, context } from 'esbuild'
import { mkdir, writeFile, rename, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { resolve, sep } from 'node:path'

export const out = '.cache/output'
export async function write(name, data) {
  const path = resolve(out, name)
  if (!path.startsWith(resolve(out) + sep)) throw Error('Invalid output path')
  await mkdir(resolve(path, '..'), { recursive: true })
  await writeFile(path, data)
}
export async function render(entry) {
  const outfile = resolve('.cache/renderer.cjs')
  await build({entryPoints: [entry], bundle:true, platform:'node', packages:'external',
    loader:{'.js':'jsx'}, define:{'process.env.NODE_ENV':'"production"'}, outfile})
  return createRequire(import.meta.url)(outfile)
}
export async function run(generate) {
  if (!process.argv.includes('--serve-only')) {
    await rm(out, {recursive:true, force:true})
    await generate()
    await rm('public', {recursive:true, force:true})
    await rename(out, 'public')
  }
  if (process.argv.includes('--serve') || process.argv.includes('--serve-only')) {
    const server = await context({})
    const {port} = await server.serve({servedir:'public', host:'127.0.0.1', port:8000})
    console.log('Preview at http://127.0.0.1:' + port)
  }
}
