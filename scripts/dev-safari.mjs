import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

import { devSafari } from '@soitis/soext'

import { getEdition } from './lib.mjs'
import { prepareSafari } from './safari.mjs'

function main() {
  const { values, positionals } = parseArgs({
    options: {
      edition: { type: 'string' },
      local: { type: 'boolean', default: false },
      device: { type: 'string' },
      help: { type: 'boolean', default: false },
    },
    allowPositionals: true,
  })
  if (values.help) {
    console.log(`Usage:
  npm run dev:safari
  npm run dev:safari:ios
  npm run dev:safari:ios -- --device="iPhone 17 Pro"

Options: --edition=v4|v5 (default v4), --local (v5 localhost access), --device=<name or UDID> (iOS)`)
    return
  }
  if (process.platform != 'darwin')
    throw new Error('Safari development builds require macOS and Xcode.')
  const platform = positionals[0] || 'macos'
  if (positionals.length > 1 || !['macos', 'ios'].includes(platform))
    throw new Error('Choose macos or ios.')
  if (values.device && platform != 'ios') throw new Error('--device is only supported for iOS.')
  const edition = getEdition()
  const root = fileURLToPath(new URL('..', import.meta.url))
  process.chdir(root)
  prepareSafari({ edition, local: values.local })
  devSafari(
    { root },
    { platform: /** @type {'macos' | 'ios'} */ (platform), device: values.device },
  )
}

try {
  main()
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
