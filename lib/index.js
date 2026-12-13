/**
 * Host half of dsh-550c-fullUI — the merged 550C console.
 *
 * This package is the merge of the former `dsh-550c-boot` and `dsh-550c-skin`
 * bundles into one plugin for the current DSH client (0.3.x). The visual work is
 * browser-side (lib/client.js); this half owns the four things a page cannot hold
 * on its own:
 *
 *   FIRST FRAME   DSH's shell shades the document before any client plugin is
 *                 materialised. `webserver/index-inject` is the one surface that
 *                 exists earlier than the shell, so a style row plus one
 *                 synchronous head script paint the 550C背景 while the document
 *                 is still parsing, and the splash retires it in the same task
 *                 that puts its first frame on screen.
 *   DURABLE STATE Desktop serves the GUI from a fresh loopback port each launch,
 *                 and an origin includes the port, so localStorage starts empty
 *                 every time. The JSON file this half owns is the only record
 *                 that survives: it holds both the skin preferences and the
 *                 boot/login preferences (the latter were localStorage-only and
 *                 silently reset on every Desktop restart).
 *   ASSETS        `preview/` is served under `/ueg/` for the UEG access-terminal
 *                 intro (an iframe, so its own document, canvas and audio keep
 *                 working inside DSH's restrictive page CSP).
 *   METRICS       The right-panel dashboard samples real CPU/memory numbers from
 *                 the Host process: the page cannot read them itself.
 *
 * Every route is registered through an optional `webServer` injection, so a
 * profile whose HTTP carrier is absent still gets the splash and the skin; only
 * durability and the dashboard degrade.
 *
 * @module dsh-550c-fullUI
 */

import { spawn } from 'node:child_process'
import {
  chmodSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, statSync, writeFileSync,
} from 'node:fs'
import { cpus, freemem, homedir, totalmem, uptime as osUptime } from 'node:os'
import { basename, dirname, extname, join, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

export const name = 'dsh-550c-fullUI'

/* ══════════════════════════════════════════════════════════════════════════
   Identity, paths and the page-side globals this half publishes.
   ══════════════════════════════════════════════════════════════════════════ */

/** The running version, read from the package this file belongs to. */
const VERSION = packageVersion()

/**
 * Globals the client half reads while the document is still parsing.
 *
 *   VERSION_GLOBAL      the settings footer ("550C 1.0.0 · 本地合并版")
 *   SKIN_VERSION_GLOBAL the boot half's "is the skin installed?" probe; in the
 *                       merged package it is always the same version, which is
 *                       what retires the old cross-package install promotion
 *   BOOT_STATE_GLOBAL   the durable copy of the boot/login preferences, so the
 *                       client can seed localStorage before the boot half reads
 *                       it (localStorage is empty on every Desktop launch)
 */
const VERSION_GLOBAL = '__dsh550cVersion'
const SKIN_VERSION_GLOBAL = '__dsh550cSkinVersion'
const BOOT_STATE_GLOBAL = '__dsh550cBootState'

/** State file in `$DSH_HOME` (or `~/.dsh`). */
const STATE_FILENAME = '550c-state.json'
/** The skin-only file this package replaces; read once so a user keeps their skin. */
const LEGACY_SKIN_STATE_FILENAME = '550c-skin-state.json'
const STATE_BODY_LIMIT = 2 * 1024 * 1024

/** Skin preferences: the client half speaks this shape directly. */
const STATE_ROUTE = '/dsh-550c-fullUI/state'
/** Boot/login preferences: a `{ boot: { [localStorage key]: string } }` record. */
const BOOT_STATE_ROUTE = '/dsh-550c-fullUI/boot-state'
/** Right-panel dashboard sample. */
const METRICS_ROUTE = '/dsh-550c-fullUI/metrics'

/** The first-frame cover's own background, painted under the splash. */
const FIRST_FRAME_BG = '#050403'
/** Absolute ceiling (ms): past this the cover yields whatever is on the page. */
const FIRST_FRAME_MAX_MS = 12000
/**
 * Fallback (ms) for a page where the client bundle never arrives.
 *
 * The current shell draws no boot card, so there is nothing to watch; the splash
 * itself retires the cover synchronously when its first frame is on screen. This
 * timer only matters when the bundle fails, and it must be short enough that a
 * black window never becomes a complaint.
 */
const FIRST_FRAME_FALLBACK_MS = 2500
/** `?dsh-no-boot=1` skips the cover entirely. */
const BYPASS_PARAM = 'dsh-no-boot'
/** The splash's own :host z-index minus one. */
const FIRST_FRAME_Z = 2147482000

/** UEG intro assets, served from this package. */
const UEG_PREFIX = '/ueg'
const PACKAGE_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const UEG_PAGE_ROOT = resolve(PACKAGE_ROOT, 'preview')
const UEG_VOICE_ROOT = resolve(UEG_PAGE_ROOT, 'voice')
const UEG_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
}

