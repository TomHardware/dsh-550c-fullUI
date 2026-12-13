/**
 * Build `dsh-550c-fullUI/lib/client.js` from the two installed vendor bundles.
 *
 * The merged package keeps the two halves bit-for-bit where it can: each old
 * browser bundle is lifted as a module body and wrapped in its own closure, so
 * its top-level names cannot collide with the other half's. Only the seams are
 * patched, and every patch is asserted by occurrence count so a vendor update
 * fails the build instead of silently producing a half-merged bundle.
 *
 * Run with any Node 20+:
 *   node tools/build-client.mjs
 *
 * The two vendor bundles live in `tools/vendor/`. Set `DSH550C_VENDOR_DIR` to
 * build from the packages installed in a DSH profile instead.
 *
 * @module tools/build-client
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Script } from 'node:vm'

const HERE = dirname(fileURLToPath(import.meta.url))
const PACKAGE_DIR = resolve(HERE, '..')
const VENDOR_DIR = process.env.DSH550C_VENDOR_DIR
  ? resolve(process.env.DSH550C_VENDOR_DIR)
  : join(HERE, 'vendor')

/**
 * Resolve one vendor bundle: a flat copy beside the build (`vendor/*.client.js`)
 * or a package installed in a DSH profile (`<pkg>/lib/client.js`).
 * @param pkg - vendor package name.
 * @returns the bundle path.
 */
function vendorBundle(pkg) {
  const flat = join(VENDOR_DIR, `${pkg}.client.js`)
  if (existsSync(flat)) return flat
  return join(VENDOR_DIR, pkg, 'lib', 'client.js')
}

const SKIN_CLIENT = vendorBundle('dsh-550c-skin')
const BOOT_CLIENT = vendorBundle('dsh-550c-boot')
const SHELL_SOURCE = join(HERE, 'merged-shell.js')
const OUTPUT = join(PACKAGE_DIR, 'lib', 'client.js')

/**
 * Replace a needle exactly `expected` times, throwing when the vendor file has
 * drifted.
 * @param source - the bundle text.
 * @param needle - exact text to replace.
 * @param replacement - replacement text.
 * @param expected - required occurrence count.
 * @param label - patch name for the error message.
 * @returns the patched text.
 */
function patch(source, needle, replacement, expected, label) {
  const count = source.split(needle).length - 1
  if (count !== expected) {
    throw new Error(`[build] patch "${label}": expected ${expected} occurrence(s), found ${count}`)
  }
  return source.split(needle).join(replacement)
}

/**
 * Lift a bundle's factory body: the text from the CommonJS shim through the
 * `return module.exports;` line, which is exactly what the closure needs.
 * @param text - the whole bundle file.
 * @param label - bundle name for diagnostics.
 * @returns the body text.
 */
function factoryBody(text, label) {
  const start = text.indexOf('var module = { exports: {} };')
  const end = text.lastIndexOf('return module.exports;')
  if (start < 0 || end < 0 || end < start) throw new Error(`[build] ${label}: factory body markers not found`)
  return text.slice(start, end + 'return module.exports;'.length)
}

