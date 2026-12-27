import assert from 'node:assert/strict'
import test from 'node:test'
import { hasValidFileSignature } from '../src/fileValidation.js'

test('accepts UTF-8 text without NUL bytes', () => {
  assert.equal(hasValidFileSignature('text/plain', Buffer.from('Support message: café', 'utf8')), true)
})

test('rejects NUL bytes and malformed UTF-8 in text files', () => {
  assert.equal(hasValidFileSignature('text/plain', Buffer.from([0x61, 0x00, 0x62])), false)
  assert.equal(hasValidFileSignature('text/plain', Buffer.from([0xc3, 0x28])), false)
})