/**
 * Read this package's version from the manifest that is actually installed.
 * @returns the version string, or null when the manifest is unreadable.
 */
function packageVersion() {
  try {
    return JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version ?? null
  } catch (error) {
    return null
  }
}

/* ══════════════════════════════════════════════════════════════════════════
   Preferences
   ══════════════════════════════════════════════════════════════════════════ */

/** Skin scheme ids, in the order the settings row shows them. */
const SCHEMES = ['off', 'white', 'amber', 'green', 'cyan', 'paper']
const ACTIVE_SCHEMES = SCHEMES.filter((id) => id !== 'off')
const ATMOSPHERES = ['full', 'scan', 'vignette', 'off']
const PANELS = ['full', 'sidebar', 'grid', 'off']
const TOGGLES = ['on', 'off']
const BODY_FONTS = ['sans', 'mono']
const BUILTINS = ['light', 'dark', 'system']
const LIGHTNESS_MAX = 60
const LIGHTNESS_STEP = 5

/** @param value - candidate lightness. @returns the clamped step, or null. */
function clampLightness(value) {
  const numeric = typeof value === 'string' ? Number.parseInt(value, 10) : value
  if (typeof numeric !== 'number' || !Number.isFinite(numeric)) return null
  const stepped = Math.round(numeric / LIGHTNESS_STEP) * LIGHTNESS_STEP
  return String(Math.max(0, Math.min(LIGHTNESS_MAX, stepped)))
}

/**
 * Pick a known enum value.
 * @param value - untrusted input.
 * @param allowed - accepted ids.
 * @param fallback - used when the input is not one of them.
 * @returns the stored value or the fallback.
 */
function pick(value, allowed, fallback) {
  return typeof value === 'string' && allowed.indexOf(value) >= 0 ? value : fallback
}

/** A fully default skin record. */
function defaultSkinState() {
  return {
    version: 1,
    scheme: 'off',
    atmosphere: 'full',
    panel: 'full',
    mark: 'on',
    mono: 'on',
    bodyFont: 'sans',
    lightness: '0',
    eye: 'off',
    dash: 'on',
    dashGlobe: 'on',
    dashLink: 'on',
    dashSystem: 'on',
    builtin: 'dark',
  }
}

/**
 * Normalize arbitrary input into a valid skin record.
 *
 * Applied on read *and* write, so a corrupt file or a hand-crafted payload can
 * never poison the plugin: unknown fields fall back and every enum is checked
 * against the same lists the client uses.
 *
 * @param input - JSON from disk or the wire.
 * @returns a complete, valid record.
 */
