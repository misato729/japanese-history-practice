import { pathToFileURL } from 'node:url'

const base = 'https://japanese-history-practice.netlify.app'

export async function checkResponse(response, kind) {
  if (response.status !== 200) throw new Error(`HTTP ${response.status}`)
  const type = response.headers.get('content-type') || ''
  const body = await response.text()
  if (kind === 'html') {
    if (!type.includes('text/html') || !body.includes('id="__nuxt"') || !body.includes('日本史ラボ')) throw new Error('Invalid app HTML')
  } else if (kind === 'js' || kind === 'css') {
    const expected = kind === 'js' ? /(?:javascript|ecmascript)/ : /text\/css/
    if (!expected.test(type) || !body.trim()) throw new Error('Invalid asset')
  } else {
    if (!type.includes('application/json')) throw new Error('Invalid JSON content type')
    let data
    try { data = JSON.parse(body) } catch { throw new Error('Invalid JSON') }
    if (kind === 'health' && (data?.status !== 'ok' || data?.app !== '日本史ラボ API')) throw new Error('Invalid health response')
    if (kind === 'updates' && !Array.isArray(data?.data)) throw new Error('Invalid database response')
  }
  return body
}

export function assetPaths(html) {
  const paths = [...html.matchAll(/(?:src|href)=["'](\/_nuxt\/[^"'?#]+\.(?:js|css))(?:\?[^"']*)?["']/g)].map(match => match[1])
  const js = paths.find(path => path.endsWith('.js'))
  const css = paths.find(path => path.endsWith('.css'))
  if (!js || !css) throw new Error('Missing app assets')
  return [js, css]
}

export async function runSmoke({ fetcher = fetch, report = console.log, pause = ms => new Promise(resolve => setTimeout(resolve, ms)) } = {}) {
  let failures = 0
  async function check(label, path, kind) {
    // Fly may need time to wake. Each attempt bounds both headers and body reads.
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const response = await fetcher(new URL(path, base), {
          signal: AbortSignal.timeout(15_000), redirect: 'error',
          headers: { 'User-Agent': 'JapaneseHistoryLab-Smoke/1.0', 'Cache-Control': 'no-cache' },
        })
        const body = await checkResponse(response, kind)
        report(`PASS ${label} (attempt ${attempt})`)
        return body
      } catch {
        // Never print response bodies, headers or exception details.
        if (attempt < 3) await pause(3_000)
      }
    }
    failures++
    report(`FAIL ${label} (3 attempts)`)
    return null
  }
  const home = await check('home', '/', 'html')
  await check('login', '/login/', 'html')
  if (home !== null) {
    try {
      const [js, css] = assetPaths(home)
      await check('app JavaScript', js, 'js')
      await check('app CSS', css, 'css')
    } catch {
      failures++
      report('FAIL app asset references')
    }
  }
  await check('proxied API health', '/api/v1/health', 'health')
  // Unlike health, this public endpoint performs a database SELECT. No material API is fetched.
  await check('public database read', '/api/v1/updates', 'updates')
  report(`Smoke complete: ${failures} failed checks`)
  return failures === 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  process.exitCode = await runSmoke() ? 0 : 1
}