/** Skin-only seams: routes and the rows the merged page replaces. */
function patchSkin(body) {
  let out = body
  out = patch(out, "const STATE_ROUTE = '/dsh-550c-skin/state'",
    "const STATE_ROUTE = '/dsh-550c-fullUI/state'", 1, 'skin: state route')
  out = patch(out, "'/dsh-550c-skin/metrics'", "'/dsh-550c-fullUI/metrics'", 1, 'skin: metrics route')
  out = patch(out, "const UPDATE_ROUTE = '/dsh-550c-skin/update'",
    "const UPDATE_ROUTE = '/dsh-550c-fullUI/update'", 1, 'skin: update route')
  out = patch(out, "const APPLY_ROUTE = '/dsh-550c-skin/update/apply'",
    "const APPLY_ROUTE = '/dsh-550c-fullUI/update/apply'", 1, 'skin: update apply route')
  // The merged page owns the section; the old equal election is dead weight.
  out = patch(out, 'const releasePage = installPageClaim(ctx)',
    'const releasePage = () => {}', 1, 'skin: page claim')
  // The page shell supplies the group heading, and the merged package owns the
  // version/about row.
  out = patch(out, `		  ctx.slots.inject('settings.550c.item', () =>
		    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-sec-look', order: 10 }, () =>
		      React.createElement(SectionRow, { title: '外观' }),
		    ),
		  ),

`, '', 1, 'skin: appearance caption')
  out = patch(out, `		  ctx.slots.inject('settings.550c.item', () =>
		    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-sec-ver', order: 48 }, () =>
		      React.createElement(SectionRow, { title: '插件管理' }),
		    ),
		  ),
		  /* 「版本」行：已装版本 / 是否有新版 / 一键更新（与 boot 的同一套机制）。 */
		  ctx.slots.inject('settings.550c.item', () =>
		    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-update', order: 50 }, VersionRow),
		  ),
`, '', 1, 'skin: version rows')

  // DSH 0.3 grew ~300 more `--dsw-*` roles than the 0.1.0-beta.8 ladder knew.
  // The skin's own 141 tokens cover the shell it was written for; these are the
  // roles the current client uses for cards, file/code diffs, charts,
  // illustrations, the "done" state and the sidebar's glass/wash layers, derived
  // from the same scheme primitives so a 550C palette stays coherent instead of
  // showing stock blue/violet patches.
  const derived = [
    "'--dsw-alias-card-fill': surface,",
    "'--dsw-alias-card-fill-hover': chrome,",
    "'--dsw-alias-card-tile-fill': alpha(text, 0.05),",
    "'--dsw-alias-chart-messages': accentBright,",
    "'--dsw-alias-chart-system': textDim,",
    "'--dsw-alias-chart-tools': green,",
    "'--dsw-alias-illustration-background': bgPanel,",
    "'--dsw-alias-illustration-backing': bgWin,",
    "'--dsw-alias-illustration-detail': textDim,",
    "'--dsw-alias-illustration-inset': surface,",
    "'--dsw-alias-illustration-shadow': bg,",
    "'--dsw-alias-illustration-surface': mix(bgWin, accent, 0.06),",
    "'--dsw-alias-code-diff-added': alpha(green, 0.16),",
    "'--dsw-alias-code-diff-deleted': alpha(red, 0.16),",
    "'--dsw-alias-file-diff-added-bg': alpha(green, 0.1),",
    "'--dsw-alias-file-diff-added-gutter': alpha(green, 0.16),",
    "'--dsw-alias-file-diff-added-marker': green,",
    "'--dsw-alias-file-diff-deleted-bg': alpha(red, 0.1),",
    "'--dsw-alias-file-diff-deleted-gutter': alpha(red, 0.16),",
    "'--dsw-alias-file-diff-deleted-marker': red,",
    "'--dsw-alias-state-done-primary': green,",
    "'--dsw-specific-sidebar-right-flash': accent,",
    "'--dsw-specific-sidebar-glass-fill': alpha(text, 0.12),",
    "'--dsw-specific-sidebar-glass-hover': alpha(text, 0.2),",
    "'--dsw-specific-sidebar-glass-collapsed-fill': 'transparent',",
    "'--dsw-specific-sidebar-glass-collapsed-hover': alpha(text, 0.2),",
    "'--dsw-specific-sidebar-tint': alpha(sidebar, 0.5),",
    "'--dsw-specific-sidebar-wash-top': alpha(accent, 0.08),",
    "'--dsw-specific-sidebar-wash-top-clear': alpha(accent, 0),",
    "'--dsw-specific-sidebar-wash-bottom': alpha(accent, 0.07),",
    "'--dsw-specific-sidebar-wash-bottom-clear': alpha(accent, 0),",
  ]
  const anchor = "'--dsw-alias-markdown-citation': surface,"
  const extended = anchor + '\n' + derived.map((line) => '\t\t    ' + line).join('\n')
  out = patch(out, anchor, extended, 1, 'skin: 0.3 token coverage')
  return out
}