function sanitizeSkinState(input) {
  const state = defaultSkinState()
  if (typeof input !== 'object' || input === null) return state
  // An older/dev file may name a scheme that no longer ships; keep the user on
  // something valid instead of resetting the whole document.
  const fallbackScheme =
    typeof input.scheme === 'string' && input.scheme !== '' && input.scheme !== 'off' && !SCHEMES.includes(input.scheme)
      ? pick(input.classicScheme, ACTIVE_SCHEMES, state.scheme)
      : state.scheme
  state.scheme = pick(input.scheme, SCHEMES, fallbackScheme)
  state.atmosphere = pick(input.atmosphere, ATMOSPHERES, state.atmosphere)
  state.panel = pick(input.panel, PANELS, state.panel)
  // `hud` is the field's pre-merge name; accepted so an existing file keeps the
  // setting, written back under the client's own name.
  state.mark = pick(input.mark ?? input.hud, TOGGLES, state.mark)
  state.mono = pick(input.mono, TOGGLES, state.mono)
  // New documents carry `bodyFont`; legacy ones only `mono`. Migrate once.
  state.bodyFont = input.bodyFont === undefined
    ? pick(input.mono, TOGGLES, null) === 'on' ? 'mono' : 'sans'
    : pick(input.bodyFont, BODY_FONTS, state.bodyFont)
  state.lightness = clampLightness(input.lightness) ?? state.lightness
  state.eye = pick(input.eye, TOGGLES, state.eye)
  state.dash = pick(input.dash, TOGGLES, state.dash)
  state.dashGlobe = pick(input.dashGlobe, TOGGLES, state.dashGlobe)
  state.dashLink = pick(input.dashLink, TOGGLES, state.dashLink)
  state.dashSystem = pick(input.dashSystem, TOGGLES, state.dashSystem)
  state.builtin = pick(input.builtin, BUILTINS, state.builtin)
  return state
}

/** localStorage key prefix the boot half owns. */
const BOOT_KEY_PREFIX = 'dsh-550c-boot:'
/** Extra keys the UEG page and the old boot code write. */
const BOOT_EXTRA_KEYS = ['dsh-ueg-off']
/** Per-value cap: the login photo (256 px JPEG data URL) is the largest one. */
const BOOT_VALUE_LIMIT = 400 * 1024
/** Whole-record cap; the file also holds the skin keys. */
const BOOT_TOTAL_LIMIT = 1024 * 1024

/**
 * Normalize a boot preference record: string values only, known key families
 * only, bounded sizes. Anything else is dropped rather than rejected, because a
 * single stale key must not cost the user every other setting.
 *
 * @param input - untrusted record.
 * @returns a plain `{ key: string }` map.
 */
function sanitizeBootState(input) {
  const state = {}
  if (typeof input !== 'object' || input === null) return state
  let total = 0
  for (const [key, value] of Object.entries(input)) {
    if (typeof key !== 'string' || typeof value !== 'string') continue
    if (!key.startsWith(BOOT_KEY_PREFIX) && BOOT_EXTRA_KEYS.indexOf(key) < 0) continue
    if (value.length > BOOT_VALUE_LIMIT) continue
    total += key.length + value.length
    if (total > BOOT_TOTAL_LIMIT) break
    state[key] = value
  }
  return state
}

/** DSH home: `$DSH_HOME` when set, else `~/.dsh`. */
function dshHome() {
  const configured = typeof process.env.DSH_HOME === 'string' ? process.env.DSH_HOME.trim() : ''
  return configured !== '' ? configured : join(homedir(), '.dsh')
}

/** @returns the merged state file's absolute path. */
function stateFilePath() {
  return join(dshHome(), STATE_FILENAME)
}

/**
 * The whole stored document, or null when there is none yet.
 *
 * A byte-order mark is stripped first: `readFileSync(..., 'utf8')` keeps a
 * leading U+FEFF and `JSON.parse` rejects it, so a file saved by anything that
 * emits a BOM (PowerShell's `Set-Content -Encoding utf8`, Notepad) would parse as
 * nothing and every preference would silently reset.
 *
 * @returns `{ skin, boot }` or null.
 */
