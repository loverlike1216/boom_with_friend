import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { mailBudget } from '../apps/server/budget.ts'

test('北京时间切日、切月，多个连接共用限额，重启后不清零', () => {
  mkdirSync('.cache', { recursive: true })
  const file = '.cache/mail-' + randomUUID() + '.sqlite'
  const first = new DatabaseSync(file)
  const second = new DatabaseSync(file)
  const t = Date.parse('2026-12-30T15:59:59.000Z')
  const a = mailBudget(first, '2', '3')
  const b = mailBudget(second, '2', '3')
  assert.ok(a(t))
  assert.ok(b(t))
  assert.equal(a(t), false)
  first.close()
  second.close()
  const third = new DatabaseSync(file)
  const c = mailBudget(third, '2', '3')
  assert.equal(c(t), false)
  assert.ok(c(t + 1000))
  assert.equal(c(t + 2000), false)
  assert.ok(c(t + 86401000))
  assert.equal(mailBudget(third, '0', '100')(t), false)
  assert.equal(mailBudget(third, '5', '0')(t), false)
  assert.throws(() => mailBudget(third, '-5', '100'))
  assert.throws(() => mailBudget(third, '10', 'NaN'))
  assert.equal(mailBudget(third)(t), true)
  third.close()
})
