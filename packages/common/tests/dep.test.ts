import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'
import { detectVueVersion, isVueVersionBelow } from '../src/index.ts'

describe('detectVueVersion', () => {
  let root: string

  beforeAll(async () => {
    root = await mkdtemp(path.join(tmpdir(), 'vue-macros-'))
    const vue = path.join(root, 'app/node_modules/vue')
    await mkdir(vue, { recursive: true })
    await writeFile(path.join(vue, 'package.json'), '{"version":"3.10.2"}')
    await writeFile(path.join(root, 'app/main.ts'), '')
  })
  afterAll(() => rm(root, { recursive: true, force: true }))

  test('returns the installed version', () => {
    expect(detectVueVersion(path.join(root, 'app'))).toBe('3.10.2')
    expect(detectVueVersion(path.join(root, 'app/main.ts'))).toBe('3.10.2')
  })

  test('falls back to the default version', () => {
    expect(detectVueVersion(root)).toBe('3.5')
    expect(detectVueVersion(root, '3.3')).toBe('3.3')
  })
})

test('isVueVersionBelow', () => {
  expect(isVueVersionBelow('3.3.13', '3.4')).toBe(true)
  expect(isVueVersionBelow('3.4.0-beta.1', '3.4')).toBe(false)
  expect(isVueVersionBelow('3.10.0', '3.4')).toBe(false)
  expect(isVueVersionBelow('4.0.0', '3.4')).toBe(false)
  expect(isVueVersionBelow('2.7.16', '3.3')).toBe(true)
  expect(isVueVersionBelow(3, '3.2')).toBe(true)
  expect(isVueVersionBelow(3.5, '3.4')).toBe(false)
})