function readDocument() {
  const path = stateFilePath()
  try {
    const text = readFileSync(path, 'utf8').replace(/^\uFEFF/, '')
    const parsed = JSON.parse(text)
    return {
      skin: sanitizeSkinState(parsed?.skin),
      boot: sanitizeBootState(parsed?.boot),
    }
  } catch (error) {
    // No merge file yet: adopt the legacy skin-only file once so a user who had
    // a scheme selected before the merge keeps it.
    try {
      const legacy = JSON.parse(readFileSync(join(dshHome(), LEGACY_SKIN_STATE_FILENAME), 'utf8').replace(/^\uFEFF/, ''))
      return { skin: sanitizeSkinState(legacy), boot: {} }
    } catch (error2) {
      return null
    }
  }
}

/**
 * Write the document atomically and verify the read-back.
 *
 * Atomic because a half-written preferences file reads as "the plugin forgot my
 * scheme"; verified because a silent short write on a full disk is not worth
 * discovering later.
 *
 * @param document - `{ skin, boot }` to persist.
 */
function writeDocument(document) {
  const path = stateFilePath()
  const parent = dirname(path)
  mkdirSync(parent, { recursive: true })
  let mode = 384
  try {
    mode = statSync(path).mode & 511
  } catch (error) {
    /* no previous file: keep 0600 */
  }
  const content = JSON.stringify({
    version: 2,
    skin: sanitizeSkinState(document?.skin),
    boot: sanitizeBootState(document?.boot),
  }, null, 2) + '\n'
  const tempDir = mkdtempSync(join(parent, basename(path) + '.tmp-'))
  const temporary = join(tempDir, basename(path))
  try {
    writeFileSync(temporary, content, { encoding: 'utf8', flag: 'wx' })
    chmodSync(temporary, mode)
    renameSync(temporary, path)
  } finally {
    rmSync(tempDir, { recursive: true, force: true })
  }
  if (readFileSync(path, 'utf8') !== content) throw new Error('dsh-550c-fullUI state: write verification failed: ' + path)
}

/** Read the current document, creating a default one when absent. */
function currentDocument() {
  return readDocument() ?? { skin: defaultSkinState(), boot: {} }
}

/* ══════════════════════════════════════════════════════════════════════════
   Small HTTP helpers
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Send a JSON response.
 * @param res - the response to fill.
 * @param status - HTTP status.
 * @param payload - JSON-serializable body.
 */
function sendJson(res, status, payload) {
  const body = JSON.stringify(payload)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'content-length': Buffer.byteLength(body),
  })
  res.end(body)
}

/**
 * Read a request body up to `STATE_BODY_LIMIT`.
 * @param req - the incoming request.
 * @returns the body text.
 */
