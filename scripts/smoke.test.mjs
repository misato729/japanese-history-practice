import test from 'node:test'
import assert from 'node:assert/strict'
import { assetPaths, checkResponse, runSmoke } from './smoke.mjs'

const html = '<html><title>日本史ラボ</title><div id="__nuxt"></div><script src="/_nuxt/app.js"></script><link href="/_nuxt/app.css"></html>'
const reply = (body, type, status = 200) => new Response(body, { status, headers: { 'content-type': type } })
const fetcher = async url => {
  if (url.pathname.endsWith('.js')) return reply('export {}', 'text/javascript')
  if (url.pathname.endsWith('.css')) return reply('body{}', 'text/css')
  if (url.pathname.endsWith('/health')) return reply('{"status":"ok","app":"日本史ラボ API"}', 'application/json')
  if (url.pathname.endsWith('/updates')) return reply('{"data":[]}', 'application/json')
  return reply(html, 'text/html')
}
const options = { fetcher, report: () => {}, pause: async () => {} }

test('all public checks pass, including an empty updates table', async () => {
  const paths = []
  assert.equal(await runSmoke({ ...options, fetcher: (url, init) => {
    assert.equal(url.origin, 'https://japanese-history.misato-lab.com')
    assert.equal(init.redirect, 'error')
    paths.push(url.pathname)
    return fetcher(url)
  } }), true)
  assert.deepEqual(paths, ['/', '/login/', '/_nuxt/app.js', '/_nuxt/app.css', '/api/v1/health', '/api/v1/updates'])
})
test('HTML fallback cannot pass as JSON or a static asset', async () => {
  for (const kind of ['health', 'updates', 'js', 'css']) await assert.rejects(checkResponse(reply(html, 'text/html'), kind))
})
test('rejects error statuses, wrong app, malformed JSON and missing assets', async () => {
  await assert.rejects(checkResponse(reply(html, 'text/html', 503), 'html'))
  await assert.rejects(checkResponse(reply('{"status":"ok","app":"other"}', 'application/json'), 'health'))
  await assert.rejects(checkResponse(reply('{}', 'application/json'), 'updates'))
  await assert.rejects(checkResponse(reply('{', 'application/json'), 'health'))
  assert.throws(() => assetPaths('<html></html>'))
})
test('transient wakeup failure retries and recovers', async () => {
  let calls = 0
  assert.equal(await runSmoke({ ...options, fetcher: url => ++calls === 1 ? Promise.reject(new Error('offline')) : fetcher(url) }), true)
  assert.equal(calls, 7)
})
test('persistent database failure fails the smoke and does not log the response', async () => {
  const logs = []
  let failures = 0
  const ok = await runSmoke({ ...options, report: line => logs.push(line), fetcher: url => {
    if (url.pathname.endsWith('/updates')) { failures++; return reply('PRIVATE_BODY', 'text/plain', 500) }
    return fetcher(url)
  } })
  assert.equal(ok, false)
  assert.equal(failures, 3)
  assert.ok(logs.includes('FAIL public database read (3 attempts)'))
  assert.ok(!logs.join('\n').includes('PRIVATE_BODY'))
})