/** Boot-only seams: the page election, the promotion row and the version rows. */
function patchBoot(body) {
  let out = body
  out = patch(out, 'const releasePage = installPageClaim(ctx)',
    'const releasePage = () => {}', 1, 'boot: page claim')
  out = patch(out,
    `		        dsh550cSafeRegister(ctx, { name: 'settings.550c.anim.550c', id: 'boot-550c-sec-main', order: 50 }, () => React.createElement(SectionHead, { title: '550C 片头' })),
`, '', 1, 'boot: splash caption')
  out = patch(out,
    `		        dsh550cSafeRegister(ctx, { name: 'settings.550c.anim.550c', id: 'boot-550c-sec-sys', order: 78 }, () => React.createElement(SectionHead, { title: '插件管理' })),
		        dsh550cSafeRegister(ctx, { name: 'settings.550c.anim.550c', id: 'boot-550c-update', order: 80 }, VersionRow),
		        dsh550cSafeRegister(ctx, { name: 'settings.550c.anim.550c', id: 'boot-550c-skin-promo', order: 85 }, SkinPromoRow),
`, '', 1, 'boot: version and promotion rows')
  out = patch(out,
    `		    // 「外观」页是皮肤的地盘（10..59）；皮肤不在时这一行才有内容（SkinPromoRow 自己
		    // 会 return null），所以兜底行排到 90，别去挤别人的段位。
		    ctx.slots.inject('settings.550c.item', () =>
		      dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'boot-550c-skin-promo-look', order: 90 }, SkinPromoRow),
		    ),
`, '', 1, 'boot: promotion fallback row')
  // This token never existed, so the note simply fell back to its literal; the
  // current client spells the role `state-error-primary`.
  out = patch(out, 'var(--dsw-alias-label-error,#d4380d)',
    'var(--dsw-alias-state-error-primary,#d4380d)', 1, 'boot: error colour token')
  return out
}

/**
 * Seed localStorage from the durable record *before* the boot half evaluates.
 *
 * The boot half reads its preferences lazily, but `mountOverlay` runs at module
 * evaluation, so the seed has to be in place by then.
 */
const SEED = `  // The durable boot record arrives as an index-injection global. Seed it into
  // localStorage before the boot half evaluates: on Desktop a new port means a
  // new origin on every launch, so localStorage would otherwise start empty and
  // every boot choice would silently reset.
  ;(function seedBootPreferences() {
    const injected = window.__dsh550cBootState
    if (injected === null || typeof injected !== 'object') return
    let storage
    try { storage = window.localStorage } catch (error) { return }
    for (const key of Object.keys(injected)) {
      const value = injected[key]
      if (typeof value !== 'string') continue
      if (key.indexOf('dsh-550c-boot:') !== 0 && key !== 'dsh-ueg-off') continue
      try { if (storage.getItem(key) === null) storage.setItem(key, value) } catch (error) { /* private mode */ }
    }
  })()
`

/** Indent a lifted body by two spaces so the generated file stays readable. */
function indent(text) {
  return text.split('\n').map((line) => line === '' ? '' : '  ' + line).join('\n')
}

const skinBody = patchSkin(factoryBody(readFileSync(SKIN_CLIENT, 'utf8'), 'dsh-550c-skin'))
const bootBody = patchBoot(factoryBody(readFileSync(BOOT_CLIENT, 'utf8'), 'dsh-550c-boot'))
const shell = readFileSync(SHELL_SOURCE, 'utf8')

const header = `/**
 * Browser half of dsh-550c-fullUI — the merged 550C console for DSH 0.3.
 *
 * GENERATED FILE. Source of the seam patches: tools/build-client.mjs; the shell
 * this file adds around the two inherited halves: tools/merged-shell.js.
 *
 * The two halves are the former dsh-550c-skin and dsh-550c-boot browser bundles,
 * lifted verbatim and wrapped in their own closures. The merge is therefore
 * additive: the skin still owns the palette ladder and the CRT layer, the boot
 * half still owns the splash and the UEG intro, and only what they would have
 * disagreed about — the settings page, the version row and the page-election
 * protocol — is replaced by the shell in the middle of this file.
 */
window.__ModuleLoader__.load({
  id: 'dsh-550c-fullUI',
  factory: (require) => {
    const React = require('react');

${SEED}
    /* ── inherited half 1/2: dsh-550c-skin ─────────────────────────────── */
    const skinHalf = (function (require) {
${indent(skinBody)}
    })(require);

    /* ── inherited half 2/2: dsh-550c-boot ─────────────────────────────── */
    const bootHalf = (function (require) {
${indent(bootBody)}
    })(require);

    /* ── merged shell: one page, one status line, one durable record ───── */
${indent(shell)}
  },
});
`

// Compile the result before writing: a syntax error here is much cheaper than a
// dead client bundle in a running profile.
try {
  new Script(header, { filename: 'lib/client.js' })
} catch (error) {
  console.error('[build] generated bundle does not compile:', error.message)
  process.exit(1)
}

mkdirSync(dirname(OUTPUT), { recursive: true })
writeFileSync(OUTPUT, header, 'utf8')
console.log(`[build] wrote ${OUTPUT}`)
console.log(`[build] skin body: ${skinBody.split('\n').length} lines, boot body: ${bootBody.split('\n').length} lines`)