async function readBody(req) {
  const chunks = []
  let total = 0
  for await (const chunk of req) {
    total += chunk.length
    if (total > STATE_BODY_LIMIT) throw new Error('body-too-large')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString('utf8')
}

/** GET `/dsh-550c-fullUI/state` answers the skin record (null on first run). */
function handleSkinGet(_req, res) {
  try {
    const document = readDocument()
    sendJson(res, 200, { ok: true, state: document === null ? null : document.skin })
  } catch (error) {
    sendJson(res, 500, { ok: false, error: error instanceof Error ? error.message : String(error) })
  }
}

/** PUT `/dsh-550c-fullUI/state` validates the skin record and writes it. */
async function handleSkinPut(req, res) {
  let raw
  try {
    raw = await readBody(req)
  } catch (error) {
    sendJson(res, 400, { ok: false, error: error instanceof Error ? error.message : String(error) })
    return
  }
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch (error) {
    sendJson(res, 400, { ok: false, error: 'invalid-json' })
    return
  }
  try {
    const document = currentDocument()
    document.skin = sanitizeSkinState(parsed)
    writeDocument(document)
    sendJson(res, 200, { ok: true })
  } catch (error) {
    sendJson(res, 500, { ok: false, error: error instanceof Error ? error.message : String(error) })
  }
}

/** GET `/dsh-550c-fullUI/boot-state` answers the boot/login record. */
function handleBootGet(_req, res) {
  try {
    const document = readDocument()
    sendJson(res, 200, { ok: true, boot: document === null ? {} : document.boot })
  } catch (error) {
    sendJson(res, 500, { ok: false, error: error instanceof Error ? error.message : String(error) })
  }
}

/**
 * PUT `/dsh-550c-fullUI/boot-state` replaces the boot/login record.
 *
 * The body is `{ boot: { key: value } }`; the client sends the complete record,
 * because every key it owns is small and a full replace cannot drift.
 */
async function handleBootPut(req, res) {
  let raw
  try {
    raw = await readBody(req)
  } catch (error) {
    sendJson(res, 400, { ok: false, error: error instanceof Error ? error.message : String(error) })
    return
  }
  let parsed
  try {
    parsed = JSON.parse(raw)
  } catch (error) {
    sendJson(res, 400, { ok: false, error: 'invalid-json' })
    return
  }
  try {
    const document = currentDocument()
    document.boot = sanitizeBootState(parsed?.boot ?? parsed)
    writeDocument(document)
    sendJson(res, 200, { ok: true, keys: Object.keys(document.boot).length })
  } catch (error) {
    sendJson(res, 500, { ok: false, error: error instanceof Error ? error.message : String(error) })
  }
}

/* ══════════════════════════════════════════════════════════════════════════
   UEG intro assets
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Serve `preview/` (and `preview/voice/`) under `/ueg/`.
 *
 * Path traversal is refused by resolving first and requiring the result to stay
 * inside the chosen root.
 */
function uegHandler(req, res) {
  const url = new URL(req.url ?? '/', 'http://127.0.0.1')
  const clean = decodeURIComponent(url.pathname.slice(UEG_PREFIX.length)).replace(/^\/+/, '')
  const inVoice = clean === 'voice' || clean.startsWith('voice/')
  const base = inVoice ? UEG_VOICE_ROOT : UEG_PAGE_ROOT
  const relative = inVoice
    ? clean.slice('voice'.length).replace(/^\/+/, '')
    : clean === '' ? 'ueg.html' : clean
  const file = resolve(base, relative)
  if (!file.startsWith(resolve(base) + sep)) {
    res.writeHead(403, { 'content-type': 'text/plain; charset=utf-8' })
    res.end('forbidden')
    return
  }
  try {
    const body = readFileSync(file)
    res.writeHead(200, {
      'content-type': UEG_TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream',
      'cache-control': 'no-store',
    })
    res.end(body)
  } catch (error) {
    res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' })
    res.end('not found')
  }
}

/* ══════════════════════════════════════════════════════════════════════════
   First frame
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * The cover: the splash's own background, above anything the page paints and
 * below the splash that replaces it. Pointer events stay off.
 *
 * The two DSH tokens it also sets are what the Desktop preload measures into
 * `setTitleBarOverlay`, so the OS caption strip goes dark-and-amber for the same
 * window instead of leaving a grey Windows bar above a terminal.
 */
const FIRST_FRAME_CSS =
  'html.dsh550c-first::before{content:"";position:fixed;inset:0;background:' +
  FIRST_FRAME_BG +
  ';z-index:' +
  String(FIRST_FRAME_Z) +
  ';pointer-events:none}\n' +
  'html.dsh550c-first{background:' +
  FIRST_FRAME_BG +
  ';--dsw-specific-sidebar-fill:#141008;--dsw-alias-label-primary:#e8a020}'

/**
 * The class marker, the handshake and the fallbacks.
 *
 * Deliberately tiny and synchronous: it runs while `<head>` is being parsed, so
 * the cover is painted before the first frame. Nothing here is on the critical
 * path — the splash retires the cover itself, synchronously, the moment its
 * shadow root is on screen.
 */
const FIRST_FRAME_SCRIPT =
  '(function(){' +
  'var bypass=false;' +
  'try{var q=new URLSearchParams(window.location.search);' +
  'if(q.has(' + JSON.stringify(BYPASS_PARAM) + ')){' +
  'var v=String(q.get(' + JSON.stringify(BYPASS_PARAM) + ')||"true").trim().toLowerCase();' +
  'bypass=v!=="0"&&v!=="false"&&v!=="off"}}catch(error){}' +
  'if(bypass){return}' +
  'var mode=null;var login=null;' +
  'try{mode=window.localStorage.getItem("dsh-550c-boot:mode");' +
  'login=window.localStorage.getItem("dsh-550c-boot:login")}catch(error){}' +
  'if(mode==="off"&&login!=="ueg")return;' +
  'var root=document.documentElement;' +
  'var fallbackTimer=null;var maxTimer=null;var released=false;' +
  'var end=function(reason){' +
  'if(released)return;released=true;' +
  'if(fallbackTimer!==null){window.clearTimeout(fallbackTimer);fallbackTimer=null}' +
  'if(maxTimer!==null){window.clearTimeout(maxTimer);maxTimer=null}' +
  'try{root.classList.remove("dsh550c-first")}catch(error){}' +
  'try{console.debug("[dsh-550c-fullUI] first frame released: "+String(reason||"unspecified"))}catch(error){}' +
  '};' +
  'window.__dsh550cFirstFrame={end:end};' +
  'root.classList.add("dsh550c-first");' +
  'fallbackTimer=window.setTimeout(function(){end("no-client-splash")},' + String(FIRST_FRAME_FALLBACK_MS) + ');' +
  'maxTimer=window.setTimeout(function(){end("timeout")},' + String(FIRST_FRAME_MAX_MS) + ');' +
  '})()'

/* ══════════════════════════════════════════════════════════════════════════
   Metrics (right-panel dashboard)
   ══════════════════════════════════════════════════════════════════════════ */

/** @returns one `{ total, idle }` pair per logical core. */
function coreTicks() {
  return cpus().map((cpu) => {
    let total = 0
    let idle = 0
    for (const [kind, value] of Object.entries(cpu.times)) {
      total += value
      if (kind === 'idle') idle += value
    }
    return { total, idle }
  })
}

let lastCores = null
let lastProcCpu = process.cpuUsage()
let lastProcAt = Date.now()

/**
 * Sample whole-machine load, per-core load, and this process's own share.
 * @returns `{ load, cores, self }`.
 */
function sampleCpu() {
  const now = coreTicks()
  let cores = null
  if (lastCores !== null && lastCores.length === now.length) {
    cores = now.map((core, index) => {
      const deltaTotal = core.total - lastCores[index].total
      const deltaIdle = core.idle - lastCores[index].idle
      if (deltaTotal <= 0) return 0
      return Math.max(0, Math.min(100, Math.round((1 - deltaIdle / deltaTotal) * 100)))
    })
  }
  lastCores = now
  const load = cores === null ? null : Math.round(cores.reduce((sum, value) => sum + value, 0) / cores.length)
  const usage = process.cpuUsage(lastProcCpu)
  const elapsed = Math.max(1, Date.now() - lastProcAt)
  lastProcCpu = process.cpuUsage()
  lastProcAt = Date.now()
  const coresCount = now.length || 1
  const self = Math.min(100, Math.round(((usage.user + usage.system) / 1000 / elapsed) * 100 / coresCount * 100) / 100)
  return { load, cores: cores ?? new Array(now.length).fill(0), self }
}

let metricsSnapshot = null
let metricsTimer = null
/* Windows PDH counters (the same numbers Task Manager shows). os.cpus() is the
 * same source but a tick difference, and a request-paced window makes it jump.
 * A resident typeperf emits one CSV line per second; falls back to ticks
 * everywhere else (or when the counter is disabled). */
const counter = { total: null, cores: null, at: 0 }
let counterProcess = null
const COUNTER_UTILITY = '\\Processor Information(*)\\% Processor Utility'
const COUNTER_TIME = '\\Processor(*)\\% Processor Time'
let counterSpec = COUNTER_UTILITY
let counterFailed = false

/** Start the resident PDH sampler once (Windows only). */
function startCounter() {
  if (counterProcess !== null || process.platform !== 'win32') return
  try {
    // Absolute path: a packaged Electron may not have System32 on PATH.
    const binary = process.env.SystemRoot
      ? String(process.env.SystemRoot) + '\\System32\\typeperf.exe'
      : 'typeperf'
    counterProcess = spawn(binary, [counterSpec, '-si', '1'], {
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'ignore'],
    })
    let buffer = ''
    counterProcess.stdout.setEncoding('utf8')
    counterProcess.stdout.on('data', (chunk) => {
      buffer += chunk
      let index = buffer.indexOf('\n')
      while (index >= 0) {
        const line = buffer.slice(0, index).trim()
        buffer = buffer.slice(index + 1)
        index = buffer.indexOf('\n')
        if (!line.startsWith('"') || line.startsWith('"(PDH-CSV')) continue
        const cells = line.split('","').map((cell) => cell.replace(/^"|"$/g, ''))
        if (cells.length < 3) continue
        const values = cells.slice(1).map((cell) => Number.parseFloat(cell))
        if (values.some((value) => !Number.isFinite(value))) continue
        counter.total = values[values.length - 1]
        counter.cores = values.slice(0, -1)
        counter.at = Date.now()
      }
    })
    if (typeof counterProcess.unref === 'function') counterProcess.unref()
    counterProcess.stdout.on('error', () => { counterProcess = null })
    counterProcess.on('error', () => { counterProcess = null })
    counterProcess.on('exit', () => {
      counterProcess = null
      // Utility is missing on some systems: retry once with Time.
      if (!counterFailed && counter.at === 0 && counterSpec === COUNTER_UTILITY) {
        counterFailed = true
        counterSpec = COUNTER_TIME
        startCounter()
      }
    })
  } catch (error) {
    counterProcess = null
  }
}

