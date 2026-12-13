import test from 'node:test'
import assert from 'node:assert/strict'
import { PAINEL_ROUTES, isPainelPath } from './painel-routes.ts'

test('cotacao route is protected as a panel page', () => {
  assert.equal(PAINEL_ROUTES.includes('/cotacao'), true)
  assert.equal(isPainelPath('/cotacao'), true)
})
