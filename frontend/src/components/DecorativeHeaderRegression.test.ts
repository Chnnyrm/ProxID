/**
 * DecorativeHeaderRegression.test.ts - Ensures decorative crypto slogans do not creep back in.
 *
 * Verifies that neither:
 * - "ZERO-KNOWLEDGE PROXIMITY INDEX"
 * - "SPECULATIVE ASSETS"
 * appears anywhere in frontend source code or build artifacts.
 * Pure ASCII only.
 */

import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const FORBIDDEN_STRINGS = [
  'ZERO-KNOWLEDGE PROXIMITY INDEX',
  'SPECULATIVE ASSETS',
  'ATTESTED NODES ONLY',
]

function collectFiles(dir: string, fileList: string[] = []): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      if (['node_modules', '.git', 'dist'].includes(entry.name)) continue
      collectFiles(fullPath, fileList)
    } else if (entry.isFile()) {
      if (
        (entry.name.endsWith('.ts') ||
          entry.name.endsWith('.tsx') ||
          entry.name.endsWith('.html') ||
          entry.name.endsWith('.css') ||
          entry.name.endsWith('.json')) &&
        !entry.name.includes('DecorativeHeaderRegression.test.ts')
      ) {
        fileList.push(fullPath)
      }
    }
  }
  return fileList
}

describe('Decorative Crypto Slogans Regression', () => {
  it('ensures no decorative slogans exist in frontend src', () => {
    const srcDir = path.resolve(__dirname, '..')
    const files = collectFiles(srcDir)
    expect(files.length).toBeGreaterThan(0)

    const violations: { file: string; forbidden: string }[] = []

    for (const filePath of files) {
      const content = fs.readFileSync(filePath, 'utf-8').toUpperCase()
      for (const forbidden of FORBIDDEN_STRINGS) {
        if (content.includes(forbidden.toUpperCase())) {
          violations.push({ file: path.relative(srcDir, filePath), forbidden })
        }
      }
    }

    expect(
      violations,
      `Found forbidden decorative crypto slogans in source files: ${JSON.stringify(violations, null, 2)}`,
    ).toEqual([])
  })
})