/** Build one snapshot for the dashboard. */
function sampleMetrics() {
  const list = cpus()
  const memory = process.memoryUsage()
  const sample = sampleCpu()
  startCounter()
  const counterLive = counter.cores !== null && Date.now() - counter.at < 4000
  if (counterLive) {
    sample.load = Math.round(counter.total)
    // Processor Information occasionally lists an extra instance; trim to the
    // real core count so the dot matrix matches "16 THREADS".
    sample.cores = counter.cores.slice(0, list.length).map((value) => Math.round(value))
  }
  sample.source = counterLive ? 'pdh' : 'ticks'
  metricsSnapshot = {
    ok: true,
    at: Date.now(),
    cpu: {
      load: sample.load,
      self: sample.self,
      source: sample.source,
      cores: sample.cores,
      count: list.length,
      model: list[0]?.model ?? null,
      uptime: Math.round(osUptime()),
    },
    mem: { total: totalmem(), free: freemem(), rss: memory.rss, heap: memory.heapUsed },
    proc: { pid: process.pid, uptime: Math.round(process.uptime()), version: process.versions.electron ?? process.versions.node },
  }
}

/** Idle time after which the sampler and its typeperf child sleep again. */
const METRICS_IDLE_SLEEP_MS = 15000
let lastMetricsRequestedAt = 0

