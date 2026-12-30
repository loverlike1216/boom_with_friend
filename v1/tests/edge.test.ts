import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'

test('公网只信任显式配置的单层代理，缺少配置时拒绝降级', () => {
  const run = (trust: string, url: string, body: string) =>
    spawnSync(
      process.execPath,
      [
        '--import',
        'tsx',
        '--input-type=module',
        '-e',
        "import {clientAddress as ip} from './apps/server/public.ts';" + body,
      ],
      {
        encoding: 'utf8',
        env: {
          ...process.env,
          TRUST_PROXY: trust,
          PUBLIC_ORIGIN: url,
          REQUIRE_PUBLIC: '0',
          SMTP_USER_FILE: '',
          SMTP_PASS_FILE: '',
        },
      },
    )
  const origin = 'https://game.example.org'
  assert.equal(run('0', origin, "console.log(ip('127.0.0.1','192.0.2.1'))").stdout.trim(), '127.0.0.1')
  const checked = run(
    '1',
    origin,
    `
    if(ip('127.0.0.1','192.0.2.1')!=='192.0.2.1' || ip('127.0.0.1','::1')!=='::1'
      || ip('127.0.0.1','192.0.2.1, 10.0.0.1') || ip('127.0.0.1')) process.exit(1)`,
  )
  assert.equal(checked.status, 0)
  for (const bad of [
    '',
    'http://game.example.org',
    'https://game.example.org/x',
    'https://admin@game.example.org',
  ])
    assert.notEqual(run('1', bad, '').status, 0)
})