/** Start the one-second sampler. */
function startMetrics() {
  if (metricsTimer !== null) return
  const tick = () => {
    if (lastMetricsRequestedAt > 0 && Date.now() - lastMetricsRequestedAt > METRICS_IDLE_SLEEP_MS) {
      stopMetrics()
      return
    }
    try {
      sampleMetrics()
    } catch (error) {
      console.error('dsh-550c-fullUI: metrics sample failed', error)
    }
  }
  tick()
  metricsTimer = setInterval(tick, 1000)
}

/** Stop the sampler and reclaim the typeperf child. */
function stopMetrics() {
  if (metricsTimer !== null) {
    clearInterval(metricsTimer)
    metricsTimer = null
  }
  if (counterProcess !== null) {
    try { counterProcess.kill() } catch (error) { /* already exited */ }
    counterProcess = null
  }
  counter.total = null
  counter.cores = null
  counter.at = 0
  metricsSnapshot = null
}

/** GET `/dsh-550c-fullUI/metrics`: the latest snapshot, sampled on demand. */
function handleMetrics(_req, res) {
  try {
    lastMetricsRequestedAt = Date.now()
    if (metricsTimer === null) startMetrics()
    if (metricsSnapshot === null) sampleMetrics()
    sendJson(res, 200, metricsSnapshot ?? { ok: false })
  } catch (error) {
    sendJson(res, 500, { ok: false, error: error instanceof Error ? error.message : String(error) })
  }
}

/* ══════════════════════════════════════════════════════════════════════════
   Plugin
   ══════════════════════════════════════════════════════════════════════════ */

/**
 * Contribute the first frame and the boot preferences to every index response,
 * then register the optional routes.
 *
 * `webserver/index-inject` is a plain composition event the carrier emits per
 * response, so the rows cost one table entry; the routes use an optional
 * injection, so a profile without an HTTP carrier still gets the splash.
 *
 * @param ctx - the plugin context.
 */
export function apply(ctx) {
  // The sampler is owned by this plugin: stopping it here is what keeps a
  // reload from leaving a second typeperf process behind.
  ctx.effect(
    () => () => {
      lastMetricsRequestedAt = 0
      stopMetrics()
    },
    'dsh-550c-fullUI: metrics sampler',
  )

  ctx.on('webserver/index-inject', (table) => {
    // Read once per response so a change made while the page was open is
    // already in the next launch's seed record.
    const document = readDocument()
    table.push({ kind: 'style', text: FIRST_FRAME_CSS })
    table.push({ kind: 'script', placement: 'head', text: FIRST_FRAME_SCRIPT })
    if (VERSION !== null) {
      table.push({ kind: 'global', name: VERSION_GLOBAL, value: VERSION })
      // Same value: the merged package always ships both halves, which is what
      // retires the old cross-package "install the skin" promotion row.
      table.push({ kind: 'global', name: SKIN_VERSION_GLOBAL, value: VERSION })
    }
    if (document !== null) table.push({ kind: 'global', name: BOOT_STATE_GLOBAL, value: document.boot })
  })

  ctx.inject(['webServer'], (webCtx) => {
    webCtx.effect(
      () =>
        webCtx.webServer.register({
          kind: 'exact',
          path: STATE_ROUTE,
          handler: (req, res) => {
            if (req.method === 'PUT' || req.method === 'POST') void handleSkinPut(req, res)
            else handleSkinGet(req, res)
          },
        }),
      `dsh-550c-fullUI: ${STATE_ROUTE}`,
    )
    webCtx.effect(
      () =>
        webCtx.webServer.register({
          kind: 'exact',
          path: BOOT_STATE_ROUTE,
          handler: (req, res) => {
            if (req.method === 'PUT' || req.method === 'POST') void handleBootPut(req, res)
            else handleBootGet(req, res)
          },
        }),
      `dsh-550c-fullUI: ${BOOT_STATE_ROUTE}`,
    )
    webCtx.effect(
      () =>
        webCtx.webServer.register(
          { kind: 'exact', path: METRICS_ROUTE, handler: handleMetrics },
          'dsh-550c-fullUI: GET metrics',
        ),
      'dsh-550c-fullUI: metrics route',
    )
    webCtx.effect(
      () => {
        try {
          return webCtx.webServer.register({
            kind: 'prefix',
            path: UEG_PREFIX,
            handler: uegHandler,
          })
        } catch (error) {
          // A carrier without prefix routes costs the /ueg preview, never the host.
          console.error('[dsh-550c-fullUI] /ueg route registration failed', error)
          return () => {}
        }
      },
      `dsh-550c-fullUI: GET ${UEG_PREFIX}/*`,
    )
  })
}
