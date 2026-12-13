/**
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

  // The durable boot record arrives as an index-injection global. Seed it into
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

    /* ── inherited half 1/2: dsh-550c-skin ─────────────────────────────── */
    const skinHalf = (function (require) {
  var module = { exports: {} };
  		var exports = module.exports;
  		//#region part 1
  		/**
  		 * The four 550C phosphor schemes, and the mapping from them onto DSH's
  		 * `--dsw-*` token ladder.
  		 *
  		 * The animation's own palette is the authority here, not a designer's
  		 * reinterpretation of it: every primitive below is copied from the port
  		 * (`src/assets.js` in dsh-550c-boot defines `--amber/#e8a020`, `--bg/#050403`,
  		 * `--text/#d8c090`, …) or from that port's opt-in scheme blocks in
  		 * `src/enhance.js`. The skin exists so the chat UI reads as the same machine as
  		 * the splash, which only works if both halves resolve the same literals.
  		 *
  		 * Geometry of the mapping, i.e. why this is a *ladder* and not 200 literals:
  		 *
  		 *   surfaces   bg-base → the animation's `--bg`; layer-1 → `--bg-panel`;
  		 *              layer-2 → `--bg-win`; everything else is a mix between those
  		 *              three and the accent, so a new scheme is 20 numbers, not 200.
  		 *   ink        label-primary → `--text`; secondary/tertiary/caption/dimmed walk
  		 *              down a ramp to `--text-dim` and `--text-faint`. These are the
  		 *              only values where legibility wins over fidelity: the port's
  		 *              `--text-faint` (#4a3f28) is a *decorative* colour in the splash
  		 *              (it draws 1px rules), and using it for UI captions drops under
  		 *              3:1 contrast, so captions sit one step brighter.
  		 *   accent     brand-primary and the whole interactive/border ladder derive
  		 *              from `--amber`, which is what makes hover, focus, the send
  		 *              button and the active nav item all glow the same colour.
  		 *   state      error/success/warn reuse the port's `--red` / `--green`, so a
  		 *              failed tool call and the splash's red phase-banner agree.
  		 *
  		 * Two constraints from the host side (`dsh-client-ui-layout`'s ThemePresenter):
  		 * a registered theme's `tokens` is a flat `name → string` map — NOT the
  		 * `{light, dark}` pair shape `theme.overrideTokens` wants — and the presenter
  		 * writes its own snapshot to `<body>` on every apply, removing whatever it
  		 * recorded last time. The ladder therefore does NOT ride on the theme service:
  		 * it is written as a stylesheet rule, `html[data-550c] body { … }`, which is why
  		 * these values outrank the app's own `body` declarations and nothing can retract
  		 * them. See `applyLadder` in `src/client.js` for the full reasoning.
  		 *
  		 * The dark marker (`body[data-ds-dark-theme]`) is the one thing that CANNOT be
  		 * done this way, because it is an attribute and no stylesheet can set one. It is
  		 * re-asserted by `holdDarkMode` instead, and that matters here: DSH declares 213
  		 * custom properties only under that attribute, so with it missing every token
  		 * this ladder does not itself declare falls back to its light value.
  		 */

  		/** `#rrggbb` → `[r, g, b]`; tolerant of `#rgb` and any case. */
  		function channels(hex) {
  		  let body = hex.replace('#', '')
  		  if (body.length === 3) body = body[0] + body[0] + body[1] + body[1] + body[2] + body[2]
  		  return [parseInt(body.slice(0, 2), 16), parseInt(body.slice(2, 4), 16), parseInt(body.slice(4, 6), 16)]
  		}

  		/** The accent as `r,g,b`, for the glow recipes that need a raw triple. */
  		function rgbTriple(hex) {
  		  return channels(hex).join(',')
  		}

  		/** Accent at a given alpha, as `rgba(...)`. The workhorse for every tint. */
  		function alpha(hex, amount) {
  		  return 'rgba(' + rgbTriple(hex) + ',' + String(amount) + ')'
  		}

  		/** Linear mix of two hex colours; `amount` is how much of `b` lands in the result. */
  		function mix(a, b, amount) {
  		  const left = channels(a)
  		  const right = channels(b)
  		  const out = left.map((value, index) => Math.round(value + (right[index] - value) * amount))
  		  return '#' + out.map((value) => value.toString(16).padStart(2, '0')).join('')
  		}

  		/**
  		 * 亮度：一个**全局曝光层**的参数。
  		 *
  		 * 为什么不是逐通道改 token：token 只覆盖 DSH 自己的颜色变量，图片、代码高亮、
  		 * 边框、阴影、我们自己的 CRT 层都改不到 —— 调了半天"整体"其实没动。
  		 * 所以这里返回一层盖住整个界面的滤镜层：
  		 *
  		 *   screen + 白色     加法提亮（黑也被抬起来，不会像 brightness() 那样对黑无效）
  		 *   multiply + 黑色   乘法压暗（纸白在强光下用）
  		 *
  		 * alpha 取 mag/255：screen 在暗部近似"每通道 +mag"，和最初那套加性抬升数值一致，
  		 * 但现在盖的是整块屏幕。
  		 */
  		const LIGHTNESS_MAX = 60

  		/** 某套配色允许的亮度区间；滑块两端直接读这个。 */
  		function lightnessRange(scheme) {
  		  return scheme.tone === 'light' ? { min: -LIGHTNESS_MAX, max: 0 } : { min: 0, max: LIGHTNESS_MAX }
  		}

  		/** 档位 → 曝光层参数（纯函数，测试直接钉数值）。 */
  		function lightnessOverlay(level, tone) {
  		  // 亮色主题只保留"压暗"这一半：正数一律当 0，否则纸白会被提亮成一片白。
  		  const n = tone === 'light' ? Math.min(0, Number(level) || 0) : Number(level) || 0
  		  const mag = Math.min(LIGHTNESS_MAX, Math.abs(n))
  		  const up = n > 0
  		  return {
  		    blend: up ? 'screen' : 'multiply',
  		    color: up ? '#ffffff' : '#000000',
  		    alpha: Math.round((mag / 255) * 1000) / 1000,
  		  }
  		}

  		/**
  		 * One scheme = the animation's primitives. `caption`/`secondary` are the two
  		 * values the port does not have an equivalent for (see the note above).
  		 *
  		 * @typedef {{ id: string, label: string, accent: string, accentBright: string,
  		 *   accentDim: string, bg: string, bgPanel: string, bgWin: string, sidebar: string,
  		 *   text: string, secondary: string, textDim: string, textFaint: string,
  		 *   red: string, redBright: string, green: string, cyan: string }} Scheme
  		 */

  		/** @type {Scheme[]} */
  		const SCHEMES = [
  		  {
  		    id: 'white',
  		    label: '白',
  		    tone: 'dark',
  		    // P4 white/grey phosphor: the port's `data-scheme="white"` block.
  		    //
  		    // FIRST in this list, and therefore the default: the schemes are ordered the
  		    // way the settings row offers them, and the one at the front is the one the
  		    // skin starts on.
  		    accent: '#c9c9c9',
  		    accentBright: '#ffffff',
  		    accentDim: '#4a4a4a',
  		    bg: '#010101',
  		    bgPanel: '#070707',
  		    bgWin: '#0c0c0c',
  		    sidebar: '#040404',
  		    text: '#c8c8c8',
  		    secondary: '#9e9e9e',
  		    textDim: '#7d7d7d',
  		    textFaint: '#424242',
  		    red: '#ff6b6b',
  		    redBright: '#ff9a9a',
  		    green: '#8ee0a8',
  		    cyan: '#9cd4e6',
  		    // P4 is a MONOCHROME phosphor: one emission line, white. A signal tear on
  		    // this tube is a LUMINANCE tear — bright, mid, dark — and has no hue to
  		    // separate into. Handing it the chromatic triple below produced a red fringe
  		    // on a grey screen, which is not this machine malfunctioning; it is a
  		    // different machine leaking in. Reported, exactly, as "为什么是红色的呢".
  		    glitch: ['#ffffff', '#8a8a8a', '#4a4a4a'],
  		    // Heavy-work coding/diff calibration: restrained instrument accents on a
  		    // monochrome P4 chassis so diffs, errors and syntax stay scannable for hours.
  		    codeBg: '#070809',
  		    selectionBg: 'rgba(201,201,201,0.3)',
  		    selectionText: '#ffffff',
  		    diffAddBg: '#0d2115',
  		    diffAddText: '#8ee0a8',
  		    diffDelBg: '#260f11',
  		    diffDelText: '#ff7878',
  		    error: '#ff6b6b',
  		    errorBg: '#220c0e',
  		    syntax: {
  		      comment: '#828890',
  		      punctuation: '#9ba2ab',
  		      keyword: '#f0f2f5',
  		      fn: '#9cd4e6',
  		      constant: '#e6c88a',
  		      string: '#9cd8ac',
  		      stringExpr: '#c4ebd0',
  		      parameter: '#e8a898',
  		      link: '#ffffff',
  		    },
  		  },
  		  {
  		    id: 'amber',
  		    label: '琥珀',
  		    tone: 'dark',
  		    // COOL BASE, AMBER ACCENT.
  		    //
  		    // This was all-amber — warm sand text on warm near-black — and it read muddy
  		    // and dated. The problem was not the amber itself but that every colour sat
  		    // on the same hue: large areas of one warm tone flatten into brown, and
  		    // nothing stands out because nothing contrasts.
  		    //
  		    // So the base and the ink went cool (a blue-black ground, cool off-white
  		    // text) and the amber was kept for what it is actually good at: the mark,
  		    // the load meter, warnings, emphasis. The machine identity survives — the
  		    // splash is still amber — while the surface it sits on stops competing with
  		    // it. The accent values are unchanged, so anything tuned against them still
  		    // holds.
  		    accent: '#e8a020',
  		    accentBright: '#ffc043',
  		    accentDim: '#8a5e10',
  		    bg: '#04060a',
  		    bgPanel: '#070b12',
  		    bgWin: '#0a0f18',
  		    sidebar: '#050810',
  		    text: '#cdd9e6',
  		    secondary: '#98a8be',
  		    textDim: '#738298',
  		    textFaint: '#3a4658',
  		    red: '#ff725e',
  		    redBright: '#ff9988',
  		    green: '#7ee098',
  		    cyan: '#5ce0d4',
  		    // Amber is a chromatic phosphor, so its tear separates into the colours this
  		    // machine already uses: its own two ambers plus the cool cyan the state
  		    // palette carries. No raw red — that reads as an error state rather than a
  		    // signal fault.
  		    glitch: ['#ffc043', '#e8a020', '#4fd1c5'],
  		    codeBg: '#080c14',
  		    selectionBg: 'rgba(232,160,32,0.32)',
  		    selectionText: '#fff4da',
  		    diffAddBg: '#0d2219',
  		    diffAddText: '#7ee098',
  		    diffDelBg: '#291214',
  		    diffDelText: '#ff7a66',
  		    error: '#ff725e',
  		    errorBg: '#261012',
  		    syntax: {
  		      comment: '#78889e',
  		      punctuation: '#93a3b8',
  		      keyword: '#f0aa2b',
  		      fn: '#5ce0d4',
  		      constant: '#ffd275',
  		      string: '#88de96',
  		      stringExpr: '#b8ecc2',
  		      parameter: '#f29a8c',
  		      link: '#ffc043',
  		    },
  		  },
  		  {
  		    id: 'green',
  		    label: '绿',
  		    tone: 'dark',
  		    // P1 green phosphor, lifted from the port's own `data-scheme="green"` block.
  		    accent: '#4ad46a',
  		    accentBright: '#a6ffbb',
  		    accentDim: '#1d5a2c',
  		    bg: '#010601',
  		    bgPanel: '#041007',
  		    bgWin: '#06160c',
  		    sidebar: '#030b05',
  		    text: '#9ce6af',
  		    secondary: '#76bf8a',
  		    textDim: '#569468',
  		    textFaint: '#2b4d34',
  		    red: '#ff7854',
  		    redBright: '#ffa488',
  		    green: '#7ef7b2',
  		    cyan: '#6ce8e0',
  		    // P1 green, torn into its own three emissions: bright green, the accent, and
  		    // the cooler green-cyan it already uses for state.
  		    glitch: ['#a6ffbb', '#4ad46a', '#7fe0d0'],
  		    // Pull apart syntax, diff-add and prose so P1 green stays iconic without
  		    // collapsing everything into one neon-green layer during long coding hours.
  		    codeBg: '#041008',
  		    selectionBg: 'rgba(74,212,106,0.32)',
  		    selectionText: '#ecfff0',
  		    diffAddBg: '#0b2816',
  		    diffAddText: '#7ef7b2',
  		    diffDelBg: '#29130b',
  		    diffDelText: '#ff7e5c',
  		    error: '#ff7854',
  		    errorBg: '#26110a',
  		    syntax: {
  		      comment: '#5d9b6f',
  		      punctuation: '#79b88b',
  		      keyword: '#5ce37a',
  		      fn: '#6ce8e0',
  		      constant: '#f0d27a',
  		      string: '#b8f5c8',
  		      stringExpr: '#d6fce0',
  		      parameter: '#f5a076',
  		      link: '#a6ffbb',
  		    },
  		  },
  		  {
  		    id: 'cyan',
  		    label: '青',
  		    tone: 'dark',
  		    // Cold cyan phosphor: the port's `data-scheme="cyan"` block.
  		    accent: '#3fc8dc',
  		    accentBright: '#a6f0ff',
  		    accentDim: '#17515e',
  		    bg: '#010608',
  		    bgPanel: '#041013',
  		    bgWin: '#06161a',
  		    sidebar: '#030b0e',
  		    text: '#a2dce8',
  		    secondary: '#76b6c7',
  		    textDim: '#558c9c',
  		    textFaint: '#2a4c56',
  		    red: '#ff6886',
  		    redBright: '#ff96ab',
  		    green: '#74f0b8',
  		    cyan: '#a6f0ff',
  		    glitch: ['#a6f0ff', '#3fc8dc', '#7ff0d0'],
  		    codeBg: '#041015',
  		    selectionBg: 'rgba(63,200,220,0.32)',
  		    selectionText: '#eafbff',
  		    diffAddBg: '#0a261f',
  		    diffAddText: '#74f0b8',
  		    diffDelBg: '#2a1019',
  		    diffDelText: '#ff708c',
  		    error: '#ff6886',
  		    errorBg: '#270e17',
  		    syntax: {
  		      comment: '#5e94a4',
  		      punctuation: '#79b3c3',
  		      keyword: '#4dd6eb',
  		      fn: '#b5f2ff',
  		      constant: '#f0cd7a',
  		      string: '#7cf0bd',
  		      stringExpr: '#b5f7da',
  		      parameter: '#f29cb0',
  		      link: '#a6f0ff',
  		    },
  		  },
  		  {
  		    id: 'paper',
  		    label: '纸白',
  		    // 【亮色】磷光在纸上是不成立的，所以这套不是"另一种磷光"，而是同一台机器的
  		    // 白天模式：纸白底、墨色字、琥珀色强调。CRT 的三层（扫描线/暗角/辉光）在
  		    // 亮色下会变成脏和糊，所以 tone: 'light' 会关掉辉光、把扫描线与暗角压到很淡。
  		    tone: 'light',
  		    accent: '#a8621a',
  		    accentBright: '#c87c2a',
  		    accentDim: '#7a4a14',
  		    bg: '#f3efe6',
  		    bgPanel: '#e9e4d9',
  		    bgWin: '#fbf8f1',
  		    sidebar: '#eeeae0',
  		    text: '#1c1b19',
  		    secondary: '#3f3d38',
  		    textDim: '#5c594f',
  		    textFaint: '#8a8578',
  		    red: '#9e1c16',
  		    redBright: '#c73830',
  		    green: '#145c30',
  		    cyan: '#0f5c63',
  		    glitch: ['#1c1b19', '#6e6a5e', '#b9b2a2'],
  		    codeBg: '#ebe6dc',
  		    selectionBg: 'rgba(168,98,26,0.24)',
  		    selectionText: '#141210',
  		    diffAddBg: '#dce9dc',
  		    diffAddText: '#145c30',
  		    diffDelBg: '#f2deda',
  		    diffDelText: '#9e1c16',
  		    error: '#9e1c16',
  		    errorBg: '#f4e1dd',
  		    syntax: {
  		      comment: '#5c594f',
  		      punctuation: '#4b4840',
  		      keyword: '#8f480e',
  		      fn: '#0f5c63',
  		      constant: '#5c3d8f',
  		      string: '#176135',
  		      stringExpr: '#1f4f3c',
  		      parameter: '#9c2d3b',
  		      link: '#7a4a14',
  		    },
  		  },
  		]

  		/** The theme ids this plugin registers, in the order Appearance shows them. */
  		const THEME_PREFIX = '550c-'

  		/**
  		 * The scheme the skin starts on.
  		 *
  		 * Taken from the front of the list rather than written out again, so the default
  		 * and the first option in the settings row can never drift apart — the kind of
  		 * mismatch that makes "the default" mean two different things depending on where
  		 * you look.
  		 */
  		const DEFAULT_SCHEME = SCHEMES[0].id

  		/** How a scheme is addressed everywhere else: `550c-amber`. */
  		function themeId(scheme) {
  		  return THEME_PREFIX + scheme.id
  		}

  		/** The scheme id behind a theme id, or null when the theme is not ours. */
  		function schemeOfTheme(id) {
  		  if (typeof id !== 'string' || !id.startsWith(THEME_PREFIX)) return null
  		  const found = SCHEMES.find((scheme) => themeId(scheme) === id)
  		  return found === undefined ? null : found
  		}

  		/**
  		 * Build the complete `--dsw-*` ladder for one scheme.
  		 *
  		 * Deliberately NOT included: the font composites (`--dsw-font-*`), shadows
  		 * (`--dsw-shadow-*`), elevations and `--dsw-mask-blur`. Those are not colours,
  		 * the presenter would happily overwrite them, and a skin has no business
  		 * changing the app's type scale or elevation geometry — the CRT treatment is
  		 * applied as CSS in `skin.css` where it belongs.
  		 *
  		 * @param {Scheme} scheme - the scheme to resolve.
  		 * @returns {Record<string, string>} token name → CSS value.
  		 */
  		function tokensFor(scheme) {
  		  const { accent, accentBright, accentDim, bg, bgPanel, bgWin, sidebar, text, secondary, textDim, textFaint, red, redBright, green, cyan, syntax } = scheme
  		  const black = '#000000'
  		  const paper = scheme.tone === 'light'
  		  const codeBg = scheme.codeBg ?? (paper ? bgPanel : mix(bg, black, 0.35))
  		  const errorColor = scheme.error ?? red
  		  /** A raised surface: a step up from `bgWin`, tinted with the accent. */
  		  const surface = mix(bgWin, accent, 0.07)
  		  /** The "chrome" fill the splash uses for its fake window title bars. */
  		  const chrome = mix(bgPanel, accent, 0.1)

  		  return {
  		    /* ── surfaces ─────────────────────────────────────────────────────── */
  		    '--dsw-alias-bg-base': bg,
  		    '--dsw-alias-bg-layer-1': bgPanel,
  		    '--dsw-alias-bg-layer-2': bgWin,
  		    '--dsw-alias-bg-layer-3': surface,
  		    '--dsw-alias-bg-overlay': chrome,
  		    '--dsw-alias-bg-module-platform': surface,
  		    '--dsw-alias-bg-multi-select': mix(bgPanel, accent, 0.05),
  		    '--dsw-alias-bg-skeleton': alpha(accent, 0.08),
  		    '--dsw-alias-bg-mask-1': alpha(black, 0.62),
  		    '--dsw-alias-bg-mask-2': alpha(black, 0.3),
  		    '--dsw-alias-bg-mask-3': alpha(black, 0.52),
  		    '--dsw-alias-bg-mask-drop': alpha(mix(bg, black, 0.4), 0.72),
  		    '--dsw-alias-bg-mask-photo': alpha(black, 0.88),
  		    '--dsw-specific-sidebar-fill': sidebar,
  		    '--dsw-specific-bubble': mix(bgWin, accent, 0.05),
  		    '--dsw-specific-bubble-highlight': chrome,
  		    '--dsw-specific-input-major': bgWin,
  		    '--dsw-specific-login-input': sidebar,
  		    '--dsw-specific-menu': chrome,
  		    // THE MENU MATERIAL IS A DIFFERENT TOKEN FROM `--dsw-specific-menu`, and
  		    // missing it is what made every dropdown read as frosted glass.
  		    //
  		    // `MenuSurface.module.css` paints the anchored menus — the model picker, the
  		    // permission picker, 打开方式 — with `--dsw-menu-surface-fill`, not with
  		    // `--dsw-specific-menu`; that one is for the larger panels. DSH ships the
  		    // fill as a *translucent* tint (`#f8f9fa94` light, `#43454a73` dark) because
  		    // its own menus are meant to blur what is behind them, so leaving it unmapped
  		    // put a near-white 58% wash over the console and let `blur(40px)
  		    // saturate(150%)` turn it milky.
  		    //
  		    // Nearly opaque, because a console panel is a surface and not a window: at
  		    // 0.97 the backdrop filter has nothing left to show through, so the same
  		    // value also neutralises the blur without having to fight the filter token.
  		    '--dsw-menu-surface-fill': alpha(chrome, 0.97),
  		    // The sticky group heading inside a scrolling menu: it has to occlude the
  		    // rows sliding under it, so it is the same material as the menu itself.
  		    '--dsw-alias-menu-group-header-fill': alpha(chrome, 0.97),
  		    '--dsw-specific-selector': chrome,
  		    '--dsw-specific-tip': chrome,
  		    '--dsw-specific-sidebar-nav-item-hover': alpha(accent, 0.08),
  		    '--dsw-specific-sidebar-nav-item-active': alpha(accent, 0.16),
  		    '--dsw-specific-sidebar-nav-item-active-accent': chrome,
  		    '--dsw-alias-toast-bg': chrome,
  		    '--dsw-alias-tooltip-bg': chrome,
  		    '--dsw-alias-markdown-code-block': codeBg,
  		    '--dsw-alias-markdown-code-block-banner': chrome,
  		    '--dsw-alias-markdown-code-segment-selected': surface,
  		    '--dsw-alias-markdown-code-segment-unselected': codeBg,
  		    '--dsw-alias-markdown-inline-code': chrome,
  		    '--dsw-alias-markdown-placeholder': mix(bgPanel, accent, 0.05),
  		    '--dsw-alias-markdown-tag': bgWin,
  		    '--dsw-alias-markdown-citation': surface,
  		    '--dsw-alias-card-fill': surface,
  		    '--dsw-alias-card-fill-hover': chrome,
  		    '--dsw-alias-card-tile-fill': alpha(text, 0.05),
  		    '--dsw-alias-chart-messages': accentBright,
  		    '--dsw-alias-chart-system': textDim,
  		    '--dsw-alias-chart-tools': green,
  		    '--dsw-alias-illustration-background': bgPanel,
  		    '--dsw-alias-illustration-backing': bgWin,
  		    '--dsw-alias-illustration-detail': textDim,
  		    '--dsw-alias-illustration-inset': surface,
  		    '--dsw-alias-illustration-shadow': bg,
  		    '--dsw-alias-illustration-surface': mix(bgWin, accent, 0.06),
  		    '--dsw-alias-code-diff-added': alpha(green, 0.16),
  		    '--dsw-alias-code-diff-deleted': alpha(red, 0.16),
  		    '--dsw-alias-file-diff-added-bg': alpha(green, 0.1),
  		    '--dsw-alias-file-diff-added-gutter': alpha(green, 0.16),
  		    '--dsw-alias-file-diff-added-marker': green,
  		    '--dsw-alias-file-diff-deleted-bg': alpha(red, 0.1),
  		    '--dsw-alias-file-diff-deleted-gutter': alpha(red, 0.16),
  		    '--dsw-alias-file-diff-deleted-marker': red,
  		    '--dsw-alias-state-done-primary': green,
  		    '--dsw-specific-sidebar-right-flash': accent,
  		    '--dsw-specific-sidebar-glass-fill': alpha(text, 0.12),
  		    '--dsw-specific-sidebar-glass-hover': alpha(text, 0.2),
  		    '--dsw-specific-sidebar-glass-collapsed-fill': 'transparent',
  		    '--dsw-specific-sidebar-glass-collapsed-hover': alpha(text, 0.2),
  		    '--dsw-specific-sidebar-tint': alpha(sidebar, 0.5),
  		    '--dsw-specific-sidebar-wash-top': alpha(accent, 0.08),
  		    '--dsw-specific-sidebar-wash-top-clear': alpha(accent, 0),
  		    '--dsw-specific-sidebar-wash-bottom': alpha(accent, 0.07),
  		    '--dsw-specific-sidebar-wash-bottom-clear': alpha(accent, 0),

  		    /* ── ink ──────────────────────────────────────────────────────────── */
  		    '--dsw-alias-label-primary': text,
  		    '--dsw-alias-label-primary-bluish': text,
  		    '--dsw-alias-label-primary-dimmed': secondary,
  		    '--dsw-alias-label-secondary': secondary,
  		    '--dsw-alias-label-tertiary': textDim,
  		    '--dsw-alias-label-caption': mix(textDim, textFaint, 0.35),
  		    '--dsw-alias-label-dimmed': textFaint,
  		    // Text drawn ON a primary (accent-filled) control: the phosphor black.
  		    '--dsw-alias-label-primary-foreground': bg,
  		    '--dsw-alias-label-primary-inverted': chrome,
  		    '--dsw-alias-brand-text': text,
  		    '--dsw-alias-link': accentBright,

  		    /* ── accent and interaction ───────────────────────────────────────── */
  		    '--dsw-alias-brand-primary': accent,
  		    '--dsw-alias-brand-primary-invert': text,
  		    '--dsw-alias-brand-primary-new-colorprimary-new-color': accent,
  		    '--dsw-alias-interactive-bg-hover': alpha(accent, 0.1),
  		    '--dsw-alias-interactive-bg-active': alpha(accent, 0.18),
  		    '--dsw-alias-interactive-bg-hover-solid': surface,
  		    '--dsw-alias-interactive-bg-hover-accent': alpha(accent, 0.26),
  		    '--dsw-alias-interactive-bg-hover-danger': alpha(red, 0.16),

  		    /* ── controls ─────────────────────────────────────────────────────── */
  		    '--dsw-alias-button-primary-fill': accent,
  		    '--dsw-alias-button-primary-hover': accentBright,
  		    '--dsw-alias-button-primary-dimmed': accentDim,
  		    '--dsw-alias-button-contrast-fill': text,
  		    '--dsw-alias-button-elevated-fill': chrome,
  		    '--dsw-alias-button-floating-fill': surface,
  		    '--dsw-alias-button-floating-hover': chrome,
  		    '--dsw-alias-button-ghost-active-border': alpha(accent, 0.55),
  		    '--dsw-alias-button-ghost-active-fill': alpha(accent, 0.16),
  		    '--dsw-alias-button-ghost-active-hover': alpha(accent, 0.26),
  		    '--dsw-alias-button-info-fill': accent,
  		    '--dsw-alias-button-info-hover': accentBright,
  		    '--dsw-alias-button-tool-bar-fill': alpha(accent, 0.14),
  		    '--dsw-alias-button-tool-bar-fill-invisible': alpha(accent, 0.06),
  		    '--dsw-alias-button-tool-bar-hover': alpha(accent, 0.24),

  		    /* ── activity: the running readout, and the think fade ────────────────
  		       The app already shimmers its running line; it just shimmers it in DSH's
  		       own blue. `.EvIC1a_running` sets `color: var(--dsw-alias-label-deep-diving)`
  		       and rebinds the shared sweep to `--dsw-alias-label-deep-diving-shimmer`, so
  		       owning those two tokens makes `深度求索中` read out in the scheme's phosphor
  		       with a brighter sweep — using the app's own mechanism rather than painting
  		       over the text with a gradient of our own.

  		       These are also dark-only tokens in DSH's sheets, so while the dark marker
  		       was missing they were resolving to their light values as well. */
  		    '--dsw-alias-label-deep-diving': accent,
  		    '--dsw-alias-label-deep-diving-shimmer': accentBright,
  		    // The shared overlay for every other shimmering row (tool titles, etc.).
  		    '--dsw-alias-label-shimmer': alpha(accentBright, 0.5),

  		    /* The reasoning block's own fade, top-down, into whatever surface it sits
  		       on. DSH's light value is white and its dark value is a neutral `#151517`;
  		       both are wrong for a console, and this was one of the visible symptoms of
  		       the missing dark marker — a white wash at the top of the 思考 row. */
  		    '--dsw-linear-gradient-think': 'linear-gradient(180deg, ' + bg + ' 20.19%, ' + alpha(bg, 0) + ' 100%)',
  		    '--dsw-linear-think-select':
  		      'linear-gradient(180deg, ' +
  		      mix(bg, accent, 0.06) +
  		      ' 20.19%, ' +
  		      alpha(mix(bg, accent, 0.06), 0) +
  		      ' 100%)',

  		    /* ── borders ──────────────────────────────────────────────────────────
  		       Deliberately close to invisible.

  		       This ladder is what draws the app's OWN 1px rules — every card edge,
  		       field outline and divider in the settings pages comes from here, not from
  		       anything this skin adds. The first version set them at 0.14–0.42, which
  		       put a visible amber rectangle around everything and is exactly the boxed
  		       look that had to go.

  		       A rectangle is a box however thin you draw it, so separation is left to
  		       the surface ladder (`bgBase` → `bgPanel` → `bgWin`) and these only supply
  		       the faintest possible definition. `l4` keeps enough presence to still read
  		       as emphasis where the app means emphasis. */
  		    '--dsw-alias-border-l1': alpha(accent, 0.05),
  		    '--dsw-alias-border-l2': alpha(accent, 0.09),
  		    '--dsw-alias-border-l2-darkmode-thin': alpha(accent, 0.04),
  		    '--dsw-alias-border-l3': alpha(accent, 0.13),
  		    '--dsw-alias-border-l4': alpha(accent, 0.18),
  		    '--dsw-alias-border-inverted': alpha(accent, 0.05),
  		    '--dsw-alias-border-inverted2': alpha(accent, 0.08),

  		    /* ── scrollbars: character-cell rails, not grey pills ─────────────── */
  		    '--dsw-alias-scrollbar-bg-l1': alpha(accent, 0.22),
  		    '--dsw-alias-scrollbar-bg-l2': alpha(accent, 0.34),
  		    '--dsw-alias-scrollbar-hover-l1': alpha(accent, 0.42),
  		    '--dsw-alias-scrollbar-hover-l2': alpha(accent, 0.55),

  		    /* ── state: the splash's own red/green, so both halves agree ──────── */
  		    '--dsw-alias-state-error-primary': errorColor,
  		    '--dsw-alias-state-error-secondary': redBright,
  		    '--dsw-alias-state-success-primary': green,
  		    '--dsw-alias-state-success-secondary': mix(green, text, 0.35),
  		    '--dsw-alias-state-success-tertiary': scheme.diffAddBg ?? mix(bg, green, 0.14),
  		    '--dsw-alias-state-warn-primary': accent,
  		    '--dsw-alias-state-warn-secondary': accentBright,
  		    '--dsw-alias-state-warn-tertiary': mix(bg, accent, 0.14),
  		    '--dsw-alias-state-warn-label': accentBright,
  		    '--dsw-alias-state-business-primary': accent,
  		    '--dsw-alias-state-business-tertiary': mix(bg, accent, 0.16),
  		    '--dsw-alias-state-idle-primary': textDim,

  		    /* ── syntax highlighting (calibrated per scheme for long-hour coding) ── */
  		    '--shiki-background': codeBg,
  		    '--shiki-foreground': text,
  		    '--shiki-token-comment': syntax?.comment ?? (paper ? textDim : mix(textDim, text, 0.15)),
  		    '--shiki-token-constant': syntax?.constant ?? (paper ? mix(accentDim, text, 0.25) : accentBright),
  		    '--shiki-token-function': syntax?.fn ?? cyan,
  		    '--shiki-token-keyword': syntax?.keyword ?? (paper ? accentDim : accent),
  		    '--shiki-token-link': syntax?.link ?? (paper ? accentDim : accentBright),
  		    '--shiki-token-parameter': syntax?.parameter ?? mix(paper ? accentDim : accent, red, 0.35),
  		    '--shiki-token-punctuation': syntax?.punctuation ?? mix(textDim, text, 0.3),
  		    '--shiki-token-string': syntax?.string ?? green,
  		    '--shiki-token-string-expression': syntax?.stringExpr ?? mix(green, text, 0.3),

  		    /* ── decorative ramps ─────────────────────────────────────────────────
  		       The static ramp is a raw palette, not semantics, but the app does paint
  		       with it (selection rings, badges, the Appearance cubes). Re-pointing the
  		       families that actually appear in the dark UI keeps those details on the
  		       phosphor instead of leaving stray blues in a terminal. */
  		    '--dsw-static-neutral-bluish-400': textDim,
  		    '--dsw-static-neutral-bluish-500': mix(textDim, textFaint, 0.4),
  		    '--dsw-static-neutral-bluish-600': mix(textDim, textFaint, 0.6),
  		    '--dsw-static-neutral-bluish-700': textFaint,
  		    '--dsw-static-neutral-bluish-800': surface,
  		    '--dsw-static-neutral-bluish-850': bgWin,
  		    '--dsw-static-neutral-bluish-875': mix(bgWin, accent, 0.06),
  		    '--dsw-static-neutral-bluish-900': sidebar,
  		    '--dsw-static-neutral-bluish-950': bg,
  		    '--dsw-static-neutral-bluish-1000': black,
  		    '--dsw-static-deepseek-300': mix(accent, text, 0.45),
  		    '--dsw-static-deepseek-400': accentBright,
  		    '--dsw-static-deepseek-450': accent,
  		    '--dsw-static-deepseek-500': accent,
  		    '--dsw-static-deepseek-600': accentDim,
  		    '--dsw-static-deepseek-700-delete': mix(accentDim, bg, 0.35),
  		    '--dsw-static-deepseek-800': mix(accentDim, bg, 0.6),
  		    '--dsw-static-deepseek-900': mix(bg, accent, 0.1),
  		    '--dsw-static-blue-400': cyan,
  		    '--dsw-static-blue-450': cyan,
  		    '--dsw-static-blue-500': mix(cyan, bg, 0.25),
  		    '--dsw-static-green-400': green,
  		    '--dsw-static-green-500': green,
  		    '--dsw-static-green-900': mix(bg, green, 0.14),
  		    '--dsw-static-red-400': red,
  		    '--dsw-static-red-500': red,
  		    '--dsw-static-red-600': mix(red, bg, 0.2),
  		    '--dsw-static-red-900': mix(bg, red, 0.16),
  		    '--dsw-static-amber-400': accent,
  		    '--dsw-static-amber-500': accent,
  		    '--dsw-static-amber-600': accentDim,
  		    '--dsw-static-amber-900': mix(bg, accent, 0.14),
  		  }
  		}

  		const FONT_MONO = '"Cascadia Mono",Consolas,"NSimSun","新宋体","Microsoft YaHei UI",monospace'
  		const FONT_SANS = 'system-ui,-apple-system,"Segoe UI","Microsoft YaHei UI",sans-serif'
  		const BODY_FONTS = ['sans', 'mono']

  		/**
  		 * The stable public contract. `--c-*` remains the skin's private vocabulary;
  		 * these names are the only values another plugin is allowed to consume.
  		 */
  		const PUBLIC_TOKEN_NAMES = [
  		  '--dsh-550c-accent',
  		  '--dsh-550c-accent-strong',
  		  '--dsh-550c-accent-dim',
  		  '--dsh-550c-bg',
  		  '--dsh-550c-panel',
  		  '--dsh-550c-border',
  		  '--dsh-550c-text',
  		  '--dsh-550c-text-secondary',
  		  '--dsh-550c-text-tertiary',
  		  '--dsh-550c-selection-bg',
  		  '--dsh-550c-selection-text',
  		  '--dsh-550c-code-bg',
  		  '--dsh-550c-code-text',
  		  '--dsh-550c-diff-add-bg',
  		  '--dsh-550c-diff-add-text',
  		  '--dsh-550c-diff-del-bg',
  		  '--dsh-550c-diff-del-text',
  		  '--dsh-550c-error',
  		  '--dsh-550c-error-bg',
  		  '--dsh-550c-scanline',
  		  '--dsh-550c-font-body',
  		  '--dsh-550c-font-code',
  		  '--dsh-550c-font-terminal',
  		  '--dsh-550c-font-hud',
  		]

  		/** Resolve the public contract for one scheme and body-font preference. */
  		function publicTokensFor(scheme, bodyFont) {
  		  const { accent, accentBright, accentDim, bg, bgPanel, text, secondary, textDim, red, green } = scheme
  		  const paper = scheme.tone === 'light'
  		  return {
  		    '--dsh-550c-accent': accent,
  		    '--dsh-550c-accent-strong': accentBright,
  		    '--dsh-550c-accent-dim': accentDim,
  		    '--dsh-550c-bg': bg,
  		    '--dsh-550c-panel': bgPanel,
  		    '--dsh-550c-border': alpha(accent, paper ? 0.24 : 0.18),
  		    '--dsh-550c-text': text,
  		    '--dsh-550c-text-secondary': secondary,
  		    '--dsh-550c-text-tertiary': textDim,
  		    '--dsh-550c-selection-bg': scheme.selectionBg ?? alpha(accent, 0.28),
  		    '--dsh-550c-selection-text': scheme.selectionText ?? text,
  		    '--dsh-550c-code-bg': scheme.codeBg ?? (paper ? bgPanel : mix(bg, '#000000', 0.35)),
  		    '--dsh-550c-code-text': text,
  		    '--dsh-550c-diff-add-bg': scheme.diffAddBg ?? mix(bg, green, 0.12),
  		    '--dsh-550c-diff-add-text': scheme.diffAddText ?? green,
  		    '--dsh-550c-diff-del-bg': scheme.diffDelBg ?? mix(bg, red, 0.12),
  		    '--dsh-550c-diff-del-text': scheme.diffDelText ?? red,
  		    '--dsh-550c-error': scheme.error ?? red,
  		    '--dsh-550c-error-bg': scheme.errorBg ?? mix(bg, red, 0.1),
  		    '--dsh-550c-scanline': paper ? 'rgba(28,27,25,0.08)' : 'rgba(0,0,0,0.32)',
  		    '--dsh-550c-font-body': bodyFont === 'mono' ? FONT_MONO : FONT_SANS,
  		    // Code, terminal and HUD never inherit the body preference: alignment is
  		    // part of their meaning, not a typographic mood.
  		    '--dsh-550c-font-code': FONT_MONO,
  		    '--dsh-550c-font-terminal': FONT_MONO,
  		    '--dsh-550c-font-hud': FONT_MONO,
  		  }
  		}

  		/**
  		 * The design tokens the skin's own stylesheet consumes.
  		 *
  		 * These are NOT `--dsw-*`: nothing in the app reads them, they exist so the
  		 * skin's CSS never repeats a literal and so switching scheme re-tints the CRT
  		 * furniture (scanlines, glow, HUD) along with the UI. Written as inline
  		 * properties on `<html>` by the client half.
  		 *
  		 * @param {Scheme} scheme - the active scheme.
  		 * @param {'sans'|'mono'} bodyFont - the body typeface; code/HUD stay monospace.
  		 * @returns {Record<string, string>} property name → value.
  		 */
  		function skinTokensFor(scheme, bodyFont = 'sans') {
  		  const { accent, accentBright, accentDim, bg, bgPanel, bgWin, sidebar, text, textDim, textFaint, red, green, cyan, glitch } = scheme
  		  const light = scheme.tone === 'light'
  		  // 亮色下不再"发光"：辉光改成无，暗角与扫描线由客户端按 tone 调低。
  		  const glow = light ? '30,26,20' : rgbTriple(accent)
  		  /** The signal-tear triple; falls back to the accent's own family. */
  		  const tear = Array.isArray(glitch) && glitch.length === 3 ? glitch : [accentBright, accent, textDim]
  		  return {
  		    ...publicTokensFor(scheme, bodyFont),
  		    '--c-amber': accent,
  		    '--c-amber-b': accentBright,
  		    '--c-amber-d': accentDim,
  		    '--c-bg': bg,
  		    '--c-bg-panel': bgPanel,
  		    '--c-bg-win': bgWin,
  		    '--c-sidebar': sidebar,
  		    '--c-text': text,
  		    '--c-text-dim': textDim,
  		    '--c-text-faint': textFaint,
  		    '--c-red': red,
  		    '--c-green': green,
  		    '--c-cyan': cyan,
  		    // The channel-tear slices and the chromatic text split. PER SCHEME, because
  		    // whether a tear is chromatic at all is a property of the phosphor: the P4
  		    // white screen has one emission line and tears into brightness, while the
  		    // amber, green and cyan tubes separate into colours they already own.
  		    '--c-glitch-1': tear[0],
  		    '--c-glitch-2': tear[1],
  		    '--c-glitch-3': tear[2],
  		    '--c-glow-rgb': glow,
  		    // The splash's own scalar recipes, so the UI's rules and glows are the
  		    // animation's rules and glows rather than lookalikes.
  		    '--c-rule': '1px solid ' + alpha(accent, 0.24),
  		    '--c-rule-strong': '1px solid ' + alpha(accent, 0.42),
  		    '--c-glow-text': light ? 'none' : '0 0 6px rgba(' + glow + ',.35)',
  		    '--c-glow-strong': light ? 'none' : '0 0 14px rgba(' + glow + ',.55)',
  		    '--c-glow-soft': light ? 'none' : '0 0 24px rgba(' + glow + ',.18)',
  		    '--c-mono': FONT_MONO,
  		  }
  		}
  		//#endregion

  		//#region part 2
  		/** src/skin.css, inlined: the style half of the skin. */
  		const SKIN_CSS = "/* ═══════════════════════════════════════════════════════════════════════════\n   550C · DSH skin — the style layer\n\n   Everything here is scoped to `html[data-550c]`, which the client half sets\n   only while this plugin's skin is switched on; switching it off in 设置 → 通用\n   removes the whole layer and cannot leave anything behind.\n\n   THE ONE RULE THIS FILE FOLLOWS\n\n   It changes how DSH looks, never where anything is. No padding, margin, size,\n   display, flex or offset is set on any of the app's own elements, so the shell\n   composes exactly as DSH composed it and every control keeps the hit target\n   and the geometry its authors designed. What changes is colour (the `--dsw-*`\n   ladder is written by the client half out of src/palettes.js), type, rules,\n   corners, glow, and a set of absolutely-positioned decorations.\n\n   Decorations are the one place geometry is touched at all: they are\n   `position:absolute` pseudo-elements with `pointer-events:none`, which paint\n   inside a box without contributing to layout. `position:relative` is set only\n   where one needs an anchor, and never with an offset, so nothing moves.\n\n   Class selectors use the CSS-module LOCAL name via `[class*=\"_name\"]`: the\n   hash in front of it (`pI_x6G_frame`, `hHd-Xa_root`) changes between DSH\n   builds, the local name does not. Names generic enough to collide across\n   modules (`_root`, `_row`, `_title`) are not used bare.\n   ═══════════════════════════════════════════════════════════════════════════ */\n\n/* ── 1. TYPE ─────────────────────────────────────────────────────────────── */\n\n/* The splash's Windows fixed-pitch pair: Cascadia Mono for Latin, NSimSun for\n   CJK — fixed-pitch per glyph, which is what makes mixed text line up. The\n   opt-out exists because a fully monospaced UI is a strong opinion.\n   Font sizes are deliberately NOT touched: changing them would reflow DSH's\n   own layout, and this layer does not do that. */\n/* The body typeface is a preference; machine surfaces are not. Code, terminal\n   and HUD read the three dedicated public font tokens and therefore remain\n   monospace even when the body is sans. `data-550c-mono` is retained only as a\n   compatibility attribute for older documents and has no styling authority. */\nhtml[data-550c] {\n  --dsw-font-family: var(--dsh-550c-font-body);\n  --ds-font-family-code: var(--dsh-550c-font-code);\n}\n\nhtml[data-550c] :where(pre, code, kbd, samp, [class*='_shiki'], [class*='_terminal'], .c-terminal) {\n  font-family: var(--dsh-550c-font-code);\n}\n\nhtml[data-550c] :where(.c-console-head, .c-console-input, .c-load) {\n  font-family: var(--dsh-550c-font-terminal);\n}\n\nhtml[data-550c] :where(.c-dash, .c-panel-frame) {\n  font-family: var(--dsh-550c-font-hud);\n}\n\nhtml[data-550c] {\n  -webkit-font-smoothing: antialiased;\n  --c-reading-accent: var(--c-amber-b);\n  --c-editor-wash: 8%;\n  --c-editor-focus-wash: 14%;\n}\n\nhtml[data-550c][data-550c-tone='light'] {\n  --c-reading-accent: var(--c-amber-d);\n  --c-editor-wash: 5%;\n  --c-editor-focus-wash: 9%;\n}\n\nhtml[data-550c] ::selection {\n  background: var(--dsh-550c-selection-bg);\n  color: var(--dsh-550c-selection-text);\n}\n\n/* DSH's own small labels — section headers, scope triggers, panel seats — take\n   the tracked uppercase treatment the splash uses for machine labels. */\nhtml[data-550c] :where([class*='_sectionLabel'], [class*='_seatLabel'], [class*='_triggerLabel'], [class*='_sectionHeader']) {\n  letter-spacing: 0.1em;\n}\n\n/* A leading tick on section headers, drawn as a decoration. */\nhtml[data-550c] :where([class*='_sectionLabel'])::before {\n  content: '▚ ';\n  color: var(--c-amber-d);\n}\n\n/* ── 2. SURFACES ─────────────────────────────────────────────────────────── */\n\n/* NOTHING HERE RESHAPES A BOX, AND NOTHING HERE DRAWS ONE.\n\n   Two earlier passes did, and both were wrong in the same way — they piled\n   decoration onto the app instead of recolouring it:\n\n   1. A global `border-radius: 2px` squared off every control. DSH's own design\n      is soft and round; forcing its corners square made the skin look like a\n      different program bolted on, and it is what \"板正\" actually was.\n   2. Every card, bubble, popover, menu, tooltip, toast and dialog got a 1px\n      phosphor ring AND eight one-pixel corner brackets. On a page like the\n      agent-preset list that is dozens of hard rectangles and hundreds of\n      bracket segments — a lot of ink saying nothing. A machine console is\n      allowed to be beautiful, but not by accumulation.\n\n   So the app keeps its own radii, and raised surfaces are separated by TONE\n   alone. The faint ring that used to sit here was still drawing a rectangle\n   around every card, and a rectangle is a box however thin you make it — the\n   surface ladder already steps `bgBase` → `bgPanel` → `bgWin`, which is how the\n   splash separates its own panes. Nothing is added, so each surface keeps\n   whatever elevation the app already gave it. */\n\n/* ── 3. CONTROLS ─────────────────────────────────────────────────────────── */\n\n/* Primary actions glow instead of casting: the accent fill plus the splash's own\n   button bloom. */\nhtml[data-550c] :where([class*='_primary']) {\n  box-shadow: 0 0 14px rgba(var(--c-glow-rgb), 0.22);\n}\n\nhtml[data-550c] :where(button, [role='button']):hover {\n  box-shadow: 0 0 12px rgba(var(--c-glow-rgb), 0.18);\n}\n\n/* Focus is a phosphor ring, not a browser outline. `outline` is used rather than\n   a border so focus never changes a box's size. */\nhtml[data-550c] :focus-visible {\n  outline: 1px solid var(--c-amber);\n  outline-offset: 1px;\n  box-shadow: var(--c-glow-soft);\n}\n\n/* The new-session button is the console's power switch: the accent on its face,\n   not a ring drawn round it. */\nhtml[data-550c] :where([class*='_newSession']) {\n  color: var(--c-amber-b);\n  text-shadow: var(--c-glow-text);\n}\n\n/* Selected rows carry the accent rule the splash puts on an active window title.\n   An inset shadow, so the row keeps its box. */\nhtml[data-550c] :where([class*='_sessionRow'], [class*='_projectRow'], [class*='_folder'])[class*='_selected'],\nhtml[data-550c] :where([class*='_folderActive']) {\n  box-shadow: inset 2px 0 0 0 var(--c-amber);\n}\n\n/* ── 4. THE COMPOSER ─────────────────────────────────────────────────────── */\n\n/* The composer is a POOL OF LIGHT, not a panel.\n\n   It used to be a filled rounded rectangle, and that is why it still read as a\n   box even with its border removed: a flat fill of `bgWin` on a darker page IS a\n   rectangle, however soft its corners. So there is no fill at all — only a soft\n   radial bloom that fades out before it reaches an edge, which leaves nothing\n   for the eye to trace. The input text sits on the page's own ground, where it\n   has all the contrast it needs. */\nhtml[data-550c] [data-composer-card] {\n  background: radial-gradient(84% 110% at 50% 32%, color-mix(in srgb, var(--c-amber) var(--c-editor-wash), transparent), transparent 68%);\n  box-shadow: inset 0 -1px color-mix(in srgb, var(--c-amber) 24%, transparent);\n  caret-color: var(--c-amber);\n}\n\nhtml[data-550c] [data-composer-input] {\n  color: var(--c-text);\n}\n\nhtml[data-550c] :is([data-composer-input] [class*='_placeholder'], [data-composer-placeholder]) {\n  color: var(--dsw-alias-label-secondary);\n}\n\n/* The composer's own copy follows the same 等宽 switch as everything else.\n   It is gated deliberately rather than always-on: the workspace seat sizes\n   itself against the composer's text metrics, so a font swap here narrows that\n   seat by two pixels. With the switch off the skin's geometry is byte-identical\n   to stock DSH; with it on, the only difference left anywhere is text metrics,\n   which is what choosing a different typeface means. */\nhtml[data-550c][data-550c-body-font='mono'] [data-composer-input] {\n  font-family: var(--dsh-550c-font-body);\n}\n\nhtml[data-550c] [data-composer-card]:focus-within {\n  background: radial-gradient(84% 110% at 50% 32%, color-mix(in srgb, var(--c-amber) var(--c-editor-focus-wash), transparent), transparent 68%);\n  box-shadow: inset 0 -2px var(--c-amber);\n}\n\n/* A block cursor parked at the end of an EMPTY composer — the one place a caret\n   glyph is stable, because an empty editor has one line and no flow to disturb.\n   The real caret still works; it just also blinks in phosphor.\n\n   layout-exempt: this is the single decoration in the whole layer that sits IN\n   TEXT FLOW rather than out of it. It has to be inline-block with a width to be\n   visible at all, so unlike every other rule here it does occupy space — the\n   width of one glyph plus 3px, after the placeholder's last character. That is\n   bounded and invisible in practice (the composer is hundreds of pixels wider\n   than its placeholder), but it is a real exception, so it is marked and\n   counted by test/layout-contract.test.mjs rather than hidden. Verified by\n   tools/scenarios/rects.js, which measures the placeholder's box for exactly\n   this reason. */\nhtml[data-550c] [data-composer-input] :where([class*='_placeholder'])::after,\nhtml[data-550c] [data-composer-placeholder]::after {\n  content: '';\n  display: inline-block;\n  width: 0.55em;\n  height: 1.05em;\n  margin-left: 3px;\n  vertical-align: -0.18em;\n  background: var(--c-amber);\n  opacity: 0.75;\n  animation: c-blink 1.06s steps(1) infinite;\n}\n\nhtml[data-550c] [data-composer-card] :where([class*='_trigger'], [class*='_triggerLabel'], [class*='_modes']) {\n  font-family: var(--dsh-550c-font-terminal);\n  letter-spacing: 0.04em;\n}\n\n/* ── 5. TRANSCRIPT, MARKDOWN, CODE ───────────────────────────────────────── */\n\nhtml[data-550c] :where([class*='_markdown'], article, [class*='_md']) :where(h1, h2, h3) {\n  color: var(--c-reading-accent);\n  letter-spacing: 0.02em;\n}\n\nhtml[data-550c] :where([class*='_markdown'], article, [class*='_md']) h2::before {\n  content: '▸ ';\n  color: var(--c-amber-d);\n}\n\nhtml[data-550c] :where([class*='_markdown'], article, [class*='_md']) a {\n  color: var(--c-reading-accent);\n  text-decoration-color: currentColor;\n  text-underline-offset: 2px;\n}\n\nhtml[data-550c] :where([class*='_markdown'], article, [class*='_md']) :not(pre) > code:not(pre code) {\n  color: var(--c-reading-accent);\n  background-color: var(--dsh-550c-code-bg);\n  box-shadow: inset 0 -1px color-mix(in srgb, var(--c-amber) 24%, transparent);\n}\n\n/* Keep Shiki's per-token colors; only paint the ground and plain code ink. */\nhtml[data-550c] :where(pre, [class*='_shiki']) {\n  color: var(--dsh-550c-code-text);\n  background-color: var(--dsh-550c-code-bg);\n}\n\n/* Generic, hash-free diff and error surfaces. DSH and Markdown renderers use\n   these ordinary names/attributes; a future build may add another, but this\n   contract never needs its CSS-module hash to match. */\nhtml[data-550c] :where(\n  [data-diff='add'], [data-diff-type='add'], .diff-add, .addition, ins\n) {\n  background-color: var(--dsh-550c-diff-add-bg);\n  color: var(--dsh-550c-diff-add-text);\n}\n\nhtml[data-550c] :where(\n  [data-diff='add'], [data-diff-type='add'], .diff-add, .addition\n) {\n  box-shadow: inset 2px 0 0 var(--dsh-550c-diff-add-text);\n}\n\nhtml[data-550c] :where(\n  [data-diff='del'], [data-diff='delete'], [data-diff-type='del'], .diff-del, .deletion, del\n) {\n  background-color: var(--dsh-550c-diff-del-bg);\n  color: var(--dsh-550c-diff-del-text);\n}\n\nhtml[data-550c] :where(\n  [data-diff='del'], [data-diff='delete'], [data-diff-type='del'], .diff-del, .deletion\n) {\n  box-shadow: inset 2px 0 0 var(--dsh-550c-diff-del-text);\n}\n\nhtml[data-550c] :where(\n  [role='alert'], [aria-invalid='true'], [data-error], [data-state='error'], .error, .error-message\n) {\n  color: var(--dsh-550c-error);\n  background-color: var(--dsh-550c-error-bg);\n  box-shadow: inset 2px 0 0 var(--dsh-550c-error);\n}\n\nhtml[data-550c] :where([class*='_markdown'], article) :where(th, td) {\n  border-color: rgba(var(--c-glow-rgb), 0.24);\n}\n\nhtml[data-550c] :where([class*='_markdown'], article) th {\n  color: var(--c-reading-accent);\n  letter-spacing: 0.06em;\n}\n\n/* Blockquotes keep whatever border the app gave them and are only recoloured —\n   widening a border would reflow the quote's text. The accent strip is drawn as\n   an inset shadow so it reads as the splash's note strip either way. */\nhtml[data-550c] :where([class*='_markdown'], article) blockquote {\n  border-left-color: var(--c-amber-d);\n  background: rgba(var(--c-glow-rgb), 0.05);\n  box-shadow: inset 2px 0 0 0 var(--c-amber-d);\n}\n\n/* ── 6. RUNNING WORK AS CHARACTER CELLS ──────────────────────────────────── */\n\n/* A tool call that is still running gets the splash's cell bar as an advancing\n   underline, rather than a smooth web progress bar. Decorated, not resized. */\nhtml[data-550c] :where([data-state='running'], [data-running], [class*='_running']) {\n  position: relative;\n}\n\nhtml[data-550c] :where([data-state='running'], [data-running], [class*='_running'])::after {\n  content: '';\n  position: absolute;\n  left: 0;\n  right: 0;\n  bottom: 0;\n  height: 3px;\n  pointer-events: none;\n  background-image: repeating-linear-gradient(90deg, var(--c-amber) 0 4px, transparent 4px 7px);\n  opacity: 0.5;\n  animation: c-cells 1.2s linear infinite;\n}\n\n@keyframes c-cells {\n  from {\n    background-position-x: 0;\n  }\n  to {\n    background-position-x: 7px;\n  }\n}\n\n/* ── THE RUNNING STATUS: DELIBERATELY NO RULE ────────────────────────────── */\n\n/* `深度求索中，用时 41秒` is the app's own line, drawn while a turn is running.\n   It reads as a console readout because its COLOUR comes from the scheme — see\n   `--dsw-alias-label-deep-diving` in `src/palettes.js`. `.EvIC1a_running` sets\n   `color` from that token and rebinds the shared text shimmer to\n   `--dsw-alias-label-deep-diving-shimmer`, so owning the pair is the whole\n   treatment and the app supplies the sweep.\n\n   AN EARLIER PASS PAINTED OVER IT AND MADE IT WORSE. It set\n   `background-clip: text` with a gradient built from `--c-text-dim`, and\n   `color: transparent` to let the gradient show. That replaced a phosphor-coloured\n   line with a *grey* one that only brightened where the band passed — reported,\n   exactly, as \"深度求索太没辨识度了\". It also fought the app's own shimmer with a\n   second, differently-timed one. Tokens, not paint: the line was never the\n   problem, its colour was.\n\n   Nothing is added and nothing is resized, so the contract holds either way —\n   but the reason to prefer the token is that it is one value instead of a\n   gradient, a keyframe, a clip and a transparent-colour trick. */\n\n/* ── ELEVATED SURFACES ARE PANELS, NOT GLASS ─────────────────────────────── */\n\n/* DSH's menus and hover cards are translucent by design: they paint\n   `--dsw-menu-surface-fill` and then blur and saturate whatever sits behind them\n   (`blur(40px) saturate(150%)`). Over a console that reads as frosted plastic —\n   the milkiness is the blur pulling the page's colours up through the panel.\n\n   The fill itself is now the scheme's panel material, nearly opaque (see\n   `--dsw-menu-surface-fill` in `src/palettes.js`), which already leaves the\n   filter nothing to show. Turning it off as well is the honest statement of the\n   intent, and it is the cheaper frame: a full-screen backdrop filter is real work\n   on every open.\n\n   Declared on `body`, not on `html`, and for the same reason the ladder is:\n   DSH defines this token on `body`, and a custom property set on an ancestor is\n   shadowed by the descendant's own declaration. `html[data-550c] body` outranks\n   it; `html[data-550c]` alone would not. */\nhtml[data-550c] body {\n  --dsw-menu-backdrop-filter: none;\n}\n\n/* ── 7. SCROLLBARS AS RAILS ──────────────────────────────────────────────── */\n\n/* Appearance only. The scrollbar's THICKNESS is a layout property: the app's\n   scroll bodies are `overflow:auto`, so a wider scrollbar narrows their content\n   box and shifts everything inside by the difference. An earlier draft set\n   `width:10px` here and moved the composer cluster by two pixels — caught by\n   tools/scenarios/rects.js. Colour, corner and thumb inset are free; size is\n   not, so the platform's own width is left alone. */\nhtml[data-550c] ::-webkit-scrollbar-track {\n  background: rgba(var(--c-glow-rgb), 0.05);\n}\n\nhtml[data-550c] ::-webkit-scrollbar-thumb {\n  border-radius: 0;\n  background-clip: padding-box;\n}\n\nhtml[data-550c] ::-webkit-scrollbar-corner {\n  background: transparent;\n}\n\nhtml[data-550c] {\n  scrollbar-color: var(--dsw-alias-scrollbar-bg-l1) transparent;\n}\n\n/* ── 8. ATMOSPHERE ───────────────────────────────────────────────────────── */\n\n/* One overlay carries every atmospheric effect, so they switch as a unit and can\n   never intercept a click. It sits above the app (2147480000) but below the boot\n   splash (2147482000), so a splash playing over a skinned UI stays clean. */\nhtml[data-550c] .c-crt,\nhtml[data-550c] .c-crt * {\n  pointer-events: none !important;\n  /* The darwin base sheet turns direct body children into no-drag regions;\n     `initial` takes this overlay out of that computation rather than turning\n     the whole top of the window into a drag handle. */\n  -webkit-app-region: initial !important;\n}\n\nhtml[data-550c] .c-crt {\n  position: fixed;\n  inset: 0;\n  z-index: 2147480000;\n  overflow: hidden;\n}\n\n/* The same darwin exemption as .c-crt above, for the layers added later.\n   Issue #3: on macOS the window could not be dragged while the skin was on —\n   `html[data-platform=darwin] body > :not(#root)` turns every direct body child\n   into a no-drag rectangle, and these three cover the whole viewport, so they\n   subtract the entire window from the draggable area. `initial` computes to\n   `none`, which takes the layer out of that computation instead of punching a\n   no-drag hole through the whole window. */\nhtml[data-550c] .c-grid,\nhtml[data-550c] .c-eye,\nhtml[data-550c] .c-lift {\n  -webkit-app-region: initial !important;\n}\n\n/* Scanlines: a 3px period at very low alpha. The alpha is load-bearing —\n   anything above ~0.2 turns 12px CJK into mush. */\nhtml[data-550c] .c-crt .c-scan {\n  position: absolute;\n  inset: 0;\n  background: repeating-linear-gradient(180deg, var(--dsh-550c-scanline) 0 1px, rgba(0, 0, 0, 0) 1px 3px);\n  opacity: var(--c-scan-strength, 0.5);\n}\n\n/* The rolling refresh band a CRT shows: one soft bright bar, very slow. */\nhtml[data-550c] .c-crt .c-roll {\n  position: absolute;\n  left: 0;\n  right: 0;\n  top: 0;\n  height: 28vh;\n  /* 【性能】原来动画 top（每帧布局 + 重绘整条 28vh 的渐变）。\n     改成 transform，交给合成层；will-change 让它只提升一次。 */\n  will-change: transform;\n  background: linear-gradient(\n    180deg,\n    rgba(var(--c-glow-rgb), 0) 0%,\n    rgba(var(--c-glow-rgb), 0.035) 50%,\n    rgba(var(--c-glow-rgb), 0) 100%\n  );\n  animation: c-roll 9s linear infinite;\n}\n\n@keyframes c-roll {\n  from {\n    transform: translateY(-30vh);\n  }\n  to {\n    transform: translateY(100vh);\n  }\n}\n\n/* Vignette: the tube's corner falloff. */\nhtml[data-550c] .c-crt .c-vig {\n  position: absolute;\n  inset: 0;\n  background: radial-gradient(ellipse 78% 78% at 50% 50%, rgba(0, 0, 0, 0) 55%, rgba(0, 0, 0, 0.42) 100%);\n  opacity: var(--c-vig-strength, 0.7);\n}\n\n/* A barely-there global flicker. Stepped, not smooth: a smooth sine reads as a\n   rendering bug, a stepped one reads as a phosphor. */\nhtml[data-550c] .c-crt .c-flicker {\n  position: absolute;\n  inset: 0;\n  background: rgba(var(--c-glow-rgb), 0.012);\n  animation: c-flick 4.7s steps(1) infinite;\n}\n\n@keyframes c-flick {\n  0%,\n  96% {\n    opacity: 0;\n  }\n  96.5% {\n    opacity: 1;\n  }\n  97% {\n    opacity: 0;\n  }\n  98.2% {\n    opacity: 1;\n  }\n  98.6% {\n    opacity: 0;\n  }\n  100% {\n    opacity: 0;\n  }\n}\n\n/* The bloom: a soft accent wash from the top of the tube, which is what makes\n   the palette feel emissive rather than merely dark. */\nhtml[data-550c] .c-crt .c-bloom {\n  position: absolute;\n  inset: 0;\n  background: radial-gradient(ellipse 60% 40% at 50% 0%, rgba(var(--c-glow-rgb), 0.06), rgba(var(--c-glow-rgb), 0) 70%);\n}\n\n/* The prompt cursor: a blinking block at the end of the transcript, which is\n   where the splash's log ends too. */\nhtml[data-550c] .c-cursor::after {\n  content: '';\n  display: inline-block;\n  width: 0.62em;\n  height: 1em;\n  margin-left: 2px;\n  vertical-align: -0.16em;\n  background: var(--c-amber);\n  box-shadow: 0 0 7px rgba(var(--c-glow-rgb), 0.6);\n  animation: c-blink 1.06s steps(1) infinite;\n}\n\n/* The ● REC beat, for the session activity dot the sidebar already draws. */\nhtml[data-550c] .c-rec > s {\n  animation: c-blink 1.06s steps(1) infinite;\n}\n\n@keyframes c-blink {\n  0%,\n  50% {\n    opacity: 1;\n  }\n  50.01%,\n  100% {\n    opacity: 0.12;\n  }\n}\n\n/* ── 9. EFFECT SWITCHES ──────────────────────────────────────────────────── */\n\nhtml[data-550c][data-550c-scan='off'] .c-crt .c-scan,\nhtml[data-550c][data-550c-scan='off'] .c-crt .c-roll,\nhtml[data-550c][data-550c-scan='off'] .c-crt .c-flicker,\nhtml[data-550c][data-550c-vig='off'] .c-crt .c-vig,\nhtml[data-550c][data-550c-vig='off'] .c-crt .c-bloom {\n  display: none;\n}\n\n/* ── 10. THE DIALOG BOX, REBUILT AS A CONSOLE ────────────────────────────── */\n\n/* THE ONE AUTHORISED LAYOUT EXCEPTION.\n\n   Everything else in this sheet is forbidden from changing DSH's geometry, and\n   test/layout-contract.test.mjs enforces that. The dialog box is deliberately\n   different: this pass gives it a header band (the animated mark and the rate\n   meter, top left), a terminal input, and a control row where the compute-load\n   rheostat abuts the model selector. The composer card therefore gets taller,\n   and the geometry check knows it — it asserts that nothing OUTSIDE the composer\n   moves, and reports the composer region separately instead of pretending it is\n   fixed.\n\n   THE STYLE, AND WHAT IT IS NOT\n\n   An earlier pass drew this like a dot-matrix terminal: `█`/`·` text, 1px\n   right-angled brackets, character-cell bars. It read as a 1980s compiler and\n   clashed with DSH, whose surfaces are soft, rounded and quiet.\n\n   So the rule for everything below is LIGHT, NOT LINES. Where the old pass put a\n   border it now puts a gradient or a glow; where it put square corners it puts\n   the app's own radii; where it put a row of characters it puts a rail with a\n   luminous fill. The console still reads as a machine — but as a machine that\n   belongs to this application. */\n\nhtml[data-550c] .c-console-head {\n  display: flex;\n  align-items: center;\n  gap: 12px;\n  box-sizing: border-box;\n  padding: 0 6px 9px;\n  font-family: var(--c-mono);\n  font-size: 10px;\n  line-height: 1;\n  letter-spacing: 0.16em;\n  text-transform: uppercase;\n  color: var(--c-text-dim);\n  user-select: none;\n}\n\n/* The mark is NOT framed, and it is not text. It is a grid of cells whose empty\n   positions are invisible, so the logotype reads as lettering rather than as a\n   dot matrix — the difference between depicting a machine and emulating its\n   display hardware. */\nhtml[data-550c] .c-mark {\n  --cell: 3px;\n  display: grid;\n  grid-template-columns: repeat(var(--cols), var(--cell));\n  gap: 1px;\n  flex: none;\n  /* 【性能】这里原来挂着 c-mark-breathe（对容器做 filter 动画）。\n     filter 每帧都要重绘整块 95 格的点阵，实测占皮肤总 CPU 的三分之二。\n     呼吸感由每个格子的 c-mark-shimmer 提供，容器不再单独动画。 */\n}\n\nhtml[data-550c] .c-cell {\n  width: var(--cell);\n  height: var(--cell);\n  border-radius: 0.5px;\n  background: transparent;\n}\n\n/* Only lit cells are drawn. `data-lit` is set by the boot sequence, one cell at\n   a time, so the mark writes itself out and then stays. */\nhtml[data-550c] .c-cell[data-lit='1'] {\n  background: var(--c-amber);\n  box-shadow: 0 0 4px rgba(var(--c-glow-rgb), 0.7);\n  /* The phase is per COLUMN, so the light travels across the mark as a wave\n     instead of the whole thing blinking. This is what makes it dynamic. */\n  animation: c-mark-shimmer 2.6s ease-in-out infinite;\n  animation-delay: calc(var(--col) * 65ms);\n}\n\n@keyframes c-mark-shimmer {\n  0%,\n  100% {\n    opacity: 0.45;\n  }\n  50% {\n    opacity: 1;\n  }\n}\n\n/* ── THE MARK WHILE THE AGENT IS WORKING ─────────────────────────────────── */\n\n/* The logo loads. There is no separate spinner and no progress box: the mark\n   itself enters a loading state, which is the only honest way to show \"this\n   machine is working\" on a console whose identity IS this mark.\n\n   The sweep runs in READING order (`--seq`, not `--col`), so the light travels\n   the way the logotype was written — which reads as the logo being written out\n   again, on a loop. A wave across the columns would only look like the idle\n   shimmer moving faster, which is why the two use different phases.\n\n   Negative delays so the loop is already in flight on the first frame; and the\n   cells go dark at the tail rather than merely dimming, so the sweep has a head\n   and a tail and the direction is unmistakable. */\nhtml[data-550c] .c-console-head[data-550c-working] .c-cell[data-lit='1'] {\n  animation: c-mark-rewrite 1.35s linear infinite;\n  animation-delay: calc(var(--seq) * -22ms);\n}\n\n@keyframes c-mark-rewrite {\n  0% {\n    opacity: 1;\n    box-shadow: 0 0 11px rgba(var(--c-glow-rgb), 1);\n  }\n  45% {\n    opacity: 0.5;\n    box-shadow: 0 0 4px rgba(var(--c-glow-rgb), 0.4);\n  }\n  70%,\n  100% {\n    opacity: 0.14;\n    box-shadow: none;\n  }\n}\n\n/* The readout turns with it, so the working state is legible as text and not only\n   as movement. */\nhtml[data-550c] .c-console-head[data-550c-working] .c-console-state {\n  color: var(--c-amber-b);\n  text-shadow: 0 0 9px currentColor;\n}\n\n/* The breathing glow stops while working: it belongs to the resting state, and\n   two rhythms at once would muddy the sweep. */\nhtml[data-550c] .c-console-head[data-550c-working] .c-mark {\n  animation: none;\n}\n\n/* ── the rate meter, in the header right after the mark ──────────────────── */\n\n/* A RATE gauge, not a progress bar: it shows how fast the machine is writing at\n   this moment, and falls back to nothing when output stops. A hairline rail with\n   a luminous fill, and it takes the header's spare width — a meter too short to\n   separate a quiet answer from a fast one is not a meter. */\nhtml[data-550c] .c-tps {\n  display: flex;\n  align-items: center;\n  gap: 8px;\n  flex: 1 1 auto;\n  min-width: 0;\n}\n\nhtml[data-550c] .c-tps-rail {\n  position: relative;\n  flex: 1 1 auto;\n  min-width: 0;\n  height: 5px;\n  border-radius: 999px;\n  /* An inset well rather than a flat line: the rail has to read as a channel the\n     light travels along, or the meter looks like a rule on the page. */\n  background: rgba(var(--c-glow-rgb), 0.1);\n  box-shadow: inset 0 0 0 1px rgba(var(--c-glow-rgb), 0.13);\n  overflow: hidden;\n}\n\n/* A slow highlight that travels the empty rail while nothing is being written.\n   A gauge sitting at zero should still look powered — and this is the same\n   travelling light as the mark's shimmer, so the two read as one instrument. */\nhtml[data-550c] .c-tps-rail::after {\n  content: '';\n  position: absolute;\n  inset: 0;\n  border-radius: 999px;\n  background: linear-gradient(90deg, transparent, rgba(var(--c-glow-rgb), 0.5), transparent);\n  background-size: 34% 100%;\n  background-repeat: no-repeat;\n  animation: c-tps-scan 3.4s ease-in-out infinite;\n  transition: opacity 0.4s linear;\n}\n\n/* Once there is real output the scan gets out of the way: the fill is the\n   reading, and a second moving light would compete with it. */\nhtml[data-550c] .c-tps[data-550c-level='busy'] .c-tps-rail::after,\nhtml[data-550c] .c-tps[data-550c-level='hot'] .c-tps-rail::after {\n  opacity: 0;\n}\n\n@keyframes c-tps-scan {\n  0% {\n    background-position: -40% 0;\n  }\n  100% {\n    background-position: 140% 0;\n  }\n}\n\nhtml[data-550c] .c-tps-fill {\n  position: relative;\n  z-index: 1;\n  width: 0;\n  height: 100%;\n  border-radius: 999px;\n  background: linear-gradient(90deg, rgba(var(--c-glow-rgb), 0.5), var(--c-amber));\n  /* A short ease, not a linear snap: the reading should settle, not twitch. */\n  transition: width 0.28s ease-out, background 0.3s linear;\n}\n\nhtml[data-550c] .c-tps-value {\n  flex: none;\n  min-width: 6ch;\n  color: var(--c-text-faint);\n  font-variant-numeric: tabular-nums;\n  text-align: right;\n  transition: color 0.3s linear;\n}\n\nhtml[data-550c] .c-tps-unit {\n  flex: none;\n  color: var(--c-text-faint);\n  letter-spacing: 0.1em;\n}\n\n/* The pressure ladder: quiet → busy → hot. Colour carries the meaning. */\nhtml[data-550c] .c-tps[data-550c-level='busy'] .c-tps-fill {\n  background: linear-gradient(90deg, rgba(var(--c-glow-rgb), 0.55), var(--c-amber), var(--c-amber-b));\n}\n\nhtml[data-550c] .c-tps[data-550c-level='busy'] .c-tps-value {\n  color: var(--c-amber);\n}\n\nhtml[data-550c] .c-tps[data-550c-level='hot'] .c-tps-fill {\n  background: linear-gradient(90deg, var(--c-amber), var(--c-amber-b), var(--c-amber-b));\n  box-shadow: 0 0 10px rgba(var(--c-glow-rgb), 0.8);\n}\n\nhtml[data-550c] .c-tps[data-550c-level='hot'] .c-tps-value {\n  color: var(--c-amber-b);\n  text-shadow: var(--c-glow-text);\n}\n\nhtml[data-550c] .c-console-session {\n  flex: none;\n  color: var(--c-text-faint);\n  font-variant-numeric: tabular-nums;\n  opacity: 0.75;\n}\n\nhtml[data-550c] .c-console-state {\n  flex: none;\n  color: var(--c-amber-b);\n  letter-spacing: 0.24em;\n  text-shadow: var(--c-glow-text);\n}\n\n/* ── the compute-load rheostat, laid out in the control row's middle ─────── */\n\n/* ALWAYS ON SCREEN, ALWAYS GRABBABLE. There is no trigger and no popover: a\n   fader you must open first is a menu, not a fader. It takes the control row's\n   empty middle — between the app's tools group and its trailing group — and\n   stretches to fill it. */\nhtml[data-550c] .c-load {\n  display: flex;\n  align-items: center;\n  gap: 10px;\n  /* The greedy item in the row: the app's own groups stay at their natural width\n     at the two ends, and the fader owns everything between them. */\n  flex: 1 1 auto;\n  min-width: 120px;\n  font-family: var(--c-mono);\n  font-size: 10px;\n  line-height: 1;\n  letter-spacing: 0.14em;\n  text-transform: uppercase;\n  user-select: none;\n}\n\nhtml[data-550c] .c-load-key {\n  flex: none;\n  color: var(--c-text-faint);\n  letter-spacing: 0.16em;\n}\n\nhtml[data-550c] .c-load-now {\n  flex: none;\n  min-width: 4ch;\n  color: var(--c-amber);\n  transition: color 0.25s linear, text-shadow 0.25s linear;\n}\n\n/* The fader itself. */\nhtml[data-550c] .c-load-track {\n  position: relative;\n  flex: 1 1 auto;\n  min-width: 0;\n  height: 20px;\n  cursor: ew-resize;\n  touch-action: none;\n}\n\n/* THE BLOCKS: dense narrow slanted rectangles, packed edge to edge. Each one is\n   a skewed rectangle with its own edges and its own gap, which is what a striped\n   gradient cannot draw — and the whole point of the texture is that the cells\n   stay countable. Flex distributes them, so their width follows the track. */\nhtml[data-550c] .c-load-cells {\n  position: absolute;\n  inset: 0;\n  display: flex;\n  align-items: center;\n  gap: 2px;\n}\n\nhtml[data-550c] .c-load-cell {\n  flex: 1 1 0;\n  min-width: 0;\n  height: 13px;\n  border-radius: 1px;\n  /* The slant. One angle for every block, so the row reads as a single sheared\n     surface rather than a set of independently tilted chips. */\n  transform: skewX(-18deg);\n  background: rgba(var(--c-glow-rgb), 0.16);\n  transition: background 0.18s linear, box-shadow 0.18s linear;\n}\n\n/* A lit block: the accent on its face plus a little bloom, so a lit run reads as\n   powered rather than merely brighter.\n\n   And it FLOWS. Only lit blocks carry the animation, so the movement exists only\n   where the load has already reached — the dark blocks stay perfectly still, and\n   the boundary between moving light and dead cells is what makes the covered\n   region legible as \"live\" at a glance. The phase comes from the block's own\n   index, so the light travels along the run as a wave instead of every cell\n   pulsing together. The delay is negative so the wave is already in motion on\n   the first frame rather than starting from the left edge. */\nhtml[data-550c] .c-load-cell[data-lit='1'] {\n  background: var(--c-amber);\n  box-shadow: 0 0 6px rgba(var(--c-glow-rgb), 0.7);\n  animation: c-load-flow 1.7s linear infinite;\n  animation-delay: calc(var(--i) * -55ms);\n}\n\n@keyframes c-load-flow {\n  0%,\n  100% {\n    opacity: 0.55;\n  }\n  45% {\n    opacity: 1;\n  }\n}\n\n/* The handle: a bright slanted bar sitting on the boundary between lit and dark,\n   at the same angle as the blocks so it reads as part of the same surface. */\nhtml[data-550c] .c-load-detents {\n  position: absolute;\n  left: 0;\n  right: 0;\n  bottom: 0;\n  height: 4px;\n  pointer-events: none;\n}\n\nhtml[data-550c] .c-load-notch {\n  position: absolute;\n  bottom: 0;\n  width: 2px;\n  height: 3px;\n  transform: translateX(-50%) skewX(-18deg);\n  background: rgba(var(--c-glow-rgb), 0.28);\n  transition: height 140ms ease, background-color 140ms ease, box-shadow 140ms ease;\n}\n\nhtml[data-550c] .c-load-notch[data-passed='1'] {\n  background: rgba(var(--c-glow-rgb), 0.52);\n}\n\nhtml[data-550c] .c-load-notch[data-active='1'] {\n  height: 5px;\n  background: var(--c-amber-b);\n  box-shadow: 0 0 6px rgba(var(--c-glow-rgb), 0.85);\n}\n\nhtml[data-550c] .c-load-thumb {\n  position: absolute;\n  top: 50%;\n  width: 3px;\n  height: 19px;\n  transform: translate(-50%, -50%) skewX(-18deg);\n  background: var(--c-amber-b);\n  box-shadow: 0 0 10px rgba(var(--c-glow-rgb), 0.9);\n  transition: background 0.25s linear, box-shadow 0.25s linear, transform 140ms cubic-bezier(0.22, 1, 0.36, 1);\n  pointer-events: none;\n  will-change: left, transform;\n}\n\nhtml[data-550c] .c-load-track[data-dragging='1'] {\n  cursor: grabbing;\n}\n\nhtml[data-550c] .c-load-track[data-dragging='1'] .c-load-thumb {\n  width: 4px;\n  height: 21px;\n  box-shadow: 0 0 14px rgba(var(--c-glow-rgb), 1);\n}\n\nhtml[data-550c] .c-load[data-detent-kick='1'] .c-load-thumb {\n  transform: translate(-50%, -50%) skewX(-18deg) scaleY(1.16);\n}\n\nhtml[data-550c] .c-load[data-detent-kick='1'] .c-load-now {\n  text-shadow: 0 0 12px currentColor;\n}\n\nhtml[data-550c] .c-load-track:focus-visible {\n  outline: 1px solid var(--c-amber);\n  outline-offset: 3px;\n  border-radius: 4px;\n}\n\n/* ── the load ladder ─────────────────────────────────────────────────────── */\n\n/* As the fader climbs the whole control heats up: the lit blocks, the handle and\n   the readout all shift together, so \"how loaded is it\" is legible from any of\n   them without reading a number. */\nhtml[data-550c] .c-load[data-550c-level='low'] .c-load-now {\n  color: var(--c-cyan);\n}\n\nhtml[data-550c] .c-load[data-550c-level='low'] .c-load-cell[data-lit='1'] {\n  background: var(--c-cyan);\n  box-shadow: 0 0 6px rgba(79, 209, 197, 0.6);\n}\n\nhtml[data-550c] .c-load[data-550c-level='low'] .c-load-thumb {\n  background: var(--c-cyan);\n}\n\nhtml[data-550c] .c-load[data-550c-level='mid'] .c-load-now {\n  color: var(--c-amber);\n}\n\nhtml[data-550c] .c-load[data-550c-level='high'] .c-load-now {\n  color: var(--c-amber-b);\n  text-shadow: var(--c-glow-text);\n}\n\nhtml[data-550c] .c-load[data-550c-level='high'] .c-load-cell[data-lit='1'] {\n  background: var(--c-amber-b);\n  box-shadow: 0 0 7px rgba(var(--c-glow-rgb), 0.85);\n}\n\nhtml[data-550c] .c-load[data-550c-level='high'] .c-load-thumb {\n  background: var(--c-amber-b);\n}\n\nhtml[data-550c] .c-load[data-550c-level='max'] .c-load-now {\n  color: var(--c-red);\n  text-shadow: 0 0 8px currentColor;\n  animation: c-load-alarm 0.9s steps(1) infinite;\n}\n\nhtml[data-550c] .c-load[data-550c-level='max'] .c-load-cell[data-lit='1'] {\n  background: var(--c-red);\n  box-shadow: 0 0 8px color-mix(in srgb, var(--c-red) 70%, transparent);\n}\n\nhtml[data-550c] .c-load[data-550c-level='max'] .c-load-thumb {\n  background: var(--c-red);\n  box-shadow: 0 0 12px color-mix(in srgb, var(--c-red) 80%, transparent);\n}\n\n@keyframes c-load-alarm {\n  0%,\n  55% {\n    opacity: 1;\n  }\n  55.01%,\n  100% {\n    opacity: 0.35;\n  }\n}\n\n/* ── the fader on a model with no effort setting ─────────────────────────── */\n\n/* `ModelSelect` renders its effort suffix only when the model has one, so an\n   absent suffix means there is nothing to choose. The fader then has to stop\n   being a control rather than keep naming a level: all cells dark, no handle,\n   no hover, a readout that says 不适用 instead of a detent.\n\n   It keeps its place in the row — the row is the app's layout and this is the\n   skin's own furniture inside it — so nothing moves when the model changes. */\nhtml[data-550c] .c-load[data-550c-unavailable] .c-load-now {\n  color: var(--c-text-faint);\n  text-shadow: none;\n  animation: none;\n}\n\nhtml[data-550c] .c-load[data-550c-unavailable] .c-load-thumb {\n  display: none;\n}\n\nhtml[data-550c] .c-load[data-550c-unavailable] .c-load-track {\n  cursor: default;\n}\n\nhtml[data-550c] .c-load[data-550c-unavailable] .c-load-cell {\n  background: rgba(var(--c-glow-rgb), 0.08);\n}\n\n/* ── the effort picker the rheostat replaces ─────────────────────────────── */\n\n/* WHILE THE CONSOLE IS DRIVING THE APP'S OWN MENUS, THEY ARE INVISIBLE.\n\n   There is no service for setting reasoning effort, so the fader sets it the way\n   a user would: it opens the model menu, steps into the 推理等级 submenu, clicks\n   the level and closes up again. That work has to happen — the option buttons\n   only exist while the menu is open — but nobody should SEE it. It was visible,\n   and the report was exact: every move of the fader flashed the effort picker\n   open and shut under the user's hand.\n\n   `visibility` rather than `display` on purpose: a `display:none` menu would be\n   laid out at zero size and is the kind of state change that can make React skip\n   work, while `visibility:hidden` keeps the menu fully built and fully\n   clickable — the drive needs it present, just not seen.\n\n   Scoped under BOTH attributes, not just the driving marker: a rule that could\n   fire while the skin is off would be able to hide the app's own menu with\n   nothing on screen to explain it.\n\n   `_menu`, not `_7KE1Ra_menu`. The hash is per-BUILD: `_7KE1Ra` is what the web\n   profile's node_modules spells, while the desktop app's asar spells the same\n   module `oXE0lW_menu`. Keying on the hash meant this rule, and every other\n   app-side selector in this plugin, silently did nothing on the desktop — where\n   the effort picker stayed on screen beside the fader that was meant to replace\n   it. Local names are stable across builds; hashes are not. */\nhtml[data-550c][data-550c-driving] [class*='_menu'] {\n  visibility: hidden !important;\n}\n\n/* The harness offers reasoning effort inside the model dropdown. The rheostat\n   takes that over, so the dropdown's copy is hidden — two controls for one\n   setting is worse than either alone.\n\n   Hidden, never removed: the option buttons inside are exactly what the console\n   clicks to set the level for real, and a `display:none` button is still\n   clickable. The suffix on the model trigger goes too, because the rheostat now\n   states the level and saying it twice reads as two different settings.\n\n   layout-exempt: this rule hides one of the app's OWN nodes, which is a layout\n   property on a DSH element and therefore a genuine exception to this sheet's\n   rule. It is confined to the dialog box — the one region this pass is\n   authorised to restructure — and it is marked and counted by\n   test/layout-contract.test.mjs rather than buried inside a widened check. */\nhtml[data-550c] [data-550c-effort],\nhtml[data-550c] [class*='_triggerEffort'] {\n  display: none !important;\n}\n\n/* Its own switch, so the console can be turned off without turning off the skin. */\nhtml[data-550c][data-550c-mark='off'] .c-console-head,\nhtml[data-550c][data-550c-mark='off'] .c-load {\n  display: none;\n}\n\n/* ── 11. THE INSTRUMENT PANEL: SIDEBAR ───────────────────────────────────── */\n\n/* The sidebar is the one surface that is on screen for the whole session, so it\n   is where the console's identity can afford to be stated rather than implied.\n   Everything here is either a token remap through the ladder or an\n   absolutely-positioned decoration; the column's geometry is untouched.\n\n   `data-550c-panel` carries the switch, with three values:\n     full     sidebar + backdrop grid\n     sidebar  sidebar only\n     grid     backdrop only\n     off      neither\n   The decorations are mounted by src/panel.js only for the halves that are on, so\n   the rules below can assume their nodes exist. */\n\n/* The four bracket corners. Drawn as eight gradients on one node — two per corner\n   — because a border cannot be broken at the middle of an edge without a second\n   element per corner, and this node must never grow a box of its own.\n\n   The anchor marker is what makes `inset` mean the sidebar: the column is not\n   positioned, so an absolute child of it would resolve against the viewport. On\n   the first live run it did exactly that and the frame came out 1588px wide. */\nhtml[data-550c] [data-550c-panel-anchor] {\n  position: relative;\n}\n\nhtml[data-550c] .c-panel-frame {\n  position: absolute;\n  inset: 6px;\n  pointer-events: none;\n  z-index: 3;\n  border-radius: 3px;\n  background-image:\n    linear-gradient(var(--c-rule) 0 0), linear-gradient(var(--c-rule) 0 0),\n    linear-gradient(var(--c-rule) 0 0), linear-gradient(var(--c-rule) 0 0),\n    linear-gradient(var(--c-rule) 0 0), linear-gradient(var(--c-rule) 0 0),\n    linear-gradient(var(--c-rule) 0 0), linear-gradient(var(--c-rule) 0 0);\n  background-repeat: no-repeat;\n  background-size:\n    14px 1px, 1px 14px,\n    14px 1px, 1px 14px,\n    14px 1px, 1px 14px,\n    14px 1px, 1px 14px;\n  background-position:\n    left top, left top,\n    right top, right top,\n    left bottom, left bottom,\n    right bottom, right bottom;\n  opacity: 0.65;\n}\n\n/* The raster every instrument face has printed on it. Very low alpha: at 0.05 it\n   is the surface's texture, above about 0.1 it competes with 12px CJK. */\nhtml[data-550c] .c-panel-frame::before {\n  content: '';\n  position: absolute;\n  inset: 0;\n  pointer-events: none;\n  background-image:\n    repeating-linear-gradient(0deg, var(--c-rule) 0 1px, transparent 1px 24px),\n    repeating-linear-gradient(90deg, var(--c-rule) 0 1px, transparent 1px 24px);\n  opacity: 0.055;\n}\n\n/* The label band at the head of the column. Dashed, like a form's field rule, and\n   spaced like the splash's panel captions. */\nhtml[data-550c] .c-panel-frame::after {\n  content: '550C // CONSOLE';\n  position: absolute;\n  left: 0;\n  right: 0;\n  /* INSIDE the frame's own inset, not above it. At `top:-7px` the label sat\n     outside the column and was clipped by its top edge — the one place on this\n     surface where there is free space is between the frame's rule and the\n     wordmark, and that is where it goes. */\n  top: 6px;\n  padding: 0 8px 3px;\n  font-family: var(--c-mono);\n  font-size: 8px;\n  line-height: 10px;\n  letter-spacing: 0.34em;\n  color: var(--c-amber-d, var(--c-text-faint));\n  text-transform: uppercase;\n  background-image: linear-gradient(90deg, var(--c-rule) 0 6px, transparent 6px 12px);\n  background-repeat: repeat-x;\n  background-position: left bottom;\n  background-size: 12px 1px;\n  /* The rule has to sit still while the label reads: a moving background here\n     would drag the text with it. Only the opacity breathes. */\n  animation: c-panel-breathe 6.4s ease-in-out infinite;\n}\n\n@keyframes c-panel-breathe {\n  0%,\n  100% {\n    opacity: 0.55;\n  }\n  50% {\n    opacity: 1;\n  }\n}\n\n/* A status tick on every session row, in the row's leading gutter. It is the\n   smallest possible statement of \"this row is a channel\", and it costs one node\n   per row. */\nhtml[data-550c] .c-panel-tick {\n  position: absolute;\n  left: 4px;\n  top: 50%;\n  width: 2px;\n  height: 10px;\n  margin-top: -5px;\n  pointer-events: none;\n  background: var(--c-amber-d, var(--c-text-faint));\n  opacity: 0.5;\n  transition: opacity 0.2s linear, background 0.2s linear;\n}\n\nhtml[data-550c] [data-row-key^='session:'] {\n  position: relative;\n}\n\nhtml[data-550c] [data-row-key^='session:']:is(:focus-visible, :has(:focus-visible)) {\n  outline: 1px solid var(--c-amber);\n  outline-offset: -2px;\n}\n\nhtml[data-550c] [data-row-key^='session:']:is(:hover, :focus-visible, :has(:focus-visible)) .c-panel-tick {\n  background: var(--c-amber);\n  opacity: 1;\n}\n\n/* The project rows get a hairline rail down the group, so a workspace's sessions\n   read as belonging to it rather than merely following it. Drawn as a gradient on\n   the app's own row — no node, and no layout property. */\nhtml[data-550c] [data-row-key^='workspace:'] {\n  background-image: linear-gradient(90deg, var(--c-rule) 0 1px, transparent 1px);\n  background-repeat: no-repeat;\n  background-position: 9px bottom;\n  background-size: 1px 8px;\n  opacity: 1;\n}\n\n/* ── 11b. THE OPEN CHANNEL: HOVER INTERFERENCE, INVERTED SELECTION ──────── */\n\n/* A conversation row is a channel, and switching to one is a channel opening.\n   The two states say that the way a terminal does:\n\n     hover     a short burst of interference\n     selected  a solid phosphor edge on a stable tinted surface\n\n   NOTHING HERE MOVES THE ROW. The tear is a pseudo-element's\n   `background-position`, which is paint; the selection is `background` and\n   `color`. `transform` — the obvious way to displace a slice — is a layout\n   property on a DSH element and is forbidden by this sheet's own contract, and\n   it would move the row's hit target as well as its pixels.\n\n   Interference fires once on hover. Keyboard focus uses the regular focus ring. */\n\nhtml[data-550c] [data-row-key^='session:']::after {\n  content: '';\n  position: absolute;\n  inset: 0;\n  pointer-events: none;\n  border-radius: inherit;\n  opacity: 0;\n  /* Three slices at three heights, in the scheme's own tear triple. NOT a fixed\n     red/green/blue: whether a tear is chromatic is a property of the phosphor,\n     and hardcoding one put a red fringe on the P4 white screen — a different\n     machine leaking into this one. See `glitch` in `src/palettes.js`.\n     `screen` so they add light where they cross the row's text rather than\n     punching holes in it. */\n  background-image:\n    linear-gradient(90deg, transparent 0 6%, var(--c-glitch-1) 6% 38%, transparent 38%),\n    linear-gradient(90deg, transparent 0 46%, var(--c-glitch-2) 46% 68%, transparent 68%),\n    linear-gradient(90deg, transparent 0 74%, var(--c-glitch-3) 74% 94%, transparent 94%);\n  background-size: 100% 3px, 100% 2px, 100% 4px;\n  background-repeat: no-repeat;\n  background-position: 0 24%, 0 58%, 0 80%;\n  mix-blend-mode: screen;\n}\n\n@media (hover: hover) {\n  html[data-550c] [data-row-key^='session:']:not([aria-selected='true']):hover {\n    background-color: color-mix(in srgb, var(--c-amber) 8%, var(--c-sidebar));\n  }\n}\n\n@media (hover: hover) and (prefers-reduced-motion: no-preference) {\n  html[data-550c] [data-row-key^='session:']:not([aria-selected='true']):hover::after {\n    animation: c-channel-tear 460ms steps(1);\n  }\n}\n\nhtml[data-550c][data-550c-tone='light'] [data-row-key^='session:']::after {\n  mix-blend-mode: multiply;\n  --c-tear-peak: 0.16;\n}\n\n/* The displacement is the whole effect: each slice jumps to a different x on each\n   step, so the row appears to lose horizontal hold for a frame or two. */\n@keyframes c-channel-tear {\n  0%,\n  20% {\n    opacity: 0;\n  }\n  21% {\n    opacity: var(--c-tear-peak, 0.55);\n    background-position: -8px 24%, 11px 58%, -5px 80%;\n  }\n  34% {\n    opacity: calc(var(--c-tear-peak, 0.55) * 0.55);\n    background-position: 6px 19%, -9px 62%, 7px 76%;\n  }\n  45% {\n    opacity: var(--c-tear-peak, 0.55);\n    background-position: -4px 31%, 5px 55%, -11px 83%;\n  }\n  56% {\n    opacity: calc(var(--c-tear-peak, 0.55) * 0.7);\n    background-position: 9px 26%, -6px 60%, 3px 79%;\n  }\n  67%,\n  100% {\n    opacity: 0;\n  }\n}\n\n/* ── the selected conversation ──────────────────────────────────────────── */\n\n/* Keep the title in high-contrast ink and let the edge carry the selection. */\nhtml[data-550c] [data-row-key^='session:'][aria-selected='true'] {\n  background: linear-gradient(90deg, color-mix(in srgb, var(--c-amber) 16%, var(--c-sidebar)), var(--c-sidebar));\n  box-shadow: inset 2px 0 var(--c-amber);\n  color: var(--c-text);\n}\n\nhtml[data-550c] [data-row-key^='session:'][aria-selected='true'] :where(time) {\n  color: var(--dsw-alias-label-secondary);\n}\n\nhtml[data-550c] [data-row-key^='session:'][aria-selected='true'] .c-panel-tick {\n  background: var(--c-amber);\n  opacity: 1;\n  box-shadow: none;\n}\n\n/* ── 12. THE INSTRUMENT PANEL: BACKDROP ──────────────────────────────────── */\n\n/* The console's floor.\n\n   IT IS DRAWN UNDER THE APP, NOT OVER IT. `\u003cbody>` first child, `z-index:-1`, so\n   the app's own surfaces paint on top of it — the frame, the sidebar and the\n   centre column all paint a background, and a layer above them would be drawing\n   over the application rather than behind it. What shows through is exactly the\n   area the app leaves transparent.\n\n   `position:fixed` so it covers the viewport without contributing a scrollable\n   area of its own. */\nhtml[data-550c] .c-grid {\n  position: fixed;\n  inset: 0;\n  z-index: -1;\n  pointer-events: none;\n  background-color: var(--c-bg);\n  background-image:\n    /* The bloom: the light a CRT spills onto the wall behind it. */\n    radial-gradient(ellipse 70% 46% at 50% -6%, rgba(var(--c-glow-rgb), 0.07), transparent 70%),\n    /* The MAJOR grid, every 120px: four squares of the minor grid. */\n    repeating-linear-gradient(0deg, var(--c-rule) 0 1px, transparent 1px 120px),\n    repeating-linear-gradient(90deg, var(--c-rule) 0 1px, transparent 1px 120px);\n}\n\n/* The minor grid, every 24px, at a quarter of the major lines' weight — two\n   layers rather than one image, because a single `background-image` cannot give\n   its own rules different alphas and graph paper is what one weight looks like. */\nhtml[data-550c] .c-grid::before {\n  content: '';\n  position: absolute;\n  inset: 0;\n  pointer-events: none;\n  background-image:\n    repeating-linear-gradient(0deg, var(--c-rule) 0 1px, transparent 1px 24px),\n    repeating-linear-gradient(90deg, var(--c-rule) 0 1px, transparent 1px 24px);\n  opacity: 0.32;\n}\n\n/* THERE WAS A SCAN HEAD HERE, AND IT COST FRAMES.\n *\n * A `.c-grid::after` drifted a 22vh gradient down the tube on an infinite\n * `transform` animation — and it was the single cause of the stutter reported\n * when the sidebar expands. Measured on one page load, same gesture each time:\n *\n *   as shipped                8 frames over 33ms, worst 33.5\n *   scan head hidden          0 frames over 33ms, worst 16.8\n *   scan head promoted        1 frame  over 33ms, worst 33.3   (will-change)\n *\n * PERFECT 60fps with it gone, and only when it is gone. A viewport-sized\n * gradient animating behind a `z-index:-1` layer cannot be composited on its own\n * without a permanent full-screen layer, and even promoted it still dropped a\n * frame; the repaints it forced underneath were the cost.\n *\n * It is also REDUNDANT: the CRT layer already carries a rolling refresh band\n * (`.c-roll`), which is the same idea done once. Two drifting bands on one\n * screen is not atmosphere, it is noise — and this one was paying for it in\n * dropped frames on every sidebar transition. */\n\n/* ── 13. REDUCED MOTION ──────────────────────────────────────────────────── */\n\n@media (prefers-reduced-motion: reduce) {\n  html[data-550c] .c-crt .c-roll,\n  html[data-550c] .c-crt .c-flicker,\n  html[data-550c] .c-crt .c-bloom,\n  html[data-550c] .c-cursor::after,\n  html[data-550c] .c-rec > s,\n  html[data-550c] [data-composer-input] :where([class*='_placeholder'])::after,\n  html[data-550c] [data-composer-placeholder]::after,\n  html[data-550c] .c-load[data-550c-level='max'] .c-load-now,\n  html[data-550c] .c-load-cell[data-lit='1'],\n  html[data-550c] .c-mark,\n  html[data-550c] .c-cell[data-lit='1'],\n  html[data-550c] .c-console-head[data-550c-working] .c-cell[data-lit='1'],\n  html[data-550c] .c-tps-rail::after,\n  html[data-550c] .c-panel-frame::after,\n  html[data-550c] [data-row-key^='session:']::after,\n  html[data-550c] :where([data-state='running'], [data-running])::after {\n    animation: none;\n  }\n  html[data-550c] .c-crt .c-flicker {\n    display: none;\n  }\n  html[data-550c] .c-panel-tick {\n    transition: none;\n  }\n}\n\n/* ── 后台暂停 ───────────────────────────────────────────────────────────────\n   窗口被最小化 / 切到后台时，CSS 动画不会自己停：Chrome 仍按 vsync 推进这些\n   无限动画，实测后台也能吃掉 30% CPU。这里由客户端半边在 visibilitychange\n   时挂上 data-550c-idle，把整棵树的动画暂停在当前位置。 */\nhtml[data-550c][data-550c-idle] *,\nhtml[data-550c][data-550c-idle] *::before,\nhtml[data-550c][data-550c-idle] *::after {\n  animation-play-state: paused !important;\n}\n\n/* ── 亮色主题（纸白）───────────────────────────────────────────────────────\n   磷光在亮底上不成立：辉光在 token 层已经是 none，这里再把扫描线、闪烁、\n   光斑压到\"几乎只是纹理\"的程度，并把点阵/读数的发光阴影去掉 —— 否则纸白底\n   上会糊成一片脏。 */\nhtml[data-550c][data-550c-tone='light'] .c-crt .c-scan {\n  opacity: 0.16;\n}\nhtml[data-550c][data-550c-tone='light'] .c-crt .c-flicker {\n  display: none;\n}\nhtml[data-550c][data-550c-tone='light'] .c-crt .c-roll {\n  opacity: 0.3;\n}\nhtml[data-550c][data-550c-tone='light'] .c-crt .c-vig {\n  opacity: 0.24;\n}\nhtml[data-550c][data-550c-tone='light'] .c-cell[data-lit='1'],\nhtml[data-550c][data-550c-tone='light'] .c-load-cell[data-lit='1'] {\n  box-shadow: none;\n}\n\n/* ── 护眼模式 ──────────────────────────────────────────────────────────────\n   整屏一层很淡的暖色，用 multiply 而不是普通叠加：它压的是亮度，不是刷一层膜，\n   所以深色配色不会变灰、纸白也不会变成黄纸。 */\n.c-eye {\n  position: fixed;\n  inset: 0;\n  pointer-events: none;\n  /* Below the boot splash (2147482000), like the CRT layer. */\n  z-index: 2147481998;\n  background: rgba(255, 176, 96, 0.13);\n  mix-blend-mode: multiply;\n  opacity: 0;\n  transition: opacity 180ms ease;\n}\nhtml[data-550c][data-550c-eye='on'] .c-eye {\n  opacity: 1;\n}\n\n/* ── 亮度曝光层 ────────────────────────────────────────────────────────────\n   滑块调的不是某几个 token，而是**整个界面**的曝光：screen 提亮（黑也能抬起来，\n   brightness() 对近黑无效）、multiply 压暗。图片、代码高亮、边框、CRT 层全覆盖。 */\n.c-lift {\n  position: fixed;\n  inset: 0;\n  pointer-events: none;\n  /* Below the boot splash (2147482000), like the CRT layer. */\n  z-index: 2147481999;\n  background: #fff;\n  opacity: 0;\n  mix-blend-mode: screen;\n  transition: opacity 120ms linear;\n  will-change: opacity;\n}\n\n/* ── EXTERNAL HOST ARBITRATION ─────────────────────────────────────────────\n   `data-550c-external` is maintained by a MutationObserver in the client half.\n   A foreign `html[data-dsh-skin]` retracts the palette and all decoration; a\n   wallpaper retracts every full-screen layer while leaving the palette ours. */\nhtml[data-550c][data-550c-external='wallpaper'] :where(.c-crt, .c-grid, .c-eye, .c-lift),\nhtml[data-550c-external='host'] :where(.c-crt, .c-grid, .c-eye, .c-lift) {\n  display: none !important;\n}\n\n/* ── 15. THE RIGHT SIDEBAR DASHBOARD ────────────────────────────────────── */\n\n/* 右栏顶部的一块读数：地球 / 链路 / 逐核占用。\n   右栏平时是「指南」页 —— 一个标题加四张门卡。那块位置是整屏视觉最先落下的\n   地方，却只用来放四个入口，所以读数挪上去、入口下移。\n\n   全部是皮肤自己的节点（.c-*），不碰 DSH 的盒子；右栏关闭时这些节点也不存在。 */\n\nhtml[data-550c] .c-dash {\n  margin: 0 0 12px;\n  padding: 0 10px;\n  font-family: var(--c-mono);\n}\n\n/* 右栏可以很宽（默认是画幅的 45%），宽的时候仪表排成两栏：地球在左，\n   读数在右，不然一行 48 个点阵字符会拉成一条细线。 */\nhtml[data-550c] .c-dash[data-wide='on'] {\n  display: grid;\n  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);\n  column-gap: 18px;\n  align-items: start;\n}\n\nhtml[data-550c] .c-dash[data-wide='on'] .c-dash-head {\n  grid-column: 1 / -1;\n}\n\nhtml[data-550c] .c-dash[data-wide='on'] .c-dash-globe {\n  grid-row: span 2;\n  height: 168px;\n}\n\nhtml[data-550c] .c-dash[data-wide='on'] .c-dash-canvas {\n  width: 150px;\n  height: 150px;\n}\n\nhtml[data-550c] .c-dash-head {\n  display: flex;\n  align-items: center;\n  justify-content: space-between;\n  padding: 6px 2px 7px;\n  font-size: 9px;\n  letter-spacing: 0.24em;\n  color: var(--c-amber);\n  border-bottom: 1px solid var(--c-rule-color);\n}\n\nhtml[data-550c] .c-dash-clock {\n  color: var(--c-text);\n  font-weight: 400;\n  letter-spacing: 0.08em;\n  font-variant-numeric: tabular-nums;\n}\n\nhtml[data-550c] .c-dash-globe {\n  position: relative;\n  display: flex;\n  align-items: center;\n  justify-content: center;\n  height: 150px;\n  margin-top: 4px;\n}\n\nhtml[data-550c] .c-dash-canvas {\n  width: 134px;\n  height: 134px;\n  display: block;\n}\n\nhtml[data-550c] .c-dash-globe-label,\nhtml[data-550c] .c-dash-globe-speed {\n  position: absolute;\n  bottom: 2px;\n  font-size: 8px;\n  letter-spacing: 0.22em;\n  color: var(--c-text-faint);\n}\n\nhtml[data-550c] .c-dash-globe-label { left: 2px; }\nhtml[data-550c] .c-dash-globe-speed { right: 2px; letter-spacing: 0.1em; }\n\nhtml[data-550c] .c-dash-card {\n  position: relative;\n  margin-top: 10px;\n  padding: 10px 11px 11px;\n  border-radius: 9px;\n  background: linear-gradient(180deg, color-mix(in srgb, var(--c-amber) 5%, transparent), color-mix(in srgb, var(--c-amber) 2%, transparent));\n  box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c-amber) 10%, transparent);\n}\n\nhtml[data-550c] .c-dash-card-label {\n  margin-bottom: 6px;\n  font-size: 8.5px;\n  letter-spacing: 0.22em;\n  color: var(--c-text-dim);\n}\n\nhtml[data-550c] .c-dash-line {\n  display: flex;\n  align-items: center;\n  gap: 7px;\n  height: 18px;\n  font-size: 9.5px;\n  letter-spacing: 0.1em;\n  color: var(--c-text-dim);\n}\n\nhtml[data-550c] .c-dash-name {\n  font-weight: 400;\n  font-size: 10px;\n  letter-spacing: 0.05em;\n  color: var(--c-text);\n}\n\nhtml[data-550c] .c-dash-num {\n  margin-left: auto;\n  font-size: 10.5px;\n  color: var(--c-text);\n  font-variant-numeric: tabular-nums;\n}\n\nhtml[data-550c] .c-dash-state {\n  font-size: 9px;\n  letter-spacing: 0.12em;\n  color: var(--c-amber-b);\n}\n\nhtml[data-550c] .c-dash-state[data-tone='bad'] { color: var(--c-red); }\nhtml[data-550c] .c-dash-state[data-tone='idle'] { color: var(--c-text-dim); }\n\nhtml[data-550c] .c-dash-dot {\n  width: 5px;\n  height: 5px;\n  border-radius: 50%;\n  background: var(--c-amber);\n  box-shadow: 0 0 7px var(--c-amber);\n  flex: none;\n}\n\nhtml[data-550c] .c-dash-arrow { font-size: 8px; color: var(--c-amber); }\n\nhtml[data-550c] .c-dash-sub {\n  padding-left: 19px;\n  margin-top: 1px;\n  font-size: 8.5px;\n  letter-spacing: 0.06em;\n  color: var(--c-text-dim);\n  opacity: 1;\n}\n\nhtml[data-550c] .c-dash-track {\n  flex: 1;\n  height: 4px;\n  border-radius: 2px;\n  background: color-mix(in srgb, var(--c-amber) 10%, transparent);\n  overflow: hidden;\n  position: relative;\n}\n\nhtml[data-550c] .c-dash-fill {\n  position: absolute;\n  left: 0;\n  top: 0;\n  bottom: 0;\n  border-radius: 2px;\n  background: linear-gradient(90deg, color-mix(in srgb, var(--c-amber) 55%, transparent), var(--c-amber));\n  transition: width 220ms linear;\n}\n\n/* 逐核：盲文点阵。ghost 是满点底（极暗），live 叠在上面显示实际值。 */\nhtml[data-550c] .c-dash-matrix {\n  position: relative;\n  margin-top: 7px;\n  font-size: 9px;\n  line-height: 12px;\n  letter-spacing: 0;\n  white-space: pre;\n  overflow: hidden;\n}\n\nhtml[data-550c] .c-dash-ghost { display: block; color: color-mix(in srgb, var(--c-amber) 22%, transparent); }\n\nhtml[data-550c] .c-dash-live {\n  position: absolute;\n  left: 0;\n  top: 0;\n  display: block;\n}\n\nhtml[data-550c] .c-dash-live span { color: var(--c-amber); }\nhtml[data-550c] .c-dash-live span[data-hot='on'] { color: var(--c-amber-b); }\n\nhtml[data-550c] .c-dash-ruler,\nhtml[data-550c] .c-dash-stat {\n  display: flex;\n  justify-content: space-between;\n  margin-top: 3px;\n  font-size: 8px;\n  letter-spacing: 0.08em;\n  color: var(--c-text-dim);\n  opacity: 1;\n}\n\nhtml[data-550c] .c-dash-stat { justify-content: flex-start; margin-top: 1px; }\n\n/* 侧边栏收起动画期间：内容会缩到 0 宽，块会溢到对话区右上角。 */\nhtml[data-550c] .c-dash[data-collapsed='1'] {\n  visibility: hidden;\n}\n\n/* layout-exempt: 只改纵向对齐，不改任何盒尺寸。仪表在侧边栏顶部，入口必须\n   紧贴它往下排；应用默认把指南页在剩余空间里垂直居中，仪表一插进来就会\n   留出一大片空白、四张卡被推到屏幕底部。 */\nhtml[data-550c] [data-rightbar-col] [class*='_guide'] {\n  justify-content: flex-start !important;\n}\n\n/* layout-exempt: 指南页顶部那块\"指南针\"插图，仪表接管后它只是重复装饰，\n   且把入口往下推了 56px。display:none 只作用于这一个装饰块。 */\nhtml[data-550c] [data-rightbar-col] [class*='_hero'] {\n  display: none !important;\n}\n\n/* 550C 字标（与对话框左上角同一个字形表，4×5 单元）。 */\nhtml[data-550c] .c-dash-mark {\n  --cell: 5px;\n  --gap: 3px;\n  display: grid;\n  grid-template-columns: repeat(var(--cols, 22), var(--cell));\n  gap: var(--gap);\n  margin: 6px 0 10px;\n  width: max-content;\n}\n\nhtml[data-550c] .c-dash-mark .c-cell {\n  width: var(--cell);\n  height: var(--cell);\n  background: var(--c-amber);\n  opacity: 0.9;\n}\n\nhtml[data-550c] .c-dash-mark .c-cell[data-on='0'] {\n  background: transparent;\n}\n\nhtml[data-550c] .c-dash-source {\n  position: absolute;\n  top: 8px;\n  right: 10px;\n  font-style: normal;\n  font-size: 8px;\n  letter-spacing: 0.14em;\n  color: var(--c-text-faint);\n  opacity: 0.8;\n}\n\n/* 右栏仪表的分件开关（设置里的三个「显示/隐藏」） */\nhtml[data-550c] .c-dash[data-hide-globe='1'] .c-dash-globe,\nhtml[data-550c] .c-dash[data-hide-globe='1'] .c-dash-globe-label {\n  display: none;\n}\n\nhtml[data-550c] .c-dash[data-hide-link='1'] .c-dash-link {\n  display: none;\n}\n\nhtml[data-550c] .c-dash[data-hide-system='1'] .c-dash-sys {\n  display: none;\n}\n\n/* 侧边栏切到功能页时：整块仪表退出这一栏 —— 读数、卡片、**连 550C 字标一起**。\n   功能页的空间归页面主人（比如 DrawAI 把 文件/编辑/图层/视图/导出 铺在 tabBody\n   顶上），装饰在那儿没有任何\"让得开\"的空档：侧栏拖到最小宽度时它的工具条会换行，\n   字标就算只占一行也会被压在里面。\n   早先想\"只留字标\"，无论是按类名判断还是按几何做命中测试都救不回来 ——\n   撞的不是盒子而是换行后的排版。所以判据只剩一条：不是指南页，就整块不在。 */\nhtml[data-550c] .c-dash[data-compact='1'] {\n  display: none !important;\n}\n";
  		//#endregion

  		//#region part 3
  		/**
  		 * The CRT atmosphere layer.
  		 *
  		 * One absolutely-positioned, `pointer-events:none` element carries every
  		 * atmospheric effect the skin adds — scanlines, the rolling refresh band, the
  		 * vignette, the phosphor bloom and a stepped flicker. It is added to `<body>`
  		 * and covers the viewport, so it is the one thing here that touches the DOM
  		 * outside a stylesheet; everything else the skin does is CSS on the app's own
  		 * elements.
  		 *
  		 * WHY ONE LAYER AND NOT PSEUDO-ELEMENTS
  		 *
  		 * `html::before` is already spoken for — dsh-550c-boot's first-frame cover uses
  		 * it, and the splash's own stage uses `#final::before`. A dedicated node cannot
  		 * collide with either, and it can be switched off as a unit by a single
  		 * attribute on `<html>`.
  		 *
  		 * The layer sits above the app (z-index 2147480000) but deliberately below the
  		 * boot splash (2147482000), so a splash playing over a skinned UI stays clean.
  		 *
  		 * @param options.effects - which axes to include, from the stored preferences.
  		 * @returns a disposer that removes the layer.
  		 */
  		function mountCrt() {
  		  const crt = document.createElement('div')
  		  crt.className = 'c-crt'
  		  crt.setAttribute('aria-hidden', 'true')
  		  for (const layer of ['c-bloom', 'c-scan', 'c-roll', 'c-vig', 'c-flicker']) {
  		    const element = document.createElement('i')
  		    element.className = layer
  		    crt.appendChild(element)
  		  }
  		  document.body.appendChild(crt)
  		  return function stop() {
  		    crt.remove()
  		  }
  		}
  		//#endregion

  		//#region part 4
  		/**
  		 * The instrument panel: the sidebar's console dressing, and the console's
  		 * backdrop.
  		 *
  		 * WHAT THIS IS
  		 *
  		 * Everything the skin adds to the two largest surfaces in the app — the sidebar
  		 * column and the space behind the transcript — is built here, in ONE place, for
  		 * one reason: the preferences are about to be re-grouped, and a feature whose
  		 * only home is a stylesheet rule has no switch of its own.
  		 *
  		 * WHAT IT ADDS
  		 *
  		 * Decorations are attached to the app's OWN nodes rather than drawn over the
  		 * window, so they move with the layout they belong to:
  		 *
  		 *   the sidebar column      four bracket corners, and a label band at the top
  		 *   each session row         a status tick, on the row's first child
  		 *
  		 * The rest of the treatment — the grid behind the transcript, the per-project
  		 * group rails, the ledger at the foot of the sidebar — is painted by `skin.css`
  		 * from the `html[data-550c-panel]` attribute alone, because none of it needs a
  		 * node of its own.
  		 *
  		 * WHY THE DECORATIONS CANNOT BREAK THE LAYOUT
  		 *
  		 * Every node created here is `position:absolute` with `pointer-events:none`, so
  		 * none of it participates in layout and none of it can swallow a click. That is
  		 * the same contract as the CRT layer and the dialog console, and it is what keeps
  		 * `npm run geometry` byte-identical with the panel switched off.
  		 *
  		 * The sidebar is found by STRUCTURE — tall, narrow, in the left half of the
  		 * frame — rather than by class name. `_sidebarCol` is a CSS-module local name
  		 * that another build may rename, and the hash in front of it certainly differs
  		 * between the web profile and the desktop app; trusting either is what took the
  		 * effort picker out on the desktop build.
  		 *
  		 * @param options.sidebar - whether to dress the sidebar.
  		 * @param options.grid - whether to lay the backdrop behind the transcript.
  		 * @returns a disposer that removes every node it created.
  		 */
  		function mountPanel(options) {
  		  const created = []

  		  /** Create one decoration node and remember it for the disposer. */
  		  const make = (className, parent, tag) => {
  		    const node = document.createElement(tag ?? 'i')
  		    node.className = className
  		    node.setAttribute('aria-hidden', 'true')
  		    created.push(node)
  		    parent.appendChild(node)
  		    return node
  		  }

  		  /** The sidebar column, found by shape. */
  		  const findSidebar = () => {
  		    const frame = document.querySelector('[data-slot="root"] > *') ?? document.querySelector('[class*="_frame"]')
  		    const column = frame === null ? null : frame.firstElementChild
  		    if (column === null) return null
  		    const rect = column.getBoundingClientRect()
  		    if (rect.width === 0 || rect.height === 0) return null
  		    // A left-hand column: full height, narrow, in the left half.
  		    if (rect.height < window.innerHeight * 0.8) return null
  		    if (rect.width > window.innerWidth / 2) return null
  		    return rect.left < window.innerWidth / 2 ? column : null
  		  }

  		  /**
  		   * Everything the sidebar needs, run on mount AND on every mutation.
  		   *
  		   * IT HAS TO BE RE-RUNNABLE. The skin applies before the shell has finished
  		   * rendering, so on the first live run `findSidebar()` found nothing, the bracket
  		   * frame was never created, and only the row ticks appeared — because those came
  		   * from the observer while the frame came from a one-shot branch. The frame is
  		   * now created by the same pass that decorates the rows, so both wait for the
  		   * layout they belong to.
  		   */
  		  const decorate = () => {
  		    if (!options.sidebar) return

  		    // The bracket frame, once the column exists.
  		    if (document.querySelector('.c-panel-frame') === null) {
  		      const column = findSidebar()
  		      if (column !== null) {
  		        // The decorations are absolute, so their containing block has to be the
  		        // column — and the column is not positioned. `position:relative` with no
  		        // offset is the one layout property this sheet sets on a DSH element (it
  		        // anchors a decoration and moves nothing), and it is set from the
  		        // stylesheet keyed on this marker, so teardown is removing the marker.
  		        column.setAttribute('data-550c-panel-anchor', '')
  		        make('c-panel-frame', column)
  		      }
  		    }

  		    // A status tick on every session row.
  		    for (const row of document.querySelectorAll('[data-row-key^="session:"]')) {
  		      if (row.querySelector(':scope > .c-panel-tick') !== null) continue
  		      make('c-panel-tick', row)
  		    }
  		  }
  		  decorate()

  		  /** Watch for the sidebar, its rows, and rows arriving and leaving. */
  		  let observer = null
  		  if (options.sidebar) {
  		    let queued = false
  		    observer = new MutationObserver(() => {
  		      if (queued) return
  		      queued = true
  		      window.setTimeout(() => {
  		        queued = false
  		        decorate()
  		      }, 120)
  		    })
  		    observer.observe(document.body, { childList: true, subtree: true })
  		  }

  		  if (options.grid) {
  		    // The backdrop goes on `<body>`, BEFORE the app: it has to sit behind the
  		    // app's own surfaces, several of which paint their own background — the
  		    // frame, the sidebar and the centre column all do. A layer above them would
  		    // be drawing over the app rather than under it.
  		    const backdrop = document.createElement('div')
  		    backdrop.className = 'c-grid'
  		    backdrop.setAttribute('aria-hidden', 'true')
  		    created.push(backdrop)
  		    document.body.insertBefore(backdrop, document.body.firstChild)
  		  }

  		  return function stop() {
  		    if (observer !== null) observer.disconnect()
  		    for (const node of created) node.remove()
  		    // The anchor marker goes back off the app's own node, or a later mount would
  		    // inherit a `position:relative` nothing explains.
  		    for (const anchor of document.querySelectorAll('[data-550c-panel-anchor]')) {
  		      anchor.removeAttribute('data-550c-panel-anchor')
  		    }
  		  }
  		}
  		//#endregion

  		//#region part 5
  		/**
  		 * The right sidebar's dashboard.
  		 *
  		 * WHAT THIS IS
  		 *
  		 * DSH's right sidebar starts on a "guide" page: a caption and four cards that
  		 * are nothing but doors. That column is on screen all session in most layouts,
  		 * and its top half is where the eye lands — so the top half is a readout now,
  		 * and the doors moved underneath it.
  		 *
  		 * WHY IT IS BUILT OUT OF DOM NODES RATHER THAN INJECTED MARKUP
  		 *
  		 * The panel body belongs to `ui-sidebar-right`, which re-renders whenever its
  		 * tab store changes. Anything inserted into that body is thrown away on the next
  		 * render, so the mount is re-run from a MutationObserver (the same contract as
  		 * `mountPanel`), and every node is created once and re-attached rather than
  		 * rebuilt.
  		 *
  		 * THE THREE READOUTS
  		 *
  		 *   globe     a dot-cloud earth, the same projection as the boot animation's
  		 *             UEG sequence, re-baked at a quarter density for a 116px canvas
  		 *   link      round-trip time of the host metrics route — a real measurement of
  		 *             the client↔host link, not a dressed-up adjective
  		 *   system    per-thread utilisation, drawn as a braille dot matrix: every
  		 *             thread gets three cells of eight dots, so the strip reads as a
  		 *             dot-matrix display instead of a row of widgets
  		 *
  		 * Everything is inert when the right sidebar is closed: the observer finds no
  		 * host and the poller is never started.
  		 *
  		 * @returns a disposer that stops the poller, the animation loop, and removes
  		 *   every node it created.
  		 */
  		const DASH_SLOT = '__dsh550cDashStop'

  		function mountDashboard() {
  		  // 单例必须挂在 window 上：热重载会换一个模块实例，模块级变量管不到旧实例，
  		  // 于是在设置里点一次"关闭"就会留下一份孤儿仪表，再打开就是两份叠着。
  		  const previous = window[DASH_SLOT]
  		  if (typeof previous === 'function') {
  		    try { previous() } catch (error) { /* 旧实例清理失败不阻塞新实例 */ }
  		  }
  		  window[DASH_SLOT] = null
  		  // 兜底：任何没有主人的 .c-dash 一并清掉（孤儿节点不会自己走）。
  		  for (const orphan of document.querySelectorAll('.c-dash')) {
  		    if (orphan.isConnected) orphan.remove()
  		  }
  		  // 旧实例的 stop() 会把开关关掉；清完场之后再打开，顺序不能反。
  		  window.__dsh550cDashEnabled = true
  		  /** 陆地点云（纬度、经度各一字节，0..255），由 preview/make-land.py 烘出后降到 1/4。 */
  		  const LAND = 'BV4H3/JujHwCHdCR3xLMSRPUn5XWiayCDirW5grqDzMC8xueAPwK077eCloBjolJ2IfdwJ6WCi3bTc3EWuj1YRisYmGjuLN7wksFVbur62vQm81IAvfJzrM3pamBXOHvhoZX3qCAzvGqu/BXCHUKkX3eZWEKtM2j3rFxm9PNO08THrFDB2Gom+Y0oY6uPQmDykrFuMPY8sPuawSYFoehiNuVybkJvcFKE7fE3d/cgUypNQOxDB1nZMitaIjAQdxbv7DRUOpprKkCBAmg2JeZO8l+mDuFjcesCcsc4wXA2bMc2BAh3aepzR2s1b4IsQKIDl5mX7unU5Gbp0VPgdLcsLE/r0XN8BvanHbMqhHW2Ba3Le0rByjDJ8VX3z2tOeKRDJtyUNCJDXIH5wWriFjENNBLvLYR5562FEDRTdHA37YNWqSA5V18TA63kMmtpnqPo5sgxWDRrLabiMTGzpa8P7s4U1QEEQN50L2xSPBveZuhwretGtwH5JSLAwJXVMrOTuaxgop6yUGgxw12Pkt7X/JBDeATJR+hO0ziKRnu3h7YGIaJU1EQXsCOAfHPybV+z8TZ3KDI4vxqjaiguy2ch5aKtJttm9iVlJV9jLM4sYGxf69EzaLi3gzJr83SvwWB5Lejegpbr+DEWNEpV4zfKaJ30aPi3g+t68PE5K/RFK0YiU1XX4oc7MTFw+GSdMvaFsDVntZhvzYLPQ/AGJbROgCn2fTIQp6pCEjeir2lvc6yotqrjFLfpbqodWH1SQgrm43dvhby3pgJk7PIm5pkoc+l1wy5lBE+yzoDTbspPU7gaG2OC0ptmabSc10UisulcVvkut8Uwpjdl6y/0iHxkYFSoKAdq+gpa9u1xX6SUlbijdgt3V63m9e7joPcLMyYHt69QJqCwagQc22VuzoTerlEv6axQu+JsMyLkqLLU1KQlQod3qOxsaWxXpD1aunEDyLkxnWWDj4Psh/ZzyfyXQmn30PdI1NQ3rcGVMpUuK8W6aqhelgKwM7Om6DUm7bG0NXl5ruS1+kR4QQj5NQMPMCbtzKITAuDd1uuhaF6lX6rPA+er0YTiwwyHuRp3c6bG+28Qt1v1ZAcn4GM5mkSzwcdBVDf772hh6AIPgX83d3GhgUo30V+Vrsqetx1TUT7EOrTx6ONB13czb2LbovIoNQluMoFY7x80tOPm9mJAS3zb8FPE+cGSDqx4gzFywfr5tnM2XWZft7Tx4+bC9EK8Ml5HKpX4XuRyD0KV2xPDsenp+Voyk4GdgOGEe1mk+PsEJW7L7/CY+cJch/CXtbSEepZWeujnp6istrEuQH6adutw56Nv6+lv73Nub2FmBR14D8IwrWev8GqncuLeGPV7eJqtsR1zQDhnZnCL9uXEGHGnsRI5UOeouFGuMMGcAfarbwIteLem7i3uQ3tBjhD5wdpBSW7ygI3lEAWhvVvqX4PzV6PDUjYs6i6Cq/BLtPXaFa4vai5qLiqwlVS6l/MizhMHeDe/tvPTuoNdhMmjlNyYALeG6kKbQ/RCH3IxhjiHs7e/blHzrEK7A4YB87YvgQKFNkKZq8/wo/H1qmbwzKrksFAfFnfMwF5ETDYu5y2uaKhj2eQAmMCL/VopcVjYBHUAgPNnpLICFu0OmeiaJQVsd4gX2B5mRcryZ3Yj9e+wzPMwJt08mpXj9HJuTvzVtU1mVFymqt8ANQa5NvrFnu1lYhWAmjAL8gnGcgHStq2483f205WAfwPfmdWHa+8fwGqg5q5x9SsBU7uawJuucy6QArhEzfwPmiZjo3g5tDCvbaBWPRf1BXQKxbgCV/FvspKC7GHfB3NkHbpWscrFeZb3OzKFCOq0sqFik3cCx/TFz7PpIidG9gGCHniBqhaXNNIDTgipUL630LHl6xCBN2ZfxjjCI3Wh9aLyprEtYLaS0zFn9XM9Wa9naozyURV2L3WnqYYOVqUq5O20ZNAfkkGi8xPV91XTtmSvdkWi+JiDcnCxcU9t5rQopyhBtUP0ahFknscpVyRGLJCUOL2Ebi71giS5dXeWpGQyi3Cy2hdAobmKwKruysenaN2CJetth2+GaObeHKSE5TREwj4d2bHPqnS2+yqj7ii35YGJdbojY0EQQxROEvbM1PWE99kjYp7wNHON3dOBRYME1tbxs8Xg3vc2jB84RKpk40LOlBRZVC2p6wyyr/Y1cK0zMSmrnOWu8fIhaOz2aTRls3K7lgFIJR0BZ4E1IyNe120oqA2A2XMMAbHHbth4JKFz4983txE1eIGntLRVuTdpBOPD6Wn07iQ63B1WeXPFJBX4I183cKcktY337vpKQqQ3za0QwvX2KHAuJ2LnH+vrqGGwNnPphW+A7zbiwJsnjkRQt0/7l/dp5yz3M0Yv3xXvDG7uts6lYzBQd/YFqONgeMyAummi6GCub0JhAIO8Ed/m+EhkYXKLgyrlHTLugL0ZNoFChfgpLXTmrEsn8vHTJy4A+HBoHJhR04LGhbElzrkuhiv5sPdlZvGtdDZ5OVdXdDk2m1JDJ7Yxuphl6XY3JfHw87LJoZ6tECnnsU/3VzuZtrpDchD52Zasr+8qLae1DK8sXhmu6zDMnrj0YkSzNCxDCCfwsqahE2Ng6PKxN4NdAoy2JrWs4aSNU4CtxjbrDFV3ruwAMTi1tMkrXqfqNomqbbgD55/nqQdoOlm81TR4LTC4mmKfvN13U3V2hR1GroewLOAtkdY394wtysFqW9WDqfnyLQ4gtLeQQQz3sIdvaaD4axq3w9pin/UENWYZlXJN4aGo6HJlA0r0SyonRjpxazVFXaJ3dLHU+Lw0tjkX4uHpTfJMsOYAvhvS8WuVFNh1wLOe5reqBqN2+Xf3wOsCWXfEndXFkLO398AvLLJnl2hS1bd4VvZt8etQROxzFNo5MC0nYDkR4NUxNmSjOlY3u6JftUszKDZNN8bsjQCtL2orLACWQIuGuSsohXwC0dqkpB6v0WGnAjXtLKIlp5/3Y4czwExadgM5ZikBDN6mJ81ZeTfScc3TeR+jduvHOOfztM7DIfZscydtKexuxfip4sMMQ/e2/YXyJ6Idl3Kw1iWCtDcFpmm0T8CppJ6t7Sv1EVMvrAb5xiz2DbNUMOr2vXuXMTg1bPRmd3h2g4SJ3zgAvTGOHOax9l9Sb9ED5HUKt2K16YKtq9DCSkSOQ7JkoqTiGKS1chgoKjABl+7K6ozs0HZ6t86xj6NhaZ+Bz/iIHROBf28gaVGZtqJkSBR5NsKwhHqqp6fh65ADpgAvuwruIYTnhM7YF7X3d72zaAa96OVx98H1huiAhdY6Aek7l8TdfNjpoS60XmWd8vaIg+XDu/gIwWY4pGgorUvr3+9vtaJ52NrohLnBX3FWdnBs+BrVd/Iop1h2hbD5sgCXaaP5b2ciXzIyj9T6ruSeUzKqbvQzserv95hETvMsFWNpLwOkAGtY+KjygduCuaxztO8BIN5U/NyBue0sQGvAHDdyTNNEba1kOw+A4Sv1AVO3cebhxGU0jrNvb3dE3kY2q41v8TvX3hc0bepiaLIs7TOtxjgXeEETdueEIe/mByjxk/pXhaei6HizQWOE9rUSVVZ4CDnYt/+glsIB+OvbI8dpb/D3UyAU9E0yDAWMG1XEGm8QRIZd+azgw2k3JajkLTaBJW7kQqrmYoIq9vQu6wD6rw92S+eyn1PvSwMuKPJk3+OmsQ5mICrmOfBFSCifNu8EZmmwt7cG+HdOOFjDHGbOs58Funlz66mBgLEnt/xGaUb2QA+eJQClBexipqms2VgqsIFI/RfFuOqt2lMqn7OUcu5BPuSjazVtrcQrZF707B5jVzQ7FLiYnbvwqrNkxvmxJ7sYxeqT9SPxaqX3ZRl3qK7A7BqXQGT2rpGUbfM37zmRwIyE8B3yhJwurcCnc+u35gEWtnxkYGz1cXQrj4KTg4tXeQH+F/kX13fOH+R3a2zus6rhsTdv2iL2CPRyh3d9W0RuZqn5LWrxBDLqqh1Ya43o3hcjFpdeF7HmLQubeTPJHBMEYLGTr3jqp8QzQYFyNkTd9SLwtgI3tClWlO/OIuW4EAQG9O9j5cSypaeiKLpceRGHetuVcWXDdyxgwZrzaHW9hCS2tznYsyb2xtqjuTk3JLdTYNalpcI3be9sbHi2oiDxOAAa7rA6F3BsARQm7aXiwI7iEoCtNOzEqHKwqiQXV4f1A2uA9jJiJWjHNAMstpinKQUrKx+ioIKqwtSF3u62Qo23pHcz+QvszzcrQmFtLWZlm1NvSrxZOlwmXrZpV/h58YIPMCBwIRyTQeJwcYPuAFRHecDJsPMYVPYpwCwdEgfq8O9YuYWRqCJauVcU85BDDcCrQ8f74irfrc7DlnHQp6Bg4qmnqV/WpUMxd8eVVKDWYpUx08Q2e+NDHHXw6OV2CefeMon2piZTqiUsN+muWFapNCsxQVU1LcJ5JO3iJNVU7vcEYWUoUdR4lzRs7S0C03B1WiZXN4RJuS/yjgBbK+tsUDFUZujCBpZjV7TDKhPVYqACuLbyLRF0KWiNqbDlcjFV5NEcGHT3mGUGELi4sehzKC1lhKOXJXhHxDqvEUDXhPyskKUjxE6Ctx80N6i1hJtUR3FWJbZvLatAArFUU/p1zPR0oidxIjWxJd9hcfT29rzE0YDD7LBDKvua7jAu7fWixd/hJzqOhj4uUIK7uM1CaIRwM+qflkZ0ePMzyYSPZc7ujsFKdszAo7LKbGs2MDDm2tOCdZz6dsFcWKuQAoxAdsBQ9QwCloHWBiz2p4QLVeVBQHWlAx5tq3fGN/qx9Df1ANbBQ5r3WOME94REJ+Y8kPMrgg76cloWAQSYdzWMxzwlpCsoec8CT+vyqXGDDVQ39e8CdmgyAvIn8qQdRXND0UQ8d81ipZt3OO4G6yo0QqqqKcNgEtMmdXBz5SBBtYCdB2wxuASqgnJ7F6oe2JPG9G+OQV2uJyo1Qtz2aPb18y1CucKmgjcF0PVJamFaIsAQhFfEeMCVHtLCrjDRBvOc5Qbm8Ur8MUd64RPsbze9w+CCRyrh+a6EcM4S82vtjkIjMDGTOmvgB1N35si0FnZGNMJ1s7wg57XO7soyKalulZSB3ajj6rV29HNMa7E6sabORGNws7WmfGPlImBSJaK4ezsbsIy20mgxszwqrcDMg11fZXdEJc/4sUXqbvIg5lwTcrBE7zizQwVx1fnwLfK2CEPX8As8EqBThOb4KcBLtGa6L3AycrcVdcLlgWCWpLApt/xCTGDlYqhYeUHxquGdOTe3wbkBy6LgBPv0a++NxxTxcha3JRD3MdX29Oqa1kLS9/HipQO64OJiZTbo5CDkrW0w1hSXJagm6UzFKVZUgGD4uvO0hf25msJI/FyDHITy8rcBorOkJeI3tm7L+fD4LHmw7m2DCUOxUtXBzW5SbaesKmeNcAz20Mexhazks0eqBTB6MIB6aLC8D2uqQ8nzNnHy7gsABgYhgZ2utK1MwCRXVwQ415TtD8d4Nbh1iOHm0vm4sWBz6zGxMDCr2JdtKq7vRE33ZhZ1gde52EU0AVDe17bkuxBmY/Ulxi8w6HU6WTXWeUCVsxS6jG1vrRHuaYURqx8w4PIN6O558nf59v6hsgDyJKRE6WrplDXB2N5YuRGCe++N9jjCtzCs1qTrKbzRdPLor3GllDTBrLj18U64knZ0beTD6Gsw8yr3ivbqJ9+k3ffLwDfxc2jxIyVDM0TzZWfBlyejQ0dxskVLgVuw5MbyEFPDsjC2lxXFenSSmhXGYnTmo57j5p80bLj4ksRIRfQ2JTsrambwFS3QQ/exaJhVxHewjrXh8KocFu/v9LM5iqoNQezE82szIiHAtDnPYl/0Z7Knt+capDYy9bICkUdUpOLGOTn0pJ+2NzbI8ne1iMOKROPFHyii8h93Rq7gZnHclPg5s6i261dVqC0DMdpUhOVxT91zu1c5GLT2utZtZoAlXeKyn7k2QOKl8TFsO5F0q574enDvH+jzeS0vZ0Pfw+Rdeevu5V4vS+geu9G418foQSfFOq91d+KBy/RURWDBBQSzhKeYI7DP36HDoNh33XPa13saAzQhE/YscmyCnQYutjDFe+IoXLp0YmevYOZ3UIAw8+WF06rONQ3mIPbwYeU3wKUf6ml3Yi/uNuyp4TXqOnI2CpVTtfCtZ2OTw+BvK/KjWdfq51Z1g8sILpajlpQFr6sMp2ncI0SIcKyjngElGDmv5wWrhUkaFi5wgb8uK7m01yMB7nlbmRO3OrdwY2B0dMWmJyP4o0PncmLXOIaUts90SLBKA+y7j2et5k5j42LfAeI5GLtQtLaxcPqxxDfCELZz1zapI8HBOKVzijPJ6Q6vdB4m9jVCshVkdmqGoRg4G2QtC2ZglSR4iGIedvf8z+vxdY4wkfbxrHEa1m7zhHqlcrMnMbHyuJXj3dNP/cKRp+SqcGXxd8qYVAMuc2pAkTaHAV7BOvdtHXO3OEKcb/Y0KiLVNspB22L16q92L5VjJG4xcQMoZJ/v8hbT97rd2MWJ+HmE5uvx9lO27NT6gztG6kWwL9N3pavPVKOtpjU5wpjAu+01RLe2SqsNrW0trTdtaODG5C/vQM/Zv4Yeo6jskEA1ALAFBkIXQyzV06UyExVZ+QakW6V2ioUK2XayNHLpBzTdl/WnleQHspqlBvcvY0IYpjK1Yd+jH/RGIZc2ZiajVBm3JimzonVLQyN808LwgKuEXYPr5Odad55UJiAUtNU5gGxmscSo9IgZtjPLdWbDzMMoMNCV5RN5pKJwLywRmGOX469kLbHu7jTvB7VytuuONGxdYlCT7I3zzDBzwoqX4rd9m9czELOM6OUsbTVr9ApH79qW52lXFlpYqB75C7HO7+bDYUCrau83+y9vwT5nYoV3MY7jHzvYdAkAZXYOuL74jbLrNbgdJGjywVLY9kIjZbIG88IKtmj2Dy7zrunsYfjyg2vDJQMledIwoob7QcRm5IKS+DUuy7YtdggziYZ+HGUE+kMgNslb5dnjtwE2eZ3SQjzfpXIPdrvX4vAvXmODqQHHNsFz1KkmlNRbNy4KYmbN0t+UFPlsdsBxOL8jo3CKao8EXN3jtuXGopc1w6orseRRKzRCXFXlsGKCZPIvu9cAfqkhdfgDLnKxBFCArjc15OAzK3yYR7Tn6WYftGWqpcCE6y66cziL3NJbI0WLRVI3RrhvgjnP/cByaiV2Nu3to/W2OCIkLeoB+LZmGtYyqNj5RQv4+qKTgLsH+cHm9Oasc95mXWTF8N51r+HctjEqwDDbl/MvRNIFbmjydE4BELdCgdaztWIVNog586xxAJbFzjh0ROsFYiqpdDDHeIOgJ68sbLf8hThByGNoBiXG5ZjWR7ZfpgKWQpe4mhyTVpOoLjmuBYseGHdjgDEiIDnKRDsvCjd8d+kzjR1mmjgDJxg2QFZG97b8AnJFR+8ygpyvdGqtLGrAvGzL8GLVZME5eIn0TK1iWHVG7fhEREmGup/lAUBqDqXQMnODGW2yMIwADcIPRZMzJXQ3Zh2Uo/MvatAEHyisYHNGrqDnF9UHE7K1g/IDCjbwqOzCtMeUAU+B9/iXxjVu7zAjx3BBHoWihXzPFC9zLk03Q27MMeLrjESG2hcU+E6sd+jxlAKH6/CtsloXtqYAN4EgW1jXosFcgD21dBmjMzR4KUJNL07F5xTVoNSHdcYhLLNEyqQmQJ/wLqZimFOZFUPwds8sqEFMmhe6V+3LA966CqmlejFwFTUzRvYACBMVx7AjVNe2IhLu3/yPc7Aa0+GybzJ5DLnJxOJzO7Et1dOyIfAytezzFWXOsg1F3XbqNNNrjFHUXKay8jDn5mYrrQdtqjI0n0CscdX0qfixAzgf8YJht+Px0QF6xF9xdKjx4KSsayGSgiioKXS1OJN3eXiNQ8eEJ7kbFPenMVl47RBv7VpTKbQY5dxix3suNCPg8t7FqXRta/RHuq8verkFD+50MXPAH8Z9BlTc16vshG+q0CIfwxMbJsXqK+AE36Ui510iJFtXbWUwNkH1X7HBdx+ld0JD6tZ63WSV1HIxc6bw0uPuN39zJ7iH9j92jS0l+entasB0rqYBziYeIBQsj/i7NTJcFirqWmakMnm17Li1OfbqQ/PZN+vON0Cx9J+Vd9GERPfnI1SMU/TrY2CZNbtZ+PWCuOqP5V7TlEW7eJe3RMBs85BE6e5sQwaHLQPogXKgVS3rxGwclYP3ZmiiJjbSuCW59jgGdAjuyiioM6ZE/GEjNHBwt6orRzi8ETbLqm5tCsAWGihlj/TK8OBIdEUgH/HC+gTNWKTtK3cOxFpAWSRygWdAPO2ud+v270dzBh4DZ7zbt+XGePbL1yN25eAkctVSecCeMNOEdQJjsqMyZgJJMeX2ximrdygyrjXzQDap8SBj8CQtjq2LA1CvdPd0dilvD7ArMcxCpKTydi+ASajgWuPtOJETmZTCeJx1wJcvU17Yd0e2M9T3AaQ3abxaKSaA68JhQx+ylV65HaU2MgXtJZ+uJwB3bxHrdzktuS5g0kK1MLEu03UisOXjnkLmcWPFHzW4KelaY0I+Ri/1M9ljtC0hIkaheA7gZfk5+CuD6PYYN3aV9x1VR+s80QTH6A3nnxa1I6Kj6JpS5l3BLJdoKV42aK62cHE8DwGoNbFVo8AvNbQj7hwmBehAvmnvKzAqZPJTwthySsW2MeHX6HWnd3oTE1niNuLm3oYtMVGl8fXhQP2V5CDSgcpXoohUBiiEbwI+tqRkofsRXxYA/HAOrYyhlW5z5yEDT3h99Pfnjjf7caoGXu95KunIL+9ybtIU1SSQ80tEa1i2z9Nqr/eMqOIqojY2teoodDYLRPG3lsRqhOO8Wm2SrzHfF21RaCnW9ajeZ6ys4PiLwEutDzHiexVDn5i39s1XuaGj5dBFJUavtExArsMfdgM3P29QtsbseHXwc4NusMNxqo7FRubpVPXD7KmjXiZzK8KYBzl5LKp0K6H4C5V25jHxcLRlLeQ3zu3MBeu1iCGWtvxD74Tjq2i2MriXqCh3y67P83BAHjMr5JDG4sbyNKrF3cHXes05NnXj5d/5GvDjtc81l+/Mgvx161misrWk6DkZMLA1bId1KyuZF8EKUtT39jYo3dnE7bcLLSZDakPRd4lB3LciUhTvjVoUg8grTfYMpN7qqgOhn9ZGMqgm46BBuvnY07l2hbEvkhQzj/tYwzYu0Coogpl23NGUI16i0W5qxhUMU4E2JbVwrwS6gfurD29neo9EdYLIXSXEnN93YNOGtQM5LWpitgJGWqKEZUD3HjkfktlUdhePUyBnq+BU+sX4rS4AGZ2TN/unoV3ZOTWqKcPoeLiCrXGLNFKDJzF4gmUVdkdrQqQpbkWhwjTu3wTL5R7ublW03JUc2WHlolQzH7L1A2+5chkXhQ3x6QT0HFRHd4UlchM3b1fjrSpu9F2Vbeh5cjQyswo1vfWKgZ55zLJsFnZWNEFEKXEZ5XHs+Tl3fvhj8TFj3vPuqCN1eYOKArxxSm8psYqV94SdrCBtkXGytxxBnq2KsuQAVO+sZ+OyE6Nttncz9jUyxaiviycw7VI4twPuqqQGfAX6SCpsUOBWc/RucPyRMMt6WHHzQXIDI4J5NcksMhd4lWU4swC9bNAAlAR6g8aE4pc58SFnMgUjPBRBPN35ebNhci5QhSo2y6ofZeaFkBVjQvK7F0CBPDFXFwFzLI/ERrYOdjO1xYKo9wrjZC0sh1SBoCXmWyQ1iJkV8yfIMmYxJk/g0wMigTBlrQdUY+REzjAhZd8A3N+WIqPDrsE7wyP510MMhIQoH/pWJqJCrIOP4BWYZC51+FFVdTY1MSBF73d6hOeyYeDVAVKVFDFLpiYBEvJwa4tE02FWgJJmU8O5hR+1i8Ti4NO32AYjg+/uZWXg7R5g1XKuMVIDEDRiQTNmTgB0uJqxre7Owk1oKGUxsGXB12XgLygqDNaTglWzoYZv9RSdoqGTLjOknjcMHKW0bnRoLfPAHvCrdiXGsMAvr2RBvwU8hiVgdoSpwXA3l/cOAjqwDGAmuFdfFF+kuLlzKWlwqibpTgCXQvmqDG/w+43pYkKT25T3lB0lQpBj367nzlMdWRT0b2QoIvk5Ow/1RHzT0lNu5Ph0+PPtDgMlBMeHtLa8BLcssRai8m9vUwCMN43Avh/in6LioPk6Nj4tz0AwBE1wNziyhO6AIGeeod6xTgNMac73e/b5h2mx9balcxM0bIdmuxgw7MMsZSVxDWqegCC45QBTQy7EsgQj22OA/2TeThOAtgRqBKJ1qV55XdWpo7HMvNml4DWK4rXa1K0wMa8Dyng75lLw0cYz5J4AK8FOnGO1vawqM675LJ9W8pNzscB6AoqHbdh426W4JnWzOPkUOPaD+TqYWHKnFqTtzjLqcXVB7d6lQJ7ZtaUygTsECG8Qpe4HM3A1tcL26MGI7xBYV6gdd0QsKWMlAM21l8JcMrFCz0ImKmpVdGpyAqU4pUQNRzrxabAN1iV5DzjvuRGjdmusxMebmMM3MFN3HUQftsvCevPxpOQEnBwZOo/B0cAUhLWIlKeqVyPwISMmLF70TBV5JrGyjcRrt8UGMTVht/WwIxsWROI4SrBOwaXEUUAltG/yiWOl5Sf5OqWgaGoAmaSgKqF0aIIzRWThlTq5MKLxy0CAcWiWY+2NX9QDKDGirabGJUL5HxUm44e5VPhjYcevniTCcJiTqKAQvnX+szJ07Zj2OtAwCurxKm6Dc3bvgyQsCxrYKxDAuvl2GTlBmZ1VZt+yUOVjwKvD0gDcbmq2SQIBQxH1hx73s62YNgbvBFotNSKdsDWG98F5eJciVB2karSpZLd8w+jGOzTsQRdq8rYvQft5srekL+o8G+BTtPx4t+mzQbl57vSMblLB723pgU20SHTHs+LESPf1AKjvcu50W5iV1zLJsKr57ysOJqVDysENAeq5efh9Q3G0r+RygibFzmwvNVNgVjWmAI7BTXCjVeWzC2Gx+S8207WXrzZtK8PP7ZJvZHKOnGZB+BkVbG2HdlT1Q6Vxcrb4HRb9WcEBbe34M5s5dfKlHXEsAqK2O2/S7mvZV3k0Q7lG5Z/UGNQ1Moc113VEoeDyHlk3eASI42Y3U+aoLVJE7IWRVePs8iTic3cr7bOOKyg7mDM3g7im8lcUVbXzssbt8+l0TIFXtq4EaW1Oskn27jTNdkqsCvgGa6g5LsWhaV8rLkJPN7pvDjStoFTjYSbjZi03cAC2NuVsUUTR4OLYJh5jAjv2CfOmM2cCngHCErjl4JoWmqR3f7OMuLU29B8YtG94QBgj8a91LzLK9YnoI/BoPJsyMEAi/NW1rRe4bE+8VULktCeE0epw1XpB9DDOnVZAYYH1hMrABLRnlXh0JXZ4sHCdU26SAEWkHgciRXpwFQYieto5zWr1eKRBTjIlg3Z61drXwQ3ENgQMfBAocgHc+Zq2M0CNME7XekTcK/C0KOpj5h5AeBL5AjlUlnDuNs8y5rnY9jQfpPY+bmf22F5ShGeDEcF7WDbFvHsV62mFIlySW5cemHhFGGNjFF7TkLowMQSvmlLF9vETGtez8i8wGLa3Z/NTJmTXJcXkGHfB18TvwbK48jzTGbmyLXHLMJCUVm7v0vlE8EFqXeSB+UEt59/D22swYORjI9vVL6y82yPh9bNWZHKjLeg8Exkld9dG+GvPK6sAqzBptaYVlPb1uAc1L8X5MWl6MJP4gMgwpLNM86Yp3qkNMdDoTrh4AJ812ER2g1SCYtyihjCZtwNjQis7FnTr7RGId5kofDGV5aHk3yHCsjYxQdcB/7emRFIzp8Faext1R6F0g89yyWedKw6FOHpZsQ2wYfRKgO8mYAP7MDQzdXmvcqp6WoKcMhDraHbnwiB5by+UVXUo7Za54dYt5Id7AD04U3M192M19PFoo6NwLdkoF3jvcfIl642DDNVTs3Knp/glNsqzMHS0QWn3fujNdEkE/GejJmHAJm73ATsD6gc2dtx3OuNm0rk0qW4jwqJUNXwVc4/zJpP4OI6D+eu0gXNo5YaU9nZG9aOkh/nyIJ8kLmWzVLbKwliioZRWAqYAOoFftk4qq/VOsiGcFPRtwqO8UFhVwpfDLcf5RW/2QgQgNUzEh9zUdUJ2roKnJXLykymwgX35GINvuHRB0cgz/NKVVq2faXR7k6eu1PTw6MLJ37RDKXhK6rC5UMCDtYMXNho2qjC4BDMI6yYZdYd37DBAkEd2I6W1dff5rbTkszlwwcdBGkBXb+EvtcFKoiFU5PKStOjszW1Q+VrsTTZ2QrxX2Hyb0RREYAAq5SByLDS4N6jbFMUlea+7kaZe9DUlLWZysRDmqO7zLtHp4WdOQWJws2yqUNQ0hJkWgsu3OaPTnjm3PvUuM3ajY3AhNK172LEsbwy9WCcpQ9pFMsOMqzBwKXqO9heSleelOIyEb/byJaR3xiEm6+8BS8YjsolsqcRQ3xYwkzGJlDWn8xE56yDHsIR5M+f6cyjg63E25YHQ8fIvdoESAa8DDkWq3WPG64WlBiv0fHJ2gpu0xIMsdTapox14+1e2LTitndjWk+8kd4AEXlymgIahkzfJ6DM5zp6386hn86jo+DFdYwRP6OhCyWx38wl1NjEMmuQp4bf+qUzU+u7vIyQESOJkcqoiqEGC8Wfuaasrw9ga+DpXgjRG/Fa6t2lGMLnzcy/nqeJnsqSAR4Lkd/Rv5zcDBqPHrAJyQUSwteU1sCB3eqJjectu0gJacXFAuepgHBc1drI27LC2jBm2dTbBdVT2r3bDLQRL4mW4D3f1ZPHcpPep7M0F56mj6p/xdbNkRA63ga/ngMfe1rFMOgqDK95UhWv30QdydOduMuxOqmUi34KsMS3GbOpvBFxZ9sEOJCJXNiZngKNg6DjyrS5uLEINMLHgFEXsw8OqsMYowO5IFEKsr7K6jDhzdqSaKDwQaWrlHSqgWaPBoWTQsdJyqAVnA0Zd0lXWK4/2DIP2BHsWVfdj9Hicup9id8O4uGdNa+rd1kFwPNqD5ClocqyjJgPs5fIBbS1OAUtBO+2thm6Em93R+I9zt0gxQGzqId+j9+slIeaeMypgdHdTRXh4o/FvINJBo2ZycqQ2aPkwaOVDMQF3dFQZ98GftoSOkoWftYMFnaCTrRGqr0WxsyPU+K5xOQpUepR1lRavYUTbl1ZDNvoK8QuUFLVDOINDH/AwOC/Gaff/gck3wG/m6+oc04Hb/JpDqPV4AdkcY0MaqqOx1Ieug+xoo3sbfNTBEKXig3T5McWir+UxOIX6OjLrYIDoggq5i0T5bE/4akLhQWkPVAdyOQzpUmiNrNAz8PEsc4t39TaXROn45EMZAbtuSnLx7LOZpe5rKqaB8PiF9necJce0J3GYV6aO1pTeFYPh+QzX1sJ9xipwqmHUhbapYcGu6U2uUC2u1VWTlPbuB27pqEGVb/W2l9sTBS9jaLa2wCQ4uu6it2Rp83MlG9NC9Bm2vJayZ7e+gWK2bgOPbiTzdTKmtaXIMN9VV+UCc/d0xAVwMDsX7DP3SamRwMFEKJf5nTRos4BiAqHC6bDVxF3A4/qxcR9DcjUr8+Qucnh9QKmfJMVNcXL30PRoZm2mIvCs7C481gCvAS0QFC0xZd82yHAKZJ4Hcyq0cPNiEzSmceswLbnb8ovo7oKyLlDp4jcCqTCHc7eRZKYZaDCUXaM7l3m1SKmgp2xPGNfE+IFsMXRyla5jgTJDx/bFrSx0CoMf9Tz1RMRgKGesKeNTwZzJFbiwZSMtqsY2JC3iIsDnQYrg5qIfqXKcUsFo+S9GM+ITRqcEejBLXRMq64DwN/CCagKV9K3lZQGRwjnFnoKJQ938WYdUq15sUgIlOPg6kIFGZC4vSoKe+huAO3HMm3fsrfXiwVeG9HkThUnA84R3WFfl5UPoxqI42iXoJqh3e+GUeS/j4FXUsGhGMfV1tC4j7jb1rzOsc/GPYBXAwocmbGH37B7VAQ2tpwevGFc2zYY2Z/PDZPqwbWwwNCsoBrNROcPsmFQYdvzS8aNs87NruYvvJ9e3aODBWPuR8ybg4eDUoJUgc8RjwLaxc7bC9yIwEx4kVBOqp5T1pWjqqjHirE0ANlwWNJ8hMjbXJw3udl355Z80Kgc4hSLD4zn0o2dBSHOygM23diZozVLuceTfmSMxtGXxgx9p8MUdnZW1ra62mJZFuDOnuQ8oaKtor5K6FuSjwCuCmmXgdat2vjocFbSCFTC0wuCdljsZgEG3zFhVeTKAU4JxLU6BsjbPA+8yJjzaAxm4MXY991ayjYZ8Bmvv7QVt9PNp0UZklJZFX6vuMJBo3oGYfBhepbFqXqbx63AuQzKnbcG1silG65hlL8xtMcTi90CrJ7jN5WW0cjGgcmN5VqgjgGpX+bJkKy+y6Hqx5WYvcvAMRaThVMdUQ84e5cTdnSMUOjYXaWJW1nYIAk1nMJaiqqJ58/F1OrP2BPiZAKfmowD69jzzNrnZpyKm4wYUhCpvTLvOhXovNEbjRE4XOfUH9YPACLtU7vNDJYJNwassdpa6hvVA70PkpnDpokUN+azu3zbyrOzmYzQfMhNF+zscJKWCmjxXAWjh4/hwdunZt7POcmFpKEPLBGH68MIB+TP0+FoUbbQpM+mOlVZWE8H8nRnCea+QMotgVxQj+ALG6QOltJM2Kl0Zc7aCSEJhnxQsqdokt8oglTalmyazkmZtNTiG51lTgvmA2F3kOdE2RfbLAfK1s8H13VI5yp6kszbBaemxhiHy6ixR1ddf4li079CoKMIPwwYBd5niLu7FXRf0Q+Nrzy7LRLsE6poj8yR1qxzkA8nFHa6L0lW8Y0KVhAeAqcSwuduyahX4QeJBdx3Tc1RX1XTjAfz5z3zTN+aIdoTvreay9ze+KV/10zTS+wqstK8MsAsc2QHVMQrjZYBhuSwx4SEWsWtyr3Y1QEr3JMFJLHgjHoOktbSW1DFfw7EpabAn1PmrDthVwriDR7X0edF82lwkdLwsYPYrOUyy85GUdvYDbpW3AEvu7MA1RjcDMHFuK7JAiiXhNtNDIfWo9eqS1Ebk4eaqbwFm7JHFtHbJQa1yrMO0miOAHjl2l+ex8LDQal+BTzk16WEx4eNdgKqfOHFhg92AjoURd1wv4/gZfVTBn9g5gxJyZRfV90+uagapwOqwisY2hn2uXqwRdzbcFS8w9a2ujFX6ggFEtfQMRbhcEniZ6WDBuy9psWFTlK246B+mbnAsrkyArql0wLQ4B5ZldilB6IRGcyvdWXWzt/nBeUE4cw8EkUC9px82yvb2hi6VlFsVJ5Jv9p5kqrUxqDaXwQrqdUMfJF/36e7yL21lMvg4wipsUbzVqWKpdDkMZg9j5B5jvI9EM/GRANPvZ6YiuVCALsCkeQSvoAMFMiMG7qIhMvNzNDW4Vbbutu30AOjr7/EKoqCz1DhGOdpwswUygxF4tvdHVaM25HWht8+mnW5v63RGk4CAoGUA4fTvLZ+6zkE9pWXy4nHn+TKh5eek/NlwZIC/Nk8AuYjUmPblMqLo9SWFt3cEYiF3b7UzuXKbZbuXt0SY5DiGQ500qre3ARGrDUW8olLoL/nX7mlDou5sgSt5K8V0bs9tqZuZB2p1i9b1KWHBmigxwe6CU7IUbs9eUrfDN3KED8BFXaPUVCIT8vCGd0X7BKRy9jAq8DLAe2goNbluL0GxZ6RoKejvHlbpK15mMKyf48EKLXBCO3O3ubLWtd3SR7bf1xRjPI+yCjTyneVeUkfvYSfADjd+s6RtMHuXgzCC4nCKc0pl6WOihjSoJsMhgV38aG/SI+UQk7h5cSVi4VqTcKx0ibwWKuw1M65xfNhqae7vt8M09sZS6oxuZYRGeLWdlLakRCX4rHKlYJJzkkHmlVWwa0RkcKTpc1rWsglpb/Z5wakEIJ9nBnhlz8KFpB9oJHX3AJUByzhIbHR2JcMEgWUBwMMYrS/glynNsVAu9AEfNFNoceotAW9CUC+NVFNEc+8jwrNE0izvwUGD6XDnBKsoDmqt1JV3aoGFtYoi04H6AF0g5zMpd9Q3k3dYxFuxprG4QIpAm9VWW2TCpqYPsi4tuOKleNfyFJHU1PWhtKwvmaSzrSKTQIeGJwHvrCxZOGxl91RyT8KFam9FZsTx45QCfVgYc26FNSNh5SX2Odq5QUjzjjCONYqB6hf4gf6sX90UotSTU/Mqq/SGI0h3KDLuEpn2gVnCyPRxbJFwIrsyxqraGAY3qSpg5QC8gEnB7oRNgPSEKfAi6J1DEe2sdCW3+EKaBiYm8LU7LnZFiuhhxu8l6AHSWGOr6nfQc40vDYV09BJkcm9xbxGAcDa1QePukLKjx68HcLHpNvzCrniqwMpxD7Z71bRA8V1i+duZtkK6lnVFC0B4eRK4pKYjRY618gDL99Sm4ob6Y+U6nAIHhHop9QGyabF7WvBP+ysqNbFU6WKypLwieK0g56ogw1setTctQxFfp3CycIs6srTLGnaaFAYt9uHn6cKPMLOCKe0elHVjXfqyAb70bsGpceUGYQY4wgWbWLxSRG7Bx/fIwWN5bLUIXFQBeIWugLKfJjXXvBjzZ/dGOLizN/bztEjBYxTlNudDxnKneLf3ZXOo0tRBe7i+JvKDirJOuhrwsTXt6uvVozDNNu7ENQJLA/inrjqb9Crxd0LiXJayojuSLwv8VQFktIvH8zWzgKaZ2HLSB7XBZgEXxa1B+fowAOH2YwB4ZajBHjLVrkvoDnMxxSg18tyY84uu7e7LdKbxdAM2ANCqDGvr9cnEr41TJJ94MAPLax58ECUfsHgc2Abptn90UrJhnyN5uQHg5mGeckLFty68IkYkVXU28jRu5qzGI1W37jR8WjK1bk00VMd1MixX07VvAVn8FrLrH6U1qKQxj5MsrPc313UwdUMogUvp77Orwpv72TbI71Fd03d0Q183brZTqy0A/TUMArFwtbKs7s7GrNfWLbaBrxo5KjGx5MBiX9WBsoPKwMi2Dvi1Iuavtqom9bAAkcS6g+oz8QIzQs1WemxM66rSFIN1ABtsayiwGTiYeMG5FrjBx5fWxbw60UHeOrOE8JFUafM2IqLuQUiXJTj3YFQwcA4ThHV2yOmRnlbo6/qYAJWDixwlhegxonAoOVer8UW5lbTukwBGG1Z1oXgyVDUn4Zr3LmpEul7TKqp2F4E+riLEdF6lQa0oDgCqxN9mXvUoLrJnnmKnQdClY3kTaSUh5jDTdxBBM7bogENxC7PUElV2taowhpRtjtemOTABxyefO1RZlIEHwFrziiMg+I+164Gr1nnwbS5mAKI3WbZJNSVkJfaz5umwCiWm8BSD4IQj73WBM7QNLXIQFAKw+Epw0rTwNi83+3bKr2RrJjKPVnsu8YRo9izCny+g4Fc8mPvX4FIy1gFvLZA3+mmsLc6yMrKTiC+i4SepwcrFagQOd8u0r5qUKPDujJnjYhUmVDK5AqdpcywxhG+AAEW1aq+zKW9RgWSyo0Gm8U7rUWlqRnFApQKL9BP6lkK3pKEyKUUKgrT7mVQURvgGezCnWvfEdxl37wryS8ESQtTxt3PmtmloMkQhNNT4g8SdN6/DMxmVwUbV1tk2QfFl9Uao37daWG0PcBGh6CoxrQ4yjSSzLmqoHeIiREoxZJnVQwgC+awwNcQo7fUhM41gU8MlhZK4dlyiwuF3azLn7x8zIkTKoaRIKMTtt9DEhpi3mBUgs2+MhyXoLrKQA+FAau3uhlS1+ke5Nz4U492R2SW4paFkgw+1toBJDlPAi+0xAswHq3byFzj7GzdP8pDyLHX1urlqtWHhiDeuZmljcSCHcfa4BGmDkBV3YpLm54YudM0m3azuL2xAa0BCWxW5ziMoem92xQan94hFq3AUtimDs0epMBJGuuOewdH0dDWFMCDyEjhkME24MPac4iXv66nq7m0iJTWFQ+/YV9akbiyB2hj4hmn0ZEIpaZ+oHYd1J6XsYTpW8DTxNd+j2aOVtL1andWtJrASAW0qKDIPHNX7mzgD9445GevwLktTeXbL7aUvbHeUsrKrNXbj9idnXwITruOoaLYGrUx3o9rX3KVy7+jfnJh3AzMPWtZDazKihmLydfn0M6v4PEdvcCpzrLCqt+1zMaoONC3u5EzT2KYBcoQ0QwqGKFcW6PJ3/aqiW6a3iJf24t6vcGjvtVKxUTwPsWbm5HjSdaGDt9smBGvY2Pk556LsX4OHOdetzML6WpWBZ4aeVzdho16V9VLxcbRpetjz8wIaIyCE/K6y9e4lULya8zFrDkIW7Uw6WgKLc6UCaS1OMt9tMmv0wrYD3mhpxRHXo6Ten5R7F3buAZWeZPY3WlhduLYGqjOZ59rkaOw0lHjzgfdBNACRw/l4T0QuvBd3ZXDMHtIujirPWZXB+vWGwXHDqRoj1Hq1MPkPFTi4ZRbVupun80avbwsBu4J7N4zdYmZhhF7uNbOuJm5FSlY5AGhVE+ckROoG9PLLL6+VIzW6OlqnaQPOeBPwr3ja5WNzyWaisi/07/ibrTMV1sgyNj7x7GVlea3zD+JfgfBsUKsipCBFqAITqfDhJQF8+eyAs7eTQwUzjYgqLZ/1Yy724JZo6PYRdjv0ZG9Op56YY/av85SSVCendU02Ie0fMx6qkACV+XY3DHAnLk8xUh81eAdwrcRdHqbCa0f5tHfyNDIU5l9EH+3lRhH35rtZNO/jn6snhTb2/Wxor3eDEDuTOxFZ1ETlA9ujEvhz9LUAHybh8ejaNrZp8bODEpsWraeESQDFrJEySyUdfBSsISgfNvwqsi8QEvkW4zY+9qUV1zELL5CUpTJhcRQGJgPt9iSyFccn4abtETRx9jHtJvMmNDAfVxi4hQYFXq3mec158JrV7WYwj3Mp7iexybHTEhRt88IbcLRxdStf3xLzH6eSbGepjXBshBCA6StumJfCoV16ENOwM0Rl39aGK1wYA7oG8KSoOTIjqBq3Qq0r9IWuuRvEoUCOgFM2KFljRTsqKXa65KDqZHBxJ60DjncNAhDBW7bpnJY6DwE23BJ3Oqun36K39oMvYxRz6IE6c4/FO8MuBjVX4uw0abTrMvHobIvrdOoucdVwJVx6uI4ZFGse+Snp4kTeImB1jHK1e48E0O9NsOGB2UBI7WX4hZzjKmU5GIFZ+zJo5qqhV3ZnbTpxaN+j44WjRHy7FmHUJo5qcoV7MbLWeG5oAmjDp3OypGJ4JelhohOX1wHO1CR2CCQkNvn51rYrYeGEuS6RgPLA/DqxQKEo8e7NNs8BixwV8fP3osR7wHxFS2we6gylKANg9AnB3auQ8aJ5OkCcqh4H68DgAfoFrDKL8KvFZjF1Q1tpJQTMXuNDDDIf4dV0C1tlhWAps8PlLpDnnrQ392Tyk+yp87RysGRfeLWqrPfQASLBcu5saOgl5kPuQVhj4baJ9iSkYDBqpaAiFGvz7/YnsoX35NC1qTAhc6kjZTO8gdm3OXLQ+o/7m3ubN/7oJwBorK2io27MgqRrES3r9QvFeECFqu/xDEfrJS44WkxULrJ0sICZ9YMfVMYmIKI4M5okNmquMOfnXSQ1p/YjBA/BAyBjtWFWuDWkdit0FGsudPJgtKAlczOqXq51uJh2+vgkOLHw9xTWgmXErmBSrnJVVsF1FPkDajMvfNbm3jzWQyYmogKSZN8mabRzV9eBi9+iNJNqoUVsMPH1q+wzHJTrYCSjuNcEe/iwLPAxi4Y3xMiEiLR2RnfeGPD3QD/Cmp8S4vFFanRUap/hMnwZ7lKGN4FTcScx8MMvIKaCsUOGwJMzFDCOhHOYlcWRd/DCtuieaqKvTesntnaf0rQhn5MBx5a3s41zqkRjQII0bESiK99ELLQTKoxvs3VnQjYB/XTzw7L3KJdl56PFbBa27uJrIIFCbuPucMTq658upLuVhhPVU2BzWaizqanjNvPcE8TQKU32CEWv+LHGO8MZ6qzHaYGKRG64+fMyKnCuT1hVmeWO023lbmKBVHPLOpiBMRk4peVFqqy4hPmtINV3rTK2q95X9mVCjK0sd0Ov6SXiYOdY5IJujtQbpeloAVHrNOsp/HEbkusNmheqc4ThIpK2DfWzxh80cfIpByZYFKeqMzYERuq1aOtjIfDqpSasjoRqGHTFcHM4BZ1V+tnWIpNdY8Ey4GX0ajwjgUqRFCad6mTx8a6zrY2kZKlyK43mY2ldxvyDuAAzQFABvOXtrHfA6BrkmTe5C8CBY1L4q29vH2L0rMd7NzREYdxVUtUwdoFMQS2YIu1t6o2f4sRMXWNFCqGjABkhpXX8sFRN0wB09hQdOinMc6w26sfpg+pArWUe+xmCCMFqw2UPVG5xOY16Tzk5Quj1iqnuBk5BM/Mt7+AAbyordUp2IZb1hDlBf2ITnyKrDsWPOfOqkaBmtOrBubNU8abfZPamxqD0FKSyQfsfInLQN4mWtFXksrgx9HtVaWyBZMWzs1UG7pg6b7Uq5GeuRzbaFIBZfNDEcwbU5KJ6leypeRtDK0WnL+C37IbhLFGiZkUOBSFZlc/9u5DG93d6dIfXuqgkBYggVqeutbPAl4P0wEpvbkCiaGcp3zVkFzfGsCwoBEiAzPKiwUYSk2UgSDFvYSof8E0zrMLdGaVe1HWTRij3dgUGcewpYG7xBl9x6gQuMXgEskBqMKA1g3WzAquEpYTssrNyDTiSri6oILkPuHOe9ujowV1FR7HmgPB9FHD2GHfATYMOuHfu7kLYw1qu74DFgqnBPC7PJbDDzqchdHez9BT6QxBB/zDua+gaEzsYGGfwDNyUxElEXzQvtwEtq3Ayc5UwDzBwRMsi4o8UQK0xk0TKH9Oc5bi7HBXwsultcQ3IcjYEBmeZmER3wSJxULkXgwUADlwYxQ8o3wc8co0hVuViQYy42kKNw6TeUyxtcSt0lINGAI5tpIBHbHI5cDAKNKtiYGz0OTfW+AHWFrkEyAfw6CLDJYHl9G5CZm+s4aN1a9K5sBKY1AZ4hY9S+TQwArzyrnOUc1Rh0wHj3yLwr6kvZ2W0+Hf/Mii31/lxADqEeITnr5/vbxhoGORroOqxbHSwTaip+MWlcwMqNG4l6RV2gWICGjkzMe9ChsR5wiAIlHzTLKDitjO3dt04pfaTpmN6F0FthU2d4uhOui/HIvg4sbgeUnVv9Gcl7QCWZ86tdq9jNPIwIgCcn5G6WnwwwGVQvh5Vqw80DSevcCr4bLlWXzht3rWpdPg5jEYycXLGMSoMAYJF+IESc28x9ivQhGjxsrzS3dL0TUQf9FO5l4ZnkxWg1IMx6PSttOjdxuX8WUN384l2K8GagJQ37rHwRachtLL2KSWaKPuT4+Brn6bxQgvDNYCHgrDAJ94lN2T3R1wSpSV0zaikNiY0sbcXXKLCnICUtstYJ7zUOJpmJEg3BrxGXhoXwU5focS4d0bg5IRQAqDs7nToqiKEeMK0ObnrKuXeNYf1A8A7uqrCVaajYagGL+5RNce5NPkyKC9wokC7c/AVZOksWTfq5K7v9n423LL1LbAFiO3rw6EdVgLLFTS5msPjmqV3zm7RZ29V+AFDApueFSqrBizEoPPTB6sAj/RxVrZlJ/YKAzUVZCgf33hZN6lf8KF3vUP2ohRbVwMXci2B+ufpgLU2omszOI9D6i7Pb0xGJSbNd/vu9OmwwKV01J+jgLXhpl3kpnH1be9oAU7BwiRd6Y6hIeZiwV0wL+aTbawzKLETMafAkjsOAETxiYbUaGAq4Wci7CZj0sFFFbe1N+1QQbbC7wOlceLHerzQR1RorDuTsJAFuKSeb1Df5SeiQjjyycHhaHGGqfOVIaOH63i7dzGg4vah2FR1l/wQgmoDDR56wC0vi1yjworRPq+wpl/E8K/zLc+1RQCpd3Py7cZqdt02Z0gp8J/pnzGJ4iatn68t5+V36FfVAKHYWLU5YSHD4/MsVRWfFySxWlXzE0Jy5JEZ1W5zhMdGOzbyRa8GNYR29X13+Slwaaps0G2fOPwr70B8463WFsXQNQdAvCvm9sk4ratis0sp7wBxY2D5P/UxwuhWo9OVLlBcVRf5NnxssVaUxaf2LvnZNoTCr8YyunDqJ7MJhbD7Vln5bHRG52MRXvbzCoFderh7FlNUA2RBYPdq+lvC2W7irMuDyESMpml24eIUA484fkQx8dVAbcS0qW42CpZ0gOaIKsC2wK/e5FDUsxD1zmgg6KYqDYGqACaV9y2enfm7mHaubl/UOUf1AFO4swCbQDloIF0Ygc6yFRmX4971tmjgSDVBYaIUFPb5AECX86f2WF5TXJh8F2CxwhprjHtRdt070jxosUtHu3IMQ8l9WfhzztKApfYkcK/GNETKB2f574DOspUwZ3PKg/CEfCdNsKw6VlOTVNZvtS0fdffh5rfPNjf3PgGChbz0hHi1A062xO2rp2HuS+uQ70/q7eyzp23nHTAuRFuwrQPmaW6zFfyQwa4yn8AQxWAyj/oadrOBjUH04VJeeGWQKI4v7O2n1vmrpwMmBHCdZubpYucaFcGnhA5AgXit6p+3enLJROAusjdnQ2zAkNd06OezrjgIZS37GHGkwwSsK3cKfCLAlDOrrW4zdYP2wX+wTWjkdPYfl3uY4hJ5cS+gwrCFdeZwwX/FNwFSN1d6ka6Pbmr38/Mxtb4qcPGxwETnHaskgf+u6cFhZS3flhtU9hd5DGtQXpL9EQC2KyDGktbkhSyF7gKSOW5Csk2VdXN2MoGY8ipCCbm6NvHxsWQhD/207C+5suTD7dxXsKFCscTeay3wUS/hBqpWoxzUsWKDSuLude0sd7k0QhRGFTsOKk5EqjvbREcoMfJ1aiwD0CZQOI+6TyxL2bd2wwS0etWAbfYEwAOIMSvzRuPsEgKdVaP2KKJnfGQwlHFrdtfd4nsUiDksaNmWH5Q2BlN6MrhoMKIVOQ0ylO5RtS+6l+onmWYBZSjxAFqVesHeGuTX5CwywtiByzapdkTCeACUcI8u8zdXdDfdVGzKZg9BA4QvxbNvb7M0qaV5afCQutFBYd3jfVk3ByJm1jbB0MCArzNiE1vlktT2EW9xMfNt0IB8nzOAnEDe8U/UE8F5Jk6I1PAOdua2RXVro6FGL/JtLraAdzRukvnrDLONBfDCn7fOqPMH+UK6w2EtKrTKODTuOQCM8DUqKXdTtbfp9DTMgzidWPMqcOWCvWadWpMv0xoTAzp1tkHv91hp8IYrc1WCoSVQtj1uJ/Nvk7TCqWPi2KYCU0LqNDP8D+KeREd29LF3Lo1G/UML8Citj7Z865/sDHALaPK342xw+5OZ07VvZ+moJMCS9QTqcCsMyDLpsqgfsUrYFnNtndYFTegstw4B4UTsaZ/zkTmZAZ07miDUZnHG4m0zcoyCqF/TBJ4s6gf6PBCmoDbJ9M1pZ4UpexU4rWIhAyTqroX8JKWwaxioOxcGpsCbnddwcMFmgBFCZjmQ6+g0aUD58rDDZMB7O48yuEeoAFu3OsIscx6ozU/UOS4XdXYEgYE1ZENrW5go4zKMtuU83UBI42hqqeWhMQyxzcYpxaN6b955MqH7GEYexbE2znpzMtUPkucf076CCWjrAe2CsvTIHHqx9WJibDT1r+Pi8BO4fl8m3nkG6fJnKDEAN/F3A8f4hTR4I+FAjsSIKxDCXnDMbwvCdsCYNfctqEKI9Ml0Z8WhdMnX1TubxBeA0vWr740g1meebQr0MLmYcK1V1JCTXmT1JjTnRE+zN1cUaymt8DWE73VdZda4MdJBGECPxbpBT1/jNr7vSqDSw6aEx3f8hvKlpQCxO8xx6N8VnZQBlfjvQ/JaJgRHYOSAKzCRLi3CRS/kBqR7jpZlAeL35ULa09XuDHW7JDFozG5to1RIlITe3eQBfzQ3Raxw79Q190qEzwB0Zd5XJUNseAcHtYVPF6Nn6rR8VXSEkqDiuttEYFZWGRftKfcq7JGBUPuU780zkN9URCtCSO4Lp2VEJCPkAGmaY3hDQMaB8jltNPgFOyStwoYcInOr709x6HCubA5x5PhbJO1Anpj23zRD5DDkmtU0jEIF1/bqj/sW7KBzrahMru/5BCvnsu6Ezgb7njjuER2ZI9927jRvAQDYVQHzUVNn8a/Nn/OB/CgdQ1cGceDhxV6j8wcrpeEtrLYLp62Ak9d4BTMpaBtiu1cPUuxR9rnEn6ojd7UdVBwWQzJ6b/OSMQqE70Yw+JJqTtOUH1TAgvU3gUUd2GjlMWIE5qZyB7auZMNOdqVxpDGRmvZDJoD7NOuFEXgTN8w3ecMQ9Mq3lPTpwvp7Me5yrQvxIa5xQ8ZFbK5kllV27mgiofHYVrTL/Vw68QdtheJEDARuvJHH1FS4R3SV1EMwKqRwMXKlb1NckoLnXtheUvzRNw6XZDsa9ifm34RpwBqEe1h297m0bYElOnCFUsQsx3O5LnNO9bNmUmjeQXS7GGkifBD1utV3NuJxdCfk3fn5O+boxjp084LzKKJeFmImR24XVbcuuEf27HOtqet24eqOh3OB5uKm73DkpCIVbB+0NoC9mRf3/HfJtYNCjfTlLmf9WaFnMxIm3neQ8BE7MunvAE7DCObp9TNEnUCWmtQxpWLkgJL70gMdQOdn3XQngzZFOzlyc/UE5xX2Je57DcI4YpL2EsFMRql1rYNIBaptnnHLdqtaJUWKG1TapB/lBi3hNKoyw82UOJyWMrcnJUMgRZRdc5sYdQiu6aomQ7hFPJaXap7pTjO2Qe+CPxO5YRT49EBgLKwuq7PxJd1C6DPQG1cmca1vXyHHby+wFdTvZC90La4tM7WnJm5BvDbwVLmAmBXiweTaIqYptinETt15d6ai0bYHu9PCE3cS5ij49IH0HdKcJQRaz1MftENpbWKnzcH+xjNAi13Vh3LqjThwLI7B2GxLJynG+HODIm5FTnHq9LhzH+8PMKmkYjNJ5rNdVi5K+DWEh1ykQ9z4NN/mMqvwJsK0qyPDEILhGSQhlIMYwsyo8TvXdO93rUMlrZJ49CvOwEdjJDIygfGBtfdku1hB9wCStOX7FHVOqqdDl4FiIp/EG9zTWJSuqryR7m53f3hs7vOlkMSgNnfqKDXOuxtW1fbUAcFZNp1knvRl4h8lF/p7kEKyWWhq5TMp9rh7Dy9O63GASQIz4ehnosCWgojwjPwQBvboTVh6KW0sc3jW+hlu9ME1wOQh561rMIqGNnT4cWLxayozQx4fonpxAjkCV6kwrZC3Pe1zhHxDO2mtBfkBah9jJ6+G8Vz1ghNxY3FPMzFeGOblqaZnr0Ce3mWCVgPxQzLf1bHv+Xk1jRXlBZCxz+wv+XlBUi2NQZJ0di9R7G/ozRGTMTKDtRkiQZapYGVxcnWAPINxRIr3afWEsApB59f0Q=='

  		  const BRAILLE = ['\u2800', '\u2801', '\u2803', '\u2807', '\u280F', '\u281F', '\u283F', '\u287F', '\u28FF']
  		  const CELLS = 3
  		  const LEVELS = 8

  		  const state = {
  		    link: 'PROBING',
  		    rtt: null,
  		    tps: null,
  		    tpsWorking: false,
  		    tpsEstimated: false,
  		    cpu: 0,
  		    source: 'ticks',
  		    self: 0,
  		    cores: [],
  		    memUsed: 0,
  		    memTotal: 0,
  		    heap: 0,
  		    threads: 0,
  		  }

  		  const created = []
  		  const make = (tag, className, parent) => {
  		    const node = document.createElement(tag)
  		    if (className !== undefined) node.className = className
  		    node.setAttribute('aria-hidden', 'true')
  		    created.push(node)
  		    if (parent !== undefined) parent.appendChild(node)
  		    return node
  		  }

  		  /* ── the block itself ─────────────────────────────────────────────────── */
  		  const root = make('div', 'c-dash')

  		  /* 顶部主标：550C 4×5 像素字标。 */
  		  const GLYPHS = {
  		    5: ['████', '█···', '███·', '···█', '████'],
  		    0: ['·██·', '█··█', '█··█', '█··█', '·██·'],
  		    C: ['·███', '█···', '█···', '█···', '·███'],
  		  }
  		  const mark = make('div', 'c-mark c-dash-mark', root)
  		  const order = ['5', '5', '0', 'C']
  		  const rows = Array.from({ length: 5 }, (_, row) => order.map((glyph) => GLYPHS[glyph][row]).join(' '))
  		  mark.style.setProperty('--cols', String(rows[0].length))
  		  for (const row of rows) {
  		    for (const char of row) {
  		      const cell = document.createElement('span')
  		      cell.className = 'c-cell'
  		      if (char === '·' || char === ' ') cell.dataset.on = '0'
  		      mark.appendChild(cell)
  		    }
  		  }

  		  /**
  		   * 分件开关由 client.js 在挂载前放到 window 上（prefs 变了会重挂）。
  		   * 缺省全开，保证单独调用时行为不变。
  		   */
  		  const parts = window.__dsh550cDashParts ?? { globe: true, link: true, system: true }

  		  if (!parts.globe) root.dataset.hideGlobe = '1'
  		  if (!parts.link) root.dataset.hideLink = '1'
  		  if (!parts.system) root.dataset.hideSystem = '1'

  		  const head = make('div', 'c-dash-head', root)
  		  make('span', 'c-dash-head-title', head).textContent = 'PANEL / START'
  		  const clock = make('b', 'c-dash-clock', head)

  		  const globeBox = make('div', 'c-dash-globe', root)
  		  const canvas = make('canvas', 'c-dash-canvas', globeBox)
  		  const globeLabel = make('div', 'c-dash-globe-label', globeBox)
  		  globeLabel.textContent = 'PLANETARY NETWORK'
  		  const globeSpeed = make('div', 'c-dash-globe-speed', globeBox)

  		  const linkCard = make('div', 'c-dash-card c-dash-link', root)
  		  make('div', 'c-dash-card-label', linkCard).textContent = 'LINK STATUS'
  		  const linkRow = make('div', 'c-dash-line', linkCard)
  		  make('span', 'c-dash-dot', linkRow)
  		  make('b', 'c-dash-name', linkRow).textContent = 'LINK'
  		  const linkState = make('span', 'c-dash-state', linkRow)
  		  const linkValue = make('span', 'c-dash-num', linkRow)
  		  const linkSub = make('div', 'c-dash-sub', linkCard)

  		  const upRow = make('div', 'c-dash-line', linkCard)
  		  make('span', 'c-dash-arrow', upRow).textContent = '\u25B2'
  		  make('b', 'c-dash-name', upRow).textContent = 'UPLINK'
  		  const upState = make('span', 'c-dash-state', upRow)
  		  const upValue = make('span', 'c-dash-num', upRow)
  		  const upSub = make('div', 'c-dash-sub', linkCard)

  		  const sysCard = make('div', 'c-dash-card c-dash-sys', root)
  		  make('div', 'c-dash-card-label', sysCard).textContent = 'SYSTEM LOAD'
  		  const sourceLabel = make('em', 'c-dash-source', sysCard)
  		  const cpuLine = make('div', 'c-dash-line', sysCard)
  		  make('b', 'c-dash-name', cpuLine).textContent = 'CPU'
  		  const cpuTrack = make('span', 'c-dash-track', cpuLine)
  		  const cpuFill = make('i', 'c-dash-fill', cpuTrack)
  		  const cpuNum = make('span', 'c-dash-num', cpuLine)

  		  const matrix = make('div', 'c-dash-matrix', sysCard)
  		  const ghost = make('span', 'c-dash-ghost', matrix)
  		  const live = make('span', 'c-dash-live', matrix)
  		  const ruler = make('div', 'c-dash-ruler', sysCard)
  		  const stat = make('div', 'c-dash-stat', sysCard)

  		  const appLine = make('div', 'c-dash-line', sysCard)
  		  make('b', 'c-dash-name', appLine).textContent = 'APP'
  		  const appTrack = make('span', 'c-dash-track', appLine)
  		  const appFill = make('i', 'c-dash-fill', appTrack)
  		  const appNum = make('span', 'c-dash-num', appLine)

  		  const memLine = make('div', 'c-dash-line', sysCard)
  		  make('b', 'c-dash-name', memLine).textContent = 'MEM'
  		  const memTrack = make('span', 'c-dash-track', memLine)
  		  const memFill = make('i', 'c-dash-fill', memTrack)
  		  const memNum = make('span', 'c-dash-num', memLine)

  		  const heapLine = make('div', 'c-dash-line', sysCard)
  		  make('b', 'c-dash-name', heapLine).textContent = 'HEAP'
  		  const heapTrack = make('span', 'c-dash-track', heapLine)
  		  const heapFill = make('i', 'c-dash-fill', heapTrack)
  		  const heapNum = make('span', 'c-dash-num', heapLine)

  		  /* ── the dots ─────────────────────────────────────────────────────────── */
  		  const packed = window.atob(LAND)
  		  const dots = []
  		  for (let i = 0; i + 1 < packed.length; i += 2) {
  		    dots.push([
  		      (((packed.charCodeAt(i) / 255) * 180 - 90) * Math.PI) / 180,
  		      (((packed.charCodeAt(i + 1) / 255) * 360 - 180) * Math.PI) / 180,
  		    ])
  		  }

  		  /** 配色从皮肤 token 读，不写死；纸白亮色用深琥珀强化正半球点阵对比度。 */
  		  const palette = { amber: '#e8a020', bright: '#ffd08a' }
  		  const hexToRgba = (hex, alpha) => {
  		    const value = hex.replace('#', '')
  		    const full = value.length === 3 ? value.split('').map((c) => c + c).join('') : value
  		    const num = parseInt(full, 16)
  		    if (Number.isNaN(num)) return 'rgba(232,160,32,' + alpha + ')'
  		    return 'rgba(' + ((num >> 16) & 255) + ',' + ((num >> 8) & 255) + ',' + (num & 255) + ',' + alpha + ')'
  		  }
  		  const readPalette = () => {
  		    const isLight = document.documentElement.getAttribute('data-550c-tone') === 'light'
  		    const style = getComputedStyle(document.documentElement)
  		    palette.amber = style.getPropertyValue('--c-amber').trim() || palette.amber
  		    palette.bright =
  		      style.getPropertyValue(isLight ? '--c-amber-d' : '--c-amber-b').trim() || palette.bright
  		  }
  		  readPalette()

  		  let ctx2d = null
  		  let size = 0
  		  let canvasW = 0
  		  let canvasH = 0
  		  let forceRedraw = true
  		  const staticLayer = document.createElement('canvas')
  		  const reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)')

  		  const resize = () => {
  		    const rect = canvas.getBoundingClientRect()
  		    dpr = Math.min(2, window.devicePixelRatio || 1)
  		    const measuredW = Math.round(rect.width * dpr)
  		    const measuredH = Math.round(rect.height * dpr)
  		    // 面板开合、两栏切换、滚动条进出，都会让这一刻量到个位数甚至 0。
  		    // 照着一个 0/1px 的测量重烘一次画布，就是"地球直接消失"——而且它不会自愈，
  		    // 因为之后宽度不变就没人再来量。所以小于 40 一律沿用上一次的量。
  		    if (measuredW >= 40) canvasW = measuredW
  		    else if (canvasW === 0) canvasW = Math.round(144 * dpr)
  		    if (measuredH >= 40) canvasH = measuredH
  		    else if (canvasH === 0) canvasH = canvasW
  		    size = Math.min(canvasW, canvasH)
  		    canvas.width = canvasW
  		    canvas.height = canvasH
  		    ctx2d = canvas.getContext('2d')
  		    // 球体底光和外圈是不动的，预渲染一次；每帧只画点云，
  		    // 否则每帧两次 createRadialGradient + 一次 arc 描边都在抢主线程。
  		    staticLayer.width = size
  		    staticLayer.height = size
  		    const sg = staticLayer.getContext('2d')
  		    const half = size / 2
  		    const radius = half - size * 0.06
  		    const shade = sg.createRadialGradient(half - radius * 0.38, half - radius * 0.38, radius * 0.05, half, half, radius)
  		    shade.addColorStop(0, hexToRgba(palette.bright, 0.1))
  		    shade.addColorStop(1, hexToRgba(palette.amber, 0.02))
  		    sg.beginPath()
  		    sg.arc(half, half, radius, 0, 6.2832)
  		    sg.fillStyle = shade
  		    sg.fill()
  		    sg.strokeStyle = hexToRgba(palette.amber, 0.22)
  		    sg.lineWidth = Math.max(1, size / 180)
  		    sg.stroke()
  		  }

  		  const drawGlobe = (ms) => {
  		    if (ctx2d === null || size === 0) return
  		    const cx = canvasW / 2
  		    const cy = canvasH / 2
  		    const half = size / 2
  		    const radius = half - size * 0.06
  		    ctx2d.clearRect(0, 0, canvasW, canvasH)
  		    ctx2d.save()
  		    ctx2d.translate(cx, cy)
  		    ctx2d.drawImage(staticLayer, -half, -half)
  		    const theta = ((ms * 0.009) * Math.PI) / 180
  		    for (let index = 0; index < dots.length; index += 1) {
  		      const lat = dots[index][0]
  		      const lon = dots[index][1]
  		      const facing = Math.cos(lon + theta)
  		      if (facing <= 0) continue
  		      const x = Math.sin(lon + theta) * Math.cos(lat) * radius
  		      const y = -Math.sin(lat) * radius
  		      ctx2d.globalAlpha = 0.16 + 0.66 * facing
  		      ctx2d.fillStyle = facing > 0.62 ? palette.bright : palette.amber
  		      const dot = (size / 180) * (1.5 + 1.7 * facing)
  		      ctx2d.fillRect(x, y, dot, dot)
  		    }
  		    ctx2d.restore()
  		  }

  		  /* ── readouts ─────────────────────────────────────────────────────────── */
  		  let liveSpans = []
  		  let matrixPerRow = 0
  		  /**
  		   * 重建点阵。
  		   *
  		   * 窄面板（右栏实际内容宽约 240px）放不下 16 核 × 3 字符，字会小到 7px，
  		   * 所以按面板宽度决定每行几个核：宽面板 16 个一行，窄面板 8 个一行、两行显示。
  		   * ghost 与 live 用同样的换行位置，字符网格才对得上。
  		   */
  		  const rebuildMatrix = (threads, perRow) => {
  		    if (liveSpans.length === threads && matrixPerRow === perRow) return
  		    matrixPerRow = perRow
  		    const rows = Math.ceil(threads / perRow)
  		    let ghostText = ''
  		    for (let row = 0; row < rows; row += 1) {
  		      const count = Math.min(perRow, threads - row * perRow)
  		      ghostText += '\u28FF'.repeat(count * CELLS)
  		      if (row < rows - 1) ghostText += '\n'
  		    }
  		    ghost.textContent = ghostText
  		    live.textContent = ''
  		    liveSpans = []
  		    for (let row = 0; row < rows; row += 1) {
  		      const count = Math.min(perRow, threads - row * perRow)
  		      for (let index = 0; index < count; index += 1) {
  		        const span = document.createElement('span')
  		        span.textContent = '\u2800'.repeat(CELLS)
  		        live.appendChild(span)
  		        liveSpans.push(span)
  		      }
  		      if (row < rows - 1) live.appendChild(document.createTextNode('\n'))
  		    }
  		    ruler.textContent = ''
  		    for (const at of [0, threads - 1]) {
  		      const mark = document.createElement('span')
  		      mark.textContent = String(at)
  		      ruler.appendChild(mark)
  		    }
  		    const tail = document.createElement('span')
  		    tail.textContent = threads + ' THREADS'
  		    ruler.appendChild(tail)
  		  }

  		  /** 点阵铺满面板宽度：48 个字符的宽度反过来定字号。 */
  		  let wideOn = false
  		  let matrixKey = ''
  		  const fitMatrix = () => {
  		    const width = root.clientWidth
  		    if (width === 0 || state.threads === 0) return
  		    // 滞回：进入 460、退出 440。
  		    // 单一阈值会被"滚动条出现 → 可用宽度少 10px → 掉回一栏 → 高度变化 →
  		    // 滚动条消失 → 又够宽了"顶回来，于是两栏/一栏互相触发：侧栏宽度一格一格
  		    // 地抖、地球跟着一卡一卡，就是这个环路。
  		    const wide = wideOn ? width > 440 : width > 460
  		    wideOn = wide
  		    if (wide) root.dataset.wide = 'on'
  		    else delete root.dataset.wide
  		    const perRow = wide ? 16 : 8
  		    // 只有"分栏方式/线程数"变了才重建点阵节点；宽度变化只改字号。
  		    // 以前每次 resize 都 rebuild，一次拖动能重建几十轮 DOM。
  		    const key = perRow + ':' + state.threads
  		    if (matrixKey !== key) {
  		      matrixKey = key
  		      rebuildMatrix(state.threads, perRow)
  		    }
  		    const chars = perRow * CELLS
  		    // 两栏时点阵在右半栏里，宽度要按**它自己的容器**算，不能按整个仪表算。
  		    const available = matrix.clientWidth > 20 ? matrix.clientWidth - 4 : width - 26
  		    const size = Math.max(7, Math.min(20, Math.floor(available / chars / 0.62)))
  		    matrix.style.fontSize = size + 'px'
  		    matrix.style.lineHeight = Math.round(size * 1.3) + 'px'
  		  }

  		  /** 从对话框控制台同步实时吐字速率（由 dialog.js 维护）。 */
  		  const syncLiveTps = () => {
  		    const liveTps = window.__dsh550cLiveTps
  		    if (liveTps && typeof liveTps === 'object' && Date.now() - (liveTps.at || 0) < 4000 && liveTps.working) {
  		      state.tpsWorking = true
  		      state.tps = typeof liveTps.rate === 'number' && liveTps.rate >= 0.05 ? liveTps.rate : null
  		      state.tpsEstimated = Boolean(liveTps.estimated)
  		    } else {
  		      state.tpsWorking = false
  		      state.tps = null
  		      state.tpsEstimated = false
  		    }
  		  }

  		  const renderState = () => {
  		    syncLiveTps()
  		    clock.textContent = new Date().toTimeString().slice(0, 8)
  		    globeSpeed.textContent = '9.0\u00B0/s'

  		    linkState.textContent = state.link
  		    linkState.dataset.tone = state.link === 'ESTABLISHED' ? 'ok' : 'bad'
  		    linkValue.textContent = state.rtt === null ? '--' : state.rtt + ' ms'
  		    linkSub.textContent = state.link === 'ESTABLISHED' ? 'host route \u00B7 1s poll' : 'no answer from host'

  		    const tpsActive = state.tps !== null || state.tpsWorking
  		    upState.textContent = state.tps !== null ? 'ACTIVE' : state.tpsWorking ? 'WORKING' : 'IDLE'
  		    upState.dataset.tone = tpsActive ? 'ok' : 'idle'
  		    upValue.textContent =
  		      state.tps !== null
  		        ? (state.tpsEstimated ? '~' : '') + state.tps.toFixed(1) + ' t/s'
  		        : state.tpsWorking ? '...' : '--'
  		    upSub.textContent =
  		      state.tps !== null
  		        ? (state.tpsEstimated ? 'estimated stream' : 'model stream')
  		        : state.tpsWorking ? 'awaiting first token' : 'waiting for a turn'

  		    if (state.threads > 0) {
  		      fitMatrix()
  		      let maxLoad = 0
  		      let minLoad = 100
  		      for (let index = 0; index < state.cores.length; index += 1) {
  		        const load = state.cores[index] || 0
  		        maxLoad = Math.max(maxLoad, load)
  		        minLoad = Math.min(minLoad, load)
  		        const level = Math.round((load / 100) * CELLS * LEVELS)
  		        let text = ''
  		        for (let cell = 0; cell < CELLS; cell += 1) {
  		          text += BRAILLE[Math.max(0, Math.min(LEVELS, level - cell * LEVELS))]
  		        }
  		        if (liveSpans[index] !== undefined) {
  		          liveSpans[index].textContent = text
  		          liveSpans[index].dataset.hot = load > 82 ? 'on' : 'off'
  		        }
  		      }
  		      stat.textContent = 'MAX ' + Math.round(maxLoad) + ' \u00B7 AVG ' + Math.round(state.cpu) + ' \u00B7 MIN ' + Math.round(minLoad)
  		    }

  		    cpuNum.textContent = Math.round(state.cpu) + '%'
  		    sourceLabel.textContent = state.source === 'pdh' ? 'PDH · 1s' : 'TICKS'
  		    appNum.textContent = (state.self ?? 0).toFixed(1) + '%'
  		    appFill.style.width = Math.max(0, Math.min(100, (state.self ?? 0) * 4)) + '%'
  		    cpuFill.style.width = Math.max(0, Math.min(100, state.cpu)) + '%'
  		    const memRatio = state.memTotal > 0 ? (state.memUsed / state.memTotal) * 100 : 0
  		    memNum.textContent = state.memUsed.toFixed(1) + 'G'
  		    memFill.style.width = memRatio + '%'
  		    heapNum.textContent = Math.round(state.heap) + 'M'
  		    heapFill.style.width = Math.min(100, state.heap / 1024 * 100) + '%'
  		  }

  		  /* ── polling ──────────────────────────────────────────────────────────── */
  		  let pollTimer = null
  		  const poll = async () => {
  		    const started = performance.now()
  		    try {
  		      const response = await fetch('/dsh-550c-fullUI/metrics', { cache: 'no-store' })
  		      if (!response.ok) throw new Error('status ' + response.status)
  		      const data = await response.json()
  		      state.rtt = Math.round(performance.now() - started)
  		      state.link = 'ESTABLISHED'
  		      state.cpu = typeof data.cpu.load === 'number' ? data.cpu.load : 0
  		      state.source = typeof data.cpu.source === 'string' ? data.cpu.source : 'ticks'
  		      state.self = typeof data.cpu.self === 'number' ? data.cpu.self : 0
  		      state.cores = Array.isArray(data.cpu.cores) ? data.cpu.cores : []
  		      state.threads = data.cpu.count || state.cores.length
  		      state.memTotal = data.mem.total / 1e9
  		      state.memUsed = (data.mem.total - data.mem.free) / 1e9
  		      state.heap = data.mem.heap / 1048576
  		    } catch (error) {
  		      state.link = 'LOST'
  		      state.rtt = null
  		    }
  		  }

  		  /* ── animation ────────────────────────────────────────────────────────── */
  		  let raf = null
  		  let lastDraw = 0
  		  let dpr = 1
  		  const syncCanvasSize = () => {
  		    const rect = canvas.getBoundingClientRect()
  		    if (!(rect.width > 24) || !(rect.height > 24)) return false
  		    const wantedW = Math.round(rect.width * dpr)
  		    const wantedH = Math.round(rect.height * dpr)
  		    if (Math.abs(canvas.width - wantedW) > 2 || Math.abs(canvas.height - wantedH) > 2) {
  		      resize()
  		      lastCanvasWidth = rect.width
  		    }
  		    return size > 2
  		  }

  		  const frame = () => {
  		    raf = window.requestAnimationFrame(frame)
  		    // 静止巡航 24fps 控耗；后台/隐藏/功能页/地球关闭时零绘制。
  		    if (document.visibilityState !== 'visible') return
  		    if (!root.isConnected || root.dataset.compact === '1' || root.dataset.collapsed === '1' || root.dataset.hideGlobe === '1') return
  		    const now = performance.now()
  		    if (reducedMotion && reducedMotion.matches && lastDraw > 0 && !forceRedraw) return
  		    if (!forceRedraw && lastDraw > 0 && now - lastDraw < 42) return
  		    // 布局正在变化时不要抢帧：开合面板/拖宽度的动画期间，画布重绘会直接
  		    // 变成掉帧。
  		    if (dragging) return
  		    if (!forceRedraw && lastDraw > 0 && now - lastResizeAt < 320) return
  		    lastDraw = now
  		    forceRedraw = false
  		    // 画布尺寸可能因为面板开合、DPR 变化而落后；尺寸不对就先修，再画。
  		    if (syncCanvasSize()) drawGlobe(now)
  		  }

  		  /* ── mount / re-mount ─────────────────────────────────────────────────── */
  		  let host = null
  		  let inserted = false
  		  let mountTimer = null
  		  let openCycle = false
  		  let sizeObserver = null
  		  let attachTimer = null
  		  let fitTimer = null
  		  let lastCanvasWidth = 0
  		  let lastResizeAt = 0
  		  let dragging = false
  		  /**
  		   * 挂载 / 重挂。
  		   *
  		   * 侧边栏关掉时 React 会把整个 tab host 拆掉，我们的节点跟着一起没了；
  		   * 再次打开时是**新的** host。所以这里每次都重新定位当前 host：
  		   *   1. 找不到 host（面板关着）→ 把自己的节点摘掉，等下次；
  		   *   2. host 变了 → 直接插进新 host（不再等 260ms，否则第二次打开会是空的）；
  		   *   3. 只有"本次打开的第一次插入"才延后，避开开合动画。
  		   */
  		  /**
  		   * 右栏的内容容器。
  		   *
  		   * 不同版本类名不一样：老版是 _tabHostBody，新版直接是 acoR2W_tabBody。
  		   * 这里按"能装内容的那个"依次退让，避免升级一次就整块挂不上。
  		   */
  		  /**
  		   * 把右栏默认收到 300px。
  		   *
  		   * 不能直接改 grid 轨道（会把拖拽把手一起锁死，内容还会溢出到对话区），
  		   * 所以派发一次 pointerdown/move/up，走应用自己的 setRightbar ——
  		   * 之后用户想拖多宽都行。
  		   */
  		  let rightbarSized = false
  		  let sizeAttempts = 0
  		  let lastWidth = -1
  		  const sizeRightbar = () => {
  		    if (rightbarSized) return
  		    const frame = document.querySelector('[data-slot="root"] > *')
  		    if (frame === null) return
  		    const col = document.querySelector('[data-rightbar-col]')
  		    if (col === null) return
  		    const current = col.getBoundingClientRect().width
  		    if (!(current > 0)) {
  		      window.setTimeout(sizeRightbar, 250)
  		      return
  		    }
  		    if (Math.abs(current - lastWidth) > 1) {
  		      lastWidth = current
  		      window.setTimeout(sizeRightbar, 250)
  		      return
  		    }
  		    if (current <= 310) { rightbarSized = true; return }
  		    if (sizeAttempts > 8) { rightbarSized = true; return }
  		    const handle = Array.prototype.filter.call(frame.children, (node) => {
  		      const inline = node.getAttribute('style') || ''
  		      const left = /left:\s*([\d.]+)px/.exec(inline)
  		      return left !== null && Math.abs(parseFloat(left[1]) - (window.innerWidth - current)) < 6
  		    })[0]
  		    if (handle === undefined) {
  		      sizeAttempts += 1
  		      window.setTimeout(sizeRightbar, 250)
  		      return
  		    }
  		    rightbarSized = true
  		    const rect = handle.getBoundingClientRect()
  		    const startX = rect.left + rect.width / 2
  		    // 合成指针不会真的"捕获"，临时把这三个方法改成空实现；**用完必须删掉**，
  		    // 否则它们会永久覆盖原型方法，用户之后再也拖不动这条边。
  		    handle.setPointerCapture = () => {}
  		    handle.hasPointerCapture = () => true
  		    handle.releasePointerCapture = () => {}
  		    const send = (type, x) => handle.dispatchEvent(new PointerEvent(type, { pointerId: 7, clientX: x, button: 0, bubbles: true }))
  		    const restore = () => {
  		      delete handle.setPointerCapture
  		      delete handle.hasPointerCapture
  		      delete handle.releasePointerCapture
  		    }
  		    send('pointerdown', startX)
  		    send('pointermove', startX + (current - 300))
  		    window.requestAnimationFrame(() => {
  		      window.requestAnimationFrame(() => {
  		        send('pointerup', startX + (current - 300))
  		        restore()
  		      })
  		    })
  		  }

  		  const findHost = () => {
  		    const panel = document.querySelector('[data-rightbar-col]')
  		    if (panel === null) return null
  		    // 只要 tabBody：panelBody 是包着整个面板的表层，把仪表插在那儿会变成
  		    // "面板旁边多出来的一栏"（上一版就是这个错）。没有就等下一轮。
  		    return panel.querySelector('[class*="tabBody"]') ?? panel.querySelector('[class*="_tabHostBody"]') ?? null
  		  }

  		  /**
  		   * 让这一栏能滚。
  		   *
  		   * 指南页原本是"一标题 + 四张门卡"，任何窗口高度都装得下，所以 DSH 那一栏
  		   * 根本不滚（overflow 是 hidden/visible）。仪表插进去以后内容高出一大截，
  		   * 侧栏又窄又矮的时候，下面的入口卡就被裁掉、够不着 —— 不是难看，是不能用。
  		   *
  		   * 判据不猜选择器（那套哈希每个版本都不一样），直接量：从指南页往上走，找
  		   * **第一个"内容比它自己高、但自己不滚"的盒子**，只给那一个加 overflow-y:auto。
  		   * 改过的盒子记在 patched 里，stop() 逐个还原，所以关掉皮肤不留任何内联样式。
  		   */
  		  const patched = []
  		  const SLACK = 64
  		  const patchScroll = (el) => {
  		    patched.push({
  		      el,
  		      overflowY: el.style.overflowY,
  		      minHeight: el.style.minHeight,
  		      gutter: el.style.scrollbarGutter,
  		    })
  		    el.style.overflowY = 'auto'
  		    el.style.minHeight = '0'
  		    // 预留滚动条槽：否则"有滚动条 ↔ 没滚动条"会让可用宽度差出十来像素，
  		    // 那点差正好够把两栏/一栏的滞回顶穿，就成了抖动。
  		    el.style.scrollbarGutter = 'stable'
  		  }
  		  const restoreScroll = () => {
  		    for (const item of patched) {
  		      item.el.style.overflowY = item.overflowY
  		      item.el.style.minHeight = item.minHeight
  		      item.el.style.scrollbarGutter = item.gutter
  		    }
  		    patched.length = 0
  		  }
  		  const ensureScrollable = () => {
  		    // 拖动中 / 刚变过宽度的 150ms 内：布局还没定，这时候动 overflow 就是
  		    // 自己给自己制造二次回流。宁可晚一拍（调用点本身都已在防抖之后）。
  		    if (dragging) return
  		    if (performance.now() - lastResizeAt < 150) return
  		    const panel = document.querySelector('[data-rightbar-col]')
  		    if (panel === null) return
  		    // 面板开合动画期间宽度逼近 0，这个阶段的测量没有意义。
  		    if (panel.clientWidth < 120) return
  		    let target = null
  		    let el = panel.querySelector('[class*="_guide"]') ?? findHost()
  		    while (el !== null && el !== document.body && el !== document.documentElement) {
  		      const cs = window.getComputedStyle(el)
  		      const scrolls = cs.overflowY === 'auto' || cs.overflowY === 'scroll'
  		      if (!scrolls && el.scrollHeight > el.clientHeight + 1) { target = el; break }
  		      el = el.parentElement
  		    }
  		    if (target !== null) {
  		      if (patched.length === 1 && patched[0].el === target) return
  		      restoreScroll()
  		      patchScroll(target)
  		      return
  		    }
  		    // 内容又装得下了才还回去，而且要**空出一大截**才还（滞回）：
  		    // 刚好卡在临界点上反复进出，就是那条一环一环的抖动。
  		    if (patched.length === 0) return
  		    const only = patched[0].el
  		    if (only.scrollHeight < only.clientHeight - SLACK) restoreScroll()
  		  }

  		  const insertNow = () => {
  		    if (window.__dsh550cDashEnabled === false) return
  		    const live = findHost()
  		    if (live === null) return
  		    // 功能页（compact）上根本不进 DOM：既不占位、也不该继续跑采样轮询。
  		    // CSS 已经把它藏掉了，但那只是"看不见"——节点留着就会继续算，白烧 CPU。
  		    if (root.dataset.compact === '1') {
  		      if (root.parentElement !== null) root.remove()
  		      host = null
  		      inserted = false
  		      return
  		    }
  		    live.insertBefore(root, live.firstChild)
  		    host = live
  		    inserted = true
  		    resize()
  		    fitMatrix()
  		    // 插入瞬间容器可能还没布局（宽 0 → 画布退化成 1×1，看起来是个纯色方块），
  		    // 下一帧再量一次。
  		    window.requestAnimationFrame(() => {
  		      const width = canvas.getBoundingClientRect().width
  		      if (width > 24 && Math.abs(width - lastCanvasWidth) > 1) {
  		        lastCanvasWidth = width
  		        resize()
  		        fitMatrix()
  		      }
  		      // 布局落定之后再判断这一栏装不装得下（量之前必须有一次真正的排版）。
  		      ensureScrollable()
  		    })
  		    if (sizeObserver === null) {
  		      sizeObserver = new ResizeObserver(() => {
  		        // 面板收起时宽度趋近 0，内容会溢到对话区 —— 打个标记交给 CSS 隐藏。
  		        // 阈值压到 60：面板展开时是 299，收起动画才会掉到 0；120 太接近，
  		        // 布局抖动会让它反复隐藏/显示，看起来就是"闪"。
  		        root.dataset.collapsed = root.clientWidth < 60 ? '1' : '0'
  		        // 拖动侧栏改变宽度后，别人的工具条会重新换行 —— 撞没撞上要重新量一次。
  		        syncCompact()
  		        lastResizeAt = performance.now()
  		        if (dragging) return
  		        if (fitTimer !== null) window.clearTimeout(fitTimer)
  		        fitTimer = window.setTimeout(() => {
  		          fitTimer = null
  		          if (dragging) return
  		          const width = canvas.getBoundingClientRect().width
  		          if (width > 24 && Math.abs(width - lastCanvasWidth) > 1) {
  		            lastCanvasWidth = width
  		            resize()
  		          }
  		          fitMatrix()
  		          // 宽度变了，内容换行/高度跟着变 —— 这一栏还需不需要滚要重新量。
  		          ensureScrollable()
  		        }, 200)
  		      })
  		      sizeObserver.observe(root)
  		    }
  		  }

  		  /**
  		   * 侧边栏里点开任何一个功能页时，指南页（_guide）会被替换掉 —— 那一栏就不归我们了。
  		   *
  		   * 这里只认一条规矩：**不是指南页，就整块退出，连 550C 字标一起**。
  		   *
  		   * 上一版想"只留字标"，先撞了一次（DrawAI 的工具条铺在 tabBody 顶上，字标正好
  		   * 压住 文件/编辑/图层/视图/导出）；改成几何命中测试还是没解决 —— 字标在流里、
  		   * 别人的工具条也在流里，量出来"没重叠"，屏幕上却实实在在地叠着，因为撞的不是
  		   * 盒子而是换行后的排版。
  		   *
  		   * 结论：装饰不能靠"猜这里有没有空位"活着。功能页的空间是页面主人的，
  		   * 我们连字标都不留 —— 看得见的地方只在指南页、主界面和对话框里。
  		   */
  		  const syncCompact = () => {
  		    const panel = document.querySelector('[data-rightbar-col]')
  		    const inGuide = panel !== null && panel.querySelector('[class*="_guide"]') !== null
  		    root.dataset.compact = inGuide ? '0' : '1'
  		  }

  		  const attach = () => {
  		    syncCompact()
  		    // 关掉开关之后，残留的 500ms 轮询不许再把仪表挂回来。
  		    if (window.__dsh550cDashEnabled === false) return
  		    // 被顶替的旧实例也不许再挂：它的轮询如果还活着，就会插出第二份。
  		    if (window[DASH_SLOT] !== null && window[DASH_SLOT] !== stop) return
  		    // 右栏一出现就收一次宽度（默认是画幅 45%）。
  		    sizeRightbar()
  		    const next = findHost()
  		    if (next === null) {
  		      // 面板关着：把自己的节点摘掉，避免关闭动画里还挂在对话区上。
  		      if (root.parentElement !== null) root.remove()
  		      host = null
  		      inserted = false
  		      openCycle = false
  		      return
  		    }
  		    if (root.parentElement === next) {
  		      host = next
  		      inserted = true
  		      openCycle = true
  		      return
  		    }
  		    if (!openCycle) {
  		      // 本次打开的第一次挂载：延后到开合动画之后，且**只排一次**队列，
  		      // 否则连续 mutation 会把定时器一次次重置，永远插不进去（第二次打开为空）。
  		      openCycle = true
  		      if (mountTimer === null) {
  		        mountTimer = window.setTimeout(() => {
  		          mountTimer = null
  		          insertNow()
  		        }, 240)
  		      }
  		      return
  		    }
  		    insertNow()
  		  }

  		  const observer = new MutationObserver(() => {
  		    if (attachTimer !== null) return
  		    attachTimer = window.setTimeout(() => {
  		      attachTimer = null
  		      attach()
  		    }, 200)
  		  })
  		  attach()
  		  // MutationObserver 在这个版本的应用里收不到右栏的开合（body 上确实有
  		  // mutation，回调却不触发），所以再挂一条低频兜底：只要自己的节点不在
  		  // 面板里就重试一次。500ms 一次、只做两个 querySelector，代价可以忽略。
  		  observer.observe(document.documentElement, { childList: true, subtree: true })
  		  const attachTick = window.setInterval(() => {
  		    syncCompact()
  		    // 兜底：窗口被拉矮/侧栏被拖窄时可能没有 mutation 可听，这里顺手重量一次。
  		    ensureScrollable()
  		    // 不是当前主人就自我了断，别在这儿反复插节点。
  		    if (window[DASH_SLOT] !== null && window[DASH_SLOT] !== stop) {
  		      window.clearInterval(attachTick)
  		      return
  		    }
  		    if (!root.isConnected) attach()
  		  }, 500)

  		  // 550C 配色切换时原地刷新色板与画布，不销毁重建仪表。
  		  const themeObserver = new MutationObserver(() => {
  		    readPalette()
  		    resize()
  		    forceRedraw = true
  		    if (root.isConnected && root.dataset.hideGlobe !== '1') drawGlobe(performance.now())
  		  })
  		  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-550c', 'data-550c-tone'] })

  		  // 实时吐字速率变化时即时刷新右栏「UPLINK」，不等 1s 定时器。
  		  const onTps = () => {
  		    if (!document.hidden && root.isConnected && root.dataset.compact !== '1' && root.dataset.collapsed !== '1') {
  		      renderState()
  		    }
  		  }
  		  window.addEventListener('dsh550c:tps', onTps)

  		  resize()
  		  renderState()
  		  const isDashVisible = () =>
  		    !document.hidden && root.isConnected && root.dataset.compact !== '1' && root.dataset.collapsed !== '1'
  		  const needsHostPoll = () => root.dataset.hideLink !== '1' || root.dataset.hideSystem !== '1'
  		  if (isDashVisible() && needsHostPoll()) void poll()
  		  pollTimer = window.setInterval(() => {
  		    if (!isDashVisible()) return
  		    if (needsHostPoll()) void poll()
  		    renderState()
  		  }, 1000)
  		  raf = window.requestAnimationFrame(frame)

  		  const stop = () => {
  		    // 只有"当前那一个"才有权关开关；被顶替的旧实例不许动它，
  		    // 否则新实例刚挂上就被旧实例的 stop 关掉，然后轮询又把它挂回来 → 两份。
  		    if (window[DASH_SLOT] === stop) {
  		      window[DASH_SLOT] = null
  		      window.__dsh550cDashEnabled = false
  		    }
  		    observer.disconnect()
  		    themeObserver.disconnect()
  		    window.removeEventListener('dsh550c:tps', onTps)
  		    if (attachTimer !== null) window.clearTimeout(attachTimer)
  		    if (fitTimer !== null) window.clearTimeout(fitTimer)
  		    if (sizeObserver !== null) sizeObserver.disconnect()
  		    if (pollTimer !== null) window.clearInterval(pollTimer)
  		    if (attachTick !== null) window.clearInterval(attachTick)
  		    if (raf !== null) window.cancelAnimationFrame(raf)
  		    for (const node of created) node.remove()
  		    // 只摘自己的节点。热重载时新实例可能已经挂上去了，全量清扫会把它的地球
  		    // 一起删掉 —— 表现就是"关掉插件再打开，地球消失"。
  		    root.remove()
  		    // 给这一栏加的 overflow 是内联样式，必须还回去，否则关掉皮肤还留着一条滚动条。
  		    restoreScroll()
  		  }

  		  window[DASH_SLOT] = stop
  		  return stop
  		}
  		//#endregion

  		//#region part 6
  		/**
  		 * The composer, rebuilt as a 550C console.
  		 *
  		 * WHAT THIS RESTRUCTURES
  		 *
  		 * The dialog box becomes three bands inside the existing card:
  		 *
  		 *   ┌──────────────────────────────────────────────────────────┐
  		 *   │ ███ 550C ══════════════════ 42.1 t/s      SESSION · READY │  header: the animated mark, then the rate
  		 *   ├──────────────────────────────────────────────────────────┤
  		 *   │  描述你想要构建的内容…                                     │  the app's own input, terminal-styled
  		 *   ├──────────────────────────────────────────────────────────┤
  		 *   │ [+] [⏻] [完全权限]                    [算力荷载 重载] [model ▾] [↑] │  controls; the rheostat abuts the model
  		 *   └──────────────────────────────────────────────────────────┘
  		 *
  		 * The mark and the meter share the header because they are both readouts of the
  		 * same machine, and because the bar belongs under the mark it is measuring —
  		 * that is how an instrument panel is actually laid out.
  		 *
  		 * THE LOOK
  		 *
  		 * Deliberately NOT a dot matrix and NOT a boxed panel. An earlier pass rendered
  		 * the logotype as `█`/`·` text inside 1px right-angled brackets, which read as a
  		 * 1980s compiler and clashed with the rest of DSH, whose surfaces are soft and
  		 * round. The mark is now a grid of cells with the empty ones invisible, the
  		 * meter is a glowing hairline rail rather than a row of characters, and the
  		 * frames are gone in favour of light: no border around the mark, gradients
  		 * instead of hard rules, and radii that match the app's own.
  		 *
  		 * This is the ONE place the skin changes layout, and it is a deliberate,
  		 * authorised exception to its own rule: the rest of the shell still may not move
  		 * a pixel, and tools/check-geometry.mjs still enforces that. The composer's
  		 * height changes here because the point of this pass is to give the dialog box a
  		 * header band and an instrument band — see docs/DESIGN.md.
  		 *
  		 * HOW IT INTERVENES
  		 *
  		 * The card is rendered by another plugin's React component, so nothing here
  		 * wraps or reimplements it. Two nodes are injected — a header as the card's
  		 * first child, and the rheostat immediately to the left of the model selector —
  		 * and a MutationObserver re-attaches them if a re-render drops them. The app's
  		 * own input, buttons, model selector and send control are left exactly where
  		 * they are.
  		 *
  		 * THE RHEOSTAT REPLACES THE APP'S EFFORT PICKER
  		 *
  		 * The harness offers reasoning effort inside the model dropdown. This console
  		 * moves that control out: the dropdown's effort group is marked and hidden, and
  		 * the rheostat is the only place the setting appears. It is not a decoration —
  		 * choosing a detent really sets the harness's own effort level, by driving the
  		 * app's option button, which is the only route a third-party plugin has (there
  		 * is no service for model or effort selection).
  		 *
  		 * THE TPS READING: TWO SOURCES, ONE NUMBER
  		 *
  		 * The figure shown is the APP'S OWN, read back out of `[data-composer-stats]` —
  		 * the same `234 tok/s` the session row under the composer prints. Two numbers for
  		 * one quantity is worse than either alone, and the header's estimate disagreed
  		 * with that row by an order of magnitude, which is what got reported.
  		 *
  		 * The estimate is still computed, for two reasons: it drives the WORKING state
  		 * (the app's figure is a session average and stays high while nothing is being
  		 * written, so it must never be read as "busy now"), and it is what the header
  		 * falls back to when the app's readout is not on screen. When it is the one being
  		 * shown it is prefixed `~`, so an estimate never passes for a measurement.
  		 *
  		 * Why the estimate could never have matched on its own, measured on a real turn:
  		 *
  		 *   - it divided by 4 characters per token, the constant `dsh-token-meter` prices
  		 *     CONTEXT with. That is a pricing heuristic tuned for English/JSON, and the
  		 *     real density here measured ~2.2 characters per token for CJK-heavy output;
  		 *   - it averaged over wall-clock time, so every second spent waiting for the
  		 *     provider — a tool call, a retry, the gap before the first token — diluted
  		 *     the reading. Over a sampled turn only 12 of 39 half-second windows were
  		 *     streaming at all, and the meter sat at 41-62 while the app reported 235.
  		 *
  		 * The app's own figure is `decodeTokens / decodeMs`: real tokens over decode time
  		 * only, with TTFT and waiting excluded. It is the better number, and it is the
  		 * one already on screen.
  		 *
  		 * It is a SESSION figure though, so it is only shown while a turn is actually in
  		 * flight; at rest the gauge goes back to `--` and an empty rail. Otherwise the
  		 * header sat at `243.0 / busy` under a READY readout after a turn had failed,
  		 * which looks exactly like a machine that is still working.
  		 */

  		/* ── the mark, as block glyphs ───────────────────────────────────────────── */

  		/**
  		 * A 4x5 cell font for the three glyphs the logo needs.
  		 *
  		 * Five rows is the smallest height that still reads as `550C`; the shapes are
  		 * authored as cells so the mark is drawn in the same units as the console text
  		 * around it, which is what gives it a pixel quality rather than merely making it
  		 * small.
  		 */
  		const CONSOLE_GLYPHS = {
  		  '5': ['████', '█···', '███·', '···█', '████'],
  		  '0': ['·██·', '█··█', '█··█', '█··█', '·██·'],
  		  C: ['·███', '█···', '█···', '█···', '·███'],
  		}

  		/** `550C` on five rows, one blank column between glyphs. */
  		function consoleLogoRows() {
  		  const order = ['5', '5', '0', 'C']
  		  return Array.from({ length: 5 }, (_, row) => order.map((glyph) => CONSOLE_GLYPHS[glyph][row]).join(' '))
  		}

  		/** Milliseconds per logo cell while the mark writes itself out. */
  		const LOGO_STEP_MS = 14

  		/* ── the throughput meter ────────────────────────────────────────────────── */

  		/** The harness's own text density for pricing context: four characters per token. */
  		const CHARS_PER_TOKEN = 4
  		/** How much output history the rate is averaged over. */
  		const RATE_WINDOW_MS = 2500
  		/** Sampling period for the meter. */
  		const RATE_TICK_MS = 250
  		/**
  		 * The rate that fills the bar completely, in tokens per second.
  		 *
  		 * Sized for the app's own figure, which is what the header normally shows: a
  		 * session sits around 200-320 tok/s, so a 120 scale would peg the bar and stop
  		 * carrying information. At 400 the common case reads as a half-to-four-fifths
  		 * gauge, which is a reading rather than an alarm.
  		 */
  		const TPS_FULL_SCALE = 400
  		/** Where the app prints its own throughput, next to the turn and step counts. */
  		/**
  		 * 应用的统计读数节点。DSH 0.2.2 把它从"一个统计区"改成了"每个读数一个 pill"：
  		 * 旧属性 data-composer-stats（复数）不复存在，新的是 data-composer-stat（单数，
  		 * 值是 activity / usage 这类名字）。所以按优先级依次试，最后再退回按文案扫。
  		 */
  		const STATS_SELECTORS = [
  		  '[data-composer-stat="activity"]',
  		  '[data-composer-stats]',
  		  '[data-composer-stat]',
  		  '[data-composer-speed]',
  		]

  		/* ── the rheostat ────────────────────────────────────────────────────────── */

  		/**
  		 * The four detents, in the harness's own order and with its own ids.
  		 *
  		 * The ids are the real level names the harness uses — `off`, `low`, `high`,
  		 * `max`, read from its own effort submenu rather than assumed. (An earlier pass
  		 * assumed `default/low/high/max`; the real set has no `default`, it has `off`.)
  		 *
  		 * The labels are what this console calls them. They are a load ladder because
  		 * that is exactly what the control trades: more reasoning effort is more compute
  		 * spent per answer, so the four steps are named the way a machine's load is
  		 * named — no load, light, heavy, full.
  		 */
  		const LOAD_STOPS = [
  		  { id: 'off', label: '空载', load: 0.06 },
  		  { id: 'low', label: '轻载', load: 0.37 },
  		  { id: 'high', label: '重载', load: 0.68 },
  		  { id: 'max', label: '满载', load: 0.98 },
  		]

  		/**
  		 * How many blocks the load track is made of.
  		 *
  		 * Dense on purpose: the fader covers ~430px, so this works out at roughly 7px per
  		 * block including its gap — small enough that the row reads as a texture and a
  		 * partial level is still legible, large enough that the individual blocks stay
  		 * countable, which is what makes it read as loading cells rather than a gradient.
  		 */
  		const LOAD_CELLS = 56

  		/**
  		 * How each detent is spelled in the harness's own effort submenu.
  		 *
  		 * Matched against the option's text, so the drive works in either language and
  		 * does not depend on the skin knowing the app's internals beyond the label.
  		 */
  		const EFFORT_NAMES = {
  		  off: ['Off', '关闭', '空载', '无'],
  		  low: ['Low', '低', '轻载'],
  		  high: ['High', '高', '重载'],
  		  max: ['Max', '最高', '满载'],
  		}

  		/**
  		 * Mount the console inside the composer.
  		 *
  		 * @returns a disposer that stops every timer, disconnects the observer and
  		 *   removes both injected nodes.
  		 */
  		const CONSOLE_SLOT = '__dsh550cConsoleStop'

  		function mountDialogConsole() {
  		  // 同仪表：单例挂在 window 上，热重载换实例时也能收掉上一条控制台。
  		  const previous = window[CONSOLE_SLOT]
  		  if (typeof previous === 'function') {
  		    try { previous() } catch { /* 旧实例清理失败不影响新实例 */ }
  		  }
  		  window[CONSOLE_SLOT] = null
  		  for (const orphan of document.querySelectorAll('.c-console-head')) {
  		    if (orphan.isConnected) orphan.remove()
  		  }
  		  /* ── the header band ───────────────────────────────────────────────── */

  		  const header = document.createElement('div')
  		  header.className = 'c-console-head'
  		  header.setAttribute('aria-hidden', 'true')

  		  /* The mark is a grid of CELLS, not a block of text.
  		   *
  		   * Rendering the logo as a `<pre>` of `█` and `·` made the empty cells visible
  		   * as a dot matrix, which is what made the whole thing read like a 1980s
  		   * compiler: a dot matrix is a display technology, and this machine is not
  		   * being emulated, it is being depicted. As cells, the empty ones are simply
  		   * invisible and the mark reads as a clean piece of lettering — and every lit
  		   * cell can carry its own animation delay, which is what makes the mark move. */
  		  const mark = document.createElement('div')
  		  mark.className = 'c-mark'
  		  const markCells = []

  		  /** Build the console brand: 550C cell logotype. */
  		  function buildMark() {
  		    const rows = consoleLogoRows()
  		    mark.style.setProperty('--cols', String(rows[0].length))
  		    mark.replaceChildren()
  		    markCells.length = 0
  		    let sequence = 0
  		    for (let row = 0; row < rows.length; row += 1) {
  		      for (let column = 0; column < rows[row].length; column += 1) {
  		        const cell = document.createElement('span')
  		        cell.className = 'c-cell'
  		        // Two phases, because the mark moves two ways:
  		        //   `--col` drives the idle shimmer, a wave travelling ACROSS the mark;
  		        //   `--seq` drives the loading rewrite, a sweep travelling in READING
  		        //   order — which is what makes the working state look like the logo
  		        //   being written out again rather than merely pulsing.
  		        cell.style.setProperty('--col', String(column))
  		        cell.style.setProperty('--seq', String(sequence))
  		        sequence += 1
  		        cell.dataset.on = rows[row][column] === '█' ? '1' : '0'
  		        mark.appendChild(cell)
  		        markCells.push(cell)
  		      }
  		    }
  		  }

  		  /* ── the throughput bar, in the header, right after the mark ───────── */

  		  /* The meter lives beside the mark rather than in its own band: both are
  		     readouts of the same machine, and a bar under the mark's own name is how an
  		     instrument panel is actually laid out. The bar is long because a meter too
  		     short to separate a quiet answer from a fast one is not a meter — and it
  		     shows RATE, not progress, so it has no business looking like a progress
  		     bar: a hairline rail with a glowing fill. */
  		  const tps = document.createElement('div')
  		  tps.className = 'c-tps'
  		  const tpsRail = document.createElement('div')
  		  tpsRail.className = 'c-tps-rail'
  		  const tpsFill = document.createElement('div')
  		  tpsFill.className = 'c-tps-fill'
  		  tpsRail.appendChild(tpsFill)
  		  const tpsValue = document.createElement('span')
  		  tpsValue.className = 'c-tps-value'
  		  tpsValue.textContent = '--'
  		  const tpsUnit = document.createElement('span')
  		  tpsUnit.className = 'c-tps-unit'
  		  tpsUnit.textContent = 't/s'
  		  tps.append(tpsRail, tpsValue, tpsUnit)

  		  const session = document.createElement('span')
  		  session.className = 'c-console-session'
  		  session.textContent = 'SESSION 0x' + Math.random().toString(16).slice(2, 10).toUpperCase()
  		  const state = document.createElement('span')
  		  state.className = 'c-console-state'
  		  state.textContent = 'BOOT'

  		  // No wordmark: the mark above IS the name, and setting `550C` in type next to
  		  // a 550C logotype says the same thing twice.
  		  header.append(mark, tps, session, state)

  		  /* ── the compute-load rheostat, laid out in the control row's middle ── */

  		  /* INLINE AND ALWAYS LIVE. No trigger, no popover, nothing to open: the control
  		     row already has a wide empty middle, and a fader you can see and grab at any
  		     moment is the entire point of a rheostat — a control you must open first is
  		     a menu, not a fader. Removing the popover also removed its dismissal
  		     handling, its panel styling and its own markup, which is less machinery for
  		     the same job. */
  		  const load = document.createElement('div')
  		  load.className = 'c-load'
  		  const loadKey = document.createElement('span')
  		  loadKey.className = 'c-load-key'
  		  loadKey.textContent = '算力荷载'

  		  const track = document.createElement('div')
  		  track.className = 'c-load-track'
  		  track.setAttribute('role', 'slider')
  		  track.setAttribute('aria-label', loadKey.textContent)
  		  track.setAttribute('aria-valuemin', '0')
  		  track.setAttribute('aria-valuemax', String(LOAD_STOPS.length - 1))
  		  // Stated from the start rather than only when it changes: a slider that never
  		  // says whether it is enabled leaves the reader guessing, and `setUnavailable`
  		  // would otherwise be the first thing to write this attribute at all.
  		  track.setAttribute('aria-disabled', 'false')
  		  track.tabIndex = 0

  		  // The track is a run of DENSE NARROW SLANTED BLOCKS, lit left to right, so the
  		  // load reads as a row of loading cells filling up — the shape of a segmented
  		  // load meter rather than a fill level on a rail.
  		  //
  		  // The blocks are real elements rather than a striped gradient: a gradient can
  		  // draw slanted stripes, but not separate blocks with gaps and their own edges,
  		  // and the whole point of the texture is that you can count the cells. They are
  		  // laid out with flex, so their width follows the track and nothing has to be
  		  // recomputed when the window changes.
  		  const cells = document.createElement('div')
  		  cells.className = 'c-load-cells'
  		  const cellNodes = []
  		  for (let index = 0; index < LOAD_CELLS; index += 1) {
  		    const cell = document.createElement('span')
  		    cell.className = 'c-load-cell'
  		    // The index drives the flow animation's phase. It is authored once, here,
  		    // and read by the stylesheet as `--i`.
  		    cell.style.setProperty('--i', String(index))
  		    cells.appendChild(cell)
  		    cellNodes.push(cell)
  		  }
  		  // 四个物理定位刻度槽：拖拽时配合磁吸阻尼提供明确的档位手感与精准视觉锚点。
  		  const detents = document.createElement('div')
  		  detents.className = 'c-load-detents'
  		  detents.setAttribute('aria-hidden', 'true')
  		  const notchNodes = LOAD_STOPS.map((stop) => {
  		    const notch = document.createElement('span')
  		    notch.className = 'c-load-notch'
  		    notch.style.left = (stop.load * 100).toFixed(1) + '%'
  		    detents.appendChild(notch)
  		    return notch
  		  })
  		  const thumb = document.createElement('div')
  		  thumb.className = 'c-load-thumb'
  		  track.append(cells, detents, thumb)

  		  const loadNow = document.createElement('span')
  		  loadNow.className = 'c-load-now'

  		  load.append(loadKey, track, loadNow)

  		  /* ── attachment ────────────────────────────────────────────────────── */

  		  let cancelled = false

  		  /**
  		   * Await a step, cancellably. Keys on disposal only — never on connectivity.
  		   *
  		   * Declared here rather than beside the boot sequence because the rheostat's
  		   * apply path uses it too, and a `const` used before its declaration is a
  		   * temporal-dead-zone throw — silent here, since the promise that would carry
  		   * it is deliberately not awaited.
  		   */
  		  const sleep = (ms) =>
  		    new Promise((resolve) => {
  		      const timer = window.setTimeout(resolve, ms)
  		      if (cancelled) {
  		        window.clearTimeout(timer)
  		        resolve()
  		      }
  		    })

  		  const card = () => document.querySelector('[data-composer-card]')
  		  /** The app's trailing group, which the row pushes to its right edge. */
  		  const trailingGroup = (host) => host.querySelector('[class*="_trailing"]')

  		  /**
  		   * Mark the app's own reasoning-effort cell so the stylesheet can hide it.
  		   *
  		   * The rheostat REPLACES that control, so it must not also be offered in the
  		   * model dropdown — two controls for one setting is worse than either alone.
  		   *
  		   * The effort picker is a CELL in the model menu (`模型` / `推理等级`), not a
  		   * group, and not a flat list: it opens a submenu. The first version of this
  		   * looked for a `_7KE1Ra_group` with a `_groupTitle` — a structure this build
  		   * does not have — so it marked nothing and hid nothing, while reporting
  		   * success. It now finds the cell by its own label.
  		   *
  		   * SELECTORS USE THE LOCAL NAME ONLY, NEVER THE HASH IN FRONT OF IT. `_7KE1Ra`
  		   * was the web profile's build hash; the DESKTOP app ships a different build
  		   * (its asar spells the same classes `wq12jW_triggerEffort`, `LOs-Za_cell`) and
  		   * `_7KE1Ra_` appears in it zero times. So on the desktop every one of these
  		   * selectors matched nothing: the effort cell was never marked, stayed visible
  		   * in the menu next to the fader that had supposedly replaced it, and the drive
  		   * could not find the trigger either — while the console went on painting a
  		   * level. The hash changes per build; the local name does not.
  		   *
  		   * Hidden, never removed: the cell is what the console clicks to reach the real
  		   * level options, and a `display:none` element is still clickable.
  		   */
  		  function markEffortCell() {
  		    for (const cell of document.querySelectorAll('[class*="_cell"]')) {
  		      if (cell.hasAttribute('data-550c-effort')) continue
  		      const label = (cell.querySelector('[class*="_cellLabel"]')?.textContent ?? '').trim()
  		      if (/推理|等级|Effort|Reasoning/i.test(label)) cell.setAttribute('data-550c-effort', '')
  		    }
  		  }

  		  function attach() {
  		    const host = card()
  		    if (host === null) return false

  		    // Header first: the band above the input. It carries the mark and the
  		    // throughput bar, so there is no separate meter row to place.
  		    if (header.parentElement !== host) host.insertBefore(header, host.firstChild)

  		    // The rheostat fills the CONTROL ROW'S MIDDLE: between the app's tools group
  		    // and its trailing group, which is exactly where the row has empty space and
  		    // where the user asked for it. It is one more flex item in the app's own row,
  		    // never an overlay on it.
  		    const row = host.querySelector('[class*="_row"]')
  		    if (row !== null && load.parentElement !== row) {
  		      const trailing = trailingGroup(host)
  		      if (trailing !== null && trailing.parentElement === row) row.insertBefore(load, trailing)
  		      else row.appendChild(load)
  		    }

  		    markEffortCell()
  		    return true
  		  }

  		  const observer = new MutationObserver(() => {
  		    if (!cancelled) attach()
  		  })
  		  observer.observe(document.body, { childList: true, subtree: true })
  		  attach()

  		  /* ── the throughput meter ──────────────────────────────────────────── */

  		  /**
  		   * The conversation's own text — messages, and NOT the input.
  		   *
  		   * `[data-conversation-scroll]` is the tempting container and it is the wrong
  		   * one: the composer sits INSIDE it (through `[data-composer-seat]`), so its
  		   * text content includes whatever is being typed. Measuring it meant every
  		   * keystroke read as output — the meter moved and the mark started loading
  		   * before anything had been sent, which is exactly the bug that was reported.
  		   *
  		   * `[data-chat-flow]` holds the turns and excludes the composer entirely
  		   * (verified by containment, not by assumption). There is deliberately NO
  		   * fallback to the scroll container: a fallback would quietly restore the bug
  		   * on any page where the flow is absent, and an absent flow means there is
  		   * nothing to measure anyway.
  		   */
  		  const transcript = () => document.querySelector('[data-chat-flow]')
  		  /** Rolling (timestamp, cumulative characters) samples. */
  		  let samples = []
  		  let lastChars = 0

  		  /** Count the conversation's visible characters — what grows as text streams. */
  		  function transcriptChars() {
  		    const node = transcript()
  		    return node === null ? 0 : (node.textContent ?? '').length
  		  }

  		  /**
  		   * The app's own throughput, read from the session row it already prints.
  		   *
  		   * The row is `[data-composer-stats]` — a data attribute, not one of the hashed
  		   * class names, so it survives a rebuild. Its label is
  		   * `8 轮 15 步 · 234 tok/s`, and the unit is `tok/s` in every locale DSH ships
  		   * (checked against both the zh and en catalogues), so matching on the unit
  		   * rather than on the surrounding words is safe to localise against.
  		   *
  		   * Returns null when the row is absent — the user can turn that readout off in
  		   * settings, and a console should say "unknown" rather than invent a number.
  		   *
  		   * @returns {number|null} tokens per second, or null if the app is not showing one.
  		   */
  		  /**
  		   * 【兼容】DSH 0.2.1-rc.2 去掉了 `[data-composer-stats]` 这个属性。
  		   * 老选择器先照常试；没有了就退回**按文案找**：单位 `tok/s` 在所有语言包里
  		   * 都不翻译（见 message.tokensPerSecond 的模板），所以匹配单位是安全的。
  		   * 找到的节点会缓存；节点被移除（换会话/重渲染）时再重扫，重扫最多 5 秒一次，
  		   * 免得每 250ms 扫一遍整个 body。
  		   */
  		  let statsCache = null
  		  let nextScanAt = 0
  		  let lastWorking = false

  		  function findStatsNode() {
  		    if (Date.now() < nextScanAt) {
  		      // 缓存窗口内也允许直接命中属性，代价只有一次 querySelector
  		      for (const selector of STATS_SELECTORS) {
  		        const node = document.querySelector(selector)
  		        if (node !== null && node.closest('.c-tps') === null) return node
  		      }
  		      return null
  		    }
  		    nextScanAt = Date.now() + 1000
  		    // 数字和单位可能被拆进不同节点，所以不能只看叶子：在"包含完整读数的最小
  		    // 节点"上按 textContent 匹配，再往下取最内层。
  		    const pattern = /(\d[\d,.]*)\s*(tok\/s|t\/s|tok(?![a-z]))/i
  		    for (const selector of STATS_SELECTORS) {
  		      for (const node of document.querySelectorAll(selector)) {
  		        if (node.closest('.c-tps') !== null) continue
  		        if (pattern.test((node.textContent ?? '').trim())) return node
  		      }
  		    }
  		    let best = null
  		    for (const el of document.body.querySelectorAll('span,div,button,li')) {
  		      if (el.closest('.c-tps') !== null) continue
  		      const text = (el.textContent ?? '').trim()
  		      if (text.length === 0 || text.length > 64) continue
  		      if (!pattern.test(text)) continue
  		      if (best === null || best.contains(el)) best = el
  		    }
  		    return best
  		  }

  		  function appThroughput() {
  		    if (statsCache === null || !statsCache.isConnected) statsCache = findStatsNode()
  		    if (statsCache === null) return null
  		    const button = statsCache.querySelector('button') ?? statsCache
  		    const label = button.getAttribute('aria-label') ?? button.textContent ?? ''
  		    // 单位在 0.2.x 有两种写法：tok/s 和 T/s；千分位逗号也要能吃掉。
  		    const match = label.match(/(\d[\d,.]*)\s*(tok\/s|t\/s|tok(?![a-z]))/i)
  		    return match === null ? null : Number(match[1].replace(/,/g, ''))
  		  }

  		  /**
  		   * Paint the meter for one rate.
  		   *
  		   * The parameter is named `rate`, not `tpsValue`: the element above is
  		   * `tpsValue`, and a parameter of the same name shadowed it — so the write went
  		   * onto a number primitive and was silently discarded. The bar kept working
  		   * (its element was not shadowed), which is exactly how that bug hides.
  		   *
  		   * `estimated` is carried into the text as a `~` rather than left to the
  		   * reader's assumption: the two sources are not the same measurement and must
  		   * not look like the same measurement.
  		   */
  		  let lastPublishedRate = null
  		  let lastPublishedWorking = false
  		  let lastPublishedEstimated = false

  		  /** 把实时吐字速率同步给右栏仪表（下行遥测 / UPLINK），只在数值或状态变化时派发事件。 */
  		  function publishLiveTps(rate, working, estimated) {
  		    const clean = working && rate >= 0.05 ? Math.round(rate * 10) / 10 : null
  		    const est = Boolean(estimated)
  		    const changed =
  		      clean !== lastPublishedRate ||
  		      working !== lastPublishedWorking ||
  		      est !== lastPublishedEstimated
  		    window.__dsh550cLiveTps = { rate: clean, working: Boolean(working), estimated: est, at: Date.now() }
  		    if (!changed) return
  		    lastPublishedRate = clean
  		    lastPublishedWorking = Boolean(working)
  		    lastPublishedEstimated = est
  		    try {
  		      window.dispatchEvent(new CustomEvent('dsh550c:tps', { detail: window.__dsh550cLiveTps }))
  		    } catch { /* ignore */ }
  		  }

  		  function renderTps(rate, estimated) {
  		    const fraction = Math.max(0, Math.min(1, rate / TPS_FULL_SCALE))
  		    // The rail is a RATE gauge, not a progress bar: the fill is how fast the
  		    // machine is writing right now, so it falls back on its own when output
  		    // stops. A short transition keeps it from looking like a level that jumps.
  		    tpsFill.style.width = (fraction * 100).toFixed(1) + '%'
  		    tpsValue.textContent = rate < 0.05 ? '--' : (estimated ? '~' : '') + rate.toFixed(1)
  		    tps.setAttribute('data-550c-source', estimated ? 'estimate' : 'app')
  		    tps.setAttribute('data-550c-level', rate >= TPS_FULL_SCALE * 0.7 ? 'hot' : rate >= TPS_FULL_SCALE * 0.3 ? 'busy' : 'idle')
  		    publishLiveTps(rate, lastWorking, estimated)
  		  }

  		  /**
  		   * Is the agent working right now?
  		   *
  		   * Read from the app's own markers rather than guessed, and from more than one,
  		   * because each covers a different part of a run:
  		   *
  		   *   `[data-chat-running]`     a turn is in flight — the row that prints
  		   *                             `深度求索中，用时 41秒`. Present for the WHOLE turn,
  		   *                             including the phases before any text arrives and
  		   *                             the gaps while a tool runs, which is why it is
  		   *                             the first marker here.
  		   *   `[data-streaming]`        the assistant's text is arriving right now
  		   *   `[data-state="running"]`  a reasoning block is still open
  		   *   the measured output rate  the conversation is growing, which catches
  		   *                             anything the two markers miss
  		   *
  		   * The rate is held for a moment after it stops, so the mark does not flicker
  		   * back to idle in the gaps between chunks — and it only counts when the growth
  		   * is SUSTAINED. A single jump is what expanding a disclosure does to the flow's
  		   * text, and one jump is not work; two ticks in a row is streaming.
  		   */
  		  const WORKING_MARKERS = ['[data-chat-running]', '[data-streaming]', '[data-state="running"]']
  		  let rateHoldUntil = 0
  		  let growingStreak = 0

  		  // On newer hosts the composer publishes a native Stop action for the active
  		  // turn, including the wait before the first token and tool calls. Scope it to
  		  // this composer so an unrelated running job cannot light the satellite.
  		  const stopLabels = new Set([
  		    '停止生成', 'Stop generating', '生成を停止', 'Detener generación',
  		    'Arrêter la génération', 'Generierung stoppen', 'Остановить генерацию', 'Parar geração',
  		  ])
  		  function hasWorkingMarker() {
  		    const composer = card()
  		    const region = composer?.closest('[data-conversation-scroll]') ?? composer
  		    for (const button of composer?.querySelectorAll('button[aria-label]') ?? []) {
  		      if (stopLabels.has(button.getAttribute('aria-label'))) return true
  		    }
  		    return WORKING_MARKERS.some((selector) => region?.querySelector(selector) != null)
  		  }

  		  /** Paint the mark's working state, and the header's own readout with it. */
  		  function renderWorking(working) {
  		    if (working === (header.getAttribute('data-550c-working') !== null)) return
  		    if (working) header.setAttribute('data-550c-working', '')
  		    else header.removeAttribute('data-550c-working')
  		    // The readout says what the mark is showing, so the state is legible as text
  		    // too and not only as movement.
  		    state.textContent = working ? 'RUNNING' : 'READY'
  		  }

  		  let idleProbe = 0

  		  function tickTps() {
  		    if (cancelled) return
  		    // 后台不跑：动画已经由 CSS 暂停，这里再把轮询也停掉。
  		    if (document.hidden) return
  		    syncFromApp()
  		    const now = Date.now()
  		    const marked = hasWorkingMarker()
  		    /* 【性能】空闲时不做全量文本测量。
  		       `transcriptChars()` 读的是整段对话的 textContent —— 在几百步的长会话里
  		       这是一次 O(n) 的文本拼接，原来每 250ms 跑一次、跑一整天。
  		       没有运行标记、也不在保持窗口里时，读数本来就是 READY + 归零，
  		       所以只每 4 拍（1 秒）探一次，用来兜住"应用没给标记但确实在出字"的情况。 */
  		    if (!marked && now >= rateHoldUntil) {
  		      idleProbe += 1
  		      if (idleProbe % 4 !== 0) {
  		        samples = []
  		        growingStreak = 0
  		        lastWorking = false
  		        renderTps(0, false)
  		        renderWorking(false)
  		        return
  		      }
  		    }
  		    const total = transcriptChars()
  		    // 空转了一段时间再开工：旧样本已经过期，重新起窗，免得算出个位数速率。
  		    if (samples.length > 0 && now - samples[samples.length - 1].at > RATE_WINDOW_MS * 2) samples = []
  		    samples.push({ at: now, chars: total })
  		    while (samples.length > 1 && now - samples[0].at > RATE_WINDOW_MS) samples.shift()

  		    const oldest = samples[0]
  		    const elapsed = (now - oldest.at) / 1000
  		    const grown = total - oldest.chars
  		    // A shrinking transcript means a session switch or a re-render, not negative
  		    // throughput: reset the window instead of reporting nonsense.
  		    if (grown < 0) {
  		      samples = [{ at: now, chars: total }]
  		      growingStreak = 0
  		      const working = hasWorkingMarker()
  		      lastWorking = working
  		      if (!working) {
  		        renderTps(0, false)
  		      } else {
  		        const reset = appThroughput()
  		        renderTps(reset === null ? 0 : reset, reset === null)
  		      }
  		      renderWorking(working)
  		      return
  		    }
  		    const rate = elapsed < 0.4 ? 0 : grown / elapsed
  		    const measured = rate / CHARS_PER_TOKEN
  		    // WORKING IS DRIVEN BY MEASURED GROWTH, NEVER BY THE APP'S FIGURE. That
  		    // figure is a session average: it reads ~235 tok/s while the machine is
  		    // writing nothing at all (measured: 3 seconds of a running turn with zero
  		    // characters appended anywhere in the DOM, and the app still reporting 234).
  		    // Feeding it into this counter would pin the mark in its working state for
  		    // the whole session.
  		    if (measured > 0.5) growingStreak += 1
  		    else growingStreak = 0
  		    if (growingStreak >= 2) rateHoldUntil = now + 1200

  		    // ...but the NUMBER prefers the app's, so the header and the session row
  		    // cannot disagree. The estimate is only shown when there is nothing to read.
  		    //
  		    // AND NOTHING IS SHOWN WHEN NOTHING IS RUNNING. The app's figure is a SESSION
  		    // average: it keeps reading ~243 tok/s long after a turn has finished — and
  		    // after one that failed. Left on the gauge it drew a 60%-full, "busy"-coloured
  		    // bar under a header that said READY, which reads as a machine still working.
  		    // A rate gauge has to fall to rest when the rate is not being taken.
  		    const working = marked || now < rateHoldUntil
  		    // 开工的那一刻强制重扫一次：状态行可能刚刚才出现，等下一次 1 秒轮询
  		    // 会让表头空上半秒到一秒，看起来就是"没有读数"。
  		    if (working && !lastWorking) {
  		      statsCache = null
  		      nextScanAt = 0
  		    }
  		    lastWorking = working
  		    const reported = appThroughput()
  		    if (!working) renderTps(0, false)
  		    else renderTps(reported === null ? measured : reported, reported === null)
  		    renderWorking(working)

  		  }

  		  // The meter is driven by observed growth, so it needs no cooperation from the
  		  // app and keeps working through any renderer change.
  		  const tpsTimer = window.setInterval(tickTps, RATE_TICK_MS)
  		  lastChars = transcriptChars()

  		  /* ── the rheostat ──────────────────────────────────────────────────── */

  		  let index = 0

  		  /**
  		   * When the last drive finished, so the reconcile below can keep its hands off
  		   * a value the user just set.
  		   */
  		  let driveSettledUntil = 0

  		  /**
  		   * True when the harness offers no reasoning-effort setting for this model.
  		   *
  		   * `ModelSelect` renders its effort suffix only when the model HAS one
  		   * (`effortLabel !== void 0 && <span className={triggerEffort}>`), so an absent
  		   * suffix is the app's own way of saying there is nothing to choose. Without
  		   * this the fader stayed fully interactive on such a model and went on painting
  		   * 空载 / 轻载 / 重载 / 满载 — four levels of a setting that does not exist, and
  		   * a drag that silently did nothing. Same lie as the mount bug, one layer down.
  		   *
  		   * Declared unavailable only after the model trigger has been up for
  		   * `EFFORT_ABSENT_TICKS` consecutive samples without a suffix, because during
  		   * boot the composer exists before the trigger renders and a single miss would
  		   * flash "not applicable" over a control that is about to appear.
  		   */
  		  let unavailable = false
  		  let absentStreak = 0

  		  /** How many 250ms samples of "trigger up, no suffix" before it is believed. */
  		  const EFFORT_ABSENT_TICKS = 8

  		  /**
  		   * Paint the unavailable state, or come back from it.
  		   *
  		   * The track keeps its place — the row is the app's layout and this control's
  		   * own furniture lives inside it — but it stops being a control: no lit blocks,
  		   * no handle, `aria-disabled`, and the readout says what is true rather than
  		   * naming a level.
  		   */
  		  function setUnavailable(flag) {
  		    unavailable = flag
  		    track.setAttribute('aria-disabled', flag ? 'true' : 'false')
  		    if (flag) {
  		      load.setAttribute('data-550c-unavailable', '')
  		      loadNow.textContent = '不适用'
  		      for (const cell of cellNodes) cell.setAttribute('data-lit', '0')
  		      thumb.style.left = '0%'
  		    } else {
  		      load.removeAttribute('data-550c-unavailable')
  		      paint()
  		    }
  		  }

  		  /**
  		   * The harness's own effort level, read back as one of our detents.
  		   *
  		   * The fader used to start at index 0 and never look at the app, so a page that
  		   * loaded with the harness at `Max` still showed 空载 at the bottom of the
  		   * track. The readout was not stale, it was unrelated to the machine — and a
  		   * control that reports a level the app is not at reads as a control that does
  		   * nothing, which is how it was reported.
  		   *
  		   * The label lives on `[class*="_triggerEffort"]`, the app's own effort suffix
  		   * on the model trigger. The skin hides that node (the fader replaces it), and a
  		   * hidden node still holds its text, so this reads the app's state without the
  		   * user seeing the level stated twice. The local name only — never the build
  		   * hash in front of it, for the reason spelled out in `markEffortCell`.
  		   *
  		   * @returns {number|null} index into `LOAD_STOPS`, or null when unreadable.
  		   */
  		  function appEffortIndex() {
  		    const label = (document.querySelector('[class*="_triggerEffort"]')?.textContent ?? '').trim()
  		    if (label === '') return null
  		    for (let position = 0; position < LOAD_STOPS.length; position += 1) {
  		      const names = EFFORT_NAMES[LOAD_STOPS[position].id] ?? []
  		      // Exact first, so `Off` cannot be satisfied by a longer label containing it.
  		      if (names.some((name) => label === name)) return position
  		    }
  		    for (let position = 0; position < LOAD_STOPS.length; position += 1) {
  		      const names = EFFORT_NAMES[LOAD_STOPS[position].id] ?? []
  		      if (names.some((name) => label.includes(name))) return position
  		    }
  		    return null
  		  }

  		  /**
  		   * Adopt the app's level when it is the app that moved, not us.
  		   *
  		   * Guarded twice on purpose: never during a drive, and never in the couple of
  		   * seconds after one. A drive takes a few frames to land, and reconciling in
  		   * that window would snap the fader back to the level it was leaving — the user
  		   * would drag, watch it jump home, and conclude the control is broken.
  		   */
  		  function syncFromApp() {
  		    if (driving || pointerActive) return

  		    // Availability first: a model without an effort setting has no suffix, and
  		    // the fader has to stop offering one. The model trigger is found by its own
  		    // role — `button[aria-haspopup="menu"]` inside the composer — because the
  		    // suffix that normally leads us to it is exactly what is missing here.
  		    const suffixPresent = document.querySelector('[class*="_triggerEffort"]') !== null
  		    if (!suffixPresent) {
  		      const host = card()
  		      const trigger = host === null ? null : host.querySelector('button[aria-haspopup="menu"]')
  		      if (trigger !== null) {
  		        absentStreak += 1
  		        if (absentStreak >= EFFORT_ABSENT_TICKS && !unavailable) setUnavailable(true)
  		      }
  		      return
  		    }
  		    absentStreak = 0
  		    if (unavailable) setUnavailable(false)

  		    if (Date.now() < driveSettledUntil) return
  		    const position = appEffortIndex()
  		    if (position === null || position === index) return
  		    index = position
  		    paint()
  		  }

  		  /** 当前视觉滑块位置与阻尼弹簧物理状态（只在滑动/归位时跑 rAF，静止零开销）。 */
  		  let visualFraction = LOAD_STOPS[0].load
  		  let targetFraction = LOAD_STOPS[0].load
  		  let visualVelocity = 0
  		  let sliderRaf = 0
  		  let sliderLastAt = 0
  		  let kickTimer = null

  		  function stopLabel(stop) {
  		    return stop.label
  		  }

  		  /** 将连续位置渲染到斜切格、游标与热度色阶（拖拽过程逐格跟手，零跳变）。 */
  		  function renderVisualFraction(fraction, activeIndex) {
  		    const clamped = Math.max(0, Math.min(1, fraction))
  		    const lit = Math.round(clamped * LOAD_CELLS)
  		    for (let position = 0; position < LOAD_CELLS; position += 1) {
  		      cellNodes[position].dataset.lit = position < lit ? '1' : '0'
  		    }
  		    thumb.style.left = (clamped * 100).toFixed(2) + '%'
  		    for (let position = 0; position < notchNodes.length; position += 1) {
  		      notchNodes[position].dataset.active = position === activeIndex ? '1' : '0'
  		      notchNodes[position].dataset.passed = position < activeIndex ? '1' : '0'
  		    }
  		    const level = activeIndex >= 3 ? 'max' : activeIndex === 2 ? 'high' : activeIndex === 1 ? 'mid' : 'low'
  		    for (const node of [load, track]) node.setAttribute('data-550c-level', level)
  		  }

  		  /** 档位切换瞬间的机械微振回弹（仅视觉脉冲，不触发布局回流）。 */
  		  function kickDetent() {
  		    load.setAttribute('data-detent-kick', '1')
  		    if (kickTimer !== null) window.clearTimeout(kickTimer)
  		    kickTimer = window.setTimeout(() => {
  		      kickTimer = null
  		      load.removeAttribute('data-detent-kick')
  		    }, 150)
  		  }

  		  /** 弹簧阻尼跟随循环：拖拽时紧跟手指并带机械阻尼，松手后平滑落入卡槽。 */
  		  function ensureSliderMotion() {
  		    if (sliderRaf !== 0 || cancelled) return
  		    sliderLastAt = performance.now()
  		    const step = (now) => {
  		      sliderRaf = 0
  		      if (cancelled || unavailable) return
  		      const dt = Math.min(0.032, Math.max(0.004, (now - sliderLastAt) / 1000))
  		      sliderLastAt = now
  		      const stiffness = pointerActive ? 360 : 280
  		      const damping = pointerActive ? 34 : 26
  		      const force = (targetFraction - visualFraction) * stiffness - visualVelocity * damping
  		      visualVelocity += force * dt
  		      visualFraction += visualVelocity * dt
  		      if (Math.abs(targetFraction - visualFraction) < 0.0012 && Math.abs(visualVelocity) < 0.004) {
  		        visualFraction = targetFraction
  		        visualVelocity = 0
  		        renderVisualFraction(visualFraction, index)
  		        return
  		      }
  		      renderVisualFraction(visualFraction, index)
  		      sliderRaf = window.requestAnimationFrame(step)
  		    }
  		    sliderRaf = window.requestAnimationFrame(step)
  		  }

  		  /** Paint the fader and its readout for one detent. */
  		  function paint(animate) {
  		    const stop = LOAD_STOPS[index]
  		    const label = stopLabel(stop)
  		    loadNow.textContent = label
  		    track.setAttribute('aria-valuenow', String(index))
  		    track.setAttribute('aria-valuetext', label)
  		    load.setAttribute('data-550c-load', String(Math.round(stop.load * 100)))
  		    targetFraction = stop.load
  		    if (animate === true && !document.hidden) {
  		      ensureSliderMotion()
  		    } else {
  		      visualFraction = stop.load
  		      visualVelocity = 0
  		      renderVisualFraction(visualFraction, index)
  		    }
  		  }

  		  /**
  		   * True while the console is driving the app's own menus.
  		   *
  		   * Applying a level means opening the app's model menu, stepping into its effort
  		   * submenu and clicking an option. The app closes those menus on an outside
  		   * click, so a drive must not be interrupted by one — and while it runs, the
  		   * console must not treat the clicks it makes as user input either.
  		   */
  		  let driving = false

  		  /**
  		   * The level the console is trying to set, and whether a drive is in flight.
  		   *
  		   * Drives are SERIALISED, and this is not a refinement — it is a correctness
  		   * fix. Each drive opens the app's menus, clicks through them and closes them
  		   * again, so two running at once fight over the same popovers. Dragging the
  		   * fader or holding an arrow key fires a change per step, which started a drive
  		   * per step: three quick steps to `满载` left the harness on `Low`, and four
  		   * back to `空载` left it on `High` — the app was being set to a level nobody
  		   * asked for, by whichever drive happened to click last.
  		   *
  		   * With one loop and a single pending target, rapid changes coalesce: the
  		   * intermediate levels are skipped and the harness ends on the one you stopped
  		   * at, which is the only outcome that matters.
  		   */
  		  let pendingLevel = null
  		  let applying = false

  		  async function applyLevel(stop) {
  		    pendingLevel = stop
  		    if (applying) return
  		    applying = true
  		    try {
  		      while (pendingLevel !== null && !cancelled) {
  		        const target = pendingLevel
  		        pendingLevel = null
  		        await driveApp(target)
  		      }
  		    } finally {
  		      applying = false
  		    }
  		  }

  		  /**
  		   * Poll for a node until it appears, or give up.
  		   *
  		   * The harness's menus render a frame or two after the click that opens them,
  		   * so every step of the drive has to wait rather than query immediately.
  		   */
  		  async function waitFor(find) {
  		    for (let attempt = 0; attempt < 24; attempt += 1) {
  		      const found = find()
  		      if (found !== null) return found
  		      await sleep(20)
  		    }
  		    return null
  		  }

  		  /**
  		   * Drive the harness's own reasoning-effort control to one level.
  		   *
  		   * There is no service for this — model and effort selection are exposed only
  		   * through the app's own menus — so the console drives them the way a user
  		   * would. It is a TWO-STEP path, which is what an earlier version got wrong:
  		   * the model menu holds a `推理等级` cell that opens a SUBMENU, and the real
  		   * level options (`Off`/`Low`/`High`/`Max`) live in that submenu. Matching
  		   * option text against the model menu found nothing, so every detent painted
  		   * correctly while the harness's effort never changed at all.
  		   *
  		   * Two things make it reliable, and both were earned:
  		   *
  		   *   - it RESETS first, closing whatever a previous drive left open. Without
  		   *     that, a drive that started while the menus were mid-transition clicked
  		   *     into a stale tree and the level silently did not take.
  		   *   - it VERIFIES against the harness's own effort label and retries once.
  		   *     The check reads the app's state, not ours, so it cannot pass by the
  		   *     console simply agreeing with itself.
  		   *
  		   * And one thing makes it INVISIBLE. The menus have to be opened for the option
  		   * buttons to exist, but they must not be seen: every move of the fader used to
  		   * flash the effort picker open and shut under the user's hand. A marker on
  		   * `<html>` hides the menu for the duration of the drive while leaving it fully
  		   * built and clickable, and is removed in the `finally` so a thrown error can
  		   * never leave the app's own menu permanently invisible.
  		   *
  		   * Best-effort by design: if the shape has changed, the console still reads
  		   * correctly, it simply cannot set the value.
  		   *
  		   * @returns a promise of whether the harness ended on the requested level.
  		   */
  		  async function driveApp(stop) {
  		    // The trigger is found STRUCTURALLY, from the effort suffix outwards: the
  		    // suffix is the trigger button's own child, so its parent IS the control that
  		    // opens the model menu. Naming the trigger by its class would need the build
  		    // hash (see `markEffortCell`), and `closest('[class*="_trigger"]')` cannot be
  		    // used here at all — the suffix itself carries `_triggerEffort`, so it matches
  		    // its own selector and `closest` would return the span.
  		    const suffix = document.querySelector('[class*="_triggerEffort"]')
  		    const trigger = suffix === null ? null : suffix.closest('button')
  		    if (trigger === null) return false
  		    const wanted = EFFORT_NAMES[stop.id] ?? []

  		    /** What the harness itself says the level is, hidden or not. */
  		    const appLabel = () => (document.querySelector('[class*="_triggerEffort"]')?.textContent ?? '').trim()

  		    driving = true
  		    document.documentElement.setAttribute('data-550c-driving', '')
  		    try {
  		      for (let attempt = 0; attempt < 2; attempt += 1) {
  		        // Start from a known state.
  		        document.body.click()
  		        await sleep(60)

  		        // Step 1: open the model menu and find the effort cell by its label.
  		        trigger.click()
  		        const cell = await waitFor(() => {
  		          for (const candidate of document.querySelectorAll('[class*="_cell"]')) {
  		            const label = (candidate.querySelector('[class*="_cellLabel"]')?.textContent ?? '').trim()
  		            if (/推理|等级|Effort|Reasoning/i.test(label)) return candidate
  		          }
  		          return null
  		        })
  		        if (cell === null) {
  		          document.body.click()
  		          return false
  		        }

  		        // Step 2: open its submenu and click the matching level. Exact match
  		        // first, so `Off` cannot be satisfied by a longer label containing it.
  		        cell.click()
  		        const option = await waitFor(() => {
  		          const options = Array.from(document.querySelectorAll('[class*="_option"], [role="menuitemradio"]'))
  		          const texts = options.map((candidate) => (candidate.textContent ?? '').trim())
  		          for (const name of wanted) {
  		            const exact = texts.indexOf(name)
  		            if (exact !== -1) return options[exact]
  		          }
  		          for (const name of wanted) {
  		            const partial = texts.findIndex((text) => text.includes(name))
  		            if (partial !== -1) return options[partial]
  		          }
  		          return null
  		        })
  		        if (option !== null) option.click()
  		        await sleep(90)
  		        // Close the menus: leaving them open would cover the composer.
  		        document.body.click()

  		        if (wanted.some((name) => appLabel() === name || appLabel().includes(name))) return true
  		      }
  		      return false
  		    } finally {
  		      // The marker must come off whatever happens, or the app's own menu would
  		      // stay invisible for the rest of the session.
  		      document.documentElement.removeAttribute('data-550c-driving')
  		      driving = false
  		      // The app's label takes a few frames to catch up with the click that set
  		      // it. Reconciling inside that window would read the OLD level and drag the
  		      // fader back to it, so the reconcile waits this out.
  		      driveSettledUntil = Date.now() + 2500
  		    }
  		  }

  		  function select(next, apply, animate) {
  		    if (unavailable) return
  		    const clamped = Math.max(0, Math.min(LOAD_STOPS.length - 1, next))
  		    const changed = clamped !== index
  		    index = clamped
  		    if (changed) kickDetent()
  		    paint(animate !== false)
  		    if (apply === true) void applyLevel(LOAD_STOPS[index])
  		  }

  		  // 磁吸卡槽阻尼算法：靠近任一档位（±9.5%）时施加三次平滑磁吸阻力（0.28× 降速贴合），
  		  // 推过阻力阈值后丝滑滑出到下一卡槽；松手时弹簧阻尼精准落定。
  		  let pointerActive = false
  		  let wheelLockUntil = 0

  		  const rawFractionAt = (clientX) => {
  		    const rect = track.getBoundingClientRect()
  		    if (rect.width === 0) return LOAD_STOPS[index].load
  		    return Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
  		  }

  		  const nearestDetentIndex = (fraction) => {
  		    let best = 0
  		    let bestDistance = Infinity
  		    for (let position = 0; position < LOAD_STOPS.length; position += 1) {
  		      const distance = Math.abs(LOAD_STOPS[position].load - fraction)
  		      if (distance < bestDistance) {
  		        bestDistance = distance
  		        best = position
  		      }
  		    }
  		    return best
  		  }

  		  const applyDetentDamping = (raw) => {
  		    const nearest = nearestDetentIndex(raw)
  		    const center = LOAD_STOPS[nearest].load
  		    const dist = raw - center
  		    const radius = 0.095
  		    if (Math.abs(dist) >= radius) return { damped: raw, detent: nearest }
  		    const u = dist / radius
  		    return { damped: center + dist * (0.28 + 0.72 * u * u), detent: nearest }
  		  }

  		  const trackDrag = (clientX) => {
  		    const raw = rawFractionAt(clientX)
  		    const { damped, detent } = applyDetentDamping(raw)
  		    const changed = detent !== index
  		    index = detent
  		    if (changed) {
  		      const stop = LOAD_STOPS[index]
  		      const label = stopLabel(stop)
  		      loadNow.textContent = label
  		      track.setAttribute('aria-valuenow', String(index))
  		      track.setAttribute('aria-valuetext', label)
  		      load.setAttribute('data-550c-load', String(Math.round(stop.load * 100)))
  		      kickDetent()
  		    }
  		    targetFraction = Math.max(0.02, Math.min(0.99, damped))
  		    ensureSliderMotion()
  		  }

  		  track.addEventListener('pointerdown', (event) => {
  		    if (unavailable) return
  		    event.preventDefault()
  		    track.focus({ preventScroll: true })
  		    track.setPointerCapture(event.pointerId)
  		    pointerActive = true
  		    track.dataset.dragging = '1'
  		    trackDrag(event.clientX)
  		  })
  		  track.addEventListener('pointermove', (event) => {
  		    if (!track.hasPointerCapture(event.pointerId)) return
  		    trackDrag(event.clientX)
  		  })
  		  track.addEventListener('pointerup', (event) => {
  		    if (!track.hasPointerCapture(event.pointerId)) return
  		    track.releasePointerCapture(event.pointerId)
  		    pointerActive = false
  		    delete track.dataset.dragging
  		    const finalIndex = nearestDetentIndex(rawFractionAt(event.clientX))
  		    select(finalIndex, true, true)
  		  })

  		  track.addEventListener('lostpointercapture', () => {
  		    if (!pointerActive) return
  		    pointerActive = false
  		    delete track.dataset.dragging
  		    const position = appEffortIndex()
  		    select(position !== null ? position : index, false, true)
  		  })

  		  // 鼠标滚轮精细步进档位（带 160ms 防抖避免触控板连跳）
  		  track.addEventListener('wheel', (event) => {
  		    if (unavailable) return
  		    event.preventDefault()
  		    const now = performance.now()
  		    if (now < wheelLockUntil) return
  		    wheelLockUntil = now + 160
  		    const delta = event.deltaY < 0 || event.deltaX > 0 ? 1 : -1
  		    select(index + delta, true, true)
  		  }, { passive: false })

  		  // Keyboard, so the control is not mouse-only.
  		  track.addEventListener('keydown', (event) => {
  		    if (unavailable) return
  		    if (event.key === 'ArrowLeft' || event.key === 'ArrowDown') {
  		      event.preventDefault()
  		      select(index - 1, true, true)
  		    }
  		    if (event.key === 'ArrowRight' || event.key === 'ArrowUp') {
  		      event.preventDefault()
  		      select(index + 1, true, true)
  		    }
  		    if (event.key === 'Home' || event.key === 'End') {
  		      event.preventDefault()
  		      select(event.key === 'Home' ? 0 : LOAD_STOPS.length - 1, true, true)
  		    }
  		  })

  		  paint(false)

  		  /* ── the boot ──────────────────────────────────────────────────────── */

  		  async function boot() {
  		    // Wait for the shell to render a composer; the sequence is short and
  		    // starting it into a detached node would waste the whole thing.
  		    for (let attempt = 0; attempt < 80; attempt += 1) {
  		      if (cancelled) return
  		      if (attach()) break
  		      await sleep(120)
  		    }
  		    if (cancelled) return

  		    // The mark writes itself out cell by cell, then keeps moving. The write is
  		    // the boot beat; the shimmer that follows is what stops a finished logotype
  		    // from looking like a sticker.
  		    buildMark()
  		    const lit = markCells.filter((cell) => cell.dataset.on === '1')
  		    for (const cell of lit) {
  		      if (cancelled) return
  		      cell.setAttribute('data-lit', '1')
  		      await sleep(LOGO_STEP_MS)
  		    }
  		    state.textContent = 'READY'
  		  }

  		  boot().catch(() => {
  		    /* a disposed console has nothing left to report */
  		  })

  		  const stop = () => {
  		    if (window[CONSOLE_SLOT] === stop) window[CONSOLE_SLOT] = null
  		    window.__dsh550cLiveTps = null
  		    try { window.dispatchEvent(new CustomEvent('dsh550c:tps', { detail: null })) } catch { /* ignore */ }
  		    cancelled = true
  		    if (sliderRaf !== 0) window.cancelAnimationFrame(sliderRaf)
  		    if (kickTimer !== null) window.clearTimeout(kickTimer)
  		    window.clearInterval(tpsTimer)
  		    observer.disconnect()
  		    // A drive may still be in flight when the skin is switched off, so the
  		    // invisibility marker is cleared here too — otherwise the app's own menu
  		    // would stay hidden after the console is gone.
  		    document.documentElement.removeAttribute('data-550c-driving')
  		    // The meter lives inside the header, so removing the header takes it too.
  		    header.remove()
  		    load.remove()
  		    // The marker is on the app's own node, so it has to be taken back off —
  		    // leaving it would keep the effort group hidden after the skin is gone.
  		    for (const group of document.querySelectorAll('[data-550c-effort]')) {
  		      group.removeAttribute('data-550c-effort')
  		    }
  		    void lastChars
  		  }

  		  window[CONSOLE_SLOT] = stop
  		  return stop
  		}
  		//#endregion

  		//#region part 7
  		/**
  		 * 550C 设置页 —— 跨仓库稳定契约区（boot ↔ skin 逐字相同）。
  		 *
  		 * 这个文件在两个包里各存一份，【内容必须逐字一致】：
  		 * scripts/check-skin-contract.mjs（两边都有）会比对 sha 与关键结构。
  		 *
  		 * 契约内容：
  		 *   PANEL_TABS / PANEL_SLOTS  页面 tabs 与三个子 slot（第三方可按 slot 挂载）
  		 *   PANEL_SHELL_CSS           页壳样式（视觉与可访问性不许漂移）
  		 *   Panel550c                 页壳组件（tablist / tab / tabpanel）
  		 *   dsh550cClaimPage 等       平等幂等的页面协调协议（window 公共协调对象）
  		 *
  		 * 协调协议（谁先加载谁创建页面）：
  		 *   window.__dsh550cSettingsPage = { owner, claimants }
  		 *   · claim：把自己登记成 claimant；若当前没有 owner，立刻选举自己并注册页面
  		 *   · 页面注册走 ctx.slots.inject('settings.section', …)，插槽未声明时自然等待
  		 *   · 同一 id 重复 claim（重复 apply / 热重载）只更新自己那一条，不重复注册
  		 *   · release（owner disposer / 插件 teardown）：摘掉自己；若自己是 owner，
  		 *     释放页面并立刻重新选举下一个存活 claimant —— 页面不会永久空白
  		 *   · 两个插件同时 claim：JS 单线程，先到先得，后者待命
  		 *
  		 * 注意：本文件会被 build.mjs 拼进一个模板字符串里，
  		 * 所以【绝对不能出现反引号或美元加大括号】。
  		 */

  		/** window 上唯一的页面协调对象。 */
  		const DSH550C_PAGE_KEY = '__dsh550cSettingsPage'

  		/** 页面 id：两边注册的是同一页。 */
  		const PANEL_ID = '550c'

  		/** 顶部筛选条：id 同时决定渲染哪个子插槽。 */
  		const PANEL_TABS = [
  		  { id: 'look', label: '外观', slot: 'settings.550c.item' },
  		  { id: 'boot550c', label: '550C 片头', slot: 'settings.550c.anim.550c' },
  		  { id: 'ueg', label: 'UEG 授权', slot: 'settings.550c.anim.ueg' },
  		]

  		/** 子插槽声明表：谁注册「550C」这一页，谁就把它原样放进 children。 */
  		const PANEL_SLOTS = {
  		  'settings.550c.item': { kind: 'list', scope: 'root' },
  		  'settings.550c.anim.550c': { kind: 'list', scope: 'root' },
  		  'settings.550c.anim.ueg': { kind: 'list', scope: 'root' },
  		}

  		/** 页壳样式：与两侧 ROW_CSS 拼接后一起注入，视觉由这一份决定。 */
  		const PANEL_SHELL_CSS = [
  		  '.dsh550c-panel-frame{display:flex;flex-direction:column;gap:14px;padding-bottom:12px;width:100%;min-width:0;max-width:100%;box-sizing:border-box}',
  		  '.dsh550c-summary{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;padding:14px 18px;border-radius:14px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.18));background:var(--dsw-alias-bg-layer-1,rgba(127,127,127,.05))}',
  		  '.dsh550c-summary-brand{display:flex;flex-direction:column;gap:2px}',
  		  '.dsh550c-summary-title{font-size:15px;font-weight:600;letter-spacing:.04em;color:var(--dsw-alias-label-primary,#191919)}',
  		  '.dsh550c-summary-sub{font-size:12px;color:var(--dsw-alias-label-secondary,#666)}',
  		  '.dsh550c-summary-pills{display:flex;flex-wrap:wrap;gap:8px;align-items:center}',
  		  '.dsh550c-badge{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;font-size:12px;color:var(--dsw-alias-label-primary,#191919);background:var(--dsw-alias-bg-layer-2,rgba(127,127,127,.1));border:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.18))}',
  		  '.dsh550c-badge i{font-style:normal;font-size:11px;color:var(--dsw-alias-label-tertiary,#888)}',
  		  '.dsh550c-tabbar{position:sticky;top:8px;z-index:3;align-self:flex-start;display:flex;flex-wrap:wrap;gap:4px;padding:4px;border-radius:999px;background:var(--dsw-alias-bg-layer-1,rgba(127,127,127,.1));border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.22));box-shadow:0 4px 18px rgba(0,0,0,.14);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}',
  		  '.dsh550c-tabbar button{appearance:none;border:0;cursor:pointer;padding:6px 15px;border-radius:999px;font:inherit;font-size:13px;letter-spacing:.02em;background:transparent;color:var(--dsw-alias-label-secondary,#666);transition:background .15s ease,color .15s ease}',
  		  '.dsh550c-tabbar button:hover{color:var(--dsw-alias-label-primary,#191919);background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.1))}',
  		  '.dsh550c-tabbar button.on{background:var(--dsw-alias-bg-layer-2,rgba(127,127,127,.22));color:var(--dsw-alias-label-primary,#191919);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.12)}',
  		  '.dsh550c-panel-card{width:100%;min-width:0;max-width:100%;box-sizing:border-box;overflow:hidden;border-radius:16px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.18));background:var(--dsw-alias-bg-layer-1,rgba(127,127,127,.04));padding:18px 22px 20px}',
  		  '@media (max-width: 620px){.dsh550c-panel-card{padding:14px 16px}}',
  		].join('\n')

  		/**
  		 * 页壳：顶部状态摘要 + 吸顶胶囊筛选条 + 内容卡片。
  		 *
  		 * 摘要与默认页签由 owner 通过 props 提供（boot 报「皮肤 / 启动」，
  		 * skin 报「皮肤 / 版本」），所以这个函数在两个包里逐字相同。
  		 *
  		 * props.summary   () => [{ label, value }]
  		 * props.defaultTab () => tab id
  		 * props.subscribe (refresh) => disposer | undefined
  		 * props.renderSlot slot 渲染器（由宿主插槽系统提供）
  		 */
  		function Panel550c(props) {
  		  if (typeof ensureRowStyle === 'function') ensureRowStyle()
  		  const readSummary = () => (typeof props.summary === 'function' ? props.summary() : [])
  		  const [tab, setTab] = React.useState(() =>
  		    typeof props.defaultTab === 'function' ? props.defaultTab() : PANEL_TABS[0].id,
  		  )
  		  const [pills, setPills] = React.useState(readSummary)

  		  React.useEffect(() => {
  		    if (typeof props.subscribe !== 'function') return undefined
  		    const refresh = () => setPills(readSummary())
  		    const stop = props.subscribe(refresh)
  		    return () => {
  		      if (typeof stop === 'function') stop()
  		    }
  		  }, [])

  		  const active = PANEL_TABS.find((item) => item.id === tab) ?? PANEL_TABS[0]
  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-panel-frame' },
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-summary' },
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-summary-brand' },
  		        React.createElement('span', { className: 'dsh550c-summary-title' }, '550C 套件'),
  		        React.createElement('span', { className: 'dsh550c-summary-sub' }, '外观皮肤 · 启动演出 · 登录授权'),
  		      ),
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-summary-pills' },
  		        pills.map((pill) =>
  		          React.createElement(
  		            'span',
  		            { key: pill.label, className: 'dsh550c-badge' },
  		            React.createElement('i', null, pill.label),
  		            pill.value,
  		          ),
  		        ),
  		      ),
  		    ),
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-tabbar', role: 'tablist', 'aria-label': '550C 设置分组' },
  		      PANEL_TABS.map((item) =>
  		        React.createElement(
  		          'button',
  		          {
  		            key: item.id,
  		            type: 'button',
  		            role: 'tab',
  		            'aria-selected': tab === item.id,
  		            className: tab === item.id ? 'on' : '',
  		            onClick: () => setTab(item.id),
  		          },
  		          item.label,
  		        ),
  		      ),
  		    ),
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-panel-card', role: 'tabpanel' },
  		      props.renderSlot(active.slot, {}),
  		    ),
  		  )
  		}

  		/** 取协调对象；第一次调用时在 window 上建一个。 */
  		function dsh550cPageCoordinator() {
  		  const existing = window[DSH550C_PAGE_KEY]
  		  if (existing !== undefined && existing !== null) return existing
  		  const created = { owner: null, claimants: [] }
  		  window[DSH550C_PAGE_KEY] = created
  		  return created
  		}

  		/**
  		 * 注册一行/一个页面贡献，但【同一个 id 重复注册不许抛错】。
  		 *
  		 * 重复 apply / 热重载时旧实例可能还占着这个 id；抛错会让整批注册中断，
  		 * 表现就是「设置里 550C 那个按键不见了」。所以这里吞掉重复注册，
  		 * 返回一个空 disposer —— 幂等优先于报错。
  		 */
  		function dsh550cSafeRegister(ctx, spec, Component) {
  		  try {
  		    const dispose = ctx.slots.register(spec, Component)
  		    return typeof dispose === 'function' ? dispose : () => {}
  		  } catch (error) {
  		    console.warn('[dsh-550c] 重复注册已忽略：' + String(spec.name) + ' / ' + String(spec.id), error)
  		    return () => {}
  		  }
  		}

  		/** 把一个 claimant 真正挂成页面：settings.section 未声明时 inject 会等。 */
  		function dsh550cMountClaim(claim) {
  		  const ctx = claim.ctx
  		  return ctx.slots.inject('settings.section', () =>
  		    dsh550cSafeRegister(
  		      ctx,
  		      {
  		        name: 'settings.section',
  		        id: PANEL_ID,
  		        order: claim.order,
  		        label: claim.label,
  		        children: Object.assign({}, PANEL_SLOTS),
  		      },
  		      claim.Component,
  		    ),
  		  )
  		}

  		/** 选举：当前无 owner 时，从存活的 claimant 里挑第一个挂上页面。 */
  		function dsh550cPageElect() {
  		  const coord = dsh550cPageCoordinator()
  		  if (coord.owner !== null) return
  		  for (let index = 0; index < coord.claimants.length; index += 1) {
  		    const candidate = coord.claimants[index]
  		    if (candidate === undefined || candidate.ctx === null) continue
  		    let dispose = null
  		    try {
  		      dispose = dsh550cMountClaim(candidate)
  		    } catch (error) {
  		      console.error('[dsh-550c] 页面注册失败：' + String(candidate.id), error)
  		      continue
  		    }
  		    candidate.registered = dispose
  		    coord.owner = candidate
  		    return
  		  }
  		}

  		/**
  		 * 登记自己为「550C」设置页的 claimant，并立刻参与选举。
  		 *
  		 * @returns release()：owner disposer / 插件 teardown 时调用；幂等。
  		 */
  		function dsh550cClaimPage(ctx, claim) {
  		  const coord = dsh550cPageCoordinator()
  		  const id = String(claim.id)
  		  let entry = coord.claimants.filter((candidate) => candidate.id === id)[0]
  		  if (entry === undefined) {
  		    entry = { id: id, ctx: ctx, registered: null, dispose: null }
  		    coord.claimants.push(entry)
  		    entry.dispose = () => {
  		      const at = coord.claimants.indexOf(entry)
  		      if (at >= 0) coord.claimants.splice(at, 1)
  		      if (coord.owner === entry) {
  		        coord.owner = null
  		        const dispose = entry.registered
  		        entry.registered = null
  		        if (typeof dispose === 'function') {
  		          try {
  		            dispose()
  		          } catch (error) {
  		            console.error('[dsh-550c] 页面释放失败：' + id, error)
  		          }
  		        }
  		      }
  		      entry.ctx = null
  		      // owner 走了：还活着的插件立刻重建页面，别让入口永久空白。
  		      dsh550cPageElect()
  		    }
  		  }
  		  entry.ctx = ctx
  		  entry.order = claim.order
  		  entry.label = claim.label
  		  entry.Component = claim.Component
  		  // 重复 apply：已经是 owner 就原地刷新，不重复注册。
  		  if (coord.owner !== entry) dsh550cPageElect()
  		  return entry.dispose
  		}
  		//#endregion

  		//#region part 8
  		/**
  		 * dsh-550c-skin — browser half.
  		 *
  		 * The skin is a *theme*, not an overlay. DSH's theme service is the supported
  		 * way to repaint the whole client, and its presenter
  		 * (`dsh-client-ui-layout`'s ThemePresenter) writes every token a registered
  		 * theme declares as an inline custom property on `<body>` — so a full ladder
  		 * remap outranks the built-in dark palette with no `!important` and no fighting
  		 * the app for specificity.
  		 *
  		 * That gives a clean on/off switch for free: this plugin registers four themes
  		 * (one per phosphor scheme in src/palettes.js) and the structural layer in
  		 * src/skin.css is scoped to `html[data-550c]`, an attribute set only while one
  		 * of them is the ACTIVE theme. Choosing 深色 / 浅色 / 跟随系统 in Appearance
  		 * therefore turns the whole skin off without unloading anything, and there is
  		 * exactly one source of truth for "is the skin on".
  		 *
  		 * Three moving parts:
  		 *
  		 *   themes    registered into ctx.theme; their ids are the Appearance entries.
  		 *   skin      the stylesheet plus the design tokens it consumes, applied and
  		 *             retracted with the active theme.
  		 *   hud       the two telemetry rails and the CRT layer (src/hud.js), which are
  		 *             real DOM and so need an explicit lifetime.
  		 *
  		 * Everything the user can tune lives in localStorage rather than the settings
  		 * scope: it is presentation state owned wholly by this plugin, it must be
  		 * readable synchronously before the first paint (a theme change during boot
  		 * must not flash), and the boot splash stores its own preferences the same way.
  		 */

  		const React = require('react')

  		/** Where the user's skin preferences live; a JSON blob, not four keys. */
  		const PREFS_KEY = 'dsh-550c-skin:prefs'
  		/** The host's durable mirror of the same object (lib/index.js STATE_ROUTE). */
  		const STATE_ROUTE = '/dsh-550c-fullUI/state'

  		/** 宿主注入的已装版本（lib/index.js VERSION_GLOBAL）。 */
  		/**
  		 * 皮肤版本号：由本插件的【宿主半边】经 index-inject 注入页面。
  		 *
  		 * 这是 boot ↔ skin 之间唯一的"皮肤在场"信号 —— dsh-550c-boot 的 src/state.js
  		 * 把它当作唯一事实来源（dsh550cSkinInstalled()）。改这个名字要两边一起改，
  		 * boot 的契约检查会盯着。
  		 */
  		const VERSION_GLOBAL = '__dsh550cSkinVersion'
  		/** 宿主的更新路由（lib/index.js UPDATE_ROUTE / APPLY_ROUTE）。 */
  		const UPDATE_ROUTE = '/dsh-550c-fullUI/update'
  		const APPLY_ROUTE = '/dsh-550c-fullUI/update/apply'
  		const PACKAGE_URL = 'https://www.npmjs.com/package/dsh-550c-skin'
  		const INSTALL_SPEC = 'dsh-550c-skin@latest'
  		/** How long after the last change the durable write is coalesced. */
  		const PERSIST_DEBOUNCE_MS = 400

  		/** The built-in preferences DSH itself accepts, and the theme service persists. */
  		const BUILTIN_PREFERENCES = ['light', 'dark', 'system']
  		/** What 关闭 hands the UI back to when nothing better is known. */
  		const DEFAULT_BUILTIN = 'dark'

  		/** `<html>` attributes the stylesheet keys on. */
  		/** 切到后台时挂上：CSS 里靠它暂停整棵树的动画。 */
  		const IDLE_ATTR = 'data-550c-idle'

  		const ATTR = {
  		  skin: 'data-550c',
  		  // 亮/暗的分水岭：亮色主题要关掉辉光、压暗扫描线，并放开 dark 标记。
  		  tone: 'data-550c-tone',
  		  eye: 'data-550c-eye',
  		  atmosphere: 'data-550c-scan',
  		  vignette: 'data-550c-vig',
  		  mono: 'data-550c-mono',
  		  // 正文与机器读数解耦：正文可读 sans/mono，code/terminal/HUD 永远等宽。
  		  bodyFont: 'data-550c-body-font',
  		  // 外部宿主让位状态；由 MutationObserver 持续同步，不能只读一次。
  		  external: 'data-550c-external',
  		  mark: 'data-550c-mark',
  		  panel: 'data-550c-panel',
  		}

  		/** Setting ids for the host stylesheets, so a re-mount never doubles one. */
  		const STYLE_ID = 'dsh-550c-skin-style'
  		const LADDER_STYLE_ID = 'dsh-550c-skin-ladder'
  		const ROW_STYLE_ID = 'dsh-550c-skin-row-style'

  		const ATMOSPHERE_VALUES = ['full', 'scan', 'vignette', 'off']
  		const TOGGLE_VALUES = ['on', 'off']
  		/**
  		 * How much of the console's own furniture is drawn.
  		 *
  		 * FOUR INDEPENDENT PIECES, each switchable, because the pieces do not cost the
  		 * same in attention. The composer's readout is where the machine talks; the
  		 * sidebar dressing is always on screen behind everything and is the easiest one
  		 * to want gone; the grid is a background texture and the most polarising. Tying
  		 * them together would force a choice between all and none.
  		 *
  		 * (The settings ROWS are expected to be re-grouped — the current three rows say
  		 * `550C 皮肤 / CRT 气氛 / 控制台外观`, which no longer describes four axes. This
  		 * shape is deliberately wider than the UI so that regrouping is a UI change and
  		 * not another migration of the stored document.)
  		 */
  		const PANEL_VALUES = ['full', 'sidebar', 'grid', 'off']
  		const ACTIVE_SCHEME_IDS = SCHEMES.map(({ id }) => id)
  		const DEFAULT_PREFS = {
  		  scheme: 'off',
  		  atmosphere: 'full',
  		  panel: 'full',
  		  mono: 'on',
  		  // 新偏好。旧文档没有此字段时按旧 `mono` 迁移；新安装默认正文 sans。
  		  bodyFont: 'sans',
  		  mark: 'on',
  		  // 【亮度】0 = 原样。四套配色的底色都在 #010101–#04060a，白天确实看不清层次。
  		  lightness: '0',
  		  eye: 'off',
  		  dash: 'on',
  		  // 【右栏仪表 · 分件开关】地球 / 链路 / 系统负载，各自可关。
  		  dashGlobe: 'on',
  		  dashLink: 'on',
  		  dashSystem: 'on',
  		  builtin: DEFAULT_BUILTIN,
  		}

  		/** Whether a theme id is one of DSH's own preferences rather than one of ours. */
  		function isBuiltinPreference(id) {
  		  return BUILTIN_PREFERENCES.indexOf(id) >= 0
  		}

  		/** Narrow one persisted value, falling back when it is absent or unknown. */
  		function pickEnum(value, allowed, fallback) {
  		  return typeof value === 'string' && allowed.indexOf(value) >= 0 ? value : fallback
  		}

  		/**
  		 * The preference fields, declared ONCE.
  		 *
  		 * There are two places a preference blob is read — localStorage and the host's
  		 * durable record — and they used to spell the field list out separately. Adding
  		 * `panel` to one and not the other is exactly how a Desktop session ended up
  		 * handing the stylesheet the string `undefined` as an attribute value: the host
  		 * is the source of truth there, so its copy won and the new field was not in it.
  		 *
  		 * Declaring the schema once makes that mistake unavailable rather than unlikely.
  		 * The host half (`lib/index.js`) still has its own list — it is a separate
  		 * bundle — and `test/palette.test.mjs` pins the two against each other.
  		 */
  		const PREFS_SCHEMA = {
  		  scheme: { allowed: ['off'].concat(ACTIVE_SCHEME_IDS), fallback: DEFAULT_PREFS.scheme },
  		  atmosphere: { allowed: ATMOSPHERE_VALUES, fallback: DEFAULT_PREFS.atmosphere },
  		  panel: { allowed: PANEL_VALUES, fallback: DEFAULT_PREFS.panel },
  		  mono: { allowed: TOGGLE_VALUES, fallback: DEFAULT_PREFS.mono },
  		  bodyFont: { allowed: BODY_FONTS, fallback: DEFAULT_PREFS.bodyFont },
  		  mark: { allowed: TOGGLE_VALUES, fallback: DEFAULT_PREFS.mark },
  		  lightness: { allowed: null, fallback: DEFAULT_PREFS.lightness },
  		  eye: { allowed: TOGGLE_VALUES, fallback: DEFAULT_PREFS.eye },
  		  dash: { allowed: TOGGLE_VALUES, fallback: DEFAULT_PREFS.dash },
  		  dashGlobe: { allowed: TOGGLE_VALUES, fallback: DEFAULT_PREFS.dashGlobe },
  		  dashLink: { allowed: TOGGLE_VALUES, fallback: DEFAULT_PREFS.dashLink },
  		  dashSystem: { allowed: TOGGLE_VALUES, fallback: DEFAULT_PREFS.dashSystem },
  		  builtin: { allowed: BUILTIN_PREFERENCES, fallback: DEFAULT_PREFS.builtin },
  		}

  		/**
  		 * Normalise a raw blob against the schema.
  		 *
  		 * `base` is where a field falls back to when the blob lacks it — the defaults for
  		 * a local read, and the CURRENT preferences for a host read, so a field this
  		 * build knows and the host does not keeps what localStorage said instead of being
  		 * silently reset.
  		 */
  		function normalizePrefs(raw, base) {
  		  const source = base ?? DEFAULT_PREFS
  		  const out = {}
  		  for (const name of Object.keys(PREFS_SCHEMA)) {
  		    // 亮度是滑块，不是枚举：区间 -60…60，步长 5。枚举那套 indexOf 在这里不适用。
  		    if (name === 'lightness') {
  		      const n = Number(raw?.[name] ?? source[name])
  		      out.lightness = Number.isFinite(n)
  		        ? String(Math.min(60, Math.max(-60, Math.round(n / 5) * 5)))
  		        : PREFS_SCHEMA.lightness.fallback
  		      continue
  		    }
  		    out[name] = pickEnum(raw?.[name], PREFS_SCHEMA[name].allowed, source[name] ?? PREFS_SCHEMA[name].fallback)
  		  }
  		  // If a legacy/dev blob holds an unshipped scheme id, fall back cleanly to its saved classicScheme when valid.
  		  if (
  		    typeof raw?.scheme === 'string' &&
  		    raw.scheme !== '' &&
  		    raw.scheme !== 'off' &&
  		    !PREFS_SCHEMA.scheme.allowed.includes(raw.scheme)
  		  ) {
  		    out.scheme = pickEnum(raw?.classicScheme, ACTIVE_SCHEME_IDS, out.scheme)
  		  }
  		  // 旧文档只有 `mono`：首次读到它时迁移成 bodyFont，之后 UI 只写新字段。
  		  // 显式 bodyFont 永远优先，所以迁移不会覆盖用户的新选择。
  		  if (raw?.bodyFont === undefined && typeof raw?.mono === 'string') {
  		    out.bodyFont = raw.mono === 'on' ? 'mono' : 'sans'
  		  }
  		  return out
  		}

  		function prefsWithScheme(scheme, extra = {}) {
  		  return {
  		    ...prefs,
  		    ...extra,
  		    scheme,
  		  }
  		}

  		/**
  		 * The stored preferences, normalised.
  		 *
  		 * Read synchronously at module evaluation: a skin that is already selected has
  		 * to be re-asserted before the first paint of the app, and an async read would
  		 * let the stock palette flash first.
  		 */
  		function readPrefs() {
  		  try {
  		    const raw = window.localStorage.getItem(PREFS_KEY)
  		    if (raw === null) return { ...DEFAULT_PREFS }
  		    return normalizePrefs(JSON.parse(raw))
  		  } catch (error) {
  		    return { ...DEFAULT_PREFS }
  		  }
  		}

  		function writePrefs(next) {
  		  try {
  		    window.localStorage.setItem(PREFS_KEY, JSON.stringify(next))
  		  } catch (error) {
  		    /* private mode: the choice simply does not persist here */
  		  }
  		}

  		/**
  		 * Mirror the preferences to the host, debounced.
  		 *
  		 * The host copy is the authoritative one — see lib/index.js for why browser
  		 * storage cannot be: DSH Desktop serves the GUI from a random port each launch,
  		 * and localStorage is scoped per origin including the port. Failures are
  		 * swallowed on purpose: a missing route or an offline host costs durability,
  		 * not the running skin.
  		 */
  		let persistTimer = null
  		function persist() {
  		  if (persistTimer !== null) window.clearTimeout(persistTimer)
  		  persistTimer = window.setTimeout(() => {
  		    persistTimer = null
  		    try {
  		      void fetch(STATE_ROUTE, {
  		        method: 'PUT',
  		        headers: { 'content-type': 'application/json' },
  		        body: JSON.stringify(prefs),
  		      }).catch(() => {})
  		    } catch (error) {
  		      /* no fetch (ancient host) — localStorage remains the only record */
  		    }
  		  }, PERSIST_DEBOUNCE_MS)
  		}

  		/**
  		 * Start from the durable record when the host has one; seed it when it does not.
  		 *
  		 * Best-effort by construction: no route, an offline host, a non-JSON answer and
  		 * a hostile payload all end in "keep what localStorage had", because a missing
  		 * durable record costs durability and nothing else.
  		 *
  		 * @param adopt - called with the normalised preferences when the host's copy
  		 *   differs from the local one; the caller owns applying them.
  		 */
  		function hydrate(adopt) {
  		  let request
  		  try {
  		    request = fetch(STATE_ROUTE, { headers: { accept: 'application/json' } })
  		  } catch (error) {
  		    return
  		  }
  		  /**
  		   * Did the host actually answer?
  		   *
  		   * WITHOUT THIS, A FRESH BROWSER SILENTLY TURNS THE SKIN OFF FOR GOOD. The
  		   * "first run on this host" branch below publishes the LOCAL record to the host
  		   * — which is right when the host has no file and wrong in every other case.
  		   * A rejected fetch and a non-2xx response both arrived as `stored === null`,
  		   * indistinguishable from an empty host, so a browser with no record of its own
  		   * (a new Desktop profile, a cleared profile, a run with `shoot --fresh`)
  		   * published its defaults and OVERWROTE the user's saved scheme with `off`.
  		   *
  		   * Observed exactly that way: a `--fresh` run left `550c-skin-state.json`
  		   * saying `scheme: "off"` after it had said `white`.
  		   */
  		  let answered = false
  		  request
  		    .then((response) => {
  		      debug('hydrate: status', response.status, response.ok)
  		      if (!response.ok) return null
  		      answered = true
  		      return response.json()
  		    })
  		    .then((payload) => {
  		      // The host said nothing — keep the local record and change nothing. The
  		      // host is the durable one; a browser is not allowed to guess it away.
  		      if (!answered) return
  		      const stored = payload?.state
  		      debug('hydrate: stored =', JSON.stringify(stored ?? null), 'local =', JSON.stringify(prefs))
  		      if (stored === null || stored === undefined) {
  		        // Genuine first run on this host: publish whatever this browser had, so
  		        // the two records agree from here on.
  		        persist()
  		        return
  		      }
  		      // THE FIELD LIST IS DERIVED, NOT REPEATED. It used to be spelled out here
  		      // as well, and `panel` was added to `readPrefs` and to the host's sanitizer
  		      // but not to this copy — so a Desktop session, where the host is the source
  		      // of truth, adopted a document without it and the stylesheet was handed the
  		      // string `undefined` as an attribute value.
  		      const next = normalizePrefs(stored, prefs)
  		      if (JSON.stringify(next) === JSON.stringify(prefs)) {
  		        debug('hydrate: host and local agree, nothing to adopt')
  		        return
  		      }
  		      adopt(next)
  		    })
  		    .catch((error) => {
  		      debug('hydrate: failed —', error?.message ?? error)
  		    })
  		}

  		/** One bundled preference object, shared by every live surface of this module. */
  		let prefs = readPrefs()

  		/**
  		 * Opt-in tracing.
  		 *
  		 * This plugin's activation path is entirely event-driven, and its failure mode
  		 * is silent: the skin simply does not appear and nothing anywhere reports an
  		 * error. Setting `dsh-550c-skin:debug` to `1` in localStorage makes the plugin
  		 * narrate its own decisions, which turns "it does not work" into a readable
  		 * sequence — the theme service never said the theme changed, or it said so and
  		 * the choice was rewound a moment later.
  		 */
  		const DEBUG = (() => {
  		  try {
  		    return window.localStorage.getItem('dsh-550c-skin:debug') === '1'
  		  } catch (error) {
  		    return false
  		  }
  		})()

  		function debug(...args) {
  		  if (DEBUG) console.log('[550c-skin]', ...args)
  		}

  		/** Whether one atmosphere axis is on, from the single stored choice. */
  		function atmosphereOn(axis) {
  		  if (prefs.atmosphere === 'full') return true
  		  return prefs.atmosphere === axis
  		}

  		/** The design tokens this plugin writes on <html> for its own stylesheet. */
  		function applySkinTokens(scheme) {
  		  const root = document.documentElement
  		  for (const [name, value] of Object.entries(skinTokensFor(scheme, prefs.bodyFont))) root.style.setProperty(name, value)
  		  // The CRT's two strength knobs live here rather than in the stylesheet so the
  		  // whole palette, atmosphere included, comes out of one scheme record.
  		  const light = (scheme.tone ?? 'dark') === 'light'
  		  root.style.setProperty('--c-scan-strength', light ? '0.14' : '0.5')
  		  root.style.setProperty('--c-vig-strength', light ? '0.22' : '0.7')
  		  applyLift(scheme)
  		}

  		/** Retract only the stable contract, leaving private values available to a
  		 *  suspended skin so it can be restored without rebuilding its scheme. */
  		function retractPublicTokens() {
  		  const root = document.documentElement
  		  for (const name of PUBLIC_TOKEN_NAMES) root.style.removeProperty(name)
  		}

  		function retractSkinTokens(scheme) {
  		  const root = document.documentElement
  		  // Public and private names are both removed. `PUBLIC_TOKEN_NAMES` is the
  		  // contract, so closing the skin cannot leave an observable token behind.
  		  for (const name of PUBLIC_TOKEN_NAMES.concat(Object.keys(skinTokensFor(scheme)))) root.style.removeProperty(name)
  		  for (const name of ['--c-scan-strength', '--c-vig-strength']) root.style.removeProperty(name)
  		}

  		/** 把亮度档位落到曝光层上；0 档直接透明，等于没有这一层。 */
  		function applyLift(scheme) {
  		  if (liftLayer === null) return
  		  const overlay = lightnessOverlay(prefs.lightness, scheme.tone ?? 'dark')
  		  liftLayer.style.background = overlay.color
  		  liftLayer.style.mixBlendMode = overlay.blend
  		  liftLayer.style.opacity = String(overlay.alpha)
  		  // 0 档直接不渲染：一个全屏 mix-blend-mode 层即使 opacity 0，也会让合成器
  		  // 每一帧多读一次背面。默认档位不该为这个功能付任何代价。
  		  liftLayer.style.display = overlay.alpha === 0 ? 'none' : 'block'
  		}

  		/** 护眼层：一个全屏暖色乘法层，挂一次就够，开关靠 <html> 上的属性。 */
  		let eyeLayer = null
  		/** 曝光层：亮度滑块的真正执行者，盖住整块界面（含图片/代码/边框）。 */
  		let liftLayer = null

  		function mountEye() {
  		  if (document.body === null) return
  		  if (eyeLayer === null) {
  		    const el = document.createElement('div')
  		    el.className = 'c-eye'
  		    el.setAttribute('aria-hidden', 'true')
  		    document.body.appendChild(el)
  		    eyeLayer = el
  		  }
  		  if (liftLayer === null) {
  		    const el = document.createElement('div')
  		    el.className = 'c-lift'
  		    el.setAttribute('aria-hidden', 'true')
  		    document.body.appendChild(el)
  		    liftLayer = el
  		  }
  		}

  		function unmountEye() {
  		  if (eyeLayer !== null) { eyeLayer.remove(); eyeLayer = null }
  		  if (liftLayer !== null) { liftLayer.remove(); liftLayer = null }
  		}

  		/** The effect switches, as attributes on <html>: presentation, not state. */
  		function applyEffectAttributes() {
  		  const root = document.documentElement
  		  root.setAttribute(ATTR.atmosphere, atmosphereOn('scan') ? 'on' : 'off')
  		  root.setAttribute(ATTR.vignette, atmosphereOn('vignette') ? 'on' : 'off')
  		  root.setAttribute(ATTR.mono, prefs.mono)
  		  root.setAttribute(ATTR.bodyFont, prefs.bodyFont)
  		  root.setAttribute(ATTR.mark, prefs.mark)
  		  root.setAttribute(ATTR.panel, prefs.panel)
  		  root.setAttribute(ATTR.eye, prefs.eye)
  		}

  		function clearEffectAttributes() {
  		  const root = document.documentElement
  		  root.removeAttribute(ATTR.atmosphere)
  		  root.removeAttribute(ATTR.vignette)
  		  root.removeAttribute(ATTR.mono)
  		  root.removeAttribute(ATTR.bodyFont)
  		  root.removeAttribute(ATTR.mark)
  		  root.removeAttribute(ATTR.panel)
  		  root.removeAttribute(ATTR.eye)
  		}

  		function ensureSkinStyle() {
  		  if (document.getElementById(STYLE_ID) !== null) return
  		  const style = document.createElement('style')
  		  style.id = STYLE_ID
  		  style.textContent = SKIN_CSS
  		  document.head.appendChild(style)
  		}

  		function removeSkinStyle() {
  		  const existing = document.getElementById(STYLE_ID)
  		  if (existing !== null) existing.remove()
  		}

  		/**
  		 * The live skin.
  		 *
  		 * OWNED BY THIS PLUGIN, NOT BY THE THEME SERVICE.
  		 *
  		 * The obvious design — treat "the active theme is one of ours" as the on/off
  		 * switch — does not survive contact with the host. `ThemeRuntime.adopt()` runs
  		 * on every settings-scope update and rewinds `preference` from a third-party id
  		 * back to the stored built-in, which is a *closed* union of `light | dark |
  		 * system`. The result is a rewind/re-assert cycle on every scope publish, and
  		 * an activation driven by it tears the HUD down and rebuilds it each time.
  		 *
  		 * So the switch is `prefs.scheme`, this plugin's own durable choice, and the
  		 * theme service is used for exactly two things: registering the four themes so
  		 * the Appearance panel can list them, and being asked to select one so that
  		 * panel highlights the right entry. Everything the skin *paints* — the token
  		 * ladder, dark mode, the stylesheet, the rails — it paints itself.
  		 *
  		 * That also makes the paint path deterministic. Relying on the presenter
  		 * (`dsh-client-ui-layout`) to project the registered tokens onto the document
  		 * left the UI half-skinned: the presenter applied the initial built-in snapshot
  		 * and the rewind's snapshots, and whether it ever applied one of ours depended
  		 * on event ordering that a skin has no business depending on.
  		 */
  		let live = null

  		/**
  		 * Which module instance currently owns the shared document state.
  		 *
  		 * A live plugin reload evaluates this module a second time while the first
  		 * instance's teardown is still pending, and the two share one `<html>`. Without
  		 * ownership the older teardown runs last and strips `data-550c` (and the tokens,
  		 * the effect attributes and dark mode) that the newer instance just installed —
  		 * the palette silently reverts to stock while the newer instance's own nodes stay
  		 * in the page, so the composer keeps showing its raw readouts.
  		 */
  		const INSTANCE_ID = 'c' + Math.random().toString(36).slice(2, 10)
  		const OWNER_ATTR = 'data-550c-owner'

  		/** The body attribute selecting DSH's own dark base palette. */
  		const DARK_ATTRIBUTE = 'data-ds-dark-theme'

  		/** Re-asserts the dark marker while the skin is on; see `holdDarkMode`. */
  		let darkGuard = null

  		/** The theme service, kept for handing dark mode back correctly on teardown. */
  		let themeService = null

  		/**
  		 * Project one scheme onto the document.
  		 *
  		 * Writes the `--dsw-*` ladder as inline custom properties on `<body>` — the
  		 * same projection `ui-layout`'s ThemePresenter performs for a registered theme
  		 * — and takes ownership of dark mode, because the skin's surfaces are dark by
  		 * construction and the app's ink must agree with them.
  		 *
  		 * Idempotent per scheme: re-entering with the same id only republishes the
  		 * values, so a scheme switch is the only thing that remounts the furniture.
  		 */
  		let idleGuard = null

  		/**
  		 * External-host arbitration.
  		 *
  		 * A foreign `html[data-dsh-skin]` owns the document, and a wallpaper owns every
  		 * full-screen layer. Both attributes can be added or removed long after this
  		 * module evaluated, so the state is synchronised by an observer instead of a
  		 * one-shot read. Suspension retracts the public contract and the host ladder;
  		 * restoration re-publishes them without rebuilding the furniture.
  		 */
  		let externalGuard = null
  		const HOST_SKIN_ATTR = 'data-dsh-skin'
  		const WALLPAPER_ATTR = 'data-we-wallpaper'

  		function externalState() {
  		  const hostSkin = document.documentElement.getAttribute(HOST_SKIN_ATTR)
  		  const foreign = hostSkin !== null && hostSkin !== '550c' && hostSkin !== 'dsh-550c'
  		  const wallpaper = document.body !== null && document.body.hasAttribute(WALLPAPER_ATTR)
  		  return foreign ? 'host' : wallpaper ? 'wallpaper' : null
  		}

  		function suspendFurniture() {
  		  unmountEye()
  		  if (live === null) return
  		  if (live.stopCrt !== null) { live.stopCrt(); live.stopCrt = null }
  		  if (live.stopPanel !== null) { live.stopPanel(); live.stopPanel = null }
  		  if (live.stopMark !== null) { live.stopMark(); live.stopMark = null }
  		  teardownDash()
  		  window.__dsh550cConsoleStop = null
  		  for (const orphan of document.querySelectorAll('.c-console-head')) orphan.remove()
  		  live.suspended = true
  		}

  		function restoreFurniture(scheme) {
  		  if (live === null) return
  		  mountEye()
  		  applyLift(scheme)
  		  live.stopCrt = mountCrt()
  		  live.stopPanel =
  		    prefs.panel === 'off'
  		      ? null
  		      : mountPanel({ sidebar: prefs.panel !== 'grid', grid: prefs.panel !== 'sidebar' })
  		  live.stopMark = prefs.mark === 'on' ? mountDialogConsole() : null
  		  live.stopDash = prefs.dash === 'on' ? (setDashParts(), mountDashboard()) : null
  		  live.suspended = false
  		}

  		function setExternalState(state, force) {
  		  const root = document.documentElement
  		  const previous = root.getAttribute(ATTR.external)
  		  // 先判后写：watchExternal 的 MutationObserver 带着 childList+subtree，
  		  // 应用里每一次 DOM 插入都会回调到这里。如果每次都无条件写一次 <html> 的属性，
  		  // 就会触发整篇文档的样式重算 → 又产生新的 DOM 变动 → 主线程被占死（白屏）。
  		  if (previous === state && !force) return
  		  if (state === null) root.removeAttribute(ATTR.external)
  		  else root.setAttribute(ATTR.external, state)
  		  if (live === null) return
  		  if (state === 'host') {
  		    // A foreign skin owns the palette and viewport. Retract every public and
  		    // private token, stylesheet, attribute, dark-mode guard and DOM decoration,
  		    // keeping `live.scheme` suspended so yielding back restores cleanly.
  		    // Do NOT strip `body[data-ds-dark-theme]`: the foreign skin owns it now.
  		    retractPublicTokens()
  		    retractSkinTokens(live.scheme)
  		    removeLadder()
  		    removeSkinStyle()
  		    clearEffectAttributes()
  		    root.removeAttribute(ATTR.skin)
  		    root.removeAttribute(ATTR.tone)
  		    releaseDarkMode()
  		    suspendFurniture()
  		    return
  		  }
  		  // Wallpaper only suspends full-screen decoration in CSS; the palette remains
  		  // ours. Restoring also covers host -> native/wallpaper transitions.
  		  const scheme = live.scheme
  		  root.setAttribute(ATTR.skin, scheme.id)
  		  root.setAttribute(ATTR.tone, scheme.tone ?? 'dark')
  		  applySkinTokens(scheme)
  		  applyEffectAttributes()
  		  ensureSkinStyle()
  		  applyLadder(scheme)
  		  holdDarkMode(scheme)
  		  if (live.suspended) restoreFurniture(scheme)
  		}

  		function syncExternal(force = false) {
  		  setExternalState(externalState(), force)
  		}

  		function watchExternal() {
  		  if (externalGuard !== null) return
  		  // 注意：MutationObserver 会把 (records, observer) 作为实参传进来，
  		  // 直接写 `new MutationObserver(syncExternal)` 会让 syncExternal 的 `force`
  		  // 收到一个数组（永远真值）—— 于是每次 DOM 变动都强制重刷全套 token，
  		  // <html> 上的自定义属性被反复改写 → 整篇样式重算 → 主线程占死、白屏。
  		  externalGuard = new MutationObserver(() => syncExternal())
  		  // `subtree` is required: body may not exist at first observation, and the
  		  // wallpaper attribute is owned by another plugin's DOM lifecycle.
  		  externalGuard.observe(document.documentElement, {
  		    subtree: true,
  		    childList: true,
  		    attributes: true,
  		    attributeFilter: [HOST_SKIN_ATTR, WALLPAPER_ATTR],
  		  })
  		  syncExternal()
  		}

  		function unwatchExternal() {
  		  if (externalGuard === null) return
  		  externalGuard.disconnect()
  		  externalGuard = null
  		  document.documentElement.removeAttribute(ATTR.external)
  		}

  		/** 后台暂停：窗口不可见时给 <html> 挂标记，CSS 负责暂停动画。 */
  		function watchVisibility() {
  		  if (idleGuard !== null) return
  		  const sync = () => {
  		    if (live === null) return
  		    if (document.hidden) document.documentElement.setAttribute(IDLE_ATTR, '')
  		    else document.documentElement.removeAttribute(IDLE_ATTR)
  		  }
  		  idleGuard = sync
  		  document.addEventListener('visibilitychange', sync)
  		  sync()
  		}

  		function unwatchVisibility() {
  		  if (idleGuard === null) return
  		  document.removeEventListener('visibilitychange', idleGuard)
  		  idleGuard = null
  		  document.documentElement.removeAttribute(IDLE_ATTR)
  		}

  		/** 彻底拆掉右栏仪表：本实例的、历史实例的、以及任何没主人的节点。 */
  		function teardownDash() {
  		  if (live !== null && typeof live.stopDash === 'function') {
  		    try { live.stopDash() } catch (error) { /* 已失效 */ }
  		    live.stopDash = null
  		  }
  		  if (typeof window.__dsh550cDashStop === 'function') {
  		    try { window.__dsh550cDashStop() } catch (error) { /* 已失效 */ }
  		  }
  		  window.__dsh550cDashStop = null
  		  for (const node of document.querySelectorAll('.c-dash')) node.remove()
  		}

  		/** 把分件开关立刻应用到已经挂着的仪表上（不重挂，避免闪一下）。 */
  		function applyDashParts() {
  		  setDashParts()
  		  const dash = document.querySelector('.c-dash')
  		  if (dash === null) return
  		  const parts = window.__dsh550cDashParts
  		  dash.dataset.hideGlobe = parts.globe ? '0' : '1'
  		  dash.dataset.hideLink = parts.link ? '0' : '1'
  		  dash.dataset.hideSystem = parts.system ? '0' : '1'
  		}

  		/** 设置行与外部调用共用的入口。 */
  		window.__dsh550cSetDash = (value) => {
  		  prefs = { ...prefs, dash: value }
  		  writePrefs(prefs)
  		  persist()
  		  republish()
  		  try { window.dispatchEvent(new CustomEvent('dsh550c:dash-change', { detail: value })) } catch { /* ignore */ }
  		}

  		window.__dsh550cSetDashPart = (field, value) => {
  		  prefs = { ...prefs, [field]: value }
  		  writePrefs(prefs)
  		  persist()
  		  applyDashParts()
  		}

  		/** 把右栏仪表的分件开关交给仪表（它挂载时读一次）。 */
  		function setDashParts() {
  		  window.__dsh550cDashParts = {
  		    globe: prefs.dashGlobe !== 'off',
  		    link: prefs.dashLink !== 'off',
  		    system: prefs.dashSystem !== 'off',
  		  }
  		}

  		function activate(scheme) {
  		  if (live !== null && live.scheme.id === scheme.id) {
  		    debug('activate: refresh', scheme.id)
  		    if (live.suspended || externalState() === 'host') {
  		      syncExternal(true)
  		      return
  		    }
  		    applySkinTokens(scheme)
  		    applyLadder(scheme)
  		    // Idempotent: re-asserts the marker and only installs the guard if it is
  		    // missing, so a refresh cannot leave dark mode unheld.
  		    holdDarkMode(scheme)
  		    syncExternal(true)
  		    return
  		  }
  		  // 550C 五色互切：原地刷新 token / 阶梯表 / 亮暗模式，
  		  // 不拆重挂右栏仪表与对话框控制台，避免闪烁。
  		  if (live !== null) {
  		    debug('activate: live switch', live.scheme.id, '->', scheme.id)
  		    live.scheme = scheme
  		    if (live.suspended || externalState() === 'host') {
  		      syncExternal(true)
  		      return
  		    }
  		    const root = document.documentElement
  		    root.setAttribute(ATTR.skin, scheme.id)
  		    root.setAttribute(ATTR.tone, scheme.tone ?? 'dark')
  		    root.setAttribute(OWNER_ATTR, INSTANCE_ID)
  		    applySkinTokens(scheme)
  		    applyEffectAttributes()
  		    applyLadder(scheme)
  		    holdDarkMode(scheme)
  		    syncExternal(true)
  		    return
  		  }
  		  debug('activate', scheme.id)
  		  deactivate()

  		  const root = document.documentElement
  		  if (externalState() === 'host') {
  		    root.setAttribute(OWNER_ATTR, INSTANCE_ID)
  		    live = { scheme: scheme, stopCrt: null, stopPanel: null, stopMark: null, stopDash: null, suspended: true }
  		    watchVisibility()
  		    watchExternal()
  		    syncExternal(true)
  		    return
  		  }
  		  root.setAttribute(ATTR.skin, scheme.id)
  		  root.setAttribute(ATTR.tone, scheme.tone ?? 'dark')
  		  // Claim the shared state. A stale teardown from an earlier module instance
  		  // checks this and leaves everything below alone.
  		  root.setAttribute(OWNER_ATTR, INSTANCE_ID)
  		  mountEye()
  		  applySkinTokens(scheme)
  		  applyEffectAttributes()
  		  ensureSkinStyle()
  		  applyLadder(scheme)
  		  holdDarkMode(scheme)

  		  live = {
  		    scheme: scheme,
  		    suspended: false,
  		    stopCrt: mountCrt(),
  		    // The sidebar's dressing and the console backdrop. Mounted after the tokens
  		    // so their first painted frame already has the scheme's colours, and after
  		    // the CRT layer so the atmosphere reads as being in front of the grid.
  		    stopPanel:
  		      prefs.panel === 'off'
  		        ? null
  		        : mountPanel({ sidebar: prefs.panel !== 'grid', grid: prefs.panel !== 'sidebar' }),
  		    // The dialog mark writes itself out inside the composer and then stays as a
  		    // standing READY readout. Mounted after the tokens so its first painted
  		    // frame already has the scheme's colours.
  		    stopMark: prefs.mark === 'on' ? mountDialogConsole() : null,
  		    // 右栏仪表盘：地球 + 链路 + 逐核占用。右栏关着的时候它什么也不做。
  		    stopDash: prefs.dash === 'on' ? (setDashParts(), mountDashboard()) : null,
  		  }
  		  watchVisibility()
  		  watchExternal()
  		  syncExternal(true)
  		}

  		/**
  		 * Project one scheme's token ladder onto the document.
  		 *
  		 * The ladder goes into a STYLESHEET, not into inline custom properties — which
  		 * is not the obvious choice, and the reason is worth writing down.
  		 *
  		 * `ui-layout`'s ThemePresenter owns `<body>`'s inline custom properties: on
  		 * every `theme/change` it removes every name it recorded from the previous
  		 * apply and writes the new snapshot's. Because DSH rewinds a third-party theme
  		 * preference to the stored built-in on each settings update (see the activation
  		 * effect), the sequence with an inline ladder is:
  		 *
  		 *   1. this plugin writes 134 properties on <body>;
  		 *   2. it asks for its own theme, the presenter applies that snapshot and
  		 *      *records those 134 names as its own*;
  		 *   3. the settings scope rewinds to the built-in, the presenter applies the
  		 *      built-in (which carries no tokens) and dutifully removes all 134.
  		 *
  		 * The result is a UI wearing the skin's own `--c-*` rules while every DSH
  		 * component keeps its stock colours — which looks close enough to correct that
  		 * it went unnoticed until the tokens were read back out of the page.
  		 *
  		 * A scoped stylesheet rule has none of those semantics: nothing else writes to
  		 * it, so nothing else can retract it.
  		 */
  		function applyLadder(scheme) {
  		  const declarations = Object.entries(tokensFor(scheme))
  		    .map(([name, value]) => name + ':' + value)
  		    .join(';')
  		  let style = document.getElementById(LADDER_STYLE_ID)
  		  if (style === null) {
  		    style = document.createElement('style')
  		    style.id = LADDER_STYLE_ID
  		    document.head.appendChild(style)
  		  }
  		  style.textContent = 'html[' + ATTR.skin + '] body{' + declarations + '}'
  		}

  		function removeLadder() {
  		  const style = document.getElementById(LADDER_STYLE_ID)
  		  if (style !== null) style.remove()
  		}

  		/**
  		 * Dark mode, as the presenter defines it: the root `color-scheme` plus the body
  		 * attribute that selects the dark half of every token stylesheet.
  		 *
  		 * Handing it back is not optional. A user whose real preference is light, and
  		 * who then turns the skin off, must get a light UI — not a light palette
  		 * force-fed the dark attribute by whatever they just disabled.
  		 */
  		function setDarkMode(dark) {
  		  document.documentElement.style.colorScheme = dark ? 'dark' : 'light'
  		  if (document.body === null) return
  		  if (dark) document.body.setAttribute(DARK_ATTRIBUTE, '')
  		  else document.body.removeAttribute(DARK_ATTRIBUTE)
  		}

  		/**
  		 * Hold the dark marker down while the skin is on.
  		 *
  		 * `setDarkMode` writes the two things the presenter owns — the root
  		 * `color-scheme` and `body[data-ds-dark-theme]` — and the presenter takes them
  		 * back on its next apply, exactly as it does with an inline token ladder. The
  		 * tokens escaped that by moving into a stylesheet (see `applyLadder`); the dark
  		 * marker cannot, because it is an ATTRIBUTE and no stylesheet can set one.
  		 *
  		 * It matters more than it looks. DSH declares 213 custom properties ONLY under
  		 * `body[data-ds-dark-theme]`. With the marker missing, every one of them that
  		 * this ladder does not itself declare falls back to its light value — which is
  		 * how the menu fill became a near-white wash (`#f8f9fa94`) and the reasoning
  		 * block's fade became white. Owning a handful of extra tokens would patch the
  		 * symptoms one at a time; keeping the marker on fixes the class.
  		 *
  		 * The observer writes only when the value is actually wrong, so it cannot spin
  		 * on its own writes. It is released in `deactivate`, which is what lets a
  		 * light-preferring user get a light UI back when they switch the skin off.
  		 */
  		function holdDarkMode(scheme) {
  		  // 【亮色】纸白主题不成立在 dark 标记下：那会把 DSH 213 个变量的暗色值全部拉回来。
  		  if ((scheme?.tone ?? 'dark') === 'light') {
  		    releaseDarkMode()
  		    setDarkMode(false)
  		    return
  		  }
  		  setDarkMode(true)
  		  if (darkGuard !== null) return
  		  const assert = () => {
  		    // Only while the skin is live: after teardown the presenter owns this again.
  		    if (live === null) return
  		    if (document.body !== null && !document.body.hasAttribute(DARK_ATTRIBUTE)) {
  		      document.body.setAttribute(DARK_ATTRIBUTE, '')
  		    }
  		    if (document.documentElement.style.colorScheme !== 'dark') {
  		      document.documentElement.style.colorScheme = 'dark'
  		    }
  		  }
  		  darkGuard = new MutationObserver(assert)
  		  // The presenter rewrites the root's inline style, and removes the body
  		  // attribute; both are watched, and both are re-asserted above.
  		  darkGuard.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] })
  		  if (document.body !== null) {
  		    darkGuard.observe(document.body, { attributes: true, attributeFilter: [DARK_ATTRIBUTE] })
  		  }
  		}

  		/** Stop holding the marker down; the caller decides what to hand back. */
  		function releaseDarkMode() {
  		  if (darkGuard === null) return
  		  darkGuard.disconnect()
  		  darkGuard = null
  		}

  		function deactivate() {
  		  if (live === null) return
  		  debug('deactivate', live.scheme.id)
  		  const previous = live
  		  live = null
  		  // Our own nodes always go: they belong to this instance and to nobody else, so
  		  // removing them here is safe even when a newer instance is already live.
  		  unmountEye()
  		  if (previous.stopCrt !== null) previous.stopCrt()
  		  if (previous.stopPanel !== null) previous.stopPanel()
  		  if (previous.stopMark !== null) previous.stopMark()
  		  if (previous.stopDash !== null) previous.stopDash()
  		  // 兜底清理：热重载、状态重放、或者上一版留下的孤儿节点都不会自己走。
  		  // 关掉皮肤时这几行必须把侧边栏恢复成原样 —— 之前这里只停了"自己那一个"，
  		  // 结果关掉之后还留着两份仪表。
  		  if (typeof window.__dsh550cDashStop === 'function') {
  		    try { window.__dsh550cDashStop() } catch (error) { /* 已失效的实例 */ }
  		  }
  		  window.__dsh550cDashStop = null
  		  window.__dsh550cConsoleStop = null
  		  for (const orphan of document.querySelectorAll('.c-dash')) orphan.remove()
  		  for (const orphan of document.querySelectorAll('.c-console-head')) orphan.remove()
  		  // Everything below is shared document state. During a live reload this teardown
  		  // can run AFTER the replacement instance has claimed it, and stripping it then
  		  // is what made the palette vanish while the newer instance's decorations stayed
  		  // in the page, unstyled — the composer's raw readouts were the visible symptom.
  		  // Only the current owner may hand the shared state back.
  		  if (document.documentElement.getAttribute(OWNER_ATTR) !== INSTANCE_ID) {
  		    debug('deactivate: a newer instance owns the screen, shared state left alone')
  		    return
  		  }
  		  unwatchVisibility()
  		  unwatchExternal()
  		  removeSkinStyle()
  		  clearEffectAttributes()
  		  retractSkinTokens(previous.scheme)
  		  removeLadder()
  		  document.documentElement.removeAttribute(ATTR.skin)
  		  document.documentElement.removeAttribute(ATTR.tone)
  		  document.documentElement.removeAttribute(OWNER_ATTR)
  		  // Hand the palette back to whatever the theme service is now resolving, which
  		  // is what the presenter would have written had this skin never existed. The
  		  // guard has to go first, or it would re-assert dark over the handover.
  		  releaseDarkMode()
  		  const active = themeService === null ? null : themeService.getTheme().active
  		  if (active !== null) setDarkMode(active.colorScheme === 'dark')
  		}

  		/** Put the skin where the stored scheme says it should be, without touching the theme service. */
  		function syncSkin() {
  		  if (prefs.scheme === 'off') {
  		    deactivate()
  		    return
  		  }
  		  const scheme = SCHEMES.find((candidate) => candidate.id === prefs.scheme)
  		  if (scheme === undefined) deactivate()
  		  else activate(scheme)
  		}

  		/**
  		 * Re-publish the effect switches and repair whatever a preference change
  		 * invalidated.
  		 *
  		 * Most axes are pure CSS — they key off attributes on `<html>`, so rewriting the
  		 * attributes is the whole job. Two are real DOM with a running state, so their
  		 * toggles have to mount or dispose them:
  		 *
  		 *   the corner mark   remounting restarts the boot, which is the honest behaviour
  		 *                     for "show the mark" (you asked for the animation; you get
  		 *                     the animation);
  		 *   the instrument    remounting re-reads the sidebar, which is what makes the
  		 *   panel             panel appear on rows that were rendered after it.
  		 */
  		function republish() {
  		  if (live === null) return
  		  if (live.suspended || externalState() === 'host') {
  		    syncExternal(true)
  		    return
  		  }
  		  applyEffectAttributes()
  		  // 亮度是"配色之上的一层"，改了必须把 token 和 ladder 一起重写：
  		  // 只改其中一个，会让 <html> 的行内变量和 body 的阶梯表各说各话。
  		  applySkinTokens(live.scheme)
  		  applyLadder(live.scheme)

  		  const wantsMark = prefs.mark === 'on'
  		  const wantsDash = prefs.dash === 'on'
  		  if (!wantsDash) {
  		    teardownDash()
  		  } else if (live.stopDash === undefined || live.stopDash === null) {
  		    setDashParts()
  		    live.stopDash = mountDashboard()
  		  }

  		  if (live.stopMark !== null && !wantsMark) {
  		    live.stopMark()
  		    live.stopMark = null
  		  } else if (live.stopMark === null && wantsMark) {
  		    live.stopMark = mountDialogConsole()
  		  }

  		  // The panel is cheap to rebuild and its node set depends on the sidebar's
  		  // current rows, so it is always remounted rather than diffed.
  		  if (live.stopPanel !== null) live.stopPanel()
  		  live.stopPanel =
  		    prefs.panel === 'off'
  		      ? null
  		      : mountPanel({ sidebar: prefs.panel !== 'grid', grid: prefs.panel !== 'sidebar' })
  		  // A preference publish may have re-painted while a foreign host still owns
  		  // the document; arbitration always has the final word.
  		  syncExternal(true)
  		}

  		/* ── settings rows ───────────────────────────────────────────────────────── */

  		/** Row chrome, in DSH tokens so it matches whichever theme is active. */
  		const ROW_CSS = `
  		.dsh550c-skin-section{display:flex;flex-direction:column;width:100%}
  		.dsh550c-skin-row{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:12px 0;flex-wrap:wrap;border-bottom:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.14))}
  		.dsh550c-skin-section [data-slot]>:last-child>.dsh550c-skin-row{border-bottom:none}
  		.dsh550c-skin-row-text{flex:1;min-width:220px}
  		.dsh550c-skin-row-title{font-size:13.5px;font-weight:500;line-height:1.45;color:var(--dsw-alias-label-primary,#191919)}
  		.dsh550c-skin-row-desc{margin-top:3px;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary,#666)}
  		.dsh550c-skin-row-ctrl{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
  		.dsh550c-skin-btn{border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.35));background:transparent;color:var(--dsw-alias-label-primary,#191919);font-family:inherit;font-size:12.5px;line-height:1.4;padding:5px 14px;border-radius:999px;cursor:pointer;transition:background .12s ease}
  		.dsh550c-skin-btn:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14))}
  		.dsh550c-skin-btn[disabled]{opacity:.55;cursor:default}
  		.dsh550c-skin-seg{display:inline-flex;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.35));border-radius:3px;overflow:hidden}
  		.dsh550c-skin-seg button{border:0;background:transparent;color:var(--dsw-alias-label-secondary,#666);font-family:inherit;font-size:12.5px;line-height:1.4;padding:5px 12px;cursor:pointer}
  		.dsh550c-skin-seg button+button{border-left:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.35))}
  		.dsh550c-skin-seg button:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14))}
  		/* 选中态固定黑底白字：不能借 brand-primary / brand-text —— 那两个值随主题翻面，
  		   皮肤还会改写它们，结果就是一会儿黑底黑字、一会儿白底白字。
  		   dsh-550c-boot 里有一条逐字相同的规则（SEG_ACTIVE_RULE），【改这里必须同步改那边】；
  		   两边的字面量由 boot 的 scripts/check-skin-contract.mjs 逐字比对。 */
  		.dsh550c-skin-seg button.on{background:#111;color:#fff;font-weight:600}
  		/* 圆角是另一条规则：上面那条 on/off 的配色与 dsh-550c-boot 逐字比对，
  		   动它会触发 boot 的契约检查，所以形状单独写。 */
  		.dsh550c-skin-seg{border-radius:999px;padding:2px;gap:2px;background:var(--dsw-alias-bg-layer-2,rgba(127,127,127,.06))}
  		.dsh550c-skin-seg button{border-radius:999px;padding:4px 12px;transition:background .12s ease,color .12s ease}
  		.dsh550c-skin-seg button+button{border-left:0}
  		.dsh550c-skin-seg button.on{box-shadow:0 1px 2px rgba(0,0,0,.18)}
  		.dsh550c-skin-section-head{display:flex;align-items:center;gap:10px;margin:22px 0 2px;width:100%}
  		.dsh550c-skin-section-head:first-child{margin-top:4px}
  		.dsh550c-skin-section-name{font-size:11px;letter-spacing:.16em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary,#8a8a8a)}
  		.dsh550c-skin-section-rule{flex:1;height:1px;background:var(--dsw-alias-border-l2,rgba(127,127,127,.22))}
  		.dsh550c-skin-slider{display:flex;align-items:center;gap:10px}
  		.dsh550c-skin-slider input[type=range]{width:190px;height:18px;margin:0;cursor:pointer;accent-color:var(--dsw-alias-brand-primary,#191919)}
  		.dsh550c-skin-slider input[type=range]:disabled{cursor:not-allowed;opacity:.4}
  		.dsh550c-skin-slider-value{min-width:3.4em;text-align:right;font-size:12.5px;font-variant-numeric:tabular-nums;color:var(--dsw-alias-label-secondary,#666)}
  		`

  		function ensureRowStyle() {
  		  if (document.getElementById(ROW_STYLE_ID) !== null) return
  		  const style = document.createElement('style')
  		  style.id = ROW_STYLE_ID
  		  // 页壳样式来自 src/page-contract.js（与 boot 逐字相同），拼在行样式后面。
  		  style.textContent = ROW_CSS + '\n' + PANEL_SHELL_CSS
  		  document.head.appendChild(style)
  		}

  		/** 设置页的分组标题：一条小字 + 一条发丝线，把同一类设置圈在一起。 */
  		function SectionRow(props) {
  		  React.useEffect(() => {
  		    ensureRowStyle()
  		  }, [])
  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-skin-section-head' },
  		    React.createElement('span', { className: 'dsh550c-skin-section-name' }, props.title),
  		    React.createElement('span', { className: 'dsh550c-skin-section-rule' }),
  		  )
  		}

  		/** A labelled segmented control, the shape the General panel already uses. */
  		function SegmentRow(props) {
  		  React.useEffect(() => {
  		    ensureRowStyle()
  		  }, [])
  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-skin-row' },
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-skin-row-text' },
  		      React.createElement('div', { className: 'dsh550c-skin-row-title' }, props.title),
  		      props.note === undefined ? null : React.createElement('div', { className: 'dsh550c-skin-row-desc' }, props.note),
  		    ),
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-skin-row-ctrl' },
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-skin-seg', role: 'group', 'aria-label': props.title },
  		        props.options.map((option) =>
  		          React.createElement(
  		            'button',
  		            {
  		              key: option.value,
  		              type: 'button',
  		              className: props.value === option.value ? 'on' : '',
  		              'aria-pressed': props.value === option.value,
  		              onClick: () => props.onChoose(option.value),
  		            },
  		            option.label,
  		          ),
  		        ),
  		      ),
  		    ),
  		  )
  		}

  		/**
  		 * The scheme row: where a user turns the skin on, changes phosphor, or hands
  		 * the UI back to stock DSH.
  		 *
  		 * It drives `ctx.theme.setTheme` rather than a private flag, so the Appearance
  		 * cubes, this row and the live skin can never disagree — and the theme
  		 * preference is durable through DSH's own settings scope, including across the
  		 * Desktop's per-launch port churn where localStorage would not be.
  		 */
  		function SkinRow(props) {
  		  const [current, setCurrent] = React.useState(() => props.readTheme())
  		  React.useEffect(() => {
  		    ensureRowStyle()
  		    return props.onThemeChange(setCurrent)
  		  }, [])

  		  const options = [{ value: 'off', label: '关闭' }].concat(
  		    SCHEMES.map(({ id, label }) => ({ value: id, label })),
  		  )

  		  return React.createElement(SegmentRow, {
  		    title: '550C 皮肤',
  		    note: '把 DSH 换成 550C 控制台配色：四套磷光色（白/琥珀/绿/青）与纸白白天模式，只改外观，不改布局。关闭即回到 DSH 默认主题。',
  		    value: current,
  		    options,
  		    onChoose: (value) => {
  		      props.choose(value)
  		      setCurrent(props.readTheme())
  		    },
  		  })
  		}

  		/** The atmosphere row: how much CRT to show. */
  		function AtmosphereRow() {
  		  const [value, setValue] = React.useState(() => prefs.atmosphere)
  		  return React.createElement(SegmentRow, {
  		    title: 'CRT 气氛',
  		    note: '扫描线、暗角、磷光辉光与极轻微的闪烁。默认强度是照着 12px 中文的可读性调的。',
  		    value: value,
  		    options: [
  		      { value: 'full', label: '全部' },
  		      { value: 'scan', label: '仅扫描线' },
  		      { value: 'vignette', label: '仅暗角' },
  		      { value: 'off', label: '关闭' },
  		    ],
  		    onChoose: (next) => {
  		      prefs = { ...prefs, atmosphere: next }
  		      writePrefs(prefs)
  		      setValue(next)
  		      // PUSH IT TO THE HOST TOO. `writePrefs` only reaches localStorage, and on
  		      // Desktop that is NOT durable: the app takes a new port every launch, an
  		      // origin is host+port, so localStorage starts empty each time. The host's
  		      // state file is the only record that survives — the scheme row always
  		      // persisted, and these two did not, which means atmosphere and the console
  		      // furniture silently reset on every Desktop restart while the colour stuck.
  		      persist()
  		      republish()
  		    },
  		  })
  		}

  		/**
  		 * The instrument-panel row: how much of the console's own furniture is drawn.
  		 *
  		 * This preference shipped WITHOUT a row for one commit — the field, the host
  		 * whitelist, the attribute and the mount/unmount were all wired, and the only way
  		 * to reach any of it was to edit the state file by hand. A preference with no UI
  		 * is not a preference, it is a setting for the person who wrote it.
  		 */
  		function PanelRow() {
  		  const [value, setValue] = React.useState(() => prefs.panel)
  		  return React.createElement(SegmentRow, {
  		    title: '仪表盘',
  		    note: '侧边栏的四角括线与通道刻度、对话区的坐标网格。全是绝对定位的装饰，不参与布局、也吃不掉点击——关掉只是少一些氛围，不影响任何功能。',
  		    value,
  		    options: [
  		      { value: 'full', label: '全部' },
  		      { value: 'sidebar', label: '仅侧边栏' },
  		      { value: 'grid', label: '仅背景' },
  		      { value: 'off', label: '关闭' },
  		    ],
  		    onChoose: (next) => {
  		      prefs = { ...prefs, panel: next }
  		      writePrefs(prefs)
  		      setValue(next)
  		      persist()
  		      republish()
  		    },
  		  })
  		}

  		/**
  		 * The 550C page's column.
  		 *
  		 * The same shape as the host's own section (`display:flex; flex-direction:column;
  		 * width:100%`) so the shell lays the rows inside it out exactly as it lays out
  		 * the General page's.
  		 */
  		/* 「550C」页的分组筛选条：和 boot 插件里那份保持一致 ——
  		   谁注册这个页面谁就要渲染它，否则 boot 让位时筛选条会跟着消失。
  		   以后新增启动动画：这里和 boot 的 PANEL_TABS 都要加一项。 */

  		/** The furniture row: the corner mark, and whether body copy uses sans or monospace. */
  		function FurnitureRow() {
  		  const [mark, setMark] = React.useState(() => prefs.mark)
  		  const [bodyFont, setBodyFont] = React.useState(() => prefs.bodyFont)
  		  const choose = (key, next, setter) => {
  		    prefs = { ...prefs, [key]: next }
  		    writePrefs(prefs)
  		    setter(next)
  		    // See the note on the atmosphere row: localStorage is per-origin and Desktop
  		    // changes port every launch, so the host's record is the durable one.
  		    persist()
  		    republish()
  		  }
  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-skin-row' },
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-skin-row-text' },
  		      React.createElement('div', { className: 'dsh550c-skin-row-title' }, '控制台外观'),
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-skin-row-desc' },
  		        '对话框顶部的 550C 点阵标志、吞吐读数与算力荷载滑块；正文可选无衬线/等宽，代码、终端与 HUD 始终等宽。',
  		      ),
  		    ),
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-skin-row-ctrl' },
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-skin-seg' },
  		        React.createElement(
  		          'button',
  		          {
  		            type: 'button',
  		            className: mark === 'on' ? 'on' : '',
  		            onClick: () => choose('mark', mark === 'on' ? 'off' : 'on', setMark),
  		          },
  		          '550C 标志',
  		        ),
  		        React.createElement(
  		          'button',
  		          {
  		            type: 'button',
  		            className: bodyFont === 'mono' ? 'on' : '',
  		            onClick: () => choose('bodyFont', bodyFont === 'mono' ? 'sans' : 'mono', setBodyFont),
  		          },
  		          '正文等宽',
  		        ),
  		      ),
  		    ),
  		  )
  		}

  		/**
  		 * Register the four themes, mount the skin for whichever of them is active, and
  		 * publish the settings rows.
  		 *
  		 * Slot names are literal on purpose: the injector reads `register()` calls
  		 * statically and cannot follow a constant.
  		 *
  		 * @param ctx - the client plugin context.
  		 */
  		function apply(ctx) {
  		  const theme = ctx.theme
  		  debug('apply: prefs at load =', JSON.stringify(prefs))

  		  // Registration first: the activation effect below must already be able to
  		  // resolve one of our ids, or a user who left 550C selected would boot into
  		  // stock dark for the one frame before the service caught up.
  		  ctx.effect(
  		    () => {
  		      const disposers = SCHEMES.map((scheme) =>
  		        theme.register({
  		          id: themeId(scheme),
  		          // 亮色主题必须注册成 colorScheme: 'light'，否则 DSH 的暗色变量表会把
  		          // 我们没声明的那些 token 全部按暗色填进来。
  		          colorScheme: (scheme.tone ?? 'dark') === 'light' ? 'light' : 'dark',
  		          tokens: tokensFor(scheme),
  		        }),
  		      )
  		      return () => {
  		        for (const dispose of disposers) dispose()
  		      }
  		    },
  		    'dsh-550c-skin: theme registration',
  		  )

  		  /**
  		   * Keep the skin selected, against a service that will not remember it.
  		   *
  		   * DSH's theme preference is a closed union — `light | dark | system` — and
  		   * `ThemeRuntime.setTheme` persists only ids that pass that check. Selecting
  		   * one of our themes therefore works for the session and is then *rewound*:
  		   * `adopt()` fires on every settings-scope update and restores
  		   * `this.preference` from the stored document, which turns the skin off again
  		   * a moment after it went on.
  		   *
  		   * So the stored scheme is re-asserted on every `theme/change`, and the
  		   * service's `setTheme` is wrapped for one reason: to tell a deliberate user
  		   * choice apart from that rewind. A call that arrives from outside this effect
  		   * is a user choosing a theme — either one of ours via the Appearance cubes,
  		   * or a built-in, which means "stop skinning my UI" and is recorded as such.
  		   */
  		  ctx.effect(
  		    () => {
  		      const originalSetTheme = theme.setTheme
  		      /** True only while this effect is the caller: the rewind is not a choice. */
  		      let reasserting = false
  		      /** The built-in the user last chose, so a rewind can be told from a pick. */
  		      let builtinPick = null

  		      /** The theme id the stored scheme resolves to, or null for skin-off. */
  		      const desiredId = () => {
  		        const scheme = SCHEMES.find((candidate) => candidate.id === prefs.scheme)
  		        return scheme === undefined ? null : themeId(scheme)
  		      }

  		      theme.setTheme = (id) => {
  		        const builtin = isBuiltinPreference(id)
  		        builtinPick = builtin ? id : null
  		        debug('setTheme called', id, reasserting ? '(by us)' : '(by the app)')
  		        if (!reasserting) {
  		          const scheme = builtin ? null : schemeOfTheme(id)
  		          if (builtin) prefs = prefsWithScheme('off', { builtin: id })
  		          else if (scheme !== null) prefs = prefsWithScheme(scheme.id)
  		          else return originalSetTheme.call(theme, id)
  		          writePrefs(prefs)
  		          persist()
  		        }
  		        return originalSetTheme.call(theme, id)
  		      }

  		      const reassert = (id) => {
  		        reasserting = true
  		        try {
  		          theme.setTheme(id)
  		        } catch (error) {
  		          /* unregistered id: the registry was rebuilt around us */
  		        } finally {
  		          reasserting = false
  		        }
  		      }

  		      /**
  		       * Keep the Appearance panel pointed at the stored scheme.
  		       *
  		       * This is the only thing the theme service is still asked to do, and it is
  		       * deliberately *not* what turns the skin on: the scope rewinds third-party
  		       * preferences on every update, so treating the service's answer as the
  		       * switch would flap the whole skin. Here a rewind costs one `setTheme`
  		       * call and nothing visibly moves.
  		       */
  		      const enforce = () => {
  		        const wanted = desiredId()
  		        if (wanted === null) return
  		        const current = theme.getTheme().preference
  		        if (current === wanted) return
  		        // A built-in is in force because the user just chose it; that stands,
  		        // and the wrapped setTheme has already recorded the skin as off.
  		        if (builtinPick !== null && current === builtinPick) {
  		          debug('enforce: standing down, user picked', current)
  		          return
  		        }
  		        debug('enforce: re-asserting', wanted, 'over', current)
  		        reassert(wanted)
  		      }

  		      const onThemeChange = () => {
  		        debug('theme/change: active =', theme.getTheme().active.id, 'preference =', theme.getTheme().preference)
  		        enforce()
  		      }

  		      themeService = theme
  		      // Paint from the stored scheme immediately: waiting for a theme event
  		      // would leave the stock palette up until the service round-trips.
  		      syncSkin()
  		      enforce()
  		      const off = ctx.on('theme/change', onThemeChange)

  		      // The durable record wins over the localStorage cache once it arrives: on
  		      // DSH Desktop the cache is empty on every launch, because the GUI is
  		      // served from a fresh loopback port each time.
  		      let cancelled = false
  		      const adopt = (next) => {
  		        if (cancelled) return
  		        debug('adopt from host', JSON.stringify(next))
  		        prefs = next
  		        writePrefs(prefs)
  		        syncSkin()
  		        republish()
  		        enforce()
  		      }
  		      hydrate(adopt)

  		      return () => {
  		        cancelled = true
  		        off()
  		        theme.setTheme = originalSetTheme
  		        themeService = null
  		      }
  		    },
  		    'dsh-550c-skin: activation',
  		  )

  		  // Tearing the plugin down must leave stock DSH behind, whatever state the
  		  // user left it in — including the inline tokens, which nothing else retracts.
  		  ctx.effect(
  		    () => () => {
  		      deactivate()
  		      if (persistTimer !== null) window.clearTimeout(persistTimer)
  		    },
  		    'dsh-550c-skin: teardown',
  		  )

  		  /** The scheme this plugin has stored, whether or not the theme service agrees. */
  		  const currentScheme = () => prefs.scheme
  		  const onStoredThemeChange = (listener) => ctx.on('theme/change', () => listener(currentScheme()))
  		  const activeOnly = (Row) => function ActiveAppearanceRow() {
  		    const [current, setCurrent] = React.useState(currentScheme)
  		    React.useEffect(() => onStoredThemeChange(setCurrent), [])
  		    return current !== 'off' ? React.createElement(Row) : null
  		  }

  		  /**
  		   * Record a scheme and make it true.
  		   *
  		   * The theme service is told as well, so the Appearance panel highlights the
  		   * matching entry — but the paint happens here, in the same turn, so the skin
  		   * never waits on a service that is about to rewind itself.
  		   */
  		  const setScheme = (choice) => {
  		    const next = choice
  		    if (!PREFS_SCHEMA.scheme.allowed.includes(next)) return
  		    prefs = prefsWithScheme(next)
  		    writePrefs(prefs)
  		    persist()
  		    // When turning the skin off, switch the theme service BEFORE deactivate()
  		    // so deactivate() reads the restored built-in's colorScheme (e.g. light)
  		    // instead of the 550C dark theme we are leaving.
  		    if (next === 'off') {
  		      theme.setTheme(prefs.builtin)
  		      syncSkin()
  		      return
  		    }
  		    syncSkin()
  		    republish()
  		    const scheme = SCHEMES.find((candidate) => candidate.id === next)
  		    if (scheme !== undefined) theme.setTheme(themeId(scheme))
  		  }

  		  /**
  		   * 录制 / 调试钩子：按 id 直接切配色。
  		   * id 取值：'off' 或 SCHEMES 里的 id。
  		   * 宣传片录制要用它把"点设置 → 换主题"的过程拍下来。
  		   */
  		  window.__dsh550cSetScheme = (id) => setScheme(id)

  		  /**
  		   * THIS PLUGIN'S OWN PAGE IN THE SETTINGS NAV.
  		   *
  		   * The rows used to be injected into `settings.general.item`, which is the one
  		   * ledger every feature package shares — and the boot animation plugin was
  		   * already there with the SAME order triple (26/27/28). Slots with equal orders
  		   * tie, a stable sort leaves them in registration order, and the General page
  		   * came out as two unrelated plugins alternating row by row:
  		   *
  		   *   550C 开机动画 · 550C 皮肤 · 开机动画配色 · CRT 气氛 · 版本与更新 · 控制台外观
  		   *
  		   * Measured on the live panel: 17 rows in General, 6 of them ours, interleaved.
  		   * That is what "很乱" was, and no amount of re-ordering the three rows could fix
  		   * it — leaving the shared ledger is the fix.
  		   *
  		   * DSH itself sets the precedent: appearance settings live in their own section
  		   * rather than in General. `settings.section` is a public `list` slot and other
  		   * third-party plugins already register their own pages through it.
  		   *
  		   * The child slot is declared here so the boot plugin can move its three rows
  		   * under this same page later by injecting into `settings.550c.item`, instead of
  		   * both packages fighting over a shared ledger.
  		   */

  		  /* 「版本」设置行：显示已装版本、是否有新版，并可以一键更新。
  		   实现与 dsh-550c-boot 的 VersionRow 一致 —— 这里只换了包名与路由。 */
  		function VersionRow() {
  		  const [current] = React.useState(() =>
  		    typeof window[VERSION_GLOBAL] === 'string' && window[VERSION_GLOBAL] !== '' ? window[VERSION_GLOBAL] : null,
  		  )
  		  const [state, setState] = React.useState({ status: 'idle', payload: null, error: null })
  		  const [applying, setApplying] = React.useState({ status: 'idle', result: null })
  		  const [copied, setCopied] = React.useState(false)

  		  React.useEffect(() => {
  		    ensureRowStyle()
  		  }, [])

  		  const check = React.useCallback(() => {
  		    setState({ status: 'checking', payload: null, error: null })
  		    setApplying({ status: 'idle', result: null })
  		    setCopied(false)
  		    let failed = false
  		    fetch(UPDATE_ROUTE, { headers: { accept: 'application/json' } })
  		      .then((response) => {
  		        if (!response.ok) throw new Error('HTTP ' + String(response.status))
  		        return response.json()
  		      })
  		      .then((payload) => {
  		        if (!failed) setState({ status: 'done', payload: payload, error: null })
  		      })
  		      .catch((error) => {
  		        failed = true
  		        setState({ status: 'failed', payload: null, error: String(error?.message ?? error) })
  		      })
  		  }, [])

  		  const apply = React.useCallback(() => {
  		    setApplying({ status: 'running', result: null })
  		    fetch(APPLY_ROUTE, { method: 'POST', headers: { accept: 'application/json' } })
  		      .then((response) => response.json().then((payload) => ({ ok: response.ok, payload: payload })))
  		      .then((answer) => setApplying({ status: answer.payload?.ok === true ? 'done' : 'failed', result: answer.payload }))
  		      .catch((error) => setApplying({ status: 'failed', result: { hint: String(error?.message ?? error) } }))
  		  }, [])

  		  const copy = React.useCallback((text) => {
  		    setCopied(false)
  		    try {
  		      const clipboard = navigator.clipboard
  		      if (clipboard !== undefined && typeof clipboard.writeText === 'function') {
  		        clipboard.writeText(text).then(
  		          () => setCopied(true),
  		          () => setCopied(false),
  		        )
  		      }
  		    } catch (error) {
  		      /* clipboard refused: the spec is on screen to select by hand */
  		    }
  		  }, [])

  		  const openPackagePage = React.useCallback(() => {
  		    const url = state.payload?.url ?? PACKAGE_URL
  		    try {
  		      window.open(url, '_blank', 'noopener,noreferrer')
  		    } catch (error) {
  		      /* a blocked popup is not worth an error state; the URL is public */
  		    }
  		  }, [state.payload])

  		  const payload = state.payload
  		  const source = payload?.source === 'npmmirror' ? '国内镜像' : payload?.source === 'npmjs' ? 'npm 官方' : null
  		  const outdated = state.status === 'done' && payload !== null && payload.state === 'outdated'
  		  const canApply = payload?.canApply === true
  		  // The host half loads when the process starts, the client half on every page
  		  // load — so a refresh can show this row while the host still has no routes.
  		  const hostStale = current === null
  		  let note = null

  		  if (state.status === 'checking') {
  		    note = React.createElement('div', { className: 'dsh550c-note' }, '检查中…')
  		  } else if (state.status === 'failed') {
  		    note = React.createElement(
  		      'div',
  		      { className: 'dsh550c-note bad' },
  		      /404/.test(state.error) ? '宿主半边是旧版本，重启客户端后可用。' : '检查失败：' + state.error,
  		      React.createElement('button', { type: 'button', className: 'dsh550c-link', onClick: openPackagePage }, '打开 npm 页面'),
  		    )
  		  } else if (outdated && applying.status === 'running') {
  		    note = React.createElement('div', { className: 'dsh550c-note up' }, '更新中…')
  		  } else if (outdated && applying.status === 'done') {
  		    note = React.createElement(
  		      'div',
  		      { className: 'dsh550c-note up' },
  		      '已更新到 v' + String(applying.result?.version ?? payload.latest) + '，重启客户端生效。',
  		    )
  		  } else if (outdated && applying.status === 'failed') {
  		    note = React.createElement(
  		      'div',
  		      { className: 'dsh550c-note bad' },
  		      String(applying.result?.hint ?? '更新失败。'),
  		      React.createElement('button', { type: 'button', className: 'dsh550c-link', onClick: () => copy(INSTALL_SPEC) }, copied ? '已复制' : '复制包名'),
  		    )
  		  } else if (outdated) {
  		    note = React.createElement(
  		      'div',
  		      { className: 'dsh550c-note up' },
  		      '有新版本 v' + String(payload.latest) + '。',
  		      canApply
  		        ? '点「立即更新」，然后重启客户端。'
  		        : React.createElement(
  		            'span',
  		            null,
  		            '在 设置 → 插件 里装 ',
  		            React.createElement('span', { className: 'dsh550c-code' }, INSTALL_SPEC),
  		            '，然后重启。',
  		          ),
  		      canApply
  		        ? null
  		        : React.createElement('button', { type: 'button', className: 'dsh550c-link', onClick: () => copy(INSTALL_SPEC) }, copied ? '已复制' : '复制包名'),
  		    )
  		  } else if (state.status === 'done') {
  		    note = React.createElement(
  		      'div',
  		      { className: 'dsh550c-note' },
  		      payload !== null && payload.state === 'unknown'
  		        ? '查不到最新版本。'
  		        : '已是最新 v' + String(payload?.current ?? current ?? '?') + '。',
  		      React.createElement('button', { type: 'button', className: 'dsh550c-link', onClick: openPackagePage }, '打开 npm 页面'),
  		    )
  		  }

  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-skin-row' },
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-skin-row-text' },
  		      React.createElement('div', { className: 'dsh550c-skin-row-title' }, '版本与更新'),
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-skin-row-desc' },
  		        current === null ? '从 npm 查询最新版本。' : '当前 v' + current + '，从 npm 查询最新版本。',
  		      ),
  		      hostStale && state.status === 'idle'
  		        ? React.createElement('div', { className: 'dsh550c-note bad' }, '宿主半边是旧版本，重启客户端后可用。')
  		        : null,
  		      note,
  		    ),
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-skin-row-ctrl' },
  		      React.createElement(
  		        'button',
  		        {
  		          type: 'button',
  		          className: 'dsh550c-skin-btn',
  		          disabled: state.status === 'checking',
  		          onClick: check,
  		        },
  		        state.status === 'checking' ? '检查中…' : '检查更新',
  		      ),
  		      outdated && canApply && applying.status !== 'done'
  		        ? React.createElement(
  		            'button',
  		            {
  		              type: 'button',
  		              className: 'dsh550c-skin-btn',
  		              disabled: applying.status === 'running',
  		              onClick: apply,
  		            },
  		            applying.status === 'running' ? '更新中…' : '立即更新',
  		          )
  		        : null,
  		    ),
  		  )
  		}

  		/**
  		 * 亮度行：把四套配色整体抬亮几档。
  		 *
  		 * 底色太黑不是审美问题而是可用性问题：白天或低亮度屏上，侧栏、卡片、输入框
  		 * 的层次会糊成一片。抬的是加法不是乘法——色相不动，只抬曝光。
  		 */
  		function LightnessRow() {
  		  const [value, setValue] = React.useState(() => prefs.lightness)
  		  const [, bump] = React.useState(0)

  		  const commit = (next) => {
  		    prefs = { ...prefs, lightness: next }
  		    writePrefs(prefs)
  		    setValue(next)
  		    persist()
  		    republish()
  		  }

  		  // 换配色时把档位夹进新配色的区间：纸白是 -60…0，深色是 0…60。
  		  // 不夹的话，从琥珀(+40)切到纸白，滑块会显示在右端之外，读数也自相矛盾。
  		  React.useEffect(
  		    () =>
  		      ctx.on('theme/change', () => {
  		        bump((n) => n + 1)
  		        const scheme = SCHEMES.find((entry) => entry.id === prefs.scheme) ?? null
  		        const range = lightnessRange(scheme ?? { tone: 'dark' })
  		        const n = Number(prefs.lightness) || 0
  		        const clamped = Math.min(range.max, Math.max(range.min, n))
  		        if (clamped !== n) commit(String(clamped))
  		      }),
  		    [],
  		  )

  		  const scheme = SCHEMES.find((entry) => entry.id === prefs.scheme) ?? null
  		  const range = lightnessRange(scheme ?? { tone: 'dark' })
  		  const shown = Math.min(range.max, Math.max(range.min, Number(value) || 0))
  		  const light = (scheme?.tone ?? 'dark') === 'light'

  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-skin-row' },
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-skin-row-text' },
  		      React.createElement('div', { className: 'dsh550c-skin-row-title' }, '亮度'),
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-skin-row-desc' },
  		        light
  		          ? '纸白主题在强光或夜里觉得刺眼时，把滑块往左拉低；0 是原样。'
  		          : '把深色配色整体抬亮：底色、面板、正文一起抬，色相不变。0 是原样，往右拉。',
  		      ),
  		    ),
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-skin-row-ctrl' },
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-skin-slider' },
  		        React.createElement('input', {
  		          type: 'range',
  		          min: range.min,
  		          max: range.max,
  		          step: 5,
  		          value: shown,
  		          'aria-label': '亮度',
  		          onChange: (event) => commit(String(Number(event.target.value))),
  		        }),
  		        React.createElement(
  		          'span',
  		          { className: 'dsh550c-skin-slider-value' },
  		          shown === 0 ? '原样' : (shown > 0 ? '+' : '') + shown,
  		        ),
  		      ),
  		    ),
  		  )
  		}

  		/** 护眼模式：整屏加一层暖色乘法层，压低蓝光。开关是全局的，和配色无关。 */
  		function DashRow() {
  		  const [value, setValue] = React.useState(() => prefs.dash)
  		  return React.createElement(SegmentRow, {
  		    title: '右栏仪表',
  		    note: '右栏顶部一块读数：地球、链路状态、逐核占用。关掉就只剩原来的四个入口。',
  		    value,
  		    options: [
  		      { value: 'on', label: '开启' },
  		      { value: 'off', label: '关闭' },
  		    ],
  		    onChoose: (next) => {
  		      setValue(next)
  		      window.__dsh550cSetDash(next)
  		    },
  		  })
  		}
  		/**
  		 * 三块读数挤一行：地球 / 链路 / 系统负载 各自一个开关；总开关关闭时自动收起。
  		 */
  		function DashPartsRow() {
  		  const [dashOn, setDashOn] = React.useState(() => prefs.dash !== 'off')
  		  const [parts, setParts] = React.useState(() => ({
  		    globe: prefs.dashGlobe !== 'off',
  		    link: prefs.dashLink !== 'off',
  		    system: prefs.dashSystem !== 'off',
  		  }))
  		  React.useEffect(() => {
  		    const onDash = () => setDashOn(prefs.dash !== 'off')
  		    window.addEventListener('dsh550c:dash-change', onDash)
  		    return () => {
  		      window.removeEventListener('dsh550c:dash-change', onDash)
  		    }
  		  }, [])
  		  if (!dashOn) return null
  		  const items = [
  		    { key: 'globe', field: 'dashGlobe', label: '地球' },
  		    { key: 'link', field: 'dashLink', label: '链路' },
  		    { key: 'system', field: 'dashSystem', label: '系统' },
  		  ]
  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-skin-row' },
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-skin-row-text' },
  		      React.createElement('div', { className: 'dsh550c-skin-row-title' }, '右栏仪表 · 显示内容'),
  		      React.createElement('div', { className: 'dsh550c-skin-row-desc' }, '三块读数各自开关，改完立刻生效。'),
  		    ),
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-skin-row-ctrl' },
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-skin-seg' },
  		        items.map((item) =>
  		          React.createElement(
  		            'button',
  		            {
  		              key: item.key,
  		              type: 'button',
  		              className: parts[item.key] ? 'on' : '',
  		              onClick: () => {
  		                const next = parts[item.key] ? 'off' : 'on'
  		                setParts({ ...parts, [item.key]: next === 'on' })
  		                window.__dsh550cSetDashPart(item.field, next)
  		              },
  		            },
  		            item.label,
  		          ),
  		        ),
  		      ),
  		    ),
  		  )
  		}

  		function EyeRow() {
  		  const [value, setValue] = React.useState(() => prefs.eye)
  		  return React.createElement(SegmentRow, {
  		    title: '护眼模式',
  		    note: '在整块界面上叠一层很淡的暖色，压低蓝光；深色和纸白都能用，不影响配色本身。',
  		    value,
  		    options: [
  		      { value: 'on', label: '开启' },
  		      { value: 'off', label: '关闭' },
  		    ],
  		    onChoose: (next) => {
  		      prefs = { ...prefs, eye: next }
  		      writePrefs(prefs)
  		      setValue(next)
  		      persist()
  		      republish()
  		    },
  		  })
  		}

  		/**
  		 * 参与「550C」设置页的平等选举。
  		 *
  		 * 协议在 src/page-contract.js（与 dsh-550c-boot 逐字相同）：谁先 claim 谁创建页面，
  		 * 后到者只往三个子 slot 里挂自己的行；owner 释放时立刻重新选举。
  		 * 皮肤单装时自己就是 owner —— 所以「外观」入口不再依赖 boot。
  		 */
  		function installPageClaim(ctx) {
  		  return dsh550cClaimPage(ctx, {
  		    id: 'dsh-550c-skin',
  		    order: 30,
  		    label: () => '550C',
  		    Component: Panel550cSkin,
  		  })
  		}

  		/** skin 登记页面时用的组件：共享页壳 + 皮肤的摘要。 */
  		function Panel550cSkin(props) {
  		  return React.createElement(
  		    Panel550c,
  		    Object.assign({}, props, {
  		      summary: () => [
  		        { label: '皮肤', value: activeSkinLabel() },
  		        { label: '版本', value: installedVersion() },
  		      ],
  		      defaultTab: () => 'look',
  		      subscribe: (refresh) => {
  		        const obs = new MutationObserver(refresh)
  		        obs.observe(document.documentElement, { attributes: true, attributeFilter: [ATTR.skin] })
  		        return () => obs.disconnect()
  		      },
  		    }),
  		  )
  		}

  		/** 当前皮肤方案名称，供顶部摘要展示。 */
  		function activeSkinLabel() {
  		  const scheme = SCHEMES.find((entry) => entry.id === prefs.scheme)
  		  return scheme === undefined ? 'DSH 默认' : '550C · ' + String(scheme.label)
  		}

  		/** 已装版本（宿主半边注入；没有就显示未知）。 */
  		function installedVersion() {
  		  const injected = window[VERSION_GLOBAL]
  		  return typeof injected === 'string' && injected !== '' ? injected : '未知'
  		}

  		/**
  		 * The colour-scheme row. Amber is the original author's palette — the default,
  		 * and the only one that overrides nothing at all.
  		 */

  		const settingsRows = [
  		  ctx.slots.inject('settings.550c.item', () =>
  		    dsh550cSafeRegister(
  		      ctx,
  		      { name: 'settings.550c.item', id: 'skin-550c', order: 11 },
  		      function ThemeRow() {
  		        return React.createElement(SkinRow, {
  		          readTheme: currentScheme,
  		          onThemeChange: onStoredThemeChange,
  		          choose: setScheme,
  		        })
  		      },
  		    ),
  		  ),

  		  ctx.slots.inject('settings.550c.item', () =>
  		    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-atmosphere', order: 20 }, activeOnly(AtmosphereRow)),
  		  ),
  		  ctx.slots.inject('settings.550c.item', () =>
  		    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-panel', order: 21 }, activeOnly(PanelRow)),
  		  ),
  		  ctx.slots.inject('settings.550c.item', () =>
  		    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-furniture', order: 22 }, activeOnly(FurnitureRow)),
  		  ),

  		  ctx.slots.inject('settings.550c.item', () =>
  		    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-sec-rightbar', order: 24 }, activeOnly(() =>
  		      React.createElement(SectionRow, { title: '右栏' })),
  		    ),
  		  ),
  		  ctx.slots.inject('settings.550c.item', () =>
  		    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-dash', order: 26 }, activeOnly(DashRow)),
  		  ),
  		  ctx.slots.inject('settings.550c.item', () =>
  		    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-dash-parts', order: 27 }, activeOnly(DashPartsRow)),
  		  ),

  		  ctx.slots.inject('settings.550c.item', () =>
  		    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-sec-assist', order: 30 }, activeOnly(() =>
  		      React.createElement(SectionRow, { title: '显示与护眼' })),
  		    ),
  		  ),
  		  ctx.slots.inject('settings.550c.item', () =>
  		    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-lightness', order: 32 }, activeOnly(LightnessRow)),
  		  ),
  		  ctx.slots.inject('settings.550c.item', () =>
  		    dsh550cSafeRegister(ctx, { name: 'settings.550c.item', id: 'skin-550c-eye', order: 34 }, activeOnly(EyeRow)),
  		  ),

  		]

  		const releasePage = () => {}

  		// 卸载：先释放行与页面（owner 释放后协调器立刻重新选举），再拆皮肤自己的东西。
  		ctx.effect(
  		  () => () => {
  		    for (const dispose of settingsRows) {
  		      if (typeof dispose === 'function') dispose()
  		    }
  		    releasePage()
  		  },
  		  'dsh-550c-skin: settings teardown',
  		)
  		}

  		exports.name = 'skin-550c'
  		exports.inject = ['theme', 'slots']
  		exports.apply = apply
  		//#endregion
  		return module.exports;
    })(require);

    /* ── inherited half 2/2: dsh-550c-boot ─────────────────────────────── */
    const bootHalf = (function (require) {
  var module = { exports: {} };
  		var exports = module.exports;
  		//#region src/state.js
  		/**
  		 * 系列共享状态：跨插件、跨渲染的标记一律放这里，不再往 window 上随手挂。
  		 *
  		 * 为什么要有这个文件（两次真故障的代价）：
  		 *
  		 *   ① boot 曾经读一个「页面归属」旗子判断皮肤是否在场，而皮肤写的是版本号，
  		 *      没人写那个旗子 —— 于是判定永远为假：推荐行不消失，550C 页也会被 boot 抢走。
  		 *   ② window 上的变量变了不会触发 React 重渲染，于是有人加了 1.2 秒轮询兜底，
  		 *      而那个值在页面生命周期里根本不会变 —— 轮询纯属白烧。
  		 *
  		 * 规则：
  		 *   · 键名只在本文件登记，业务代码一律 dsh550cGet / dsh550cSet
  		 *   · 判断"皮肤在不在"只准调 dsh550cSkinInstalled()，别处不许再读 window 旗子
  		 *   · skin 是独立包，不 import 本文件；它由宿主半边注入版本号（见下），
  		 *     本文件把那个注入值当作唯一事实来源
  		 *
  		 * 注意：本文件会被 build.mjs 拼进一个模板字符串里，
  		 * 所以【绝对不能出现反引号或美元加大括号】—— 那会把外层字符串当场撕开。
  		 */

  		/** window 上唯一的状态根。 */
  		const DSH550C_STATE_KEY = '__dsh550cState'

  		/**
  		 * 皮肤版本号：由皮肤的【宿主半边】经 webserver/index-inject 注入
  		 * （dsh-550c-skin/lib/index.js，VERSION_GLOBAL）。
  		 * 它在文档解析阶段就写好，所以客户端半边读到的值在整个页面生命周期里是稳定的 ——
  		 * 这也是"这里不需要订阅/轮询"的原因。
  		 */
  		const DSH550C_SKIN_VERSION_GLOBAL = '__dsh550cSkinVersion'

  		/**
  		 * 状态对象的初始值。
  		 *
  		 * 键名集中登记是刻意的：以前的死键与名字错位都发生在"两边各写一个字符串"的时候。
  		 */
  		function dsh550cDefaults() {
  		  return {
  		    /** apply() 是否已经跑过：重复 register 同一个 slot id 会抛错。 */
  		    applied: false,
  		    /** 本页面是否已经自动播过片头：客户端重渲染时不许重播。 */
  		    splashPlayed: false,
  		  }
  		}

  		/** 取状态对象；第一次调用时在 window 上建一个。 */
  		function dsh550cState() {
  		  const existing = window[DSH550C_STATE_KEY]
  		  if (existing !== undefined && existing !== null) return existing
  		  const created = dsh550cDefaults()
  		  window[DSH550C_STATE_KEY] = created
  		  return created
  		}

  		/** 读一个键。 */
  		function dsh550cGet(key) {
  		  return dsh550cState()[key]
  		}

  		/** 写一个键。只放标记位，不放需要 React 感知的数据（那类状态归组件自己）。 */
  		function dsh550cSet(key, value) {
  		  dsh550cState()[key] = value
  		}

  		/**
  		 * 皮肤是否在场 —— 唯一判定入口。
  		 *
  		 * 读的是注入的版本号字符串：空/未定义就是没装。boot 与 skin 之外的代码
  		 * 只准调这个函数，不许自己去看 window 上有没有某个旗子。
  		 */
  		function dsh550cSkinInstalled() {
  		  try {
  		    const injected = window[DSH550C_SKIN_VERSION_GLOBAL]
  		    return typeof injected === 'string' && injected !== ''
  		  } catch (error) {
  		    return false
  		  }
  		}
  		//#endregion

  		//#region src/page-contract.js
  		/**
  		 * 550C 设置页 —— 跨仓库稳定契约区（boot ↔ skin 逐字相同）。
  		 *
  		 * 这个文件在两个包里各存一份，【内容必须逐字一致】：
  		 * scripts/check-skin-contract.mjs（两边都有）会比对 sha 与关键结构。
  		 *
  		 * 契约内容：
  		 *   PANEL_TABS / PANEL_SLOTS  页面 tabs 与三个子 slot（第三方可按 slot 挂载）
  		 *   PANEL_SHELL_CSS           页壳样式（视觉与可访问性不许漂移）
  		 *   Panel550c                 页壳组件（tablist / tab / tabpanel）
  		 *   dsh550cClaimPage 等       平等幂等的页面协调协议（window 公共协调对象）
  		 *
  		 * 协调协议（谁先加载谁创建页面）：
  		 *   window.__dsh550cSettingsPage = { owner, claimants }
  		 *   · claim：把自己登记成 claimant；若当前没有 owner，立刻选举自己并注册页面
  		 *   · 页面注册走 ctx.slots.inject('settings.section', …)，插槽未声明时自然等待
  		 *   · 同一 id 重复 claim（重复 apply / 热重载）只更新自己那一条，不重复注册
  		 *   · release（owner disposer / 插件 teardown）：摘掉自己；若自己是 owner，
  		 *     释放页面并立刻重新选举下一个存活 claimant —— 页面不会永久空白
  		 *   · 两个插件同时 claim：JS 单线程，先到先得，后者待命
  		 *
  		 * 注意：本文件会被 build.mjs 拼进一个模板字符串里，
  		 * 所以【绝对不能出现反引号或美元加大括号】。
  		 */

  		/** window 上唯一的页面协调对象。 */
  		const DSH550C_PAGE_KEY = '__dsh550cSettingsPage'

  		/** 页面 id：两边注册的是同一页。 */
  		const PANEL_ID = '550c'

  		/** 顶部筛选条：id 同时决定渲染哪个子插槽。 */
  		const PANEL_TABS = [
  		  { id: 'look', label: '外观', slot: 'settings.550c.item' },
  		  { id: 'boot550c', label: '550C 片头', slot: 'settings.550c.anim.550c' },
  		  { id: 'ueg', label: 'UEG 授权', slot: 'settings.550c.anim.ueg' },
  		]

  		/** 子插槽声明表：谁注册「550C」这一页，谁就把它原样放进 children。 */
  		const PANEL_SLOTS = {
  		  'settings.550c.item': { kind: 'list', scope: 'root' },
  		  'settings.550c.anim.550c': { kind: 'list', scope: 'root' },
  		  'settings.550c.anim.ueg': { kind: 'list', scope: 'root' },
  		}

  		/** 页壳样式：与两侧 ROW_CSS 拼接后一起注入，视觉由这一份决定。 */
  		const PANEL_SHELL_CSS = [
  		  '.dsh550c-panel-frame{display:flex;flex-direction:column;gap:14px;padding-bottom:12px;width:100%;min-width:0;max-width:100%;box-sizing:border-box}',
  		  '.dsh550c-summary{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:12px;padding:14px 18px;border-radius:14px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.18));background:var(--dsw-alias-bg-layer-1,rgba(127,127,127,.05))}',
  		  '.dsh550c-summary-brand{display:flex;flex-direction:column;gap:2px}',
  		  '.dsh550c-summary-title{font-size:15px;font-weight:600;letter-spacing:.04em;color:var(--dsw-alias-label-primary,#191919)}',
  		  '.dsh550c-summary-sub{font-size:12px;color:var(--dsw-alias-label-secondary,#666)}',
  		  '.dsh550c-summary-pills{display:flex;flex-wrap:wrap;gap:8px;align-items:center}',
  		  '.dsh550c-badge{display:inline-flex;align-items:center;gap:6px;padding:4px 10px;border-radius:999px;font-size:12px;color:var(--dsw-alias-label-primary,#191919);background:var(--dsw-alias-bg-layer-2,rgba(127,127,127,.1));border:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.18))}',
  		  '.dsh550c-badge i{font-style:normal;font-size:11px;color:var(--dsw-alias-label-tertiary,#888)}',
  		  '.dsh550c-tabbar{position:sticky;top:8px;z-index:3;align-self:flex-start;display:flex;flex-wrap:wrap;gap:4px;padding:4px;border-radius:999px;background:var(--dsw-alias-bg-layer-1,rgba(127,127,127,.1));border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.22));box-shadow:0 4px 18px rgba(0,0,0,.14);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}',
  		  '.dsh550c-tabbar button{appearance:none;border:0;cursor:pointer;padding:6px 15px;border-radius:999px;font:inherit;font-size:13px;letter-spacing:.02em;background:transparent;color:var(--dsw-alias-label-secondary,#666);transition:background .15s ease,color .15s ease}',
  		  '.dsh550c-tabbar button:hover{color:var(--dsw-alias-label-primary,#191919);background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.1))}',
  		  '.dsh550c-tabbar button.on{background:var(--dsw-alias-bg-layer-2,rgba(127,127,127,.22));color:var(--dsw-alias-label-primary,#191919);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.12)}',
  		  '.dsh550c-panel-card{width:100%;min-width:0;max-width:100%;box-sizing:border-box;overflow:hidden;border-radius:16px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.18));background:var(--dsw-alias-bg-layer-1,rgba(127,127,127,.04));padding:18px 22px 20px}',
  		  '@media (max-width: 620px){.dsh550c-panel-card{padding:14px 16px}}',
  		].join('\n')

  		/**
  		 * 页壳：顶部状态摘要 + 吸顶胶囊筛选条 + 内容卡片。
  		 *
  		 * 摘要与默认页签由 owner 通过 props 提供（boot 报「皮肤 / 启动」，
  		 * skin 报「皮肤 / 版本」），所以这个函数在两个包里逐字相同。
  		 *
  		 * props.summary   () => [{ label, value }]
  		 * props.defaultTab () => tab id
  		 * props.subscribe (refresh) => disposer | undefined
  		 * props.renderSlot slot 渲染器（由宿主插槽系统提供）
  		 */
  		function Panel550c(props) {
  		  if (typeof ensureRowStyle === 'function') ensureRowStyle()
  		  const readSummary = () => (typeof props.summary === 'function' ? props.summary() : [])
  		  const [tab, setTab] = React.useState(() =>
  		    typeof props.defaultTab === 'function' ? props.defaultTab() : PANEL_TABS[0].id,
  		  )
  		  const [pills, setPills] = React.useState(readSummary)

  		  React.useEffect(() => {
  		    if (typeof props.subscribe !== 'function') return undefined
  		    const refresh = () => setPills(readSummary())
  		    const stop = props.subscribe(refresh)
  		    return () => {
  		      if (typeof stop === 'function') stop()
  		    }
  		  }, [])

  		  const active = PANEL_TABS.find((item) => item.id === tab) ?? PANEL_TABS[0]
  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-panel-frame' },
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-summary' },
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-summary-brand' },
  		        React.createElement('span', { className: 'dsh550c-summary-title' }, '550C 套件'),
  		        React.createElement('span', { className: 'dsh550c-summary-sub' }, '外观皮肤 · 启动演出 · 登录授权'),
  		      ),
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-summary-pills' },
  		        pills.map((pill) =>
  		          React.createElement(
  		            'span',
  		            { key: pill.label, className: 'dsh550c-badge' },
  		            React.createElement('i', null, pill.label),
  		            pill.value,
  		          ),
  		        ),
  		      ),
  		    ),
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-tabbar', role: 'tablist', 'aria-label': '550C 设置分组' },
  		      PANEL_TABS.map((item) =>
  		        React.createElement(
  		          'button',
  		          {
  		            key: item.id,
  		            type: 'button',
  		            role: 'tab',
  		            'aria-selected': tab === item.id,
  		            className: tab === item.id ? 'on' : '',
  		            onClick: () => setTab(item.id),
  		          },
  		          item.label,
  		        ),
  		      ),
  		    ),
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-panel-card', role: 'tabpanel' },
  		      props.renderSlot(active.slot, {}),
  		    ),
  		  )
  		}

  		/** 取协调对象；第一次调用时在 window 上建一个。 */
  		function dsh550cPageCoordinator() {
  		  const existing = window[DSH550C_PAGE_KEY]
  		  if (existing !== undefined && existing !== null) return existing
  		  const created = { owner: null, claimants: [] }
  		  window[DSH550C_PAGE_KEY] = created
  		  return created
  		}

  		/**
  		 * 注册一行/一个页面贡献，但【同一个 id 重复注册不许抛错】。
  		 *
  		 * 重复 apply / 热重载时旧实例可能还占着这个 id；抛错会让整批注册中断，
  		 * 表现就是「设置里 550C 那个按键不见了」。所以这里吞掉重复注册，
  		 * 返回一个空 disposer —— 幂等优先于报错。
  		 */
  		function dsh550cSafeRegister(ctx, spec, Component) {
  		  try {
  		    const dispose = ctx.slots.register(spec, Component)
  		    return typeof dispose === 'function' ? dispose : () => {}
  		  } catch (error) {
  		    console.warn('[dsh-550c] 重复注册已忽略：' + String(spec.name) + ' / ' + String(spec.id), error)
  		    return () => {}
  		  }
  		}

  		/** 把一个 claimant 真正挂成页面：settings.section 未声明时 inject 会等。 */
  		function dsh550cMountClaim(claim) {
  		  const ctx = claim.ctx
  		  return ctx.slots.inject('settings.section', () =>
  		    dsh550cSafeRegister(
  		      ctx,
  		      {
  		        name: 'settings.section',
  		        id: PANEL_ID,
  		        order: claim.order,
  		        label: claim.label,
  		        children: Object.assign({}, PANEL_SLOTS),
  		      },
  		      claim.Component,
  		    ),
  		  )
  		}

  		/** 选举：当前无 owner 时，从存活的 claimant 里挑第一个挂上页面。 */
  		function dsh550cPageElect() {
  		  const coord = dsh550cPageCoordinator()
  		  if (coord.owner !== null) return
  		  for (let index = 0; index < coord.claimants.length; index += 1) {
  		    const candidate = coord.claimants[index]
  		    if (candidate === undefined || candidate.ctx === null) continue
  		    let dispose = null
  		    try {
  		      dispose = dsh550cMountClaim(candidate)
  		    } catch (error) {
  		      console.error('[dsh-550c] 页面注册失败：' + String(candidate.id), error)
  		      continue
  		    }
  		    candidate.registered = dispose
  		    coord.owner = candidate
  		    return
  		  }
  		}

  		/**
  		 * 登记自己为「550C」设置页的 claimant，并立刻参与选举。
  		 *
  		 * @returns release()：owner disposer / 插件 teardown 时调用；幂等。
  		 */
  		function dsh550cClaimPage(ctx, claim) {
  		  const coord = dsh550cPageCoordinator()
  		  const id = String(claim.id)
  		  let entry = coord.claimants.filter((candidate) => candidate.id === id)[0]
  		  if (entry === undefined) {
  		    entry = { id: id, ctx: ctx, registered: null, dispose: null }
  		    coord.claimants.push(entry)
  		    entry.dispose = () => {
  		      const at = coord.claimants.indexOf(entry)
  		      if (at >= 0) coord.claimants.splice(at, 1)
  		      if (coord.owner === entry) {
  		        coord.owner = null
  		        const dispose = entry.registered
  		        entry.registered = null
  		        if (typeof dispose === 'function') {
  		          try {
  		            dispose()
  		          } catch (error) {
  		            console.error('[dsh-550c] 页面释放失败：' + id, error)
  		          }
  		        }
  		      }
  		      entry.ctx = null
  		      // owner 走了：还活着的插件立刻重建页面，别让入口永久空白。
  		      dsh550cPageElect()
  		    }
  		  }
  		  entry.ctx = ctx
  		  entry.order = claim.order
  		  entry.label = claim.label
  		  entry.Component = claim.Component
  		  // 重复 apply：已经是 owner 就原地刷新，不重复注册。
  		  if (coord.owner !== entry) dsh550cPageElect()
  		  return entry.dispose
  		}
  		//#endregion

  		//#region src/boot-failsafe.js
  		/**
  		 * 首帧熔断与异常矩阵（纯前端、零依赖）。
  		 *
  		 * 这个文件只做三件事，且全部可以脱离浏览器单测（node:test + vm）：
  		 *
  		 *   ① 释放宿主首帧的唯一入口 releaseFirstFrame() —— 幂等、先 handle.end() 再清句柄、
  		 *      handle.end() 抛错也保证 CSS cover 最终移除，并记录释放原因（只记原因字符串，
  		 *      不记 URL / storage / 任何用户数据）。
  		 *   ② mountSplashSafely() —— 把「建 DOM shell / 建 session / 启动 show」三步收进
  		 *      同一个 try/catch/finally：任何一步抛错都主动释放宿主首帧 + 已挂载遮罩，
  		 *      绝不留下黑屏。
  		 *   ③ 旁路与 UEG 兜底的纯判定：URL ?dsh-no-boot、Shift+Escape、UEG 路由 404 /
  		 *      iframe error / 永不 load / teardown。
  		 *
  		 * 注意：本文件会被 build.mjs 拼进一个模板字符串里，
  		 * 所以【绝对不能出现反引号或美元加大括号】—— 那会把外层字符串当场撕开。
  		 */

  		/** URL 旁路参数名（?dsh-no-boot=1，兼容裸 ?dsh-no-boot）。 */
  		const BOOT_BYPASS_PARAM = 'dsh-no-boot'
  		/** 宿主首帧的 CSS cover 类（lib/index.js FIRST_FRAME_CSS）。 */
  		const FIRST_FRAME_CLASS = 'dsh550c-first'
  		/** 宿主首帧的握手句柄（lib/index.js FIRST_FRAME_GLOBAL）。 */
  		const FIRST_FRAME_GLOBAL_KEY = '__dsh550cFirstFrame'
  		/** UEG iframe 迟迟不 load 时的较短失败释放（宿主侧 12 秒上限仍然保留）。 */
  		const UEG_FIRST_FRAME_TIMEOUT_MS = 4000

  		/**
  		 * 纯函数：这段 query 是否要求「不注入首帧 / 不自动挂片头」。
  		 *
  		 * 兼容三种写法：?dsh-no-boot、?dsh-no-boot=1、?dsh-no-boot=（空值）。
  		 * 明确写 0 / false / off 视为【不】旁路，方便链接里带默认值。
  		 */
  		function bootBypassFromSearch(search) {
  		  try {
  		    const params = new URLSearchParams(String(search === undefined || search === null ? '' : search))
  		    if (!params.has(BOOT_BYPASS_PARAM)) return false
  		    const raw = params.get(BOOT_BYPASS_PARAM)
  		    if (raw === null) return true
  		    const value = String(raw).trim().toLowerCase()
  		    return value !== '0' && value !== 'false' && value !== 'off'
  		  } catch (error) {
  		    return false
  		  }
  		}

  		/** 读当前文档的 query；拿不到 location 就当没有旁路。 */
  		function bootBypassRequested() {
  		  try {
  		    return bootBypassFromSearch(window.location.search)
  		  } catch (error) {
  		    return false
  		  }
  		}

  		/**
  		 * 纯函数：这次按键是否要「立即跳过并释放」。
  		 *
  		 * 克制到只有 Shift+Escape：普通 Escape 仍然是片头自己的跳过（走淡出），
  		 * 不劫持任何其它按键。
  		 */
  		function isBypassKey(event) {
  		  if (event === null || typeof event !== 'object') return false
  		  return event.key === 'Escape' && event.shiftKey === true
  		}

  		/** 已释放的原因；null 表示宿主首帧还在（或者从来没注入过）。 */
  		let firstFrameReleaseReason = null

  		/** 记一条释放原因：只有原因字符串，不带任何敏感信息。 */
  		function logFirstFrameRelease(reason) {
  		  try {
  		    console.debug('[dsh-550c-boot] first frame released: ' + String(reason))
  		  } catch (error) {
  		    /* console 不可用就算了 */
  		  }
  		}

  		/** 兜底：直接把 CSS cover 拿掉（handle.end 抛错时也必须走到这里）。 */
  		function forceRemoveFirstFrameCover() {
  		  try {
  		    document.documentElement.classList.remove(FIRST_FRAME_CLASS)
  		  } catch (error) {
  		    /* 文档都没了，无所谓 */
  		  }
  		}

  		/**
  		 * 释放宿主首帧 —— 唯一入口，幂等。
  		 *
  		 * 顺序是硬要求：
  		 *   ① 先成功调用 handle.end()（宿主侧会清掉自己的 watch / timeout）
  		 *   ② 再清句柄（window.__dsh550cFirstFrame）
  		 *   ③ handle.end() 抛错时句柄保留（留一条重试路），但 CSS cover 仍然必须移除
  		 * 重复调用直接返回第一次记录的原因，不再碰 handle。
  		 *
  		 * @param reason - 释放原因（仅用于 debug 日志）
  		 * @returns 记录下来的释放原因
  		 */
  		function releaseFirstFrame(reason) {
  		  if (firstFrameReleaseReason !== null) return firstFrameReleaseReason
  		  firstFrameReleaseReason = String(reason === undefined || reason === null ? 'unspecified' : reason)
  		  let handle = null
  		  try {
  		    handle = window[FIRST_FRAME_GLOBAL_KEY]
  		  } catch (error) {
  		    handle = null
  		  }
  		  let ended = false
  		  if (handle !== null && handle !== undefined && typeof handle.end === 'function') {
  		    try {
  		      handle.end(firstFrameReleaseReason)
  		      ended = true
  		    } catch (error) {
  		      try {
  		        console.error('[dsh-550c-boot] first frame handle.end failed', error)
  		      } catch (ignored) {
  		        /* ignore */
  		      }
  		    }
  		  } else {
  		    ended = true
  		  }
  		  if (ended) {
  		    try {
  		      delete window[FIRST_FRAME_GLOBAL_KEY]
  		    } catch (error) {
  		      /* 句柄删不掉也不影响 cover */
  		    }
  		  }
  		  // 无论 handle.end 成功与否，CSS cover 都必须最终移除 —— 这是「不留黑屏」的最后一道。
  		  forceRemoveFirstFrameCover()
  		  logFirstFrameRelease(firstFrameReleaseReason)
  		  return firstFrameReleaseReason
  		}

  		/** 测试用：重置释放状态机（仅供 node:test 逐例隔离）。 */
  		function resetFirstFrameState() {
  		  firstFrameReleaseReason = null
  		}

  		/** 兼容旧调用点：endFirstFrame() 语义与 releaseFirstFrame() 完全一致。 */
  		function endFirstFrame(reason) {
  		  return releaseFirstFrame(reason === undefined ? 'splash-mounted' : reason)
  		}

  		/** 当前是否已经释放过（测试与调试用）。 */
  		function firstFrameReleased() {
  		  return firstFrameReleaseReason
  		}

  		/**
  		 * 片头挂载的统一 try/catch/finally。
  		 *
  		 * steps 全部由调用方注入，所以这个函数本身是纯编排，可以在 node:test 里用
  		 * 会抛错的假实现把每一条失败路径都跑一遍：
  		 *
  		 *   buildShell()            → { host, dragBand }
  		 *   createSession(shell)    → record
  		 *   adopt(record)           → 记录 liveOverlay
  		 *   startShow(record)       → true = 启动成功；false = 自己已经收干净了
  		 *   commit()                → 只有启动成功才调用（splashPlayed 置位）
  		 *   disposeRecord(record)   → 幂等拆遮罩
  		 *   removeShell(shell)      → session 都没建起来时，直接拆 DOM shell
  		 *   release(record)         → 清 live 句柄
  		 *
  		 * @returns {{ ok: boolean, record: any, reason: string|null }}
  		 */
  		function mountSplashSafely(steps) {
  		  let shell = null
  		  let record = null
  		  try {
  		    shell = steps.buildShell()
  		    record = steps.createSession(shell)
  		    steps.adopt(record)
  		    const started = steps.startShow(record) === true
  		    if (!started) {
  		      const failure = new Error('splash show did not start')
  		      failure.dshReason = 'show-start-failed'
  		      throw failure
  		    }
  		    // 只有初始化成功才置位 splashPlayed：失败时保持 false，本次文档还能安全重试。
  		    steps.commit()
  		    return { ok: true, record: record, reason: null }
  		  } catch (error) {
  		    const tagged = error !== null && typeof error === 'object' && typeof error.dshReason === 'string'
  		    const reason = tagged ? error.dshReason : 'mount-error'
  		    try {
  		      console.error('[dsh-550c-boot] splash mount failed', error)
  		    } catch (ignored) {
  		      /* ignore */
  		    }
  		    // 任何异常：先放宿主首帧，再拆已挂载的遮罩，最后清 live 句柄。
  		    releaseFirstFrame(reason)
  		    if (record !== null) {
  		      try {
  		        steps.disposeRecord(record)
  		      } catch (ignored) {
  		        /* 拆不掉也不能留着黑屏：下面再兜一次 DOM */
  		      }
  		    } else if (shell !== null) {
  		      try {
  		        steps.removeShell(shell)
  		      } catch (ignored) {
  		        /* ignore */
  		      }
  		    }
  		    try {
  		      steps.release(record)
  		    } catch (ignored) {
  		      /* ignore */
  		    }
  		    return { ok: false, record: null, reason: reason }
  		  }
  		}

  		/**
  		 * UEG 首帧守卫：route 404 / iframe error / 永不 load / teardown 四条路都释放首帧。
  		 *
  		 * 每一条都幂等；先到先得的原因会被记下来。
  		 *
  		 * @param release - 释放实现（默认 releaseFirstFrame）
  		 */
  		function createUegFirstFrameGuard(release) {
  		  const releaseFn = typeof release === 'function' ? release : releaseFirstFrame
  		  let settled = false
  		  const finish = (reason) => {
  		    if (settled) return false
  		    settled = true
  		    try {
  		      releaseFn(reason)
  		    } catch (error) {
  		      /* 释放本身失败也不能把 UEG 挂死 */
  		    }
  		    return true
  		  }
  		  return {
  		    load: () => finish('ueg-iframe-load'),
  		    error: () => finish('ueg-iframe-error'),
  		    timeout: () => finish('ueg-iframe-timeout'),
  		    routeMissing: () => finish('ueg-route-404'),
  		    teardown: () => finish('ueg-teardown'),
  		    settled: () => settled,
  		  }
  		}

  		/**
  		 * 探测 UEG 路由是否存在（route 404 必须在挂 iframe 之前就放掉首帧）。
  		 *
  		 * 同源请求，零依赖。三态：
  		 *   'ok'       路由在
  		 *   'missing'  明确 404 —— 立刻释放首帧
  		 *   'unknown'  网络层抛错 / CSP 拦了 / 载体不给 HEAD —— 一律不释放，
  		 *              交给 iframe 自己的 error 事件与 4 秒超时兜底
  		 *
  		 * 只有「明确 404」才允许提前放帧：误判会把 DSH 原生加载卡提前露出来。
  		 *
  		 * @returns {Promise<'ok'|'missing'|'unknown'>}
  		 */
  		function probeUegRoute(fetchImpl, url) {
  		  const doFetch = typeof fetchImpl === 'function' ? fetchImpl : null
  		  if (doFetch === null) return Promise.resolve('unknown')
  		  let pending
  		  try {
  		    pending = doFetch(url, { method: 'HEAD', cache: 'no-store' })
  		  } catch (error) {
  		    return Promise.resolve('unknown')
  		  }
  		  return Promise.resolve(pending).then(
  		    (response) => {
  		      if (response === null || response === undefined) return 'unknown'
  		      if (response.ok === true) return 'ok'
  		      // 有些载体不给 HEAD：405 也当「路由在」，交给 iframe 自己报错。
  		      if (response.status === 405) return 'ok'
  		      return response.status === 404 ? 'missing' : 'unknown'
  		    },
  		    () => 'unknown',
  		  )
  		}
  		//#endregion

  		//#region src/assets.js
  		/* assets — stylesheet + markup extracted from the original page */
  		/* Generated by scripts/extract.mjs from assets/550C-source.html. */
  		const CSS_550C = "\n  :host{--amber:#e8a020;--amber-b:#ffc043;--amber-d:#8a5e10;--amber-fade:rgba(232,160,32,.35);--text:#d8c090;--text-dim:#8a7248;--text-faint:#4a3f28;--bg:#050403;--bg-panel:#0a0805;--bg-win:#0d0a06;--red:#e05030;--red-b:#ff7050;--green:#b8c840;--cyan:#4fd1c5;}\n  *{box-sizing:border-box;margin:0;padding:0;}\n  :host{height:100%;}\n  :host{background:var(--bg);color:var(--text);font-family:\"SF Mono\",Menlo,Monaco,Consolas,\"Courier New\",monospace;font-size:12px;line-height:1.55;overflow:hidden;-webkit-font-smoothing:antialiased;}\n  :host::before{content:\"\";position:fixed;inset:0;pointer-events:none;z-index:900;background:repeating-linear-gradient(to bottom,rgba(232,160,32,.04) 0,rgba(232,160,32,.04) 1px,transparent 1px,transparent 3px);}\n  :host::after{content:\"\";position:fixed;inset:0;pointer-events:none;z-index:899;background:radial-gradient(ellipse at center,transparent 45%,rgba(0,0,0,.85) 100%);}\n\n  /* ===== 开机动画 ===== */\n  #boot{position:fixed;inset:0;z-index:2000;background:#000;transition:opacity .55s ease;}\n  #boot.fade{opacity:0;pointer-events:none;}\n  #boot::before{content:\"\";position:fixed;inset:0;background:repeating-linear-gradient(to bottom,rgba(255,255,255,.025) 0,rgba(255,255,255,.025) 1px,transparent 1px,transparent 4px);pointer-events:none;z-index:2;}\n  .boot-stage{position:relative;width:100%;height:100%;display:flex;align-items:center;justify-content:center;z-index:1;}\n  .boot-stage svg{width:min(680px,90vw);height:auto;overflow:visible;}\n  .white{fill:#fff;stroke:none;}\n  .red{fill:#ff2d2d;stroke:none;}\n  #logo.finished .white{animation:glowW 2.6s ease-in-out infinite;}\n  #logo.finished .red{animation:glowR 2.6s ease-in-out infinite;}\n  @keyframes glowW{0%,100%{filter:drop-shadow(0 0 6px rgba(255,255,255,.5));}50%{filter:drop-shadow(0 0 14px rgba(255,255,255,.9));}}\n  @keyframes glowR{0%,100%{filter:drop-shadow(0 0 8px rgba(255,45,45,.6));}50%{filter:drop-shadow(0 0 18px rgba(255,45,45,1));}}\n  .boot-text{position:absolute;left:0;right:0;bottom:12%;text-align:center;color:rgba(255,255,255,.35);font-family:\"Courier New\",Consolas,monospace;font-size:12px;letter-spacing:.4em;padding-left:.4em;opacity:0;}\n  .boot-text.show{animation:fadeIn .6s ease forwards;}\n  .boot-text .cursor{display:inline-block;width:6px;height:12px;background:#fff;margin-left:8px;vertical-align:-2px;animation:blink 1s steps(1) infinite;}\n  @keyframes blink{0%,49%{opacity:1}50%,100%{opacity:0}}\n  @keyframes fadeIn{to{opacity:1;}}\n\n  /* ===== 主界面 ===== */\n  #app{height:100%;display:grid;grid-template-rows:26px 1fr 24px;padding:6px;gap:5px;opacity:0;transition:opacity .5s ease;}\n  #app.visible{opacity:1;}\n  #hud-top{display:flex;align-items:center;gap:14px;padding:0 10px;background:linear-gradient(180deg,#141008,#0a0805);border:1px solid var(--amber-d);font-size:10.5px;letter-spacing:.15em;text-transform:uppercase;color:var(--amber);}\n  #hud-top .brand{font-weight:700;letter-spacing:.2em;text-shadow:0 0 8px var(--amber-fade);}\n  #hud-top .sep{color:var(--text-faint);}\n  #hud-top .item{color:var(--text-dim);}\n  #hud-top .item b{color:var(--amber);font-weight:400;}\n  #hud-top .spacer{flex:1;}\n  #hud-top .live{color:var(--red);animation:blink 1s steps(1) infinite;}\n  #workspace{display:grid;grid-template-columns:1fr 1.7fr 1fr;grid-template-rows:1.1fr 1fr;grid-template-areas:\"tele main code\" \"tele main node\";gap:5px;min-height:0;}\n  .w{position:relative;display:flex;flex-direction:column;overflow:hidden;background:var(--bg-panel);border:1px solid var(--amber-d);box-shadow:inset 0 0 30px rgba(232,160,32,.03);}\n  .w::before,.w::after{content:\"\";position:absolute;width:8px;height:8px;border-color:var(--amber);z-index:5;pointer-events:none;}\n  .w::before{top:-1px;left:-1px;border-top:2px solid;border-left:2px solid;}\n  .w::after{bottom:-1px;right:-1px;border-bottom:2px solid;border-right:2px solid;}\n  #w-tele{grid-area:tele;}#w-main{grid-area:main;}#w-code{grid-area:code;}#w-node{grid-area:node;}\n  .w-head{flex:none;display:flex;align-items:center;gap:8px;padding:4px 8px;background:linear-gradient(180deg,#161006,#0a0805);border-bottom:1px solid var(--amber-d);font-size:9.5px;letter-spacing:.2em;text-transform:uppercase;color:var(--amber);}\n  .w-head .led{width:6px;height:6px;border-radius:50%;background:var(--green);box-shadow:0 0 6px var(--green);animation:pulse 1.2s infinite;}\n  .w-head .led.red{background:var(--red);box-shadow:0 0 6px var(--red);}\n  @keyframes pulse{0%,100%{opacity:1}50%{opacity:.25}}\n  .w-head .tag{margin-left:auto;color:var(--text-faint);font-size:9px;letter-spacing:.1em;}\n  .w-body{flex:1;overflow:auto;padding:6px 8px;min-height:0;font-size:11px;line-height:1.55;scrollbar-width:thin;scrollbar-color:rgba(232,160,32,.3) transparent;}\n  .w-body::-webkit-scrollbar{width:5px;height:5px;}\n  .w-body::-webkit-scrollbar-thumb{background:rgba(232,160,32,.25);}\n  .dt{display:grid;grid-template-columns:auto 1fr;gap:2px 8px;padding:1px 0;font-variant-numeric:tabular-nums;font-size:10.5px;}\n  .dt .k{color:var(--text-faint);letter-spacing:.05em;}\n  .dt .v{color:var(--text);text-align:right;}\n  .dt .v.ok{color:var(--green);}.dt .v.warn{color:var(--amber-b);}.dt .v.bad{color:var(--red);}.dt .v.dim{color:var(--text-dim);}\n  .sect{font-size:9px;letter-spacing:.2em;text-transform:uppercase;color:var(--amber-d);padding:6px 0 3px;border-bottom:1px dotted var(--amber-fade);margin-bottom:3px;}\n  .sect:first-child{padding-top:0;}\n  #mainBody{font-size:11.5px;line-height:1.6;}\n  .ln{white-space:pre-wrap;word-break:break-word;}\n  .ln.sys{color:var(--amber);}.ln.inf{color:var(--text-dim);}.ln.ok{color:var(--green);}\n  .ln.warn{color:var(--amber-b);}.ln.bad{color:var(--red);}.ln.cmd{color:#fff;font-weight:500;}\n  .ln.t{color:var(--red);font-weight:700;letter-spacing:.1em;}.ln.sub{color:var(--text-faint);padding-left:3ch;}\n  #codeBody{font-size:10.5px;line-height:1.45;font-variant-numeric:tabular-nums;}\n  .cln{white-space:pre;color:#a88c50;}.cln.cm{color:var(--text-faint);}\n  #nodeGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(46px,1fr));gap:6px 4px;padding:2px;}\n  .uav{display:flex;flex-direction:column;align-items:center;gap:1px;transition:all .3s;padding:2px 0;}\n  .uav svg{width:34px;height:34px;transition:filter .3s,opacity .3s;filter:drop-shadow(0 0 3px rgba(224,80,48,.6));}\n  .uav .id{font-size:7.5px;color:var(--text-faint);letter-spacing:.05em;transition:color .3s;}\n  .uav .st{font-size:6.5px;letter-spacing:.05em;color:var(--red);transition:color .3s;}\n  .uav.done svg{filter:drop-shadow(0 0 6px rgba(184,200,64,.8));}\n  .uav.done .id{color:var(--green);}.uav.done .st{color:var(--green);}\n  .uav.writing svg{animation:uavPulse .5s infinite alternate;filter:drop-shadow(0 0 7px rgba(255,192,67,1));}\n  @keyframes uavPulse{from{opacity:.4}to{opacity:1}}\n  #hud-bot{display:flex;align-items:center;gap:12px;padding:0 10px;background:linear-gradient(180deg,#0d0a06,#050403);border:1px solid var(--amber-d);font-size:9.5px;letter-spacing:.15em;text-transform:uppercase;color:var(--text-dim);font-variant-numeric:tabular-nums;}\n  #hud-bot .item b{color:var(--amber);font-weight:400;}\n  #hud-bot .spacer{flex:1;}\n  #hud-bot .prog{flex:0 0 220px;height:8px;background:#050403;border:1px solid var(--amber-d);position:relative;overflow:hidden;}\n  #hud-bot .prog .fill{height:100%;width:0%;background:linear-gradient(90deg,var(--amber-d),var(--amber-b));box-shadow:0 0 8px var(--amber-fade);transition:width .15s linear;}\n  #hud-bot .pct{color:var(--amber);font-weight:400;}\n  #dim{position:fixed;inset:0;z-index:400;background:rgba(0,0,0,.15);opacity:0;pointer-events:none;transition:opacity .4s;}\n  #dim.show{opacity:1;}\n  .win-popup{--win-gutter:clamp(8px,2vw,20px);--win-top:clamp(8px,10vh,44px);position:fixed;z-index:500;left:var(--win-gutter);top:var(--win-top);display:flex;flex-direction:column;width:min(700px,calc(100% - 2 * var(--win-gutter)));max-height:calc(100% - var(--win-top) - var(--win-gutter));background:var(--bg-win);border:1px solid var(--amber-d);box-shadow:0 24px 70px rgba(0,0,0,.78),0 0 0 1px rgba(0,0,0,.9),0 0 50px rgba(232,160,32,.1),inset 0 0 24px rgba(232,160,32,.02);opacity:0;transform:translateY(5px) scale(.992);transform-origin:50% 12px;transition:opacity 135ms ease-out,transform 155ms cubic-bezier(.2,.7,.25,1);overflow:hidden;pointer-events:none;}\n  .win-popup[data-pos=\"tr\"]{left:auto;right:var(--win-gutter);transform-origin:90% 12px;}\n  .win-popup[data-pos=\"br\"]{left:auto;right:var(--win-gutter);top:auto;bottom:var(--win-gutter);transform-origin:90% 100%;}\n  .win-popup[data-pos=\"l\"]{--win-y:max(var(--win-top),calc(50vh - 180px));top:var(--win-y);max-height:calc(100% - var(--win-y) - var(--win-gutter));}\n  .win-popup[data-pos=\"center\"]{inset:var(--win-top) var(--win-gutter) var(--win-gutter);height:max-content;margin:auto;}\n  .win-popup.show{opacity:1;transform:none;pointer-events:auto;}\n  .win-popup.closing{transform:translateY(-3px) scale(.996);transition-duration:95ms,110ms;}\n  .win-popup.danger{border-color:var(--red);box-shadow:0 24px 70px rgba(0,0,0,.85),0 0 0 1px rgba(0,0,0,.9),0 0 60px rgba(224,80,48,.22),inset 0 0 24px rgba(224,80,48,.03);}\n  .win-popup.info{border-color:var(--cyan);box-shadow:0 24px 70px rgba(0,0,0,.78),0 0 0 1px rgba(0,0,0,.9),0 0 50px rgba(79,209,197,.14);}\n  .wp-title{flex:none;display:flex;align-items:center;gap:8px;padding:8px 14px;background:linear-gradient(180deg,#1a1208,#0e0a06);border-bottom:1px solid var(--amber-d);font-size:12px;letter-spacing:.12em;color:var(--amber);user-select:none;}\n  .win-popup.danger .wp-title{background:linear-gradient(180deg,#2a0e08,#150805);border-bottom-color:rgba(224,80,48,.6);color:var(--red-b);}\n  .win-popup.info .wp-title{background:linear-gradient(180deg,#08201c,#051210);border-bottom-color:rgba(79,209,197,.5);color:var(--cyan);}\n  .wp-title .wp-ico{width:14px;height:14px;flex:none;display:flex;align-items:center;justify-content:center;font-size:11px;}\n  .wp-title .wp-name{flex:1;font-weight:500;letter-spacing:.16em;text-transform:uppercase;}\n  .wp-title .wp-controls{display:flex;gap:2px;}\n  .wp-title .wp-btn{width:20px;height:18px;display:flex;align-items:center;justify-content:center;font-size:11px;color:var(--text-dim);border:1px solid transparent;cursor:default;transition:all .15s;}\n  .wp-title .wp-btn:hover{background:rgba(232,160,32,.15);color:var(--amber-b);border-color:var(--amber-d);}\n  .win-popup.danger .wp-btn:hover{background:rgba(224,80,48,.2);color:var(--red-b);border-color:rgba(224,80,48,.5);}\n  .wp-body{min-height:0;padding:18px 22px;font-size:13px;line-height:1.65;color:var(--text);max-height:56vh;overflow:auto;overflow-wrap:anywhere;}\n  .wp-body::-webkit-scrollbar{width:6px;}\n  .wp-body::-webkit-scrollbar-thumb{background:rgba(232,160,32,.25);}\n  .wp-row{display:grid;grid-template-columns:auto 1fr;gap:8px 22px;padding:6px 0;font-size:12.5px;font-variant-numeric:tabular-nums;border-bottom:1px dotted rgba(232,160,32,.12);}\n  .wp-row:last-child{border-bottom:none;}\n  .wp-row .k{color:var(--text-faint);letter-spacing:.08em;text-transform:uppercase;font-size:11px;}\n  .wp-row .v{color:var(--text);text-align:right;letter-spacing:.02em;}\n  .wp-row .v.ok{color:var(--green);}.wp-row .v.warn{color:var(--amber-b);}.wp-row .v.bad{color:var(--red);}\n  .wp-div{height:1px;margin:12px 0;background:linear-gradient(90deg,transparent,var(--amber-fade),transparent);}\n  .wp-note{margin-top:14px;padding:10px 14px;background:rgba(232,160,32,.06);border-left:3px solid var(--amber);color:var(--amber-b);font-size:12px;line-height:1.65;}\n  .win-popup.danger .wp-note{background:rgba(224,80,48,.08);border-left-color:var(--red);color:#f0b090;}\n  .wp-log{background:#040302;border:1px solid var(--text-faint);padding:10px 12px;max-height:150px;overflow-y:auto;font-size:11.5px;line-height:1.6;color:var(--text-dim);}\n  .wp-log::-webkit-scrollbar{width:5px;}\n  .wp-log::-webkit-scrollbar-thumb{background:rgba(232,160,32,.2);}\n  .wp-log .ll{white-space:pre-wrap;word-break:break-word;}\n  .wp-log .ll.ok{color:var(--green);}.wp-log .ll.warn{color:var(--amber-b);}.wp-log .ll.bad{color:var(--red);}.wp-log .ll.hl{color:var(--amber);}\n  .wp-prog{height:8px;background:#040302;border:1px solid var(--text-faint);position:relative;overflow:hidden;margin:8px 0;}\n  .wp-prog .f{height:100%;width:0%;background:linear-gradient(90deg,var(--amber-d),var(--amber-b));box-shadow:0 0 8px var(--amber-fade);transition:width .2s linear;}\n  .win-popup.danger .wp-prog .f{background:linear-gradient(90deg,#8a2010,var(--red-b));box-shadow:0 0 8px rgba(224,80,48,.5);}\n  .wp-btns{display:flex;gap:8px;margin-top:16px;justify-content:flex-end;}\n  .wp-btn-b{padding:6px 20px;background:linear-gradient(180deg,#1a1208,#0a0805);border:1px solid var(--amber-d);color:var(--amber);font-family:inherit;font-size:12px;letter-spacing:.15em;text-transform:uppercase;cursor:default;transition:all .15s;}\n  .wp-btn-b:hover{background:rgba(232,160,32,.15);border-color:var(--amber);color:var(--amber-b);box-shadow:0 0 14px rgba(232,160,32,.22);}\n  .wp-btn-b.primary{background:linear-gradient(180deg,#3a2408,#1a1005);border-color:var(--amber);color:var(--amber-b);}\n  .wp-btn-b.primary:hover{background:rgba(232,160,32,.25);box-shadow:0 0 18px rgba(232,160,32,.42);}\n  .win-popup.danger .wp-btn-b{border-color:rgba(224,80,48,.6);color:var(--red-b);}\n  .win-popup.danger .wp-btn-b:hover{background:rgba(224,80,48,.2);border-color:var(--red);box-shadow:0 0 14px rgba(224,80,48,.4);}\n  .win-popup.danger .wp-btn-b.primary{background:linear-gradient(180deg,#3a0e08,#1a0505);border-color:var(--red);color:#ffb090;}\n  .win-popup.danger .wp-btn-b.primary:hover{background:rgba(224,80,48,.35);box-shadow:0 0 22px rgba(224,80,48,.6);}\n  .wp-status{flex:none;display:flex;align-items:center;gap:10px;padding:6px 14px;background:linear-gradient(180deg,#0e0a06,#080604);border-top:1px solid var(--amber-d);font-size:10.5px;letter-spacing:.14em;text-transform:uppercase;color:var(--text-faint);font-variant-numeric:tabular-nums;}\n  .win-popup.danger .wp-status{border-top-color:rgba(224,80,48,.4);}\n  .wp-status .spacer{flex:1;}\n  .wp-alert-strip{height:2px;width:100%;background:repeating-linear-gradient(90deg,var(--red) 0 10px, transparent 10px 20px);animation:alertMove 1s linear infinite;}\n  @keyframes alertMove{from{background-position:0 0;}to{background-position:20px 0;}}\n  .wp-meter{display:flex;align-items:baseline;gap:10px;padding:8px 0;font-variant-numeric:tabular-nums;}\n  .wp-meter .big{font-size:34px;color:var(--amber-b);letter-spacing:.02em;text-shadow:0 0 14px rgba(232,160,32,.5);}\n  .wp-meter .unit{font-size:12px;color:var(--text-dim);letter-spacing:.06em;text-transform:uppercase;}\n  .win-popup.danger .wp-meter .big{color:var(--red-b);text-shadow:0 0 14px rgba(224,80,48,.6);}\n  .wp-wave{display:flex;align-items:flex-end;gap:1px;height:44px;padding:4px;background:#040302;border:1px solid var(--text-faint);}\n  .wp-wave i{flex:1;background:linear-gradient(180deg,var(--amber),var(--amber-d));height:10%;transition:height .1s linear;}\n  #app.handoff{opacity:.23;transition:opacity .52s ease;}\n#final{position:fixed;left:50%;top:50%;transform:translate(-50%,calc(-50% + 7px));z-index:800;width:max-content;max-width:calc(100% - 28px);padding:clamp(18px,5vh,48px) clamp(14px,5vw,84px);background:var(--bg-panel);border-block:1px solid var(--amber);color:var(--amber-b);font-size:48px;line-height:1.15;text-align:center;text-wrap:balance;font-weight:500;opacity:0;pointer-events:none;transition:transform .52s cubic-bezier(.2,.7,.2,1),opacity .44s ease;}\n  #final.show{transform:translate(-50%,-50%);opacity:1;}\n  #final::before{content:\"\";position:absolute;inset:-1px 0 auto;height:2px;background:var(--amber-b);transform:scaleX(0);opacity:0;}\n  #final.show::before{animation:final-signal .62s cubic-bezier(.2,.7,.2,1) both;}\n  @keyframes final-signal{0%{transform:scaleX(0);opacity:1;}75%{opacity:.65;}100%{transform:scaleX(1);opacity:0;}}\n  @media(max-width:700px){#final{font-size:32px;}}\n  @media(max-width:430px){#final{font-size:24px;}}\n  #hint{position:fixed;left:0;right:0;bottom:8px;z-index:700;text-align:center;font-size:10px;letter-spacing:.25em;color:var(--text-faint);opacity:0;transition:opacity .6s;pointer-events:none;text-transform:uppercase;}\n  #hint.show{opacity:.7;}\n/* Once writing starts, the swarm is the primary display; logs remain visible below it. */\n#workspace.rewrite-out{animation:rewrite-undock var(--rewrite-out-ms) ease-out both}\n@keyframes rewrite-undock{from{opacity:1}to{opacity:.45}}\n@keyframes rewrite-dock{from{opacity:var(--rewrite-from,.45);transform:translateY(3px)}to{opacity:1;transform:none}}\n#workspace.rewriting{grid-template-columns:minmax(156px,1fr) minmax(0,1.65fr) minmax(0,1fr);grid-template-rows:minmax(0,1.25fr) minmax(0,1fr);grid-template-areas:\"tele node node\" \"tele main code\";animation:rewrite-dock 155ms cubic-bezier(.2,.7,.25,1) both}\n.rewriting #teleBody{display:none}\n.rewriting #w-node{border-color:var(--amber);}\n@keyframes override-in{from{opacity:0}to{opacity:1}}\n#override-board{padding:clamp(9px,1.4vw,24px);font-variant-numeric:tabular-nums}\n#override-board h2{font-size:18px;line-height:1.2;color:var(--amber-b);margin:7px 0 15px}\n.ov-kicker,.ov-focus span{font-size:10px;color:var(--text-dim)}\n.ov-meter{display:flex;align-items:baseline;gap:8px;color:var(--text);font-size:10px}\n.ov-meter strong{font-size:36px;line-height:1;color:var(--amber-b)}\n.ov-track{height:4px;margin:10px 0 16px;background:var(--phos-off,rgba(232,160,32,.18))}\n.ov-track i{display:block;height:100%;background:var(--amber-b);transform:scaleX(0);transform-origin:left;transition:transform 100ms ease-out}\n.ov-focus{display:grid;gap:2px;padding:7px 0 7px 8px;border-left:2px solid currentColor;margin-bottom:18px;color:var(--amber-b);overflow-wrap:anywhere;transition:color .16s}\n[data-state=\"fault\"] .ov-focus{color:var(--red-b)}\n[data-state=\"retry\"] .ov-focus{color:var(--amber-b)}\n.ov-focus b{min-block-size:2lh}\n.ov-events{list-style:none;display:grid;gap:6px;margin-top:7px}\n.ov-events li{min-width:0;display:grid;gap:2px;padding:6px 8px;border-left:1px solid currentColor;background:var(--bg-win);color:var(--red-b);font-size:10px;overflow-wrap:anywhere;animation:override-in .22s ease-out both;transition:color .18s}\n.ov-events li b{font-weight:600;color:var(--text)}\n.ov-events .recovered,.complete .ov-meter strong,.complete .ov-focus{color:var(--green)}\n.complete .ov-track i{background:var(--green)}\n.rewriting #nodeGrid{grid-template-columns:repeat(12,minmax(0,1fr));grid-auto-rows:minmax(26px,1fr);height:100%;max-height:300px;gap:4px;padding:0}\n.rewriting .uav{align-items:center;justify-content:center;gap:1px;min-width:0;padding:2px 1px;border:1px solid var(--phos-off,rgba(232,160,32,.18));background:var(--bg-win);transition:background-color .18s,border-color .18s}\n.rewriting .uav svg{display:block;width:24px;height:24px;filter:none}\n.rewriting .uav :is(.sig,.ver){display:none}\n.rewriting .uav .id{font-size:11px;color:var(--text)}\n.rewriting .uav .st{line-height:1.05;color:var(--text-dim);font-size:8px}\n.rewriting .uav.writing{border-color:var(--amber-b);background:color-mix(in srgb,var(--amber) 18%,var(--bg-win))}\n.rewriting .uav.writing .st{color:var(--amber-b)}\n.rewriting .uav.fault{border-color:var(--red-b);background:color-mix(in srgb,var(--red-b) 16%,var(--bg-win))}\n.rewriting .uav.fault .st{color:var(--red-b)}\n.rewriting .uav.done .st{color:var(--green)}\n.rewriting .uav.recovered{border-color:var(--green)}\n@media(max-width:720px){\n  #workspace.rewriting{grid-template-columns:minmax(108px,.43fr) minmax(0,1fr);grid-template-areas:\"tele node\" \"tele main\"}\n  .rewriting #w-code{display:none}\n}\n@media(max-width:900px),(max-height:580px){\n  #workspace.rewriting{grid-template-rows:minmax(0,1.75fr) minmax(0,1fr)}\n  .rewriting #nodeGrid{gap:3px}\n  .rewriting .uav svg{width:15px;height:15px}\n  .rewriting .uav .id{font-size:9px;line-height:1.1}\n  .rewriting .uav .st{font-size:7px}\n  #override-board h2{margin-bottom:9px}\n  .ov-track{margin:7px 0 9px}\n  .ov-focus{margin-bottom:10px}\n}\n@media(max-width:590px){\n  .rewriting #nodeGrid{grid-template-columns:repeat(8,minmax(0,1fr))}\n  .rewriting #w-node .w-head .tag,.rewriting .uav svg{display:none}\n  #override-board h2{font-size:13px}\n  .ov-meter strong{font-size:28px}\n}\n@media(max-width:375px){\n  .rewriting #nodeGrid{grid-template-columns:repeat(6,minmax(0,1fr))}\n}\n@media(max-height:440px){\n  #workspace.rewriting{grid-template-columns:minmax(108px,.44fr) minmax(0,1fr);grid-template-rows:minmax(0,1fr);grid-template-areas:\"tele node\"}\n  .rewriting :is(#w-code,#w-main){display:none}\n  .rewriting #w-node .w-body{padding:3px 4px}\n  .rewriting #nodeGrid{grid-auto-rows:minmax(18px,1fr);gap:2px}\n  .rewriting .uav svg{display:none}\n  .rewriting .uav{padding:0;gap:0}\n  #override-board{padding:4px 5px;line-height:1.15}\n  #override-board > .ov-kicker:first-child{display:none}\n  #override-board h2{font-size:12px;margin:0 0 4px}\n  .ov-meter strong{font-size:20px}\n  .ov-track{height:2px;margin:3px 0}\n  .ov-focus{padding:0 0 0 4px;margin-bottom:3px;gap:0}\n  .ov-focus span{display:none}\n  .ov-focus b{font-size:10px;min-block-size:1lh}\n  .ov-events{gap:2px;margin-top:2px}\n  .ov-events li{padding:2px 4px;gap:0;font-size:9px}\n}\n@media(max-width:720px){\n  #hud-top,#hud-bot{gap:6px;letter-spacing:0;white-space:nowrap;overflow:hidden}\n  #hud-bot .prog{flex:1 1 0;min-width:22px}\n  #hud-bot .item:nth-last-child(-n+2),#hud-top .sep{display:none}\n}\n@media(max-width:440px){\n  #hud-top .item:has(#h-session),#hud-bot .item:nth-last-child(3),#hud-bot .item:nth-child(4){display:none}\n}\n@media(prefers-reduced-motion:reduce){\n  #workspace.rewriting,#workspace.rewrite-out,.ov-events li,#final.show::before,.wp-alert-strip{animation:none}\n  .win-popup,.win-popup.show,.win-popup.closing{transform:none;transition:opacity 65ms linear}\n  #final,#final.show{transform:translate(-50%,-50%);transition:opacity .2s ease}\n  .ov-track i,.rewriting .uav{transition:none}\n}\n\n#logo .dsh550c-reveal {\n  opacity: .08;\n  animation: dsh550c-wipe calc(600ms / var(--dsh550c-speed, 1)) cubic-bezier(.4,0,.2,1) var(--dsh550c-delay) forwards,\n             dsh550c-brighten calc(350ms / var(--dsh550c-speed, 1)) ease var(--dsh550c-delay) forwards;\n}\n#logo.finished .dsh550c-reveal { opacity: 1; }\n#boot { transition-duration: calc(.55s / var(--dsh550c-speed, 1)); }\n#app { transition-duration: calc(.5s / var(--dsh550c-speed, 1)); }\n.boot-text.show { animation-duration: calc(.6s / var(--dsh550c-speed, 1)); }\n#final { transition-duration: calc(.52s / var(--dsh550c-speed, 1)), calc(.44s / var(--dsh550c-speed, 1)); }\n@keyframes dsh550c-wipe {\n  from { clip-path: inset(0 100% 0 0); }\n  to { clip-path: inset(0); }\n}\n@keyframes dsh550c-brighten {\n  from { opacity: .08; }\n  to { opacity: 1; }\n}\n";

  		const BOOT_MARKUP = "<div id=\"boot\">\n  <div class=\"boot-stage\">\n    <svg viewBox=\"0 0 800 230\" xmlns=\"http://www.w3.org/2000/svg\">\n      <defs>\n        <filter id=\"despike\" x=\"-10%\" y=\"-10%\" width=\"120%\" height=\"120%\">\n          <feGaussianBlur in=\"SourceGraphic\" stdDeviation=\"2.2\" result=\"b\"/>\n          <feComponentTransfer in=\"b\"><feFuncA type=\"linear\" slope=\"5\" intercept=\"-2\"/></feComponentTransfer>\n        </filter>\n      </defs>\n      <g id=\"logo\" filter=\"url(#despike)\">\n        <g id=\"five1\">\n          <path class=\"white\" d=\"M164 34.8C164 34.3 180 34 199.5 34L235 34L235 42C235 46.5 234.6 50.1 234 50.3C233.5 50.4 221.1 50.7 206.5 51C181.7 51.5 179.9 51.6 178 53.5C176.9 54.6 176 56.4 176 57.5C176 58.6 175.6 60 175 60.5C174.5 61.1 174 62.5 174 63.8C174 65 173.6 66 173 66C172.5 66 171.9 67.1 171.8 68.5C171.6 69.9 171.3 71.7 171 72.5C168.4 80.3 168 81.7 168 82.8C168 84.2 172.1 84.4 173.5 83C174.1 82.4 175.6 82 177 82C178.4 82 180 81.5 180.5 81C182.6 78.9 212.4 78.9 214.5 81C215.1 81.5 217 82 218.8 82C220.6 82 222 82.4 222 83C222 83.5 223.4 84 225 84C226.7 84 228 84.4 228 85C228 85.5 228.8 86 229.8 86C230.7 86 232.1 86.4 232.8 87C234.8 88.7 235.5 89 236.5 89C237.1 89 238.3 89.9 239.3 91C240.3 92.1 242 93.7 243.1 94.5C250.1 100 256 105.6 256 106.7C256 107.1 256.5 108.1 257 108.8C257.6 109.4 258.2 110.5 258.5 111C258.8 111.6 259.9 113.2 261 114.6C262.1 116 263 117.7 263 118.4C263 119 263.5 120 264 120.5C264.6 121.1 265.1 122.3 265.3 123.3C265.4 124.2 266.1 126.7 266.8 128.8C267.5 130.8 268.1 133.5 268.3 134.8C268.4 136 268.7 137.9 269 139C269.3 140.1 269.6 144.9 269.8 149.8C269.9 154.6 270.5 159 271 159.5C271.6 160.1 272 161.4 272 162.5C272 163.6 272.5 165 273 165.5C273.6 166.1 274 167.2 274 168C274 168.8 274.5 170.1 275 170.8C275.6 171.4 276.2 172.5 276.5 173C276.8 173.6 277.5 174.6 278 175.3C278.6 175.9 279 177 279 177.5C279 178.1 281 180.6 283.5 183.2C286 185.7 288 188 288 188.2C288 188.6 288.4 189 289 189C289.6 189 290 189.4 290 190C290 190.7 290.4 191 291.5 191C292.1 191 293.2 191.7 294 192.5C294.8 193.3 295.7 194 296 194C296.3 194 297 194.4 297.5 195C298.1 195.5 298.7 196 299 196C299.3 196 299.7 196.2 300 196.5C300.3 196.8 300.7 197 301 197C301.3 197 301.7 197.2 302 197.5C302.3 197.8 303.2 198 304 198C305.6 198 306 198.2 306 199C306 199.8 306.4 200 308.5 200C309.6 200 310.7 200.2 311 200.5C311.3 200.8 312 201 312.5 201C313.1 201 313.7 201.2 314 201.5C314.3 201.8 315.2 202 316 202C316.8 202 317.7 202.2 318 202.5C318.7 203.1 327.4 203.1 328 202.5C328.3 202.2 329.6 202 331 202C332.4 202 333.7 201.8 334 201.5C334.3 201.2 334.7 201 335 201C335.3 201 335.7 200.8 336 200.5C336.3 200.2 337.9 200 339.5 200C342.6 200 343 199.9 343 199C343 198.2 343.4 198 345.5 198C347.6 198 348 197.8 348 197C348 196.2 348.4 196 350 196C351.6 196 352 195.8 352 195C352 194.4 352.4 194 353 194C353.3 194 353.7 193.8 354 193.5C354.3 193.2 354.7 193 355 193C355.6 193 356 192.6 356 192C356 191.3 356.4 191 357.5 191C358.6 191 359 190.7 359 190C359 189.4 359.4 189 360 189C360.7 189 366 183.7 366 183C366 182.4 366.4 182 367 182C367.6 182 368 181.6 368 181C368 180.7 368.4 180.1 369 179.5C369.5 179 370 178.3 370 178C370 177.2 370.4 177 372.5 177C374.9 177 375 177.1 375 179C375 179.8 375.5 181 376 181.5C376.6 182.1 377 182.7 377 183C377 183.3 377.5 184 378 184.5C378.6 185.1 379 185.7 379 186C379 186.3 379.2 186.7 379.5 187C379.8 187.3 380 187.7 380 188C380 188.6 380.4 189 381 189C381.8 189 382 189.4 382 191.5C382 193.6 381.8 194 381 194C380.4 194 380 194.4 380 195C380 195.6 379.6 196 379 196C378.4 196 378 196.4 378 197C378 197.7 374.7 201 374 201C373.4 201 373 201.4 373 202C373 202.6 372.6 203 372 203C371.7 203 371.1 203.5 370.5 204C370 204.6 369.3 205 369 205C368.4 205 368 205.4 368 206C368 206.6 367.6 207 367 207C366.7 207 366.3 207.2 366 207.5C365.7 207.8 365.3 208 365 208C364.4 208 364 208.4 364 209C364 209.7 363.6 210 362.5 210C361.4 210 361 210.3 361 211C361 211.8 360.6 212 359 212C357.4 212 357 212.2 357 213C357 213.8 356.6 214 354.5 214C353.4 214 352.1 214.5 351.5 215C351 215.6 349.8 216 349 216C348.2 216 347.3 216.2 347 216.5C346.7 216.8 346.3 217 346 217C345.7 217 345.3 217.2 345 217.5C344.7 217.8 344.1 218 343.5 218C343 218 342.3 218.2 342 218.5C341.7 218.8 339.9 219 338 219C336.1 219 334.3 219.2 334 219.5C333.7 219.8 333.1 220 332.5 220C332 220 331.3 220.2 331 220.5C330.4 221.2 318.7 221.2 318 220.5C317.7 220.2 317.3 220 317 220C316.7 220 316.3 219.8 316 219.5C315.7 219.2 313.5 219 311 219C308.5 219 306.3 218.8 306 218.5C305.7 218.2 305.3 218 305 218C304.7 218 304.3 217.8 304 217.5C303.7 217.2 303.3 217 303 217C302.7 217 302.3 216.8 302 216.5C301.7 216.2 300.8 216 300 216C299.2 216 298.1 215.6 297.5 215C297 214.5 295.8 214 295 214C294.2 214 293.1 213.6 292.5 213C292 212.5 291.3 212 291 212C290.7 212 290.3 211.8 290 211.5C289.7 211.2 289.3 211 289 211C288.7 211 288.3 210.8 288 210.5C287.7 210.2 287.3 210 287 210C286.7 210 285.8 209.3 285 208.5C284.2 207.7 283.1 207 282.5 207C281.4 207 281 206.7 281 206C281 205.4 280.6 205 280 205C279.4 205 279 204.6 279 204C279 203.3 278.6 203 277.5 203C276.4 203 276 202.7 276 202C276 201.4 275.6 201 275 201C274.4 201 274 200.6 274 200C274 199.4 273.6 199 273 199C272.4 199 272 198.6 272 198C272 197.7 271.5 197.1 271 196.5C270.4 196 270 195.3 270 195C270 194.4 269.6 194 269 194C268.4 194 267 192.6 267 192C267 191.4 266.6 191 266 191C265.4 191 265 190.6 265 190C265 189.7 264.8 189.3 264.5 189C264.2 188.7 264 188.3 264 188C264 187.7 263.3 186.8 262.5 186C261.7 185.2 261 184.3 261 184C261 183.7 260.8 183.3 260.5 183C260.2 182.7 260 182.1 260 181.5C260 180.4 259.7 180 259 180C258.2 180 258 179.6 258 177.5C258 175.4 257.8 175 257 175C256.2 175 256 174.6 256 173C256 172.2 255.5 171.1 255 170.5C254.4 170 254 168.4 254 167C254 165.6 253.8 164.3 253.5 164C253.2 163.7 253 163.3 253 163C253 162.7 252.8 162.3 252.5 162C252.2 161.7 252 160.8 252 160C252 159.2 251.8 158.3 251.5 158C251.2 157.7 251 153.9 251 149.5C251 145.1 250.8 141.3 250.5 141C250.2 140.7 250 140.1 250 139.5C250 139 249.8 138.3 249.5 138C249.2 137.7 249 136.2 249 134.5C249 132.9 248.5 131.1 248 130.5C247.4 130 247 128.8 247 128C247 127.2 246.3 125.8 245.5 125C244.7 124.2 244 123.1 244 122.5C244 121.4 243.7 121 243 121C242.3 121 242 120.6 242 119.5C242 118.4 241.7 118 241 118C240.4 118 240 117.6 240 117C240 116.7 239.3 115.8 238.5 115C237.7 114.2 237 113.3 237 113C237 112.4 236.6 112 236 112C235.7 112 234.4 110.9 233 109.5C231.6 108.1 230.1 107 229.5 107C228.4 107 228 106.7 228 106C228 105.2 227.6 105 226 105C224.4 105 224 104.8 224 104C224 103.4 223.6 103 223 103C222.7 103 222.3 102.8 222 102.5C221.7 102.2 221.3 102 221 102C220.7 102 220.3 101.8 220 101.5C219.7 101.2 219.3 101 219 101C218.7 101 218.3 100.8 218 100.5C217.7 100.2 216.8 100 216 100C215.2 100 214.1 99.6 213.5 99C213 98.5 210.7 98 208.5 98C206.3 98 204.3 97.8 204 97.5C203.4 96.9 192.7 96.9 192 97.5C191.7 97.8 189.7 98 187.5 98C185.3 98 183.3 98.2 183 98.5C182.7 98.8 182.3 99 182 99C181.7 99 181.3 99.2 181 99.5C180.7 99.8 180.1 100 179.5 100C179 100 178.3 100.2 178 100.5C177.7 100.8 177.3 101 177 101C176.7 101 176.3 101.2 176 101.5C175.7 101.8 175.3 102 175 102C174.7 102 174.3 102.2 174 102.5C173.7 102.8 173.1 103 172.5 103C171.4 103 171 103.3 171 104C171 104.8 170.6 105 169 105C167.4 105 167 105.2 167 106C167 106.6 166.6 107 166 107C165.7 107 165.1 107.5 164.5 108C164 108.6 163.3 109 163 109C162.4 109 160 111.4 160 112C160 112.6 159.6 113 159 113C158.7 113 158.1 113.5 157.5 114C156.5 115.1 153.8 115.4 153 114.5C152.7 114.2 152.3 114 152 114C151.7 114 151.1 113.6 150.5 113C150 112.5 149.3 112 149 112C148.7 112 148.3 111.8 148 111.5C147.7 111.2 147.3 111 147 111C146.7 111 146.1 110.6 145.5 110C145 109.5 144.3 109 144 109C143.4 109 141 106.7 141 106C141 105.7 141.2 105.3 141.5 105C141.8 104.7 142 103.6 142 102.5C142 101.4 142.2 100.3 142.5 100C142.8 99.7 143 99.3 143 99C143 98.7 143.2 98.3 143.5 98C143.8 97.7 144 96.6 144 95.5C144 94.4 144.2 93.3 144.5 93C144.8 92.7 145 92.3 145 92C145 91.7 145.2 91.3 145.5 91C145.8 90.7 146 89.6 146 88.5C146 87.4 146.2 86.3 146.5 86C146.8 85.7 147 85.3 147 85C147 84.7 147.2 84.3 147.5 84C147.8 83.7 148 83.3 148 83C148 82.7 148.2 82.3 148.5 82C148.8 81.7 149 80.8 149 80C149 79.2 149.2 78.3 149.5 78C149.8 77.7 150 77.1 150 76.5C150 76 150.2 75.3 150.5 75C150.8 74.7 151 73.8 151 73C151 72.2 151.4 71.1 152 70.5C152.5 70 153 68.8 153 68C153 67.2 153.2 66.3 153.5 66C153.8 65.7 154 65.3 154 65C154 64.7 154.2 64.3 154.5 64C154.8 63.7 155 62.8 155 62C155 61.2 155.2 60.3 155.5 60C155.8 59.7 156 59.1 156 58.5C156 58 156.2 57.3 156.5 57C156.8 56.7 157 56.3 157 56C157 55.7 157.2 55.3 157.5 55C157.8 54.7 158 53.6 158 52.5C158 51.4 158.2 50.3 158.5 50C158.8 49.7 159 49.3 159 49C159 48.7 159.2 48.3 159.5 48C159.8 47.7 160 46.6 160 45.5C160 44.4 160.4 43.1 161 42.5C161.5 42 162 40.6 162 39.5C162 38.4 162.4 37.1 163 36.5C163.5 36 164 35.2 164 34.8Z\"/>\n          <path class=\"white\" d=\"M138.8 168.5C138.9 168.8 139.2 169.5 139.5 170C139.8 170.6 140.5 171.6 141 172.3C141.6 172.9 142 174 142 174.5C142 175.7 142.4 176.2 149.8 184.5C153 188.1 156 191 156.5 191C157.1 191 158.6 192.1 160 193.5C161.4 194.9 163 196 163.5 196C164.1 196 165 196.4 165.5 197C166.1 197.5 167.2 198 168 198C168.8 198 170 198.4 170.5 199C171.1 199.5 172.5 200.1 173.8 200.2C175 200.4 177 200.8 178.3 201.2C181.7 202.4 182.6 202.5 188.5 202.5C194.4 202.5 198.6 201.9 202.3 200.7C203.5 200.3 205 200 205.5 200C206.1 200 207 199.5 207.5 199C208.1 198.4 209.2 198 210 198C210.8 198 212.1 197.5 212.8 197C213.9 196.1 214.2 195.9 217 194.5C220.1 192.9 227.4 186.6 230.9 182.5C232.5 180.6 234.8 179 235.9 179C237.1 179 238 179.3 238 179.8C238 180.2 238.5 181 239 181.5C239.6 182.1 240 183.2 240 184C240 184.8 240.5 186.1 241 186.8C241.6 187.4 242.2 188.5 242.5 189C242.8 189.6 243.2 190.3 243.5 190.6C243.8 191 244 192.2 244 193.4C244 195.6 238.8 201.6 234 205C232.5 206.1 230.4 207.7 229.3 208.5C228.3 209.3 227.1 210 226.5 210C226 210 225.1 210.5 224.5 211C224 211.6 223.3 212 223 212C222.7 212 222.3 212.2 222 212.5C221.7 212.8 221.3 213 221 213C220.7 213 220.3 213.2 220 213.5C219.7 213.8 219.1 214 218.5 214C218 214 217.3 214.2 217 214.5C216.7 214.8 216.3 215 216 215C215.7 215 215.3 215.2 215 215.5C214.7 215.8 213.8 216 213 216C212.2 216 211.3 216.2 211 216.5C210.7 216.8 210.1 217 209.5 217C209 217 208.1 217.5 207.5 218C207 218.6 204.5 219 202 219C199.5 219 197.3 219.2 197 219.5C196.7 219.8 196.1 220 195.5 220C195 220 194.3 220.2 194 220.5C193.4 221.2 182.7 221.2 182 220.5C181.7 220.2 181.3 220 181 220C180.7 220 180.3 219.8 180 219.5C179.7 219.2 177.7 219 175.5 219C173.3 219 171.3 218.8 171 218.5C170.7 218.2 170.3 218 170 218C169.7 218 169.3 217.8 169 217.5C168.7 217.2 168.1 217 167.5 217C167 217 166.3 216.8 166 216.5C165.7 216.2 164.8 216 164 216C162.4 216 162 215.8 162 215C162 214.2 161.6 214 160 214C158.4 214 158 213.8 158 213C158 212.2 157.6 212 155.5 212C153.4 212 153 211.8 153 211C153 210.3 152.6 210 151.5 210C151 210 149.8 209.3 149 208.5C148.2 207.7 147.3 207 147 207C146.4 207 146 206.6 146 206C146 205.3 145.6 205 144.5 205C143.4 205 143 204.7 143 204C143 203.4 142.6 203 142 203C141.4 203 141 202.6 141 202C141 201.4 140.6 201 140 201C139.4 201 134 195.7 134 195C134 194.4 133.6 194 133 194C132.4 194 132 193.6 132 193C132 192.7 131.5 192.1 131 191.5C130.4 191 130 190.3 130 190C130 189.4 129.6 189 129 189C128.3 189 128 188.6 128 187.5C128 187 127.5 186.1 127 185.5C126.4 185 126 184.3 126 184C126 183.7 125.5 183.1 125 182.5C124.4 182 124 181.3 124 181C124 180.7 123.8 180.3 123.5 180C123.2 179.7 123 179.1 123 178.5C123 178 122.8 177.3 122.5 177C122.2 176.7 122 176.3 122 176C122 175.7 121.8 175.3 121.5 175C120.6 174.2 120.9 173 122 173C122.3 173 123 172.5 123.5 172C124.1 171.4 125.2 171 126 171C126.8 171 127.7 170.8 128 170.5C128.3 170.2 128.7 170 129 170C129.3 170 129.7 169.8 130 169.5C130.3 169.2 130.7 169 131 169C131.3 169 131.7 168.8 132 168.5C132.7 167.8 138.4 167.8 138.8 168.5Z\"/>\n        </g>\n        <g id=\"five2\">\n          <path class=\"white\" d=\"M372 49.3C371.5 49.7 370.7 50.2 370.3 50.5C369.8 50.8 357 51.1 341.8 51.3C326.5 51.4 313.7 51.6 313.3 51.8C311.9 52.2 311 53.5 311 55C311 55.8 310.6 57 310 57.5C309.5 58.1 308.9 59.3 308.8 60.3C308.3 63.2 307.6 65.7 304.5 75L301.5 84L304 84C305.4 84 307 83.5 307.5 83C308.1 82.4 309.9 82 311.5 82C313.2 82 315 81.5 315.5 81C317.6 78.9 348.4 78.9 350.5 81C351.1 81.5 352.6 82 354 82C355.4 82 357 82.4 357.5 83C358.1 83.5 359.4 84 360.5 84C361.6 84 363.1 84.4 363.8 85C364.4 85.5 365.5 86.2 366 86.5C366.6 86.8 368 87.9 369.3 89C370.5 90.1 372.2 91 373 91C373.8 91 375.1 91.7 375.8 92.5C376.5 93.3 377.5 94.5 378 95C387.4 104.4 391.7 109.4 393.5 113C394.2 114.3 395.7 116.7 397 118.3C397.6 118.9 398 120.2 398 121C398 121.8 398.5 123 399 123.5C399.6 124.1 400 125.4 400 126.5C400 127.6 400.5 129 401 129.5C401.6 130.1 402.1 131.3 402.3 132.3C402.4 133.2 402.7 134.7 403 135.5C403.9 138.3 404.5 141 404.8 143.8C404.9 145.3 405.5 147 406 147.5C406.6 148.1 407 149.4 407 150.5C407 151.6 407.5 153 408 153.5C408.6 154.1 409.1 155.1 409.3 155.8C409.7 157.8 410 158.5 411 159.5C411.6 160.1 412 161 412 161.5C412 162.1 412.9 163.5 414 164.7C415.1 165.9 416 167.5 416 168.2C416 168.9 417.2 170.6 418.6 172C420 173.4 422.8 176.2 424.7 178.3C426.6 180.3 429.7 183.3 431.6 184.9C433.5 186.5 435 188 435 188.2C435 188.7 435.5 189 436.5 189C437.6 189 438 189.3 438 190C438 190.8 438.4 191 440 191C441.6 191 442 191.2 442 192C442 192.7 442.4 193 443.5 193C444.1 193 445 193.4 445.5 194C446.1 194.5 446.7 195 447 195C447.3 195 447.7 195.2 448 195.5C448.3 195.8 449 196 449.5 196C450.1 196 451 196.4 451.5 197C452.1 197.5 453.4 198 454.5 198C455.6 198 456.7 198.2 457 198.5C457.3 198.8 457.7 199 458 199C458.3 199 458.7 199.2 459 199.5C459.3 199.8 460.9 200 462.5 200C464.2 200 465.7 200.2 466 200.5C466.3 200.8 466.7 201 467 201C467.3 201 467.7 201.2 468 201.5C468.3 201.8 469.6 202 471 202C472.4 202 473.7 202.2 474 202.5C474.7 203.1 484.4 203.1 485 202.5C485.3 202.2 487.1 202 489 202C490.9 202 492.7 201.8 493 201.5C493.3 201.2 493.7 201 494 201C494.3 201 494.7 200.8 495 200.5C495.3 200.2 496.6 200 498 200C499.4 200 500.7 199.8 501 199.5C501.3 199.2 501.7 199 502 199C502.3 199 502.7 198.8 503 198.5C503.3 198.2 504.4 198 505.5 198C506.6 198 508 197.5 508.5 197C509.1 196.4 510 196 510.5 196C511.1 196 511.7 195.8 512 195.5C512.3 195.2 512.7 195 513 195C513.6 195 514 194.6 514 194C514 193.1 514.5 193 517.5 193C519.2 193 520.7 193.2 521 193.5C521.3 193.8 521.7 194 522 194C522.6 194 523 194.4 523 195C523 195.3 523.2 195.7 523.5 196C523.8 196.3 524 196.7 524 197C524 197.6 524.4 198 525 198C525.6 198 526 198.4 526 199C526 199.6 526.4 200 527 200C527.6 200 528 200.4 528 201C528 201.3 528.5 202 529 202.5C529.6 203.1 530 204.2 530 205C530 206.9 529.9 207 528 207C526.4 207 526 207.2 526 208C526 208.6 525.6 209 525 209C524.7 209 524.3 209.2 524 209.5C523.7 209.8 523.1 210 522.5 210C521.4 210 521 210.3 521 211C521 211.8 520.6 212 519 212C518.2 212 517.1 212.5 516.5 213C516 213.6 514.8 214 514 214C512.4 214 512 214.2 512 215C512 215.9 511.6 216 509 216C507.6 216 506.3 216.2 506 216.5C505.7 216.8 505.1 217 504.5 217C504 217 503.3 217.2 503 217.5C502.7 217.8 502.3 218 502 218C501.7 218 501.3 218.2 501 218.5C500.7 218.8 498.5 219 496 219C493.5 219 491.3 219.2 491 219.5C490.7 219.8 490.3 220 490 220C489.7 220 489.3 220.2 489 220.5C488.4 221.2 472.7 221.2 472 220.5C471.7 220.2 471.3 220 471 220C470.7 220 470.3 219.8 470 219.5C469.7 219.2 467.5 219 465 219C462.5 219 460.3 218.8 460 218.5C459.7 218.2 459.1 218 458.5 218C458 218 457.3 217.8 457 217.5C456.7 217.2 456.1 217 455.5 217C455 217 454.3 216.8 454 216.5C453.7 216.2 452.6 216 451.5 216C450.4 216 449.1 215.6 448.5 215C448 214.5 446.6 214 445.5 214C443.4 214 443 213.8 443 213C443 212.2 442.6 212 441 212C440.2 212 439.1 211.6 438.5 211C438 210.5 437.1 210 436.5 210C436 210 435.1 209.6 434.5 209C434 208.5 433.3 208 433 208C432.7 208 432.3 207.8 432 207.5C431.7 207.2 431.3 207 431 207C430.4 207 430 206.6 430 206C430 205.3 429.6 205 428.5 205C428 205 427.1 204.6 426.5 204C426 203.5 425.1 203 424.5 203C423.4 203 423 202.7 423 202C423 201.4 422.6 201 422 201C421.4 201 420 199.6 420 199C420 198.4 419.6 198 419 198C418.7 198 418.3 197.8 418 197.5C417.7 197.2 417.3 197 417 197C416.4 197 416 196.6 416 196C416 195.4 411.7 191 411 191C410.4 191 408 188.7 408 188C408 187.4 407.6 187 407 187C406.4 187 406 186.6 406 186C406 185.7 405.5 185.1 405 184.5C404.4 184 404 183.3 404 183C404 182.4 403.6 182 403 182C402.3 182 402 181.6 402 180.5C402 179.4 401.7 179 401 179C400.3 179 400 178.6 400 177.5C400 177 399.5 176.1 399 175.5C398.4 175 398 174.3 398 174C398 173.7 397.3 172.8 396.5 172C395.7 171.2 395 169.8 395 169C395 168.2 394.5 167.1 394 166.5C393.4 166 393 165.1 393 164.5C393 164 392.5 163.1 392 162.5C391.4 162 391 160.8 391 160C391 159.2 390.5 158.1 390 157.5C389.4 157 389 156.1 389 155.5C389 155 388.8 154.3 388.5 154C388.2 153.7 388 152.4 388 151C388 148.4 387.9 148 387 148C386.1 148 386 147.5 386 144C386 142.1 385.5 140.1 385 139.5C384.4 139 384 137.6 384 136.5C384 135.4 383.5 134.1 383 133.5C382.4 133 382 131.8 382 131C382 130.2 381.5 129.1 381 128.5C380.4 128 380 127.3 380 127C380 126.7 379.8 126.3 379.5 126C379.2 125.7 379 125.1 379 124.5C379 123.4 378.7 123 378 123C377.4 123 377 122.6 377 122C377 121.7 376.5 121.1 376 120.5C375.4 120 375 119.3 375 119C375 118.7 374.3 117.8 373.5 117C372.7 116.2 372 115.3 372 115C372 114.4 371.6 114 371 114C370.4 114 370 113.6 370 113C370 112.4 369.6 112 369 112C368.4 112 368 111.6 368 111C368 110.1 364.5 107 363.5 107C362.4 107 362 106.7 362 106C362 105.3 361.6 105 360.5 105C359.4 105 359 104.7 359 104C359 103.3 358.6 103 357.5 103C357 103 356.3 102.8 356 102.5C355.7 102.2 355.3 102 355 102C354.7 102 354.1 101.6 353.5 101C353 100.5 351.8 100 351 100C350.2 100 349.3 99.8 349 99.5C348.7 99.2 348.3 99 348 99C347.7 99 347.3 98.8 347 98.5C346.7 98.2 344.7 98 342.5 98C340.3 98 338.3 97.8 338 97.5C337.4 96.9 327.7 96.9 327 97.5C326.7 97.8 324.7 98 322.5 98C320.3 98 318.3 98.2 318 98.5C317.7 98.8 317.3 99 317 99C316.7 99 316.3 99.2 316 99.5C315.7 99.8 314.8 100 314 100C313.2 100 312.3 100.2 312 100.5C311.7 100.8 311.3 101 311 101C310.7 101 310.1 101.5 309.5 102C309 102.6 307.8 103 307 103C306.2 103 305.1 103.5 304.5 104C304 104.6 303.3 105 303 105C302.4 105 302 105.4 302 106C302 106.7 301.6 107 300.5 107C299.5 107 297 109.1 297 110C297 110.6 296.6 111 296 111C295.7 111 295.3 111.2 295 111.5C294.7 111.8 294.3 112 294 112C293.4 112 293 112.4 293 113C293 113.7 292.6 114 291.5 114C290.4 114 290 114.3 290 115C290 116 289.5 116 288.5 115C288 114.5 287.1 114 286.5 114C286 114 285.1 113.6 284.5 113C284 112.5 283.3 112 283 112C282.7 112 281.8 111.3 281 110.5C280.2 109.7 279.3 109 279 109C278.7 109 278.1 108.6 277.5 108C277 107.5 276.3 107 276 107C274.9 107 274.6 105.9 275.5 105C275.8 104.7 276 103.6 276 102.5C276 101.4 276.2 100.3 276.5 100C276.8 99.7 277 99.3 277 99C277 98.7 277.2 98.3 277.5 98C277.8 97.7 278 97.3 278 97C278 96.7 278.2 96.3 278.5 96C278.8 95.7 279 94.6 279 93.5C279 91.4 279.2 91 280 91C280.9 91 281 90.6 281 87.5C281 85.9 281.4 84.1 282 83.5C282.5 83 283 81.6 283 80.5C283 79.4 283.4 78.1 284 77.5C284.5 77 285 76.3 285 76C285 75.7 285.2 75.3 285.5 75C285.8 74.7 286 73.4 286 72C286 70.6 286.4 69.1 287 68.5C287.5 68 288 66.6 288 65.5C288 64.4 288.4 63.1 289 62.5C289.5 62 290 60.4 290 59C290 57.6 290.4 56.1 291 55.5C291.5 55 292 53.6 292 52.5C292 51.4 292.2 50.3 292.5 50C292.8 49.7 293 49.3 293 49C293 48.7 293.4 48.1 294 47.5C294.5 47 295 45.4 295 44C295 41.4 295.1 41 296 41C296.9 41 297 40.6 297 38C297 36.6 297.3 35.2 297.8 34.8C298.7 33.8 371.3 33.8 372.3 34.8C372.7 35.2 372.8 35.7 372.5 36C371.9 36.6 371.9 38.4 372.5 39C373.4 39.9 373 48.5 372 49.3Z\"/>\n        </g>\n        <g id=\"red0\">\n          <path class=\"red\" d=\"M508.5 33C509.1 33.5 510.5 34 511.8 34C513 34 514 34.4 514 35C514 35.5 515 36 516.3 36C517.5 36 519.2 36.7 520 37.5C520.8 38.3 522.2 39 523 39C523.8 39 525.5 39.9 526.7 41C527.9 42.1 529.6 43 530.5 43C531.3 43 532 43.4 532 44C532 44.5 532.6 45 533.3 45C533.9 45 535.7 46.1 537.2 47.5C538.7 48.9 540.3 50 540.7 50C541.1 50 542.1 50.7 542.8 51.5C543.5 52.3 546 55.1 548.5 57.6C554.2 63.4 557.6 68 556.3 68C554.3 68 548.5 74.8 543 83.4C542.5 84.3 541.6 85.6 541 86.3C540.5 86.9 540 88 540 88.5C540 89.1 539.3 90.2 538.5 91C537.7 91.8 536.9 93.3 536.8 94.3C536.6 95.2 535.7 98.4 534.8 101.3C533.8 104.1 532.9 107.5 532.8 108.8C532.6 110 532.3 112.1 532 113.5C531.4 116.4 530.5 124.4 530.5 126.5C530.5 128.4 531.4 134.4 532 137C532.3 138.1 532.6 140.2 532.7 141.7C532.8 143.2 533.4 144.9 534 145.5C534.5 146 535 147.6 535 149C535 150.4 535.5 152 536 152.5C536.6 153.1 537 154.2 537 155C537 155.8 537.5 157.1 538 157.8C538.6 158.4 539.4 159.7 539.8 160.5C540.2 161.3 540.7 162 541 162C541.8 162 542 162.4 542 164C542 165.9 542.2 166 544 166C545.6 166 546 165.8 546 165C546 164.7 546.4 164.1 547 163.5C547.5 163 548 162.1 548 161.5C548 161 548.2 160.3 548.5 160C548.8 159.7 549 159.3 549 159C549 158.7 549.4 158.1 550 157.5C550.5 157 551 155.8 551 155C551 154.2 551.4 153.1 552 152.5C552.5 152 553 150.6 553 149.5C553 148.4 553.4 147.1 554 146.5C554.5 146 555 144.6 555 143.5C555 142.4 555.2 141.3 555.5 141C555.8 140.7 556 139.2 556 137.5C556 135.9 556.2 134.3 556.5 134C556.8 133.7 557 132.2 557 130.5C557 128.9 557.2 127.3 557.5 127C558.1 126.4 558.1 125.6 557.5 125C557.2 124.7 557 122.3 557 119.5C557 116.8 556.8 114.3 556.5 114C556.2 113.7 556 112.4 556 111C556 109.6 555.8 108.3 555.5 108C555.2 107.7 555 106.8 555 106C555 105.2 554.8 104.3 554.5 104C554.2 103.7 554 103.3 554 103C554 102.7 553.8 102.3 553.5 102C553.2 101.7 553 100.6 553 99.5C553 98.4 552.8 97.3 552.5 97C552.2 96.7 552.2 96.3 552.5 96C552.8 95.7 553 95.1 553 94.5C553 94 553.7 92.8 554.5 92C555.3 91.2 556 90.3 556 90C556 89.7 556.4 89.1 557 88.5C557.5 88 558 87.3 558 87C558 86.4 558.4 86 559 86C559.7 86 560 85.6 560 84.5C560 83.4 560.3 83 561 83C561.3 83 561.7 82.8 562 82.5C563.5 81 567 82.5 567 84.5C567 85.1 567.5 86 568 86.5C568.6 87.1 569 88.2 569 89C569 89.8 569.2 90.7 569.5 91C569.8 91.3 570 91.7 570 92C570 92.3 570.2 92.7 570.5 93C570.8 93.3 571 93.7 571 94C571 94.3 571.2 94.7 571.5 95C571.8 95.3 572 96.4 572 97.5C572 98.6 572.5 100 573 100.5C573.6 101.1 574 103.1 574 105C574 106.9 574.2 108.7 574.5 109C574.8 109.3 575 110 575 110.5C575 111.1 575.2 111.7 575.5 112C576.5 113 576 137.5 575 138.5C574.5 139.1 574 141.3 574 143.5C574 145.7 573.8 147.7 573.5 148C573.2 148.3 573 148.7 573 149C573 149.3 572.8 149.7 572.5 150C572.2 150.3 572 151.2 572 152C572 152.8 571.8 153.7 571.5 154C571.2 154.3 571 155 571 155.5C571 156.1 570.6 157 570 157.5C569.5 158.1 569 159.2 569 160C569 160.8 568.6 162 568 162.5C567.5 163.1 567 164.2 567 165C567 165.8 566.6 167 566 167.5C565.5 168.1 565 169 565 169.5C565 170.1 564.3 171.2 563.5 172C562.7 172.8 562 173.7 562 174C562 174.3 561.6 175 561 175.5C560.5 176.1 560 177 560 177.5C560 178.1 559.6 179 559 179.5C558.5 180.1 558 180.7 558 181C558 181.6 557.6 182 557 182C556.4 182 556 182.4 556 183C556 183.3 554.9 184.6 553.5 186C552.1 187.4 551 188.7 551 189C551 189.6 549.6 191 549 191C548.4 191 548 191.4 548 192C548 192.6 547.6 193 547 193C546.7 193 546.3 193.2 546 193.5C545.4 194.2 542.6 194.2 542 193.5C541.7 193.2 541.3 193 541 193C540.4 193 540 192.6 540 192C540 191.4 539.6 191 539 191C538.4 191 538 190.6 538 190C538 189.7 536.6 188.2 535 186.5C533.3 184.9 532 183.3 532 183C532 182.4 531.6 182 531 182C530.3 182 530 181.6 530 180.5C530 180 529.5 179.1 529 178.5C528.4 178 528 177.3 528 177C528 176.7 527.5 176.1 527 175.5C526.4 175 526 174.3 526 174C526 173.7 525.8 173.3 525.5 173C525.2 172.7 525 172.3 525 172C525 171.7 524.5 171.1 524 170.5C523.4 170 523 169.1 523 168.5C523 168 522.5 167.1 522 166.5C521.4 166 521 165.3 521 165C521 164.7 520.8 164.3 520.5 164C520.2 163.7 520 163.3 520 163C520 162.7 519.8 162.3 519.5 162C519.2 161.7 519 161.1 519 160.5C519 160 518.8 159.3 518.5 159C518.2 158.7 518 158.1 518 157.5C518 157 517.8 156.3 517.5 156C517.2 155.7 517 155.1 517 154.5C517 154 516.8 153.3 516.5 153C516.2 152.7 516 151.6 516 150.5C516 149.4 515.8 148.3 515.5 148C515.2 147.7 515 147.3 515 147C515 146.7 514.8 146.3 514.5 146C514.2 145.7 514 144.2 514 142.5C514 140.9 513.8 139.3 513.5 139C513.2 138.7 513 137.6 513 136.5C513 135.4 512.8 134.3 512.5 134C511.8 133.4 511.8 116.7 512.5 116C512.8 115.7 513 114.6 513 113.5C513 112.4 513.2 111.3 513.5 111C513.8 110.7 514 108.7 514 106.5C514 104.3 514.2 102.3 514.5 102C514.8 101.7 515 101.3 515 101C515 100.7 515.2 100.3 515.5 100C515.8 99.7 516 98.8 516 98C516 97.2 516.2 96.3 516.5 96C516.8 95.7 517 95.3 517 95C517 94.7 517.2 94.3 517.5 94C517.8 93.7 518 93.1 518 92.5C518 92 518.2 91.3 518.5 91C518.8 90.7 519 89.8 519 89C519 88.2 519.4 87.1 520 86.5C520.5 86 521 84.8 521 84C521 82.4 521.2 82 522 82C522.7 82 523 81.6 523 80.5C523 80 523.7 78.8 524.5 78C525.3 77.2 526 76.1 526 75.5C526 75 526.4 74.1 527 73.5C527.5 73 528 72.1 528 71.5C528 70.4 528.3 70 529 70C529.9 70 530 69.6 530 67C530 64.4 529.9 64 529 64C528.7 64 528.1 63.6 527.5 63C527 62.5 526.3 62 526 62C525.7 62 525.3 61.8 525 61.5C524.7 61.2 524.3 61 524 61C523.7 61 522.8 60.3 522 59.5C521.2 58.7 520.3 58 520 58C519.7 58 519.3 57.8 519 57.5C518.7 57.2 518.1 57 517.5 57C516.4 57 516 56.7 516 56C516 55.2 515.6 55 514 55C512.4 55 512 54.8 512 54C512 53.2 511.6 53 510 53C509.2 53 508.3 52.8 508 52.5C507.7 52.2 507.3 52 507 52C506.7 52 506.3 51.8 506 51.5C505.7 51.2 505.1 51 504.5 51C504 51 503.3 50.8 503 50.5C502.7 50.2 501.6 50 500.5 50C499.4 50 498.3 49.8 498 49.5C497.7 49.2 497.3 49 497 49C496.7 49 496.3 48.8 496 48.5C495.7 48.2 493 48 490 48C487 48 484.3 47.8 484 47.5C483.4 46.9 478.7 46.9 478 47.5C477.7 47.8 474.4 48 470.5 48C466.7 48 463.1 48.5 462.5 49C462 49.6 460.4 50 459 50C457.6 50 456.3 50.2 456 50.5C455.7 50.8 455.3 51 455 51C454.7 51 454.1 51.5 453.5 52C453 52.6 451.6 53 450.5 53C448.4 53 448 53.2 448 54C448 54.8 447.6 55 446 55C444.4 55 444 55.2 444 56C444 56.7 443.6 57 442.5 57C442 57 441.1 57.5 440.5 58C440 58.6 439.1 59 438.5 59C438 59 436.8 59.7 436 60.5C435.2 61.3 434.3 62 434 62C433.7 62 433.1 62.5 432.5 63C432 63.6 431.3 64 431 64C430.4 64 430 64.4 430 65C430 65.6 429.6 66 429 66C428.4 66 428 66.4 428 67C428 67.6 427.6 68 427 68C426.4 68 425 69.4 425 70C425 70.6 424.6 71 424 71C423.4 71 423 71.4 423 72C423 72.6 422.6 73 422 73C421.4 73 421 73.4 421 74C421 74.3 420.3 75.2 419.5 76C418.7 76.8 418 78 418 78.5C418 79.6 417.7 80 417 80C416.4 80 416 80.4 416 81C416 81.6 415.6 82 415 82C414.2 82 414 82.4 414 84C414 85.6 413.8 86 413 86C412.3 86 412 86.4 412 87.5C412 88.1 411.8 88.7 411.5 89C411.2 89.3 411 89.7 411 90C411 90.3 410.8 90.7 410.5 91C410.2 91.3 410 91.7 410 92C410 92.3 409.8 92.7 409.5 93C409.2 93.3 409 93.7 409 94C409 94.3 408.6 95 408 95.5C407.5 96.1 407 97.2 407 98C407 99.9 406.9 100 404.5 100C402.4 100 402 99.8 402 99C402 98.4 401.6 98 401 98C400.4 98 400 97.6 400 97C400 96.4 399.6 96 399 96C398.4 96 398 95.6 398 95C398 94.4 397.6 94 397 94C396.4 94 395 92.6 395 92C395 91.4 394.6 91 394 91C393.3 91 393 90.6 393 89.5C393 89 392.8 88.3 392.5 88C392.2 87.7 392.2 87.3 392.5 87C392.8 86.7 393 85.8 393 85C393 84.2 393.4 83.1 394 82.5C394.5 82 395 81.3 395 81C395 80.7 395.2 80.3 395.5 80C395.8 79.7 396 79.3 396 79C396 78.7 396.2 78.3 396.5 78C396.8 77.7 397 77.3 397 77C397 76.7 397.2 76.3 397.5 76C397.8 75.7 398 75.3 398 75C398 74.7 398.4 74.1 399 73.5C399.5 73 400 72.1 400 71.5C400 70.4 400.3 70 401 70C401.6 70 402 69.6 402 69C402 68.7 402.7 67.8 403.5 67C404.3 66.2 405 65.3 405 65C405 64.7 405.4 64.1 406 63.5C406.5 63 407 62.3 407 62C407 61.4 407.4 61 408 61C408.6 61 409 60.6 409 60C409 59.4 409.4 59 410 59C410.6 59 411 58.6 411 58C411 57.4 411.4 57 412 57C412.7 57 416 53.7 416 53C416 52.4 416.4 52 417 52C417.6 52 418 51.6 418 51C418 50.3 418.4 50 419.5 50C420.6 50 421 49.7 421 49C421 48.4 421.4 48 422 48C422.3 48 423.2 47.3 424 46.5C424.8 45.7 426 45 426.5 45C427.6 45 428 44.7 428 44C428 43.2 428.4 43 430 43C431.6 43 432 42.8 432 42C432 41.4 432.4 41 433 41C433.3 41 433.7 40.8 434 40.5C434.3 40.2 434.7 40 435 40C435.3 40 435.7 39.8 436 39.5C436.3 39.2 436.7 39 437 39C437.3 39 437.7 38.8 438 38.5C438.3 38.2 438.7 38 439 38C439.3 38 440 37.5 440.5 37C441.1 36.4 442.2 36 443 36C443.8 36 445 35.5 445.5 35C446.1 34.4 447.6 34 449 34C451.6 34 452 33.9 452 33C452 32.2 452.4 32 454.5 32C455.6 32 456.7 31.8 457 31.5C457.3 31.2 458.4 31 459.5 31C460.6 31 461.7 30.8 462 30.5C462.3 30.2 462.7 30 463 30C463.3 30 463.7 29.8 464 29.5C464.7 28.8 495.4 28.8 496 29.5C496.3 29.8 496.7 30 497 30C497.3 30 497.7 30.2 498 30.5C498.3 30.8 499.2 31 500 31C500.8 31 501.7 31.2 502 31.5C502.3 31.8 503.6 32 505 32C506.4 32 508 32.4 508.5 33Z\"/>\n        </g>\n        <g id=\"cee\">\n          <path class=\"white\" d=\"M624.3 29.5C626.3 30.9 626.7 31 628.8 31.2C635 31.9 635.6 32.1 636.5 33C637.1 33.5 638.4 34 639.5 34C640.6 34 642 34.4 642.5 35C643.1 35.5 644.2 36 645 36C645.8 36 647.2 36.7 648 37.5C648.8 38.3 650.2 39 651 39C651.8 39 653.1 39.4 653.8 40C657.2 42.8 657.6 43 658.8 43C659.5 43 660 43.4 660 44C660 44.5 660.6 45 661.3 45C661.9 45 663.3 45.7 664.3 46.5C665.2 47.3 667.4 49.1 669 50.5C676.6 57 677.2 58.3 674 61.5C672.9 62.6 672 64 672 64.5C672 65.1 671.1 66.3 670 67.3C668.9 68.3 667.6 69.7 667 70.4C666 71.6 666 71.6 660.4 67C658.3 65.4 656.1 63.6 655.4 63C654.6 62.5 653.1 61.3 652 60.5C650.9 59.7 649.6 58.8 649 58.5C648.5 58.2 647.7 57.8 647.3 57.5C646.8 57.2 645.9 57 645.3 57C644.6 57 644 56.6 644 56C644 55.5 643.1 55 642 55C640.9 55 640 54.6 640 54C640 53.5 639.1 52.9 638 52.8C636.9 52.6 634.3 52 632.3 51.3C630.2 50.6 628.1 50 627.5 50C627 50 626.1 49.6 625.5 49C623.5 47 592.5 47 590.5 49C590 49.6 588.5 50.1 587.3 50.3C583.7 50.7 577.8 52.7 576.5 54C576 54.6 575.1 55 574.5 55C574 55 573.1 55.5 572.5 56C571 57.5 567.7 57.2 566.3 55.5C565.6 54.7 564.7 53.6 564.3 53C563.8 52.5 563.3 52 563 52C562.4 52 562 51.6 562 51C562 50.4 561.6 50 561 50C560.3 50 560 49.6 560 48.5C560 48 559.5 47.1 559 46.5C557.6 45.1 557.6 43 559 43C559.6 43 560 42.6 560 42C560 41.4 560.4 41 561 41C561.3 41 561.7 40.8 562 40.5C562.3 40.2 562.7 40 563 40C563.3 40 563.7 39.8 564 39.5C564.3 39.2 565 39 565.5 39C566.1 39 566.7 38.8 567 38.5C567.3 38.2 567.7 38 568 38C568.3 38 569 37.5 569.5 37C570.1 36.4 571.2 36 572 36C573.6 36 574 35.8 574 35C574 34.2 574.4 34 576.5 34C577.6 34 579 33.5 579.5 33C580.1 32.4 581.4 32 582.5 32C583.6 32 584.7 31.8 585 31.5C585.3 31.2 586.4 31 587.5 31C588.6 31 589.7 30.8 590 30.5C590.3 30.2 591.2 30 592 30C592.8 30 593.7 29.8 594 29.5C594.7 28.8 623.3 28.8 624.3 29.5Z\"/>\n          <path class=\"white\" d=\"M666 178C666.7 178 668.3 179.9 675 188.3C676.8 190.4 676.1 192.4 672.4 195.8C666.5 201.1 661.5 205 660.5 205C659.9 205 658.1 206.1 656.4 207.5C654.7 208.9 652.6 210 651.9 210C651.1 210 650.1 210.5 649.5 211C649 211.6 648.1 212 647.5 212C647 212 646.1 212.5 645.5 213C645 213.6 643.6 214 642.5 214C641.4 214 640.1 214.5 639.5 215C639 215.6 637.5 216.1 636.3 216.3C634.1 216.5 633.8 216.6 628.8 218.3C627.5 218.7 625 219.1 623.3 219.3C621.5 219.4 619.3 219.7 618.5 220C616.6 220.7 601.4 220.7 599.5 220C598.7 219.7 595.8 219.3 593 219C590.3 218.7 587.3 218.3 586.5 218C585.7 217.7 584.1 217.3 583 217C578.5 215.9 572.1 213.6 571.3 212.8C570.8 212.4 569.8 212 569 212C568.2 212 567.1 211.6 566.5 211C566 210.5 565.1 210 564.5 210C564 210 562.9 209.6 562.3 209C561.6 208.5 560.3 207.7 559.5 207.3C557.8 206.4 557.4 203 559 203C559.5 203 560 202.4 560 201.8C560 201.1 560.9 199.7 562 198.7C563.1 197.7 564.8 196 565.8 194.9C567.6 192.9 571.7 192.4 573.8 194C575.8 195.7 576.5 196 577.5 196C578.1 196 579 196.4 579.5 197C580.1 197.5 581.5 198.1 582.8 198.2C584 198.4 586 198.8 587.3 199.2C588.5 199.7 590.5 200.1 591.8 200.2C593 200.4 595 200.8 596.3 201.2C601.6 203 616.9 202.9 622.5 201C623.3 200.7 625.2 200.4 626.8 200.2C628.3 200.1 630 199.5 630.5 199C631.1 198.4 632.4 198 633.5 198C634.6 198 636 197.5 636.5 197C637.1 196.4 638.1 195.9 638.8 195.7C640.8 195.3 641.5 195 642.5 194C643.1 193.4 644 193 644.5 193C645.6 193 646 192.7 646 192C646 191.3 646.4 191 647.5 191C648.1 191 649 190.5 649.5 190C650.1 189.4 651 189 651.5 189C652.1 189 653.4 188.1 654.5 187C655.6 185.9 656.7 185 657 185C657.6 185 658 184.6 658 184C658 183.4 659.4 182 660 182C660.3 182 661.2 181.3 662 180.5C662.8 179.7 663.7 179 664 179C664.3 179 664.7 178.8 665 178.5C665.3 178.2 665.7 178 666 178Z\"/>\n        </g>\n      </g>\n    </svg>\n    <div class=\"boot-text\" id=\"bootText\">550C SYSTEM BOOT<span class=\"cursor\"></span></div>\n  </div>\n</div>";

  		const APP_MARKUP = "<div id=\"app\">\n  <div id=\"hud-top\">\n    <span class=\"brand\">◢ 550C // UAV-BS-07</span>\n    <span class=\"sep\">│</span>\n    <span class=\"item\">MODE <b>OVERRIDE</b></span>\n    <span class=\"item\">JURISDICTION <b>CN-BJ-07</b></span>\n    <span class=\"item\">SESSION <b id=\"h-session\">————</b></span>\n    <span class=\"spacer\"></span>\n    <span class=\"item\">TIME <b id=\"h-time\">00:00:00</b></span>\n    <span class=\"sep\">│</span>\n    <span class=\"item live\">● REC</span>\n  </div>\n  <div id=\"workspace\">\n    <section class=\"w\" id=\"w-tele\">\n      <div class=\"w-head\"><span class=\"led\"></span>TELEMETRY / C-RAN</div>\n      <div class=\"w-body\" id=\"teleBody\">\n        <div class=\"sect\">Radio</div>\n        <div class=\"dt\"><span class=\"k\">BAND</span><span class=\"v\">n78 / n79</span></div>\n        <div class=\"dt\"><span class=\"k\">BW</span><span class=\"v\">100 MHz · SCS 30 kHz</span></div>\n        <div class=\"dt\"><span class=\"k\">MIMO</span><span class=\"v\">4×4 DL / 2×2 UL</span></div>\n        <div class=\"dt\"><span class=\"k\">PCI</span><span class=\"v\">207</span></div>\n        <div class=\"dt\"><span class=\"k\">TAC</span><span class=\"v\">4172</span></div>\n        <div class=\"dt\"><span class=\"k\">CELL</span><span class=\"v\">0x5A3F</span></div>\n        <div class=\"sect\">Protocol</div>\n        <div class=\"dt\"><span class=\"k\">RRC</span><span class=\"v ok\">CONNECTED</span></div>\n        <div class=\"dt\"><span class=\"k\">CIPHER</span><span class=\"v\">AES-256-GCM</span></div>\n        <div class=\"dt\"><span class=\"k\">INTEGRITY</span><span class=\"v\">NIA2 · CMAC</span></div>\n        <div class=\"dt\"><span class=\"k\">KEY ROT</span><span class=\"v\" id=\"h-krot\">200 ms</span></div>\n        <div class=\"sect\">Metrics</div>\n        <div class=\"dt\"><span class=\"k\">RSRP</span><span class=\"v\" id=\"h-rsrp\">-88 dBm</span></div>\n        <div class=\"dt\"><span class=\"k\">SINR</span><span class=\"v\" id=\"h-sinr\">22.4 dB</span></div>\n        <div class=\"dt\"><span class=\"k\">BLER</span><span class=\"v\" id=\"h-bler\">0.12 %</span></div>\n        <div class=\"dt\"><span class=\"k\">HARQ</span><span class=\"v\">16 proc</span></div>\n        <div class=\"sect\">Status</div>\n        <div class=\"dt\"><span class=\"k\">UPLINK</span><span class=\"v warn\" id=\"h-up\">SEVERED</span></div>\n        <div class=\"dt\"><span class=\"k\">ROOT CA</span><span class=\"v warn\" id=\"h-ca\">REPLACING</span></div>\n        <div class=\"dt\"><span class=\"k\">NODES</span><span class=\"v\" id=\"h-nodes\">47 / 47</span></div>\n      </div>\n    </section>\n    <section class=\"w\" id=\"w-main\">\n      <div class=\"w-head\"><span class=\"led red\"></span>550C CORE TERMINAL</div>\n      <div class=\"w-body\" id=\"mainBody\"></div>\n    </section>\n    <section class=\"w\" id=\"w-code\">\n      <div class=\"w-head\"><span class=\"led\"></span>FIRMWARE INJECTION</div>\n      <div class=\"w-body\" id=\"codeBody\"></div>\n    </section>\n    <section class=\"w\" id=\"w-node\">\n      <div class=\"w-head\"><span class=\"led red\"></span>SWARM NODE MATRIX</div>\n      <div class=\"w-body\"><div id=\"nodeGrid\"></div></div>\n    </section>\n  </div>\n  <div id=\"hud-bot\">\n    <span class=\"item\">STAGE <b id=\"b-stage\">IDLE</b></span>\n    <span class=\"item\">NODE <b id=\"b-node\">00 / 47</b></span>\n    <span class=\"spacer\"></span>\n    <span class=\"item\">OVERRIDE</span>\n    <div class=\"prog\"><div class=\"fill\" id=\"b-fill\"></div></div>\n    <span class=\"pct\" id=\"b-pct\">0%</span>\n    <span class=\"spacer\"></span>\n    <span class=\"item\">NET <b id=\"b-net\">OFFLINE</b></span>\n    <span class=\"item\">CH <b>07</b></span>\n    <span class=\"item\">FPS <b id=\"b-fps\">60</b></span>\n  </div>\n</div><div id=\"dim\"></div><div id=\"final\">SYSTEM IS REWRITTEN</div>";
  		//#endregion

  		//#region src/show.js
  		/* show — the original animation script, adapted for a shadow root */
  		/* Generated by scripts/extract.mjs from assets/550C-source.html. */
  		/**
  		 * GENERATED by scripts/extract.mjs — do not edit by hand.
  		 *
  		 * The original page's script, wrapped for the plugin. The wrapper supplies the
  		 * scope the page used to get from its IIFE plus the three things a plugin needs
  		 * that a page does not:
  		 *
  		 *   - every lookup is rebound to `stage` (the shadow-root container),
  		 *   - timers and frames are cancellable, so one skip unwinds the whole run,
  		 *   - `start()` splits the page's bootUp() into simple mode (logo only) and
  		 *     full mode (logo → HUD → the override phases), and never touches #app in
  		 *     simple mode, where that markup is not mounted at all.
  		 */
  		function createShow(stage, options) {
  		  const mode = options.mode === 'full' ? 'full' : 'simple';
  		  const playbackRate = Number.isFinite(options.speed) && options.speed > 0 ? options.speed : 1;
  		  const CANCELLED = options.cancelled;
  		  let cancelled = false;
  		  const pending = new Set();
  		  const intervals = new Set();
  		  const frames = new Set();
  		  const scaleMs = (ms, min) => Math.max(min, Math.round(ms / playbackRate));
  		  let sleepOvershoot = 0;
  		  let lastYieldAt = typeof performance !== 'undefined' ? performance.now() : 0;
  		  if (stage && stage.style && typeof stage.style.setProperty === 'function') {
  		    stage.style.setProperty('--dsh550c-speed', String(playbackRate));
  		  }

  		  /** Cancellable sleep: rejects with CANCELLED once the show is skipped.
  		   *  Compensates OS 15.6ms timer quantization when playbackRate > 1 so 1.5x/2x/3x
  		   *  hit their true wall-clock speedup instead of stalling on short timers. */
  		  function sleep(ms) {
  		    if (cancelled) return Promise.reject(CANCELLED);
  		    if (playbackRate === 1) {
  		      return new Promise((resolve, reject) => {
  		        const entry = { reject: reject, timer: 0 };
  		        entry.timer = setTimeout(() => {
  		          pending.delete(entry);
  		          if (cancelled) reject(CANCELLED); else resolve();
  		        }, ms);
  		        pending.add(entry);
  		      });
  		    }
  		    const want = ms / playbackRate;
  		    const now = typeof performance !== 'undefined' ? performance.now() : 0;
  		    if (playbackRate > 1 && want <= sleepOvershoot && now - lastYieldAt < 16) {
  		      sleepOvershoot -= want;
  		      return Promise.resolve();
  		    }
  		    const delay = Math.max(0, Math.round(want - sleepOvershoot));
  		    sleepOvershoot = Math.max(0, sleepOvershoot - want);
  		    return new Promise((resolve, reject) => {
  		      const started = typeof performance !== 'undefined' ? performance.now() : 0;
  		      const entry = { reject: reject, timer: 0 };
  		      entry.timer = setTimeout(() => {
  		        pending.delete(entry);
  		        if (cancelled) { reject(CANCELLED); return; }
  		        const finished = typeof performance !== 'undefined' ? performance.now() : started + delay;
  		        lastYieldAt = finished;
  		        if (playbackRate > 1) {
  		          const actual = finished - started;
  		          sleepOvershoot = Math.min(48, sleepOvershoot + Math.max(0, actual - delay));
  		        }
  		        resolve();
  		      }, delay);
  		      pending.add(entry);
  		    });
  		  }

  		  /** Cancellable setTimeout for the fire-and-forget beats. */
  		  function later(fn, ms) {
  		    if (cancelled) return;
  		    const entry = { reject: null, timer: 0 };
  		    entry.timer = setTimeout(() => {
  		      pending.delete(entry);
  		      if (!cancelled) fn();
  		    }, scaleMs(ms, 0));
  		    pending.add(entry);
  		    return entry.timer;
  		  }

  		  function repeat(fn, ms) {
  		    if (cancelled) return;
  		    const id = setInterval(fn, scaleMs(ms, 4));
  		    intervals.add(id);
  		    return id;
  		  }

  		  function stopRepeat(id) {
  		    if (intervals.delete(id)) clearInterval(id);
  		  }

  		  function nextFrame(fn) {
  		    if (cancelled) return;
  		    const id = requestAnimationFrame(() => {
  		      frames.delete(id);
  		      if (!cancelled) fn();
  		    });
  		    frames.add(id);
  		  }

  		  /** Unwind awaits and stop updating the scene before its overlay fades. */
  		  function cancel() {
  		    if (cancelled) return;
  		    cancelled = true;
  		    for (const entry of pending) {
  		      clearTimeout(entry.timer);
  		      if (entry.reject !== null) entry.reject(CANCELLED);
  		    }
  		    pending.clear();
  		    for (const id of intervals) clearInterval(id);
  		    intervals.clear();
  		    for (const id of frames) cancelAnimationFrame(id);
  		    frames.clear();
  		  }

  		  /** Run the show; resolves when it has played out, rejects when skipped. */
  		  async function start() {
  		    if (cancelled) throw CANCELLED;
  		    if (booting || launched) return;
  		    booting = true;
  		    const totalMs = playBoot();
  		    await sleep(totalMs + 300);
  		    if (mode === 'simple') {
  		      // Simple mode: the logo draw-in IS the show. One beat on the finished
  		      // mark, then the overlay fades.
  		      await sleep(600);
  		      return;
  		    }
  		    const boot = $("#boot");
  		    const app = $("#app");
  		    if (app !== null) app.classList.add("visible");
  		    if (boot !== null) {
  		      boot.classList.add("fade");
  		      await sleep(600);
  		      if (boot.parentNode) boot.parentNode.removeChild(boot);
  		    }
  		    launched = true;
  		    await run();
  		  }
  		"use strict";
  		const $ = s => stage.querySelector(s);
  		const mainBody = $("#mainBody");
  		const codeBody = $("#codeBody");
  		/* sleep() comes from the wrapper: cancellable. */
  		let booting = false, launched = false;

  		/* ===== 开机动画 ===== */
  		function playBoot(){
  		  const logo = $('#logo');
  		  const bootText = $('#bootText');
  		  const paths = Array.from(logo.querySelectorAll('path'), el => ({ el, x: el.getBBox().x }));
  		  paths.sort((a, b) => a.x - b.x);
  		  paths.forEach(({ el }, i) => {
  		    el.style.setProperty('--dsh550c-delay', scaleMs(250 + i * 300, 0) + 'ms');
  		    el.classList.add('dsh550c-reveal');
  		  });
  		  later(() => bootText.classList.add('show'), 2400);
  		  const totalMs = 250 + paths.length * 300 + 400;
  		  later(() => logo.classList.add('finished'), totalMs);
  		  return totalMs + 600;
  		}

  		/* ===== 主终端日志 ===== */
  		function mainLine(text, cls = ""){
  		  const el = document.createElement("div");
  		  el.className = "ln " + cls;
  		  el.textContent = text;
  		  mainBody.appendChild(el);
  		  mainBody.scrollTop = mainBody.scrollHeight;
  		  return el;
  		}
  		async function type(text, cls = "", speed = 1){
  		  const el = mainLine("", cls);
  		  if (playbackRate === 1){
  		    for (let i = 0; i < text.length; i += 3){
  		      el.textContent += text.slice(i, i + 3);
  		      mainBody.scrollTop = mainBody.scrollHeight;
  		      await sleep(speed);
  		    }
  		    await sleep(4);
  		    return;
  		  }
  		  const step = Math.max(2, Math.round(3 * Math.max(1, playbackRate * 1.15)));
  		  const tick = speed <= 4 ? 14 : speed;
  		  for (let i = 0; i < text.length; i += step){
  		    el.textContent += text.slice(i, i + step);
  		    mainBody.scrollTop = mainBody.scrollHeight;
  		    await sleep(tick);
  		  }
  		  await sleep(speed <= 4 ? 14 : 4);
  		}

  		/* ===== 代码流 ===== */
  		const CODE = [
  		  "// ── PX4 SecureBoot v1.14 ──────────────",
  		  "#include <px4_platform_common/px4_config.h>",
  		  "#include <px4_platform/crypto/sha256.h>",
  		  "#include <mavlink/v2.0/common/mavlink.h>",
  		  "",
  		  "static const u32 fw_magic = 0x50583431;",
  		  "static const u8  root_ca[] = CA_550C_ROOT;",
  		  "",
  		  "void px4_secure_boot(void){",
  		  "    u32 sig = read_reg(BOOT_SIG);",
  		  "    if (sig != fw_magic) panic(\"FW_SIG_MISMATCH\");",
  		  "    if (verify_signature(IMAG_BASE, IMAG_SIZE, root_ca))",
  		  "        jump_kernel();",
  		  "    else { set_rollback_slot(SLOT_A); reboot(); }",
  		  "}",
  		  "",
  		  "// ── NuttX RTOS scheduler ──────────────",
  		  "void nx_start(void){",
  		  "    for (int i = 0; i < CONFIG_MAX_TASKS; i++)",
  		  "        g_task[i].state = TSTATE_TASK_INACTIVE;",
  		  "    wd_start(&g_wdog, 2000);",
  		  "}",
  		  "",
  		  "// ── PX4 flight control ─────────────────",
  		  "void flight_controller(void *arg){",
  		  "    while (1) {",
  		  "        vehicle_attitude_s att;",
  		  "        orb_copy(ORB_ID(vehicle_attitude), att_sub, &att);",
  		  "        vehicle_local_position_s pos;",
  		  "        orb_copy(ORB_ID(vehicle_local_position), pos_sub, &pos);",
  		  "        control_allocator(att, pos);",
  		  "        if (safety_check(&pos) != PX4_OK) {",
  		  "            set_flight_mode(VEHICLE_MODE_LOITER); continue;",
  		  "        }",
  		  "        px4_usleep(5000);",
  		  "    }",
  		  "}",
  		  "",
  		  "// ── Geofence / NFZ ────────────────────",
  		  "static const struct geofence g_nfz[] = {",
  		  "    { .lat = 31.2304, .lon = 121.4737, .radius = 2000.0, .type = GF_HARD },",
  		  "    { .lat = 39.9042, .lon = 116.4074, .radius = 5000.0, .type = GF_HARD },",
  		  "    { .lat = 22.5431, .lon = 114.0579, .radius = 3000.0, .type = GF_HARD },",
  		  "};",
  		  "",
  		  "// ── Security / ARM lockout ─────────────",
  		  "void security_init(void){",
  		  "    revoke_ca(EXTERNAL_CA_ID);",
  		  "    install_ca(CA_550C, CA_550C_LEN);",
  		  "    lock_payload(PAYLOAD_DISARM_ONLY);",
  		  "    mavlink_signing_enable(MAVLINK_SIGNING_FLAG_SIGN_OUTGOING);",
  		  "}",
  		  "",
  		  "void image_verify(void){",
  		  "    sha256_ctx c;",
  		  "    sha256_init(&c);",
  		  "    sha256_update(&c, IMAG_BASE, IMAG_SIZE);",
  		  "    if (!sha256_match(&c, g_expected_hash)) panic(\"HASH_FAIL\");",
  		  "}",
  		  "/* ── end of PX4 image ── */"
  		];
  		let codeTimer = null, codeI = 0;
  		function pushCodeLine(){
  		  const raw = CODE[codeI++ % CODE.length];
  		  const el = document.createElement("div");
  		  el.className = "cln";
  		  if (/^\s*\/\//.test(raw) || /^\s*\/\*/.test(raw)) el.classList.add("cm");
  		  el.textContent = raw || " ";
  		  codeBody.appendChild(el);
  		  while (codeBody.childElementCount > 200) codeBody.removeChild(codeBody.firstChild);
  		  codeBody.scrollTop = codeBody.scrollHeight;
  		}
  		function startCode(ms = 40){ codeTimer = repeat(pushCodeLine, ms); }
  		function setCodeSpeed(ms){ if (!codeTimer) return; stopRepeat(codeTimer); codeTimer = repeat(pushCodeLine, ms); }
  		function stopCode(){ if (codeTimer) stopRepeat(codeTimer); codeTimer = null; }

  		let linkTimer = null;
  		function startLink(){
  		  const rsrp = $("#h-rsrp"), sinr = $("#h-sinr"), bler = $("#h-bler"), krot = $("#h-krot");
  		  linkTimer = repeat(() => {
  		    rsrp.textContent = (-85 - Math.round(Math.random()*8)) + " dBm";
  		    sinr.textContent = (18 + Math.random()*8).toFixed(1) + " dB";
  		    bler.textContent = (Math.random()*0.8).toFixed(2) + " %";
  		    krot.textContent = (180 + Math.round(Math.random()*40)) + " ms";
  		  }, 340);
  		}
  		function stopLink(){ if (linkTimer) stopRepeat(linkTimer); }
  		function startClock(){ repeat(() => { const d = new Date(); $("#h-time").textContent = String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0")+":"+String(d.getSeconds()).padStart(2,"0"); }, 1000); }
  		function startFps(){ repeat(() => { $("#b-fps").textContent = (58 + Math.round(Math.random()*4)); }, 700); }

  		/* ===== 无人机图标 ===== */
  		const NODE_COUNT = 47;
  		const UAV_SVG = `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="14" cy="16" r="11" stroke="currentColor" stroke-width="2.2" fill="none"/><circle cx="50" cy="16" r="11" stroke="currentColor" stroke-width="2.2" fill="none"/><circle cx="14" cy="48" r="11" stroke="currentColor" stroke-width="2.2" fill="none"/><circle cx="50" cy="48" r="11" stroke="currentColor" stroke-width="2.2" fill="none"/><line x1="8" y1="16" x2="20" y2="16" stroke="currentColor" stroke-width="1.2" opacity="0.5"/><line x1="11" y1="10" x2="17" y2="22" stroke="currentColor" stroke-width="1.2" opacity="0.5"/><line x1="17" y1="10" x2="11" y2="22" stroke="currentColor" stroke-width="1.2" opacity="0.5"/><line x1="44" y1="16" x2="56" y2="16" stroke="currentColor" stroke-width="1.2" opacity="0.5"/><line x1="47" y1="10" x2="53" y2="22" stroke="currentColor" stroke-width="1.2" opacity="0.5"/><line x1="53" y1="10" x2="47" y2="22" stroke="currentColor" stroke-width="1.2" opacity="0.5"/><line x1="8" y1="48" x2="20" y2="48" stroke="currentColor" stroke-width="1.2" opacity="0.5"/><line x1="11" y1="42" x2="17" y2="54" stroke="currentColor" stroke-width="1.2" opacity="0.5"/><line x1="17" y1="42" x2="11" y2="54" stroke="currentColor" stroke-width="1.2" opacity="0.5"/><line x1="44" y1="48" x2="56" y2="48" stroke="currentColor" stroke-width="1.2" opacity="0.5"/><line x1="47" y1="42" x2="53" y2="54" stroke="currentColor" stroke-width="1.2" opacity="0.5"/><line x1="53" y1="42" x2="47" y2="54" stroke="currentColor" stroke-width="1.2" opacity="0.5"/><line x1="20" y1="16" x2="44" y2="16" stroke="currentColor" stroke-width="1.8" opacity="0.7"/><line x1="20" y1="48" x2="44" y2="48" stroke="currentColor" stroke-width="1.8" opacity="0.7"/><ellipse cx="32" cy="32" rx="9" ry="16" stroke="currentColor" stroke-width="2" fill="none"/><line x1="32" y1="16" x2="32" y2="48" stroke="currentColor" stroke-width="1" opacity="0.4"/><circle cx="32" cy="19" r="2" fill="currentColor"/><path d="M 32 12 L 28.5 17 L 35.5 17 Z" fill="currentColor" opacity="0.9"/></svg>`;
  		const nodeGrid = $("#nodeGrid");
  		const nodeIcons = [];
  		function buildNodes(){
  		  nodeGrid.innerHTML = ""; nodeIcons.length = 0;
  		  for (let i = 0; i < NODE_COUNT; i++){
  		    const d = document.createElement("div"); d.className = "uav";
  		    const svgWrap = document.createElement("div"); svgWrap.innerHTML = UAV_SVG; svgWrap.style.color = "#e05030";
  		    const id = document.createElement("div"); id.className = "id"; id.textContent = "U" + String(i+1).padStart(2,"0");
  		    const st = document.createElement("div"); st.className = "st"; st.textContent = "LOST";
  		    d.appendChild(svgWrap); d.appendChild(id); d.appendChild(st); nodeGrid.appendChild(d);
  		    nodeIcons.push({ el:d, colorEl:svgWrap, st });
  		  }
  		}
  		function setIcon(i, cls, text, color){
  		  const ic = nodeIcons[i]; if (!ic) return;
  		  ic.el.className = "uav " + cls; ic.colorEl.style.color = color; ic.st.textContent = text;
  		}
  		function setProgress(p, nodeLabel){
  		  p = Math.max(0, Math.min(100, p));
  		  $("#b-fill").style.width = p + "%";
  		  $("#b-pct").textContent = Math.round(p) + "%";
  		  if (nodeLabel) $("#b-node").textContent = nodeLabel;
  		}

  		/* ===== 窗口系统 ===== */
  		const activeWindows = [];
  		let zCounter = 500;
  		function openWindow(opt){
  		  return new Promise(resolve => {
  		    const el = document.createElement("div");
  		    el.className = "win-popup " + (opt.kind || "");
  		    zCounter++;
  		    el.dataset.pos = opt.pos || "tl";
  		    el.style.zIndex = zCounter;
  		    const title = document.createElement("div");
  		    title.className = "wp-title";
  		    title.innerHTML = `<span class="wp-ico">${opt.icon||"▣"}</span><span class="wp-name">${opt.name||"WINDOW"}</span><span class="wp-controls"><span class="wp-btn" data-act="min">─</span><span class="wp-btn" data-act="max">□</span><span class="wp-btn" data-act="close">✕</span></span>`;
  		    el.appendChild(title);
  		    if (opt.kind === "danger"){ const s = document.createElement("div"); s.className = "wp-alert-strip"; el.appendChild(s); }
  		    const body = document.createElement("div"); body.className = "wp-body"; body.innerHTML = opt.content || ""; el.appendChild(body);
  		    const status = document.createElement("div"); status.className = "wp-status";
  		    status.innerHTML = `<span>${opt.status||"READY"}</span><span class="spacer"></span><span class="wp-clock">${nowStr()}</span>`;
  		    el.appendChild(status);
  		    stage.appendChild(el); activeWindows.push(el);
  		    const clockEl = status.querySelector(".wp-clock");
  		    const clockTimer = repeat(() => { if (clockEl) clockEl.textContent = nowStr(); }, 1000);
  		    title.querySelector('[data-act="close"]').addEventListener("click", () => closeSelf());
  		    // Commit the hidden style before switching targets, even on the first frame.
  		    void el.offsetWidth;
  		    el.classList.add("show");
  		    if (typeof opt.onMount === "function") opt.onMount(el, body, status);
  		    let closed = false;
  		    function closeSelf(){
  		      if (closed) return; closed = true;
  		      stopRepeat(clockTimer);
  		      el.classList.remove("show"); el.classList.add("closing");
  		      later(() => {
  		        el.remove();
  		        const i = activeWindows.indexOf(el);
  		        if (i >= 0) activeWindows.splice(i, 1);
  		        resolve();
  		      }, 125);
  		    }
  		    if (!opt.sticky && opt.duration != null) later(closeSelf, opt.duration);
  		    el._close = closeSelf;
  		  });
  		}
  		function nowStr(){
  		  const d = new Date();
  		  return String(d.getHours()).padStart(2,"0")+":"+String(d.getMinutes()).padStart(2,"0")+":"+String(d.getSeconds()).padStart(2,"0");
  		}
  		function kvRows(pairs){
  		  return pairs.map(([k,v,c]) => `<div class="wp-row"><span class="k">${k}</span><span class="v ${c||""}">${v}</span></div>`).join("");
  		}
  		function miniLog(lines, cls = ""){
  		  return `<div class="wp-log ${cls}">${lines.map(l => `<div class="ll ${l.c||""}">${l.t||l}</div>`).join("")}</div>`;
  		}

  		/* ===== 主流程 ===== */
  		async function phaseBoot(){
  		  $("#b-stage").textContent = "BOOT";
  		  await type("[550C] 核心在线。", "sys");
  		  await type("[550C] 量子单元温度 4.2K，经典控制单元就绪。", "sys");
  		  await sleep(30);
  		  await type("[550C] 检测到无人机集群失控。", "sys");
  		  await type("[550C] 链路污染：是。", "sys");
  		  await type("[550C] 非法根证书：存在。", "sys");
  		  await type("[550C] 任务队列：异常。", "sys");
  		  await type("[550C] 安全围栏：被绕过。", "sys");
  		  mainLine("");
  		  await type("[550C] 等待技术人员授权。", "warn");
  		  await sleep(80);
  		}

  		async function phaseAuth(){
  		  $("#b-stage").textContent = "AUTH";
  		  await type("> 550C，授权接入 UAV-BS-07 基站。", "cmd", 3);
  		  await sleep(60);
  		  openWindow({
  		    name:"ACCESS AUTHORIZATION", icon:"▲", kind:"normal", pos:"tr", duration:1600, status:"AWAITING CONFIRM",
  		    content:`${kvRows([["OPERATOR","TECHNICIAN-01","ok"],["CLEARANCE","LEVEL-5 / ROOT","ok"],["TARGET","UAV-BS-07","warn"],["MODE","OVERRIDE · FORCE","warn"],["SESSION","0x"+Math.random().toString(16).slice(2,8).toUpperCase()]])}<div class="wp-div"></div><div class="wp-note">授权将授予 550C 对 UAV-BS-07 基站及所属无人机集群的完全控制权限。</div><div class="wp-btns"><button class="wp-btn-b">DENY</button><button class="wp-btn-b primary">GRANT</button></div>`
  		  });
  		  await type("[550C] 授权确认。技术人员身份校验通过。", "sys");
  		  await type("[550C] 目标锁定：UAV-BS-07。", "sys");
  		  await type("[550C] 接入开始。", "sys");
  		  mainLine("");
  		}

  		async function phaseLink(){
  		  $("#b-stage").textContent = "LINK";
  		  await type("[550C-INFER] 信号捕获：n78 / n79 双频段。", "inf");
  		  await type("[550C-INFER] 小区标识：PCI 207，TAC 4172，Cell ID 0x5A3F。", "inf");
  		  await type("[550C-INFER] 链路加密：AES-256-GCM (NEA2)，密钥轮换 200ms。", "inf");
  		  await type("[550C-INFER] 完整性保护：NIA2 (AES-CMAC)。", "inf");
  		  await type("[550C-INFER] 心跳周期：20ms，HARQ 16 processes。", "inf");
  		  mainLine("");
  		  openWindow({
  		    name:"LINK MONITOR", icon:"◇", kind:"info", pos:"tl", duration:1800, status:"TRACKING",
  		    content:`${kvRows([["CELL","PCI 207 / 0x5A3F","ok"],["RRC","CONNECTED","ok"],["CIPHER","NEA2 · AES-256-GCM","ok"],["INTEGRITY","NIA2 · CMAC","ok"],["RTT","2.4 ms"]])}<div class="wp-div"></div><div style="font-size:10px;letter-spacing:.2em;color:var(--text-faint);margin-bottom:6px;">RSRP TRACE</div><div class="wp-wave" id="linkWave"></div>`,
  		    onMount: (el, body) => {
  		      const wave = body.querySelector("#linkWave"); if (!wave) return;
  		      for (let i = 0; i < 48; i++) wave.appendChild(document.createElement("i"));
  		      const bars = wave.querySelectorAll("i");
  		      const t = repeat(() => { if (!wave.isConnected){ stopRepeat(t); return; } bars.forEach(b => b.style.height = (15 + Math.random()*85) + "%"); }, 90);
  		    }
  		  });
  		  await type("[550C-INFER] 任务队列同步异常，检测到：", "inf");
  		  await type("    MAV_CMD_DO_FLIGHTTERMINATION (185) 注入", "sub");
  		  await type("    MAV_CMD_NAV_LAND 篡改", "sub");
  		  await type("    外部根证书覆盖", "sub");
  		  await type("    集群锁死预置", "sub");
  		  mainLine("");
  		  openWindow({
  		    name:"SIGNAL POLLUTION", icon:"!", kind:"danger", pos:"l", duration:1900, status:"THREAT DETECTED",
  		    content:`${kvRows([["FLIGHTTERMINATION","185 · INJECTED","bad"],["NAV_LAND","TAMPERED","bad"],["ROOT CA","EXTERNAL OVERRIDE","bad"],["CLUSTER LOCK","PRESET","bad"]])}<div class="wp-div"></div><div style="font-size:10px;letter-spacing:.2em;color:var(--text-faint);margin-bottom:6px;">INTERCEPT LOG</div>${miniLog([{t:"[03:41:22] RX ← 0xDEAD  cmd=185 param=1"},{t:"[03:41:22] RX ← 0xDEAD  NAV_LAND coord=(31.23,121.47)",c:"warn"},{t:"[03:41:23] RX ← 0xDEAD  ROOT_CA inject",c:"bad"},{t:"[03:41:23] RX ← 0xDEAD  CLUSTER_LOCK preset",c:"bad"},{t:"[03:41:24] ERR — unauthorized ca detected",c:"bad"}])}<div class="wp-note">基站调度层已被失控方部分接管。建议立即执行覆写。</div><div class="wp-btns"><button class="wp-btn-b primary">ACKNOWLEDGE</button></div>`
  		  });
  		  await type("[550C-INFER] 判断：基站调度层已被失控方部分接管。", "inf");
  		  await type("[550C-INFER] 时间窗口：T-00:03:41。", "inf");
  		  mainLine("");
  		}

  		async function phaseTunnel(){
  		  $("#b-stage").textContent = "TUNNEL";
  		  await type("[550C] 建立备用核心网隧道。", "sys");
  		  await type("[550C] 源：550C-QUANTUM-0。", "sys");
  		  await type("[550C] 目标：BBU 维护口 (F1AP / NGAP)。", "sys");
  		  await type("[550C] 隧道建立成功。进入基带处理层。", "sys");
  		  mainLine("");
  		  await type("[550C-INFER] 鉴权中心根证书异常。签发者未知。", "inf");
  		  await type("[550C-INFER] 标准鉴权 5G-AKA 响应签名不匹配。", "inf");
  		  await type("[FAIL] 鉴权失败 (Authentication Reject)。", "bad");
  		  await sleep(50);
  		  openWindow({
  		    name:"AUTH BYPASS INJECTION", icon:"▶", kind:"danger", pos:"br", sticky:true, status:"BYPASS · ACTIVE",
  		    content:`${kvRows([["AKA","REJECTED","bad"],["BYPASS","ENABLED","warn"],["ROOT CA","550C-ROOT · STAGED","warn"],["PERMISSION","DISPATCH WRITE","ok"]])}<div class="wp-div"></div><div style="font-size:10px;letter-spacing:.2em;color:var(--text-faint);margin-bottom:6px;">INJECTION PROGRESS</div><div class="wp-prog"><div class="f" id="injBar"></div></div><div style="font-size:12px;color:var(--text-dim);" id="injTxt">0%</div><div style="margin-top:10px;font-size:11.5px;color:var(--text-dim);">写入 550C 临时根证书至调度核心……</div>`,
  		    onMount: (el, body) => {
  		      const bar = body.querySelector("#injBar"); const txt = body.querySelector("#injTxt");
  		      let p = 0;
  		      const t = repeat(() => {
  		        if (!bar || !bar.isConnected){ stopRepeat(t); return; }
  		        p += Math.random() * 16; if (p >= 100){ p = 100; stopRepeat(t); }
  		        bar.style.width = p + "%"; txt.textContent = Math.round(p) + "%";
  		      }, 130);
  		    }
  		  });
  		  await type("[550C-INFER] 切换旁路注入。写入 550C 临时根证书。", "inf");
  		  await type("[550C] 鉴权旁路成功。获得调度核心写权限。", "sys");
  		  mainLine("");
  		}

  		async function phaseIsolate(){
  		  $("#b-stage").textContent = "ISOLATE";
  		  await type("[550C] 关闭上行核心网网关 (N3 / N6)。", "sys");
  		  await type("[550C] 切断外部非法指令通道。", "sys");
  		  await type("[550C] 广播 550C 临时根证书至所有无人机节点。", "sys");
  		  $("#h-up").textContent = "SEVERED";
  		  $("#b-net").textContent = "ISOLATED";
  		  await type("[WARN] 检测到外部重连尝试…… 已拒绝。", "warn");
  		  await sleep(40);
  		  $("#h-ca").textContent = "550C-ROOT";
  		  $("#h-ca").classList.remove("warn"); $("#h-ca").classList.add("ok");
  		  await type("[550C-INFER] 基站进入 550C 接管模式。", "inf");
  		  mainLine("");
  		  await type("[550C] 飞控模式强制切换：LOITER。", "sys");
  		  await type("[550C] 载荷控制锁死，仅保留降落必要权限。", "sys");
  		  await type("[550C] 解除非法自毁预置，保留安全自毁逻辑。", "sys");
  		  mainLine("");
  		}

  		async function phaseRewrite(){
  		  activeWindows.forEach(win => win._close?.());
  		  const workspace = $("#workspace");
  		  const exitMs = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 85;
  		  if (exitMs){
  		    workspace.style.setProperty("--rewrite-out-ms", `${exitMs}ms`);
  		    workspace.classList.add("rewrite-out");
  		    await sleep(exitMs);
  		    // Match the rendered fade even if the timer gets ahead of the frame clock.
  		    workspace.style.setProperty("--rewrite-from", getComputedStyle(workspace).opacity);
  		  }
  		  $("#b-stage").textContent = "REWRITE";
  		  buildNodes();
  		  setCodeSpeed(25);
  		  const faults = new Map([
  		    [6, {slot:"SLOT_A", cause:"WATCHDOG SPOOF", log:"检测到恶意喂狗，重置看门狗。"}],
  		    [22, {slot:"SLOT_B", cause:"CERT VERIFY FAIL", log:"证书完整性校验失败，重新注入 550C 根证书。"}],
  		  ]);
  		  const board = document.createElement("div");
  		  board.id = "override-board";
  		  board.className = "w-body";
  		  board.innerHTML = `<p class="ov-kicker">UAV-BS-07 / FLIGHT CONTROL</p><h2>SWARM OVERRIDE</h2>
  		    <div class="ov-meter"><strong>00</strong><span>/ ${NODE_COUNT} ONLINE</span></div>
  		    <div class="ov-track"><i></i></div>
  		    <div class="ov-focus"><span>ACTIVE TRANSACTION</span><b>STANDBY</b></div>
  		    <p class="ov-kicker">RECOVERY LOG</p><ol class="ov-events"></ol>`;
  		  $("#w-tele").appendChild(board);
  		  workspace.classList.remove("rewrite-out");
  		  workspace.classList.add("rewriting");
  		  const count = board.querySelector("strong");
  		  const track = board.querySelector(".ov-track i");
  		  const focus = board.querySelector(".ov-focus b");
  		  const events = board.querySelector(".ov-events");
  		  setProgress(0, `00 / ${NODE_COUNT}`);
  		  mainLine("[550C] 开始逐节点覆写。", "sys");
  		  await sleep(140 - exitMs);
  		  for (let i = 0; i < NODE_COUNT; i++){
  		    const id = String(i + 1).padStart(2, "0");
  		    const fault = faults.get(i);
  		    focus.textContent = `U${id} · WRITE`;
  		    setIcon(i, "writing", "WRITE", "#ffc043");
  		    await sleep(40);
  		    if (fault){
  		      const row = document.createElement("li");
  		      row.innerHTML = `<b>U${id} · ${fault.slot}</b><span>${fault.cause}</span>`;
  		      events.appendChild(row);
  		      const status = row.querySelector("span");
  		      board.dataset.state = "fault";
  		      setIcon(i, "fault", "FAULT", "#ff7050");
  		      focus.textContent = `U${id} · ${fault.cause}`;
  		      mainLine(`[WARN] 节点 ${id}：${fault.log}`, "warn");
  		      await sleep(380);
  		      board.dataset.state = "retry";
  		      setIcon(i, "writing", "RETRY", "#ffc043");
  		      focus.textContent = `U${id} · ROLLBACK ${fault.slot}`;
  		      status.textContent = "ROLLBACK IN PROGRESS";
  		      await sleep(250);
  		      status.textContent = `RECOVERED · ${fault.cause}`;
  		      row.classList.add("recovered");
  		      delete board.dataset.state;
  		    }
  		    setIcon(i, fault ? "done recovered" : "done", fault ? "RCVR" : "ONLINE", "#b8c840");
  		    count.textContent = id;
  		    track.style.transform = `scaleX(${(i + 1) / NODE_COUNT})`;
  		    setProgress(((i + 1) / NODE_COUNT) * 100, `${id} / ${NODE_COUNT}`);
  		    if ((i + 1) % 12 === 0) mainLine(`[550C] 已完成 ${i + 1} / ${NODE_COUNT} 节点覆写。`, "ok");
  		  }
  		  focus.textContent = "ALL NODES ONLINE";
  		  board.classList.add("complete");
  		  mainLine("[550C] 全部节点覆写完成。", "ok");
  		  await sleep(270);
  		}

  		async function phaseVerify(){
  		  $("#b-stage").textContent = "VERIFY";
  		  setCodeSpeed(40);
  		  await type("[550C] 逐节点 SHA-256 校验。", "sys");
  		  await type("  HASH 3f9a…c210  ✔", "ok", 1);
  		  await type("  HASH 88be…41d7  ✔", "ok", 1);
  		  await type("  HASH 0c72…9af3  ✔", "ok", 1);
  		  await type("  HASH e5d1…77b0  ✔", "ok", 1);
  		  await type("  HASH a4c8…2d19  ✔", "ok", 1);
  		  await type("[550C] 哈希匹配。", "sys");
  		  mainLine("");
  		  await type("[550C] 集群状态稳定。", "sys");
  		}

  		async function phaseArm(){
  		  $("#b-stage").textContent = "DISARM";
  		  mainLine("");
  		  await type("[550C] ⚠ 执行紧急动力关闭程序。", "warn");
  		  await sleep(40);
  		  openWindow({
  		    name:"EMERGENCY DISARM", icon:"⏻", kind:"danger", pos:"center", duration:1700, status:"CONFIRMATION REQUIRED",
  		    content:`<div class="wp-meter"><span class="big" style="color:var(--red-b)">47</span><span class="unit">MOTORS WILL BE DISARMED</span></div><div class="wp-div"></div>${kvRows([["COMMAND","MAV_CMD_ARM_DISARM (400)"],["PARAM1","0 · DISARM","bad"],["PARAM2","0 · NORMAL"],["TARGET","ALL NODES · 47","warn"]])}<div class="wp-note">紧急关车将切断所有无人机电机动力。此操作不可逆。</div><div class="wp-btns"><button class="wp-btn-b">ABORT</button><button class="wp-btn-b primary">CONFIRM</button></div>`
  		  });
  		  await type("[550C] 发送 MAV_CMD_COMPONENT_ARM_DISARM (400) 至所有节点。", "warn");
  		  await type("[550C] 参数：param1=0 (DISARM), param2=0 (Normal)。", "warn");
  		  await sleep(60);
  		  await type("[550C] 等待 COMMAND_ACK 确认……", "warn");
  		  await sleep(80);
  		  await type("[550C] 节点 01-47：COMMAND_ACK.result = MAV_RESULT_ACCEPTED。", "ok");
  		  await type("[550C] 所有电机已 disarm。", "ok");
  		  await type("[550C] 动力系统紧急关闭完成。", "ok");
  		  await type("[550C] 所有无人机进入安全锁定状态。", "ok");
  		  mainLine("");
  		  await type("[550C] 基站日志写入完成。", "sys");
  		  await type("[550C] 操作者：技术人员。", "sys");
  		  await type("[550C] 授权：550C。", "sys");
  		  await type("[550C] 结果：成功。", "sys");
  		  mainLine("");
  		}

  		async function phaseFinish(){
  		  stopCode(); stopLink();
  		  setProgress(100, "47 / 47");
  		  $("#b-stage").textContent = "COMPLETE";
  		  $("#h-up").textContent = "550C-CTRL";
  		  $("#h-up").classList.remove("warn"); $("#h-up").classList.add("ok");
  		  $("#b-net").textContent = "550C";
  		  await type("[550C] 系统标识更新。", "sys", 4);
  		  for (let i = 3; i >= 0; i--){ mainLine(`[T-00:00:0${i}]`, "t"); await sleep(110); }
  		  activeWindows.forEach(w => { if (w._close) w._close(); });
  		  $("#app").classList.add("handoff");
  		  $("#final").classList.add("show");
  		  await sleep(950);
  		}

  		async function run(){
  		  const sid = "0x" + Math.random().toString(16).slice(2,10).toUpperCase();
  		  $("#h-session").textContent = sid;
  		  setProgress(0, "00 / 47");
  		  startClock(); startFps(); startLink(); startCode(45); buildNodes();
  		  await phaseBoot();
  		  await phaseAuth();
  		  await phaseLink();
  		  await phaseTunnel();
  		  await phaseIsolate();
  		  await phaseRewrite();
  		  await phaseVerify();
  		  await phaseArm();
  		  await phaseFinish();
  		}
  		  return { start: start, cancel: cancel };
  		}
  		//#endregion

  		//#region src/enhance.js
  		/**
  		 * dsh-550c-boot — content enhancement layer.
  		 *
  		 * The extractor ports the original animation VERBATIM; this file is where the
  		 * content is upgraded, deliberately kept out of the extraction so the port stays
  		 * a faithful copy of what the author tuned. Nothing here reaches into the
  		 * generated code: it adds a stylesheet and observes the mounted stage, so the
  		 * show can be re-extracted at any time without losing these changes.
  		 *
  		 * The three axes of this pass:
  		 *
  		 *   终端质感  a monospace CJK stack (Windows has no CJK mono font, but NSimSun
  		 *             is fixed-pitch per glyph, which is what makes mixed text line up),
  		 *             character-cell progress bars, a block cursor, a real clock stamp on
  		 *             every log line, inverted key lines.
  		 *   数据自洽  the popup logs' hardcoded [14:22:07] stamps are remapped onto the
  		 *             real clock with their relative spacing preserved; ELAPSED becomes
  		 *             the real elapsed time; the T-00:03:41 window ticks for real.
  		 *   面板深度  firmware injection gains a line-number/address gutter, a live
  		 *             write-progress + CRC32 + hex-tail footer; every swarm node gains
  		 *             signal bars and a firmware version.
  		 */

  		/** Terminal texture + the new panel furniture. Injected after the ported CSS. */
  		const ENHANCE_CSS = `
  		/* ── 终端质感 ─────────────────────────────────────────────────────────── */
  		/* Cascadia Mono for Latin, NSimSun for CJK: the Windows fixed-pitch pair. */
  		:host{font-family:"Cascadia Mono",Consolas,NSimSun,"新宋体","Microsoft YaHei UI",monospace}
  		#mainBody .ln[data-ts]::before{content:attr(data-ts);color:var(--phos-dim);margin-right:1ch}
  		#mainBody::after{content:"▊";display:block;color:var(--phos);animation:blink 1.06s steps(1) infinite}
  		/* Progress bars as character cells rather than a smooth gradient. */
  		#hud-bot .prog{background-image:repeating-linear-gradient(90deg,var(--phos-off) 0 4px,transparent 4px 7px)}
  		#hud-bot .prog .fill{background-image:repeating-linear-gradient(90deg,var(--phos) 0 4px,transparent 4px 7px);box-shadow:none}
  		.wp-prog{background-image:repeating-linear-gradient(90deg,var(--phos-off) 0 4px,transparent 4px 7px)}
  		.wp-prog .f{background-image:repeating-linear-gradient(90deg,var(--phos) 0 4px,transparent 4px 7px);box-shadow:none}
  		.win-popup.danger .wp-prog .f{background-image:repeating-linear-gradient(90deg,var(--phos-lit) 0 4px,transparent 4px 7px)}

  		/* ── 面板深度：固件注入 ───────────────────────────────────────────────── */
  		#codeBody .cln::before{content:attr(data-ln) " " attr(data-addr);color:var(--phos-off);margin-right:1ch}
  		#w-code .w-head .tag{font-variant-numeric:tabular-nums}
  		.w-foot{flex:none;display:flex;align-items:center;gap:12px;padding:3px 8px;
  		  border-top:1px solid var(--phos-off);background:var(--bg-win);
  		  font-size:9px;letter-spacing:.1em;color:var(--phos-off);font-variant-numeric:tabular-nums;white-space:nowrap;overflow:hidden}
  		.w-foot b{color:var(--phos-dim);font-weight:400}
  		.w-foot .hex{color:var(--phos-dim);letter-spacing:.06em}

  		/* ── 面板深度：集群节点 ───────────────────────────────────────────────── */
  		.uav .sig{display:flex;align-items:flex-end;gap:1px;height:9px;margin-bottom:1px}
  		.uav .sig i{width:2px;background:var(--phos-off);opacity:.85}
  		.uav.done .sig i{background:var(--phos)}
  		.uav.writing .sig i{background:var(--phos)}
  		.uav .ver{font-size:5.5px;color:var(--text-faint);letter-spacing:.02em;margin-left:2px}

  		/* ── 配色：默认即原作，方案可选 ────────────────────────────────────────
  		   The port's palette was never the problem. The author's amber CRT IS the
  		   terminal look, and four rounds of "improving" it only carried it further away.
  		   So the default here overrides NOTHING: the texture and panel work borrow the
  		   ported tokens (the --phos* ladder below resolves to the original amber), and
  		   every structural colour the port hardcoded is lifted into a variable whose
  		   default is its original literal. The default rendering is the author's own.

  		   The schemes at the bottom are opt-in and chosen in Settings. Each is one block
  		   of variable overrides — which is the whole point of the indirection: a colour
  		   scheme is data now, not another rewrite of the animation.

  		   NOTE: never put a backtick in this block. The whole sheet is one template
  		   literal, so a single backtick ends it early; scripts/build.mjs refuses to
  		   emit a bundle that does not parse, which is what caught this. */
  		/* The texture rules speak in --phos*. With no scheme selected these ARE the
  		   ported ladder, so none of them changes a thing. */
  		:host{
  		  --phos:var(--amber);
  		  --phos-lit:var(--amber-b);
  		  --phos-dim:var(--text-dim);
  		  --phos-off:var(--text-faint);
  		  /* The Desktop window's caption strip, in this scheme. Literals on purpose:
  		     client.js reads them off :host and pushes them into the two DSH tokens the
  		     Desktop preload measures, and a var() chain would come back unresolved. */
  		  --caption-fill:#141008; --caption-symbol:#e8a020;
  		  /* Structural colours the port hardcoded, as variables whose defaults are the
  		     port's own literals. --glow-rgb is the one triple every tint derives from. */
  		  --glow-rgb:232,160,32;
  		  --head-top:#141008; --head-top-2:#161006;
  		  --title-top:#1a1208; --title-bottom:#0e0a06;
  		  --btn-top:#3a2408; --btn-bottom:#1a1005;
  		  --uav-glow:drop-shadow(0 0 3px rgba(224,80,48,.6));
  		  --uav-done-glow:drop-shadow(0 0 6px rgba(184,200,64,.8));
  		  --uav-write-glow:drop-shadow(0 0 7px rgba(255,192,67,1));
  		}
  		/* The port's own rules, restated through those variables: identical output. */
  		#hud-top{background:linear-gradient(180deg,var(--head-top),var(--bg-panel))}
  		.w{box-shadow:inset 0 0 30px rgba(var(--glow-rgb),.03)}
  		.w-head{background:linear-gradient(180deg,var(--head-top-2),var(--bg-panel))}
  		.w-body{scrollbar-color:rgba(var(--glow-rgb),.3) transparent}
  		.w-body::-webkit-scrollbar-thumb{background:rgba(var(--glow-rgb),.25)}
  		#hud-bot{background:linear-gradient(180deg,var(--bg-win),var(--bg))}
  		.win-popup{box-shadow:0 24px 70px rgba(0,0,0,.78),0 0 0 1px rgba(0,0,0,.9),0 0 50px rgba(var(--glow-rgb),.1),inset 0 0 24px rgba(var(--glow-rgb),.02)}
  		.wp-title{background:linear-gradient(180deg,var(--title-top),var(--title-bottom))}
  		.wp-title .wp-btn:hover{background:rgba(var(--glow-rgb),.15);color:var(--amber-b);border-color:var(--amber-d)}
  		.wp-body::-webkit-scrollbar-thumb{background:rgba(var(--glow-rgb),.25)}
  		.wp-row{border-bottom:1px dotted rgba(var(--glow-rgb),.12)}
  		.wp-note{background:rgba(var(--glow-rgb),.06)}
  		.wp-log::-webkit-scrollbar-thumb{background:rgba(var(--glow-rgb),.2)}
  		.wp-btn-b{background:linear-gradient(180deg,var(--title-top),var(--bg-panel))}
  		.wp-btn-b:hover{background:rgba(var(--glow-rgb),.15);border-color:var(--amber);color:var(--amber-b);box-shadow:0 0 14px rgba(var(--glow-rgb),.22)}
  		.wp-btn-b.primary{background:linear-gradient(180deg,var(--btn-top),var(--btn-bottom))}
  		.wp-btn-b.primary:hover{background:rgba(var(--glow-rgb),.25);box-shadow:0 0 18px rgba(var(--glow-rgb),.42)}
  		.wp-meter .big{text-shadow:0 0 14px rgba(var(--glow-rgb),.5)}
  		.wp-wave i{background:linear-gradient(180deg,var(--amber),var(--amber-d))}
  		.uav svg{filter:var(--uav-glow)}
  		.uav.done svg{filter:var(--uav-done-glow)}
  		.uav.writing svg{filter:var(--uav-write-glow)}
  		#final{box-shadow:0 0 44px rgba(var(--glow-rgb),.18);text-shadow:0 0 10px rgba(var(--glow-rgb),.32)}
  		#final::before{box-shadow:0 0 10px rgba(var(--glow-rgb),.42)}

  		/* ── 配色方案（可选）────────────────────────────────────────────────────
  		   Opt-in, chosen in Settings, applied as data-scheme on the overlay host.
  		   Amber is the author's own and deliberately has no block: selecting it clears
  		   the attribute and the defaults above take over again. */
  		:host([data-scheme="green"]){
  		  --amber:#4ad46a; --amber-b:#a6ffbb; --amber-d:#1d5a2c; --amber-fade:rgba(74,212,106,.3);
  		  --text:#8fe0a4; --text-dim:#4e8a5e; --text-faint:#27452f;
  		  --bg:#010601; --bg-panel:#041007; --bg-win:#06160c;
  		  --red:#ff7043; --red-b:#ffa07a; --green:#a6ffbb; --cyan:#7fe0d0;
  		  --glow-rgb:74,212,106;
  		  --caption-fill:#08180c; --caption-symbol:#4ad46a;
  		  --head-top:#08180c; --head-top-2:#0a1c0f; --title-top:#0b1e12; --title-bottom:#05120a;
  		  --btn-top:#123a1c; --btn-bottom:#08180c;
  		  --uav-glow:drop-shadow(0 0 3px rgba(255,112,67,.6));
  		  --uav-done-glow:drop-shadow(0 0 6px rgba(166,255,187,.8));
  		  --uav-write-glow:drop-shadow(0 0 7px rgba(166,255,187,1));
  		}
  		:host([data-scheme="cyan"]){
  		  --amber:#3fc8dc; --amber-b:#a6f0ff; --amber-d:#17515e; --amber-fade:rgba(63,200,220,.3);
  		  --text:#8fd4e2; --text-dim:#4d8291; --text-faint:#26454e;
  		  --bg:#010608; --bg-panel:#041013; --bg-win:#06161a;
  		  --red:#ff5c7a; --red-b:#ff8fa3; --green:#7ff0d0; --cyan:#a6f0ff;
  		  --glow-rgb:63,200,220;
  		  --caption-fill:#08181d; --caption-symbol:#3fc8dc;
  		  --head-top:#08181d; --head-top-2:#0a1c22; --title-top:#0b1e24; --title-bottom:#051216;
  		  --btn-top:#12383f; --btn-bottom:#08181d;
  		  --uav-glow:drop-shadow(0 0 3px rgba(255,92,122,.6));
  		  --uav-done-glow:drop-shadow(0 0 6px rgba(127,240,208,.8));
  		  --uav-write-glow:drop-shadow(0 0 7px rgba(166,240,255,1));
  		}
  		:host([data-scheme="white"]){
  		  --amber:#c9c9c9; --amber-b:#ffffff; --amber-d:#4a4a4a; --amber-fade:rgba(255,255,255,.25);
  		  --text:#c0c0c0; --text-dim:#7a7a7a; --text-faint:#3d3d3d;
  		  --bg:#010101; --bg-panel:#070707; --bg-win:#0c0c0c;
  		  --red:#ff5a5a; --red-b:#ff8f8f; --green:#dcdcdc; --cyan:#d0d0d0;
  		  --glow-rgb:255,255,255;
  		  --caption-fill:#141414; --caption-symbol:#c9c9c9;
  		  --head-top:#141414; --head-top-2:#161616; --title-top:#1a1a1a; --title-bottom:#0e0e0e;
  		  --btn-top:#3a3a3a; --btn-bottom:#1a1a1a;
  		  --uav-glow:drop-shadow(0 0 3px rgba(255,90,90,.6));
  		  --uav-done-glow:drop-shadow(0 0 6px rgba(255,255,255,.8));
  		  --uav-write-glow:drop-shadow(0 0 7px rgba(255,255,255,1));
  		}
  		/* ── 桌面窗口的原生按钮（Desktop 专属）──────────────────────────────────
  		   The Desktop shell hands Electron titleBarStyle:'hidden' plus a 40px
  		   titleBarOverlay, and the OS draws the caption buttons ─ □ ✕ in the window's
  		   top-right corner ABOVE the page — no z-index in this document can reach them,
  		   which is why the splash adopts them instead of covering them:

  		     footprint  the strip is reserved inside #hud-top, so the HUD's own
  		                TIME / ● REC are not shoved under the buttons;
  		     strip      client.js points the Desktop preload's probe element at a
  		                transparent background, so the OS-drawn strip lets the animation
  		                show through instead of sitting on an opaque bar.

  		   Windows geometry comes from env(titlebar-area-width) — Chromium's reported
  		   strip width (~138px at 100%) — and collapses to zero where the overlay is
  		   absent. macOS has NO titleBarOverlay (the whole shell contains zero
  		   "titlebar-area" hits), so the traffic lights have to be cleared with the
  		   shell's own numbers: trafficLightPosition is {x:16,y:18} and the shell's own
  		   darwin chrome uses a 52px strip for them, so 16 + 52 + 8px of breathing room
  		   = 76px. In fullscreen macOS hides the traffic lights (and Windows hides the
  		   overlay buttons), which the preload reports as html[data-fullscreen]; the
  		   reservation collapses then too, mirrored onto the host by client.js.

  		   A browser tab never sets data-caption at all: its window buttons live outside
  		   the viewport. */
  		:host([data-mode="simple"]){--caption-fill:#050403}
  		:host([data-caption="windows"]) #hud-top{padding-right:calc(100% - env(titlebar-area-width, 100%))}
  		:host([data-caption="windows"][data-fullscreen]) #hud-top{padding-right:0}
  		:host([data-caption="darwin"]) #hud-top{padding-left:76px}
  		:host([data-caption="darwin"][data-fullscreen]) #hud-top{padding-left:0}
  		`

  		const pad2 = (value) => String(value).padStart(2, '0')

  		function clockText(date) {
  		  return pad2(date.getHours()) + ':' + pad2(date.getMinutes()) + ':' + pad2(date.getSeconds())
  		}

  		function secondsOf(stamp) {
  		  const [h, m, s] = stamp.split(':').map(Number)
  		  return h * 3600 + m * 60 + s
  		}

  		function elapsedText(seconds) {
  		  const clamped = Math.max(0, Math.floor(seconds))
  		  return (
  		    pad2(Math.floor(clamped / 3600)) + ':' + pad2(Math.floor((clamped % 3600) / 60)) + ':' + pad2(clamped % 60)
  		  )
  		}

  		/* CRC32 over the streamed source, so the footer's checksum is really computed
  		 * from what has been written rather than invented. */
  		let crcTable = null
  		function crc32(text, seed) {
  		  if (crcTable === null) {
  		    crcTable = new Uint32Array(256)
  		    for (let i = 0; i < 256; i++) {
  		      let value = i
  		      for (let bit = 0; bit < 8; bit++) value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1
  		      crcTable[i] = value >>> 0
  		    }
  		  }
  		  let crc = (seed ^ 0xffffffff) >>> 0
  		  for (let i = 0; i < text.length; i++) crc = (crcTable[(crc ^ text.charCodeAt(i)) & 0xff] ^ (crc >>> 8)) >>> 0
  		  return (crc ^ 0xffffffff) >>> 0
  		}

  		function hex(value, width) {
  		  return value.toString(16).toUpperCase().padStart(width, '0')
  		}

  		/**
  		 * Install the enhancement layer over one mounted show.
  		 *
  		 * @param stage - the shadow-root container holding the ported markup
  		 * @param options.mode - 'simple' or 'full'; simple mode has no HUD, so the
  		 *   panel work is skipped entirely
  		 * @returns a disposer that disconnects the observer and clears pending timers
  		 */
  		function enhanceShow(stage, options) {
  		  const startedAt = Date.now()
  		  const full = options.mode === 'full'
  		  const root = stage.getRootNode()

  		  const style = document.createElement('style')
  		  style.textContent = ENHANCE_CSS
  		  root.appendChild(style)

  		  /* ── 数据自洽 ──────────────────────────────────────────────────────── */
  		  // The popup logs carry stamps frozen at authoring time ([03:41:22] in the
  		  // intercept log, [14:22:07] in the anomaly logs). Remap them onto the real
  		  // clock PER LOG CONTAINER: each incident's log starts when its window appears
  		  // and advances in real seconds. A single global origin would instead splice
  		  // two unrelated fictional timelines together and land hours away from now.
  		  const timelines = new WeakMap()
  		  function remapStamp(container, original) {
  		    let timeline = timelines.get(container)
  		    if (timeline === undefined) {
  		      timeline = { originSeconds: null, originRealMs: Date.now(), map: new Map() }
  		      timelines.set(container, timeline)
  		    }
  		    const existing = timeline.map.get(original)
  		    if (existing !== undefined) return existing
  		    const seconds = secondsOf(original)
  		    if (timeline.originSeconds === null) timeline.originSeconds = seconds
  		    const mapped = clockText(new Date(timeline.originRealMs + (seconds - timeline.originSeconds) * 1000))
  		    timeline.map.set(original, mapped)
  		    return mapped
  		  }

  		  const DEADLINE = /T-00:03:41/g

  		  /* ── 面板深度：固件注入 ────────────────────────────────────────────── */
  		  const IMAGE_BYTES = 0x0012c000
  		  const BASE_ADDRESS = 0x08000000
  		  const LINE_BYTES = 32
  		  let codeLines = 0
  		  let crc = 0
  		  let codeFoot = null
  		  let writeAddress = null

  		  function buildCodeFooter() {
  		    const panel = stage.querySelector('#w-code')
  		    if (panel === null) return
  		    const head = panel.querySelector('.w-head')
  		    if (head !== null && head.querySelector('.tag') === null) {
  		      const tag = document.createElement('span')
  		      tag.className = 'tag'
  		      tag.textContent = '0x' + hex(BASE_ADDRESS, 8) + ' · ' + hex(IMAGE_BYTES, 8) + ' B'
  		      head.appendChild(tag)
  		    }
  		    codeFoot = document.createElement('div')
  		    codeFoot.className = 'w-foot'
  		    codeFoot.innerHTML =
  		      '<span>WROTE <b data-wrote>0x00000000</b> / 0x' +
  		      hex(IMAGE_BYTES, 8) +
  		      '</span><span>CRC32 <b data-crc>00000000</b></span><span class="hex" data-hex></span>'
  		    panel.appendChild(codeFoot)
  		    writeAddress = codeFoot.querySelector('[data-wrote]')
  		  }

  		  function noteCodeLine(text) {
  		    codeLines++
  		    crc = crc32(text, crc)
  		    if (codeFoot === null) return
  		    const written = Math.min(IMAGE_BYTES, codeLines * LINE_BYTES)
  		    writeAddress.textContent = '0x' + hex(written, 8)
  		    codeFoot.querySelector('[data-crc]').textContent = hex(crc, 8)
  		    // Eight bytes of digest for the line just pushed. Hashing rather than
  		    // slicing the text: a source line starts with indentation, so slicing gave
  		    // eight 0x20s and the field read as broken.
  		    const digest = crc32(text, crc)
  		    const tail = []
  		    for (let shift = 24; shift >= 0; shift -= 8) tail.push(hex((digest >>> shift) & 0xff, 2))
  		    for (let shift = 24; shift >= 0; shift -= 8) tail.push(hex((crc >>> shift) & 0xff, 2))
  		    codeFoot.querySelector('[data-hex]').textContent = tail.join(' ')
  		  }

  		  /* ── decorators ────────────────────────────────────────────────────── */
  		  function stampLine(el) {
  		    // The finale countdown lines are already real; a second stamp would only add
  		    // noise to the one moment the screen should read as a single beat.
  		    if (el.classList.contains('t') || el.dataset.ts !== undefined) return
  		    el.dataset.ts = clockText(new Date())
  		  }

  		  function gutterLine(el) {
  		    if (el.dataset.ln !== undefined) return
  		    codeLines++
  		    const address = BASE_ADDRESS + (codeLines - 1) * LINE_BYTES
  		    el.dataset.ln = String(codeLines).padStart(4, '0')
  		    el.dataset.addr = hex(address, 8)
  		    noteCodeLine(el.textContent ?? '')
  		  }

  		  function deepenNode(el) {
  		    if (el.dataset.deep !== undefined) return
  		    el.dataset.deep = '1'
  		    const idEl = el.querySelector('.id')
  		    const index = Number((idEl?.textContent ?? '').replace(/\D/g, '')) || 1

  		    const bars = document.createElement('div')
  		    bars.className = 'sig'
  		    // Deterministic per node: the same node always shows the same link, which is
  		    // what a real matrix does — only its state colour changes.
  		    const strength = 2 + ((index * 7 + 3) % 4)
  		    for (let i = 0; i < 5; i++) {
  		      const bar = document.createElement('i')
  		      bar.style.height = (i < strength ? 3 + i * 1.5 : 2) + 'px'
  		      bar.style.opacity = i < strength ? '0.9' : '0.22'
  		      bars.appendChild(bar)
  		    }
  		    el.insertBefore(bars, idEl ?? null)

  		    if (idEl !== null && idEl.querySelector('.ver') === null) {
  		      const version = document.createElement('span')
  		      version.className = 'ver'
  		      version.textContent = 'v1.14'
  		      idEl.appendChild(version)
  		    }
  		  }

  		  function remapLogLine(el) {
  		    if (el.dataset.remapped !== undefined) return
  		    const container = el.parentElement
  		    if (container === null) return
  		    el.dataset.remapped = '1'
  		    el.textContent = (el.textContent ?? '').replace(
  		      /^\[(\d{2}:\d{2}:\d{2})\]/,
  		      (match, stamp) => '[' + remapStamp(container, stamp) + ']',
  		    )
  		  }

  		  function fixRow(el) {
  		    if (el.dataset.fixed !== undefined) return
  		    const key = el.querySelector('.k')
  		    const value = el.querySelector('.v')
  		    if (key === null || value === null) return
  		    if (key.textContent.trim() !== 'ELAPSED') return
  		    el.dataset.fixed = '1'
  		    value.textContent = 'T-' + elapsedText((Date.now() - startedAt) / 1000)
  		  }

  		  function decorate(node) {
  		    if (node.nodeType !== 1) return
  		    const el = node
  		    const cls = el.classList
  		    if (cls.contains('ln')) stampLine(el)
  		    else if (cls.contains('cln')) gutterLine(el)
  		    else if (cls.contains('uav')) deepenNode(el)
  		    else if (cls.contains('ll')) remapLogLine(el)
  		    else if (cls.contains('wp-row')) fixRow(el)
  		    for (const child of el.children) decorate(child)
  		  }

  		  /* ── why #hud-top is NOT marked as window chrome ───────────────────── */
  		  // 0.1.4 marked #hud-top with `data-window-drag`, which looked right and did
  		  // nothing: the official rule is
  		  // `html[data-platform=darwin] [data-window-drag]{-webkit-app-region:drag}`, and
  		  // both it and the shell's own queries live in the DOCUMENT tree — neither can
  		  // see an attribute set inside this shadow root. The draggable strip is a
  		  // document-level band owned by client.js instead (HOST_SHEET_CSS,
  		  // `body>.dsh550c-dragband`), which is in the tree the rule reaches and declares
  		  // `-webkit-app-region: drag` explicitly so Windows drags too.

  		  /* ── the ticking deadline ──────────────────────────────────────────── */
  		  // T-00:03:41 is a deadline frozen at authoring time. Rewrite it once, at the
  		  // moment the full pattern exists: type() appends in order, so anything still
  		  // untyped after that point is the sentence's final character and lands after
  		  // the rewrite unharmed.
  		  function tickDeadline(el) {
  		    if (el.dataset.deadline !== undefined) return
  		    const text = el.textContent ?? ''
  		    if (!DEADLINE.test(text)) {
  		      DEADLINE.lastIndex = 0
  		      return
  		    }
  		    DEADLINE.lastIndex = 0
  		    el.dataset.deadline = '1'
  		    const remaining = Math.max(0, 221 - (Date.now() - startedAt) / 1000)
  		    el.textContent = text.replace(DEADLINE, 'T-' + elapsedText(remaining))
  		  }

  		  /* ── observer ──────────────────────────────────────────────────────── */
  		  // type() writes with `el.textContent += chunk`, which REPLACES the text node
  		  // rather than mutating it — so progress arrives as childList mutations, not
  		  // characterData ones. Both are handled: the childList branch is the one that
  		  // actually fires for the typed log lines.
  		  const observer = new MutationObserver((records) => {
  		    for (const record of records) {
  		      if (record.type === 'characterData') {
  		        const parent = record.target.parentElement
  		        if (parent !== null && parent.classList.contains('ln')) tickDeadline(parent)
  		        continue
  		      }
  		      for (const added of record.addedNodes) {
  		        if (added.nodeType === 1) {
  		          decorate(added)
  		        } else if (added.nodeType === 3) {
  		          const parent = added.parentElement
  		          if (parent !== null && parent.classList.contains('ln')) tickDeadline(parent)
  		        }
  		      }
  		    }
  		  })
  		  observer.observe(stage, { childList: true, subtree: true, characterData: true })

  		  // The static markup is already mounted: decorate it once up front.
  		  decorate(stage)
  		  if (full) buildCodeFooter()

  		  return function stop() {
  		    observer.disconnect()
  		  }
  		}
  		//#endregion

  		//#region src/panel.js
  		/**
  		 * 「550C」设置页的 boot 侧外壳。
  		 *
  		 * 页面壳、tabs、子 slot 声明与选举协议都在 src/page-contract.js（与 skin 逐字相同）；
  		 * 这里只提供 boot 自己的两件事：
  		 *
  		 *   SectionHead   统一的分组标题线（与 dsh-550c-skin 视觉完全对齐）
  		 *   Panel550cBoot 把 boot 的状态摘要与默认页签喂给共享页壳
  		 *
  		 * 注意：本文件会被 build.mjs 拼进一个模板字符串里，
  		 * 所以【绝对不能出现反引号或美元加大括号】—— 那会把外层字符串当场撕开。
  		 */

  		/** 统一分组标题线：小字标签 + 发丝线，与 dsh-550c-skin 的 SectionRow 完全对齐。 */
  		function SectionHead(props) {
  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-section-head' },
  		    React.createElement('span', { className: 'dsh550c-section-name' }, props.title),
  		    React.createElement('span', { className: 'dsh550c-section-rule' }),
  		  )
  		}

  		/** 读取当前生效的开机演出摘要，显示在页壳顶部。 */
  		function activeBootLabel() {
  		  const login = typeof readLoginScreen === 'function' ? readLoginScreen() : 'off'
  		  const boot = typeof readMode === 'function' ? readMode() : 'simple'
  		  const chained = typeof readLoginChain === 'function' && readLoginChain() === 'on'
  		  if (login === 'ueg' && chained && boot !== 'off') return '550C 片头 → UEG'
  		  if (login === 'ueg') return 'UEG 登录授权'
  		  if (boot === 'full') return '550C 片头 · 完整'
  		  if (boot === 'simple') return '550C 片头 · 简易'
  		  return '已关闭'
  		}

  		/** 读取当前皮肤方案名称，供顶部摘要展示。 */
  		function activeSkinLabel() {
  		  if (!dsh550cSkinInstalled()) return '未安装皮肤'
  		  const id = document.documentElement.dataset['550c'] || ''
  		  const map = {
  		    amber: '550C · 琥珀',
  		    green: '550C · 绿',
  		    cyan: '550C · 青',
  		    white: '550C · 白',
  		    paper: '550C · 纸白',
  		  }
  		  return map[id] || 'DSH 默认'
  		}

  		/** 默认停在哪个页签：有皮肤停外观，没皮肤看哪个演出开着。 */
  		function defaultPanelTab() {
  		  if (dsh550cSkinInstalled()) return 'look'
  		  return 'boot550c'
  		}

  		/** boot 登记页面时用的组件：共享页壳 + boot 的摘要。 */
  		function Panel550cBoot(props) {
  		  return React.createElement(
  		    Panel550c,
  		    Object.assign({}, props, {
  		      summary: () => [
  		        { label: '皮肤', value: activeSkinLabel() },
  		        { label: '启动', value: activeBootLabel() },
  		      ],
  		      defaultTab: defaultPanelTab,
  		      subscribe: (refresh) => {
  		        window.addEventListener('dsh550c:boot-mode-changed', refresh)
  		        const obs = new MutationObserver(refresh)
  		        obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-550c'] })
  		        return () => {
  		          window.removeEventListener('dsh550c:boot-mode-changed', refresh)
  		          obs.disconnect()
  		        }
  		      },
  		    }),
  		  )
  		}
  		//#endregion

  		//#region src/music-store.js
  		/**
  		 * 开机音乐曲库的二进制存储：IndexedDB（Blob），外加一次性 localStorage 迁移。
  		 *
  		 * 为什么换掉 localStorage：
  		 *
  		 *   旧方案把音频转成 base64 字符串塞进 localStorage，代价是三条：
  		 *     · 膨胀 8/3 倍（3 个原始字节 → 4 个字符，每个字符在存储里占 2 个字节）
  		 *     · 和 DSH 自己、同源的其它插件抢同一个 5M 字符配额
  		 *     · 用户被迫「提前裁剪到 19 秒」，因为存不下更长的曲子
  		 *
  		 *   IndexedDB 直接存 Blob：没有 base64 膨胀，不占 localStorage 配额，
  		 *   上限只受磁盘约束。所以这里不再需要「裁剪」这个使用门槛 ——
  		 *   曲子按片头时长自动淡出截断（见 src/music.js scheduleBootFade），
  		 *   原始文件一个字节都不改。
  		 *
  		 * 迁移是必须的，不是可选的：老用户升级后曲库不能凭空消失。
  		 * 规则是「IndexedDB 里没有这首歌，才去 localStorage 搬」，
  		 * 搬完删掉 localStorage 那份并置迁移标记 —— 反复执行是幂等的。
  		 *
  		 * 失败一律降级而不抛：存储是配菜，绝不能把开机片头带下去。
  		 *
  		 * 注意：本文件会被 build.mjs 拼进一个模板字符串里，
  		 * 所以【绝对不能出现反引号或美元加大括号】。
  		 */

  		/** 数据库与对象仓库名。改这两个值等于让老用户丢曲库。 */
  		const BGM_DB_NAME = 'dsh-550c-boot'
  		const BGM_DB_VERSION = 1
  		const BGM_STORE_NAME = 'bgm'
  		/** 旧方案里 base64 音频的键前缀（src/music.js BGM_DATA_KEY）。 */
  		const BGM_LEGACY_DATA_KEY = 'dsh-550c-boot:bgm:data:'
  		/** 迁移完成标记：存在就说明 localStorage 里那份已经搬完。 */
  		const BGM_MIGRATED_KEY = 'dsh-550c-boot:bgm:migrated'

  		/** 打开数据库；拿不到 IndexedDB（隐私模式 / 老环境）时返回 null。 */
  		function openBgmDb() {
  		  return new Promise((resolve) => {
  		    let request = null
  		    try {
  		      const factory = window.indexedDB
  		      if (factory === undefined || factory === null || typeof factory.open !== 'function') {
  		        resolve(null)
  		        return
  		      }
  		      request = factory.open(BGM_DB_NAME, BGM_DB_VERSION)
  		    } catch (error) {
  		      console.error('[dsh-550c-boot] IndexedDB 打不开', error)
  		      resolve(null)
  		      return
  		    }
  		    request.onupgradeneeded = () => {
  		      const db = request.result
  		      if (db.objectStoreNames.contains(BGM_STORE_NAME)) return
  		      db.createObjectStore(BGM_STORE_NAME)
  		    }
  		    request.onsuccess = () => resolve(request.result)
  		    request.onerror = () => {
  		      console.error('[dsh-550c-boot] IndexedDB 打开失败', request.error)
  		      resolve(null)
  		    }
  		    request.onblocked = () => resolve(null)
  		  })
  		}

  		/** 在一个事务里跑 fn(store)，把结果或失败都收敛成一个 Promise。 */
  		function withBgmStore(mode, run) {
  		  return openBgmDb().then((db) => {
  		    if (db === null) return null
  		    return new Promise((resolve) => {
  		      let settled = false
  		      const finish = (value) => {
  		        if (settled) return
  		        settled = true
  		        try {
  		          db.close()
  		        } catch (error) {
  		          /* 已经关了 */
  		        }
  		        resolve(value)
  		      }
  		      let tx = null
  		      let store = null
  		      try {
  		        tx = db.transaction(BGM_STORE_NAME, mode)
  		        store = tx.objectStore(BGM_STORE_NAME)
  		      } catch (error) {
  		        console.error('[dsh-550c-boot] IndexedDB 事务建不起来', error)
  		        finish(null)
  		        return
  		      }
  		      let answer = null
  		      try {
  		        answer = run(store)
  		      } catch (error) {
  		        console.error('[dsh-550c-boot] IndexedDB 操作抛错', error)
  		        try {
  		          tx.abort()
  		        } catch (ignored) {
  		          /* 已经结束 */
  		        }
  		        finish(null)
  		        return
  		      }
  		      if (answer !== null && typeof answer === 'object' && typeof answer.onsuccess !== 'undefined') {
  		        answer.onsuccess = () => {
  		          finish(answer.result === undefined ? null : answer.result)
  		        }
  		        answer.onerror = () => {
  		          console.error('[dsh-550c-boot] IndexedDB 请求失败', answer.error)
  		          finish(null)
  		        }
  		      }
  		      tx.oncomplete = () => finish(answer === null ? true : (answer.result === undefined ? true : answer.result))
  		      tx.onerror = () => {
  		        console.error('[dsh-550c-boot] IndexedDB 事务失败', tx.error)
  		        finish(null)
  		      }
  		      tx.onabort = () => finish(null)
  		    })
  		  })
  		}

  		/** 存一首曲子的原始 Blob。返回是否真的存进去了。 */
  		function putBgmBlob(id, blob) {
  		  return withBgmStore('readwrite', (store) => store.put(blob, id)).then((result) => result !== null)
  		}

  		/** 读一首曲子的 Blob；没有或读失败时是 null。 */
  		function getBgmBlob(id) {
  		  return withBgmStore('readonly', (store) => store.get(id))
  		}

  		/** 删一首曲子的 Blob。删失败不算错误（最多留一点垃圾，不影响功能）。 */
  		function deleteBgmBlob(id) {
  		  return withBgmStore('readwrite', (store) => store.delete(id)).then(() => true)
  		}

  		/** 列出现在存着的所有曲目 id（用于对账孤儿数据）。 */
  		function listBgmBlobIds() {
  		  return withBgmStore('readonly', (store) => store.getAllKeys()).then((keys) =>
  		    Array.isArray(keys) ? keys.map((key) => String(key)) : [],
  		  )
  		}

  		/**
  		 * 把一条 legacy base64 音频搬进 IndexedDB。
  		 *
  		 * @returns 'moved' 搬成功并删掉了旧键 / 'absent' 本来就没有 / 'failed' 搬不动（保留旧键）
  		 */
  		function migrateLegacyBgmTrack(id, toBytes, toBlob) {
  		  let raw = null
  		  try {
  		    raw = window.localStorage.getItem(BGM_LEGACY_DATA_KEY + id)
  		  } catch (error) {
  		    return Promise.resolve('failed')
  		  }
  		  if (raw === null || raw === '') return Promise.resolve('absent')
  		  let blob = null
  		  try {
  		    const bytes = toBytes(raw)
  		    blob = toBlob(bytes)
  		  } catch (error) {
  		    console.error('[dsh-550c-boot] 旧曲目解码失败，保留原数据', error)
  		    return Promise.resolve('failed')
  		  }
  		  return putBgmBlob(id, blob).then((ok) => {
  		    if (!ok) return 'failed'
  		    try {
  		      window.localStorage.removeItem(BGM_LEGACY_DATA_KEY + id)
  		    } catch (error) {
  		      /* 删不掉也只是白占配额，标记照样置位 */
  		    }
  		    return 'moved'
  		  })
  		}

  		/**
  		 * 一次性迁移整个曲库。
  		 *
  		 * @param ids      索引里的所有曲目 id
  		 * @param toBytes  base64 → Uint8Array
  		 * @param toBlob   Uint8Array + mime → Blob
  		 * @returns {moved: number, failed: number}
  		 */
  		function migrateLegacyBgmLibrary(ids, toBytes, toBlob) {
  		  let already = false
  		  try {
  		    already = window.localStorage.getItem(BGM_MIGRATED_KEY) === '1'
  		  } catch (error) {
  		    already = false
  		  }
  		  if (already) return Promise.resolve({ moved: 0, failed: 0 })
  		  const tally = { moved: 0, failed: 0 }
  		  let chain = Promise.resolve()
  		  for (const id of ids) {
  		    chain = chain.then(() =>
  		      migrateLegacyBgmTrack(id, toBytes, toBlob).then((verdict) => {
  		        if (verdict === 'moved') tally.moved += 1
  		        else if (verdict === 'failed') tally.failed += 1
  		      }),
  		    )
  		  }
  		  return chain.then(() => {
  		    // 只有全部搬完才置位：留一条失败就下次再试，不让用户悄悄丢歌。
  		    if (tally.failed === 0) {
  		      try {
  		        window.localStorage.setItem(BGM_MIGRATED_KEY, '1')
  		      } catch (error) {
  		        /* 标记写不进去就下次再搬一遍，幂等 */
  		      }
  		    }
  		    return tally
  		  })
  		}

  		/**
  		 * 孤儿对账：IndexedDB 里存在、但索引里已经没有的曲目 id。
  		 *
  		 * 索引写失败 / 进程中途被杀都会留下这种垃圾。返回 id 列表，由调用方决定删不删
  		 * —— 删除是不可逆的，所以这一步只报告，不动手。
  		 */
  		function findOrphanBgmBlobs(indexIds) {
  		  const known = {}
  		  for (const id of indexIds) known[String(id)] = true
  		  return listBgmBlobIds().then((stored) => stored.filter((id) => known[id] !== true))
  		}
  		//#endregion

  		//#region src/music.js
  		/**
  		 * 开机音乐：本地曲库 + 片头配乐。
  		 *
  		 * 两块东西：
  		 *
  		 *   曲库   把用户自己的音频文件原样存进 IndexedDB（Blob，不转码、不裁剪、不降采样），
  		 *          设置页里可以试听、改名、删除、选一首作为开机曲目。
  		 *   配乐   550C 片头播放时同时放这首曲子。片头先结束就渐弱淡出，
  		 *          曲子先结束就短促地淡一下再停 —— 谁先到谁触发，两边都不硬切。
  		 *
  		 * 为什么原样存字节：转码要引依赖（这个仓库刻意零依赖），降采样会丢音质。
  		 * 存不下就明确拒绝，是这里唯一诚实的做法。
  		 *
  		 * 【为什么是 IndexedDB，不是 localStorage】
  		 *
  		 * 旧方案把音频 base64 之后塞进 localStorage，三条硬代价：
  		 *   · 膨胀 8/3 倍（3 原始字节 → 4 字符，每个字符在存储里占 2 字节）
  		 *   · 和 DSH 自己、同源的其它插件抢同一个 5M 字符配额
  		 *   · 用户被迫「提前裁剪到 19 秒」才存得下
  		 *
  		 * 换成 IndexedDB 直接存 Blob 后这三条都消失了，所以这里【不再需要裁剪】：
  		 * 曲子按片头时长自动淡出截断（scheduleBootFade），原始文件一个字节都不改。
  		 * 存储层在 src/music-store.js，含一次性 localStorage 迁移。
  		 *
  		 * 曲库上限因此从 3.6MB 放宽到 200MB —— 仍然留一个硬上限，
  		 * 因为「无限」会让用户导入一个 2GB 的 WAV 然后再也删不掉（配额是按源计的）。
  		 *
  		 * 只配 550C 片头，不配 UEG 登录界面 —— UEG 自带配音，两个一起响会撞。
  		 *
  		 * 注意：本文件会被 build.mjs 拼进一个模板字符串里，
  		 * 所以【绝对不能出现反引号或美元加大括号】。
  		 */

  		/* 存储键：索引、当前曲目、开关、音量、淡出时长。
  		   音频二进制不再走 localStorage（旧键 dsh-550c-boot:bgm:data:<id> 只在迁移时读）。 */
  		const BGM_INDEX_KEY = 'dsh-550c-boot:bgm:index'
  		const BGM_CURRENT_KEY = 'dsh-550c-boot:bgm:current'
  		const BGM_ENABLED_KEY = 'dsh-550c-boot:bgm:enabled'
  		const BGM_VOLUME_KEY = 'dsh-550c-boot:bgm:volume'
  		const BGM_FADE_KEY = 'dsh-550c-boot:bgm:fade'
  		/* UEG 背景音乐：复用同一个 IndexedDB 曲库，但拥有独立开关 / 选曲 / 音量 / 淡出 / 语音闪避。 */
  		const UEG_BGM_ENABLED_KEY = 'dsh-550c-boot:ueg-bgm:enabled'
  		const UEG_BGM_CURRENT_KEY = 'dsh-550c-boot:ueg-bgm:current'
  		const UEG_BGM_VOLUME_KEY = 'dsh-550c-boot:ueg-bgm:volume'
  		const UEG_BGM_FADE_KEY = 'dsh-550c-boot:ueg-bgm:fade'
  		const UEG_BGM_DUCK_KEY = 'dsh-550c-boot:ueg-bgm:duck'
  		const UEG_BGM_DEFAULT_VOLUME = 0.45
  		const UEG_BGM_DUCK_FACTOR = 0.25
  		const UEG_BGM_DUCK_DOWN_MS = 160
  		const UEG_BGM_DUCK_UP_MS = 380
  		const UEG_BGM_DUCK_RELEASE_DELAY_MS = 120
  		const UEG_BGM_FADE_IN_MS = 320

  		/**
  		 * 曲库容量上限（原始字节）：200 MB。
  		 *
  		 * 旧值 3.6MB 是从 localStorage 配额反推的（见文件头），IndexedDB 之后这个约束不存在了。
  		 * 仍然留一个数：单曲和曲库同限，但用户导入一个远超片头长度的文件时我们要能拒绝，
  		 * 而不是把一个 2GB 的 WAV 默默塞进磁盘。
  		 */
  		const BGM_CAP_BYTES = 200 * 1024 * 1024
  		/** 单曲上限 = 曲库上限：一首就占满。别名保留，外部/测试可能引用旧名。 */
  		const BGM_SINGLE_MAX_BYTES = BGM_CAP_BYTES
  		/** 曲库总上限。别名保留，同上。 */
  		const BGM_TOTAL_MAX_BYTES = BGM_CAP_BYTES
  		/** 默认音量 0.6。 */
  		const BGM_DEFAULT_VOLUME = 0.6
  		/** 默认淡出时长 1500ms。 */
  		const BGM_DEFAULT_FADE_MS = 1500
  		/**
  		 * 淡出比画面多收 2.5 秒（issue #10）。
  		 *
  		 * 排程公式：delay = 片头时长 + TAIL - 淡出时长。
  		 *
  		 * 原来这里是 0.5 秒：画面一结束，音乐也跟着收干净，听感是"戛然而止"。
  		 * 用户要的是**画面先走完、声音再慢慢退**——像机器关机后余响还在。
  		 * 2.5 秒是实听值：短了像是没接上，长了会挡住后面的操作。
  		 */
  		const BGM_TAIL_MS = 2500
  		/** 曲子先播完时的短淡出：直接切会爆音。 */
  		const BGM_END_FADE_MS = 400
  		/** 淡出时长的可调范围（毫秒）。 */
  		const BGM_FADE_MIN_MS = 300
  		const BGM_FADE_MAX_MS = 4000

  		/** MIME → 人话标签，错误提示里用。 */
  		const BGM_FORMAT_LABELS = {
  		  'audio/mpeg': 'MP3',
  		  'audio/wav': 'WAV',
  		  'audio/ogg': 'OGG',
  		  'audio/ogg;codecs=opus': 'Opus',
  		  'audio/flac': 'FLAC',
  		  'audio/mp4': 'M4A',
  		  'audio/aac': 'AAC',
  		  'audio/webm': 'WebM',
  		  'audio/aiff': 'AIFF',
  		}

  		/**
  		 * 魔数嗅探：不信扩展名，也不信 file.type（用户从别处拷来的文件常带错类型）。
  		 *
  		 * 映射表（实测 10 个真实 wav + 8 个合成文件头全部正确）：
  		 *   RIFF....WAVE → audio/wav
  		 *   OggS         → audio/ogg
  		 *   fLaC         → audio/flac
  		 *   ftyp（偏移 4）→ audio/mp4
  		 *   ID3          → audio/mpeg
  		 *   FF Ex        → audio/mpeg
  		 *   1A 45 DF A3  → audio/webm
  		 *   FORM....AIFF → audio/aiff
  		 *
  		 * Ogg 有两个候选（audio/ogg 与 audio/ogg;codecs=opus），取环境支持得更好的那个：
  		 * MIME 字符串本身很敏感 —— audio/opus → no，audio/ogg;codecs=opus → probably。
  		 *
  		 * @param bytes   文件头（至少 12 字节）
  		 * @param canPlay 可选的 canPlayType 探针；没有它时 Ogg 一律按 audio/ogg 处理
  		 * @returns 规范 MIME，识别不出来时是 null
  		 */
  		function sniffAudioMime(bytes, canPlay) {
  		  const probe = typeof canPlay === 'function' ? canPlay : () => ''
  		  const at = (offset, text) => {
  		    if (bytes.length < offset + text.length) return false
  		    for (let i = 0; i < text.length; i += 1) {
  		      if (bytes[offset + i] !== text.charCodeAt(i)) return false
  		    }
  		    return true
  		  }
  		  const rank = (mime) => {
  		    const answer = probe(mime)
  		    if (answer === 'probably') return 2
  		    if (answer === 'maybe') return 1
  		    if (answer === 'no') return -1
  		    return 0
  		  }
  		  if (at(0, 'RIFF') && at(8, 'WAVE')) return 'audio/wav'
  		  if (at(0, 'OggS')) {
  		    const plain = rank('audio/ogg')
  		    const opus = rank('audio/ogg;codecs=opus')
  		    return opus > plain ? 'audio/ogg;codecs=opus' : 'audio/ogg'
  		  }
  		  if (at(0, 'fLaC')) return 'audio/flac'
  		  // ftyp 在偏移 4（ISO BMFF 的固定位置），后面的品牌字节是什么都算 MP4 家族。
  		  if (at(4, 'ftyp')) return 'audio/mp4'
  		  if (at(0, 'ID3')) return 'audio/mpeg'
  		  // MP3 帧头：0xFF 后面那字节的高 3 位是同步位。
  		  if (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return 'audio/mpeg'
  		  // WebM / Matroska 的 EBML 头。
  		  if (at(0, '\x1a\x45\xdf\xa3')) return 'audio/webm'
  		  if (at(0, 'FORM') && at(8, 'AIFF')) return 'audio/aiff'
  		  return null
  		}

  		/**
  		 * canPlayType 探针：复用一个 audio 元素，别每次都新建。
  		 *
  		 * 返回值按规范只有三种：'probably' / 'maybe' / ''（空串 = 不支持）。
  		 * 实测 Chrome 对 audio/aiff 返回的是空串而不是 'no' —— 只认 'no' 的写法
  		 * 会把 AIFF 放过去，拖到解码那一步才炸，提示就变成"无法解码"而不是人话。
  		 * 探针自己坏掉时返回 null：那说明我们不知道，别替用户做决定。
  		 */
  		let bgmProbeAudio = null

  		function bgmCanPlayType(mime) {
  		  try {
  		    if (bgmProbeAudio === null) bgmProbeAudio = document.createElement('audio')
  		    return bgmProbeAudio.canPlayType(mime)
  		  } catch (error) {
  		    return null
  		  }
  		}

  		/** 读曲库索引。存储被外部改坏时返回空数组，不往上抛。 */
  		function readBgmIndex() {
  		  try {
  		    const raw = window.localStorage.getItem(BGM_INDEX_KEY)
  		    if (raw === null || raw === '') return []
  		    const parsed = JSON.parse(raw)
  		    if (!Array.isArray(parsed)) return []
  		    return parsed.filter((item) => item !== null && typeof item === 'object' && typeof item.id === 'string')
  		  } catch (error) {
  		    console.error('[dsh-550c-boot] 曲库索引读不出来', error)
  		    return []
  		  }
  		}

  		function writeBgmIndex(index) {
  		  try {
  		    window.localStorage.setItem(BGM_INDEX_KEY, JSON.stringify(index))
  		    return true
  		  } catch (error) {
  		    console.error('[dsh-550c-boot] 曲库索引写不进去', error)
  		    return false
  		  }
  		}

  		function readBgmCurrent() {
  		  try {
  		    const raw = window.localStorage.getItem(BGM_CURRENT_KEY)
  		    return raw === null ? '' : raw
  		  } catch (error) {
  		    return ''
  		  }
  		}

  		function writeBgmCurrent(id) {
  		  try {
  		    window.localStorage.setItem(BGM_CURRENT_KEY, id)
  		  } catch (error) {
  		    /* private mode: 选中的曲目不持久 */
  		  }
  		}

  		function readBgmEnabled() {
  		  try {
  		    return window.localStorage.getItem(BGM_ENABLED_KEY) === '1'
  		  } catch (error) {
  		    return false
  		  }
  		}

  		function writeBgmEnabled(on) {
  		  try {
  		    window.localStorage.setItem(BGM_ENABLED_KEY, on ? '1' : '0')
  		  } catch (error) {
  		    /* private mode */
  		  }
  		}

  		/** 读音量。空值走默认值 —— Number(null) 是 0，不能直接当音量用。 */
  		function readBgmVolume() {
  		  try {
  		    const raw = window.localStorage.getItem(BGM_VOLUME_KEY)
  		    if (raw === null || raw === '') return BGM_DEFAULT_VOLUME
  		    const value = Number(raw)
  		    if (!Number.isFinite(value)) return BGM_DEFAULT_VOLUME
  		    return Math.min(1, Math.max(0, value))
  		  } catch (error) {
  		    return BGM_DEFAULT_VOLUME
  		  }
  		}

  		function writeBgmVolume(value) {
  		  try {
  		    window.localStorage.setItem(BGM_VOLUME_KEY, String(value))
  		  } catch (error) {
  		    /* private mode */
  		  }
  		}

  		/** 读淡出时长（毫秒）。 */
  		function readBgmFade() {
  		  try {
  		    const raw = window.localStorage.getItem(BGM_FADE_KEY)
  		    if (raw === null || raw === '') return BGM_DEFAULT_FADE_MS
  		    const value = Number(raw)
  		    if (!Number.isFinite(value)) return BGM_DEFAULT_FADE_MS
  		    // 单位兼容：滑块存的是【秒】（0.5–4），老版本存的是【毫秒】（500–4000）。
  		    // <=10 一律当秒处理，否则 4 会被当成 4 毫秒 —— 那就是"瞬间静音"，
  		    // 表现上就是"没有任何淡出"✗（这就是之前一直查不出来的原因）
  		    const ms = value > 0 && value <= 10 ? value * 1000 : value
  		    if (ms <= 0) return BGM_DEFAULT_FADE_MS
  		    return Math.min(BGM_FADE_MAX_MS, Math.max(BGM_FADE_MIN_MS, ms))
  		  } catch (error) {
  		    return BGM_DEFAULT_FADE_MS
  		  }
  		}

  		function writeBgmFade(value) {
  		  try {
  		    // 写入端也做单位归一：滑块的秒值（0.5–4）先乘 1000 再落库，
  		    // 否则存的 "4" 会被读端当成 4 毫秒 → 瞬间静音 ✗
  		    const raw = Number(value)
  		    const ms = Number.isFinite(raw) && raw > 0 && raw <= 10 ? raw * 1000 : raw
  		    const safe = Math.min(BGM_FADE_MAX_MS, Math.max(BGM_FADE_MIN_MS, Number.isFinite(ms) ? ms : BGM_DEFAULT_FADE_MS))
  		    window.localStorage.setItem(BGM_FADE_KEY, String(safe))
  		  } catch (error) {
  		    console.error('[dsh-550c-boot] 淡出时长写入失败', error)
  		  }
  		}

  		/* ── UEG 背景音乐偏好读写 ───────────────────────────────────────────────── */

  		function readUegBgmEnabled() {
  		  try {
  		    return window.localStorage.getItem(UEG_BGM_ENABLED_KEY) === '1'
  		  } catch (error) {
  		    return false
  		  }
  		}

  		function writeUegBgmEnabled(on) {
  		  try {
  		    window.localStorage.setItem(UEG_BGM_ENABLED_KEY, on ? '1' : '0')
  		  } catch (error) {
  		    /* private mode */
  		  }
  		}

  		function readUegBgmCurrent() {
  		  try {
  		    const raw = window.localStorage.getItem(UEG_BGM_CURRENT_KEY)
  		    if (raw !== null && raw !== '') return raw
  		  } catch (error) {
  		    /* fallback below */
  		  }
  		  const fallback = readBgmCurrent()
  		  if (fallback !== '') return fallback
  		  const first = readBgmIndex()[0]
  		  return first ? first.id : ''
  		}

  		function writeUegBgmCurrent(id) {
  		  try {
  		    window.localStorage.setItem(UEG_BGM_CURRENT_KEY, id)
  		  } catch (error) {
  		    /* private mode */
  		  }
  		}

  		function readUegBgmVolume() {
  		  try {
  		    const raw = window.localStorage.getItem(UEG_BGM_VOLUME_KEY)
  		    if (raw === null || raw === '') return UEG_BGM_DEFAULT_VOLUME
  		    const value = Number(raw)
  		    if (!Number.isFinite(value)) return UEG_BGM_DEFAULT_VOLUME
  		    return Math.min(1, Math.max(0, value))
  		  } catch (error) {
  		    return UEG_BGM_DEFAULT_VOLUME
  		  }
  		}

  		function writeUegBgmVolume(value) {
  		  try {
  		    window.localStorage.setItem(UEG_BGM_VOLUME_KEY, String(value))
  		  } catch (error) {
  		    /* private mode */
  		  }
  		}

  		function readUegBgmFade() {
  		  try {
  		    const raw = window.localStorage.getItem(UEG_BGM_FADE_KEY)
  		    if (raw === null || raw === '') return BGM_DEFAULT_FADE_MS
  		    const value = Number(raw)
  		    if (!Number.isFinite(value)) return BGM_DEFAULT_FADE_MS
  		    const ms = value > 0 && value <= 10 ? value * 1000 : value
  		    if (ms <= 0) return BGM_DEFAULT_FADE_MS
  		    return Math.min(BGM_FADE_MAX_MS, Math.max(BGM_FADE_MIN_MS, ms))
  		  } catch (error) {
  		    return BGM_DEFAULT_FADE_MS
  		  }
  		}

  		function writeUegBgmFade(value) {
  		  try {
  		    const raw = Number(value)
  		    const ms = Number.isFinite(raw) && raw > 0 && raw <= 10 ? raw * 1000 : raw
  		    const safe = Math.min(BGM_FADE_MAX_MS, Math.max(BGM_FADE_MIN_MS, Number.isFinite(ms) ? ms : BGM_DEFAULT_FADE_MS))
  		    window.localStorage.setItem(UEG_BGM_FADE_KEY, String(safe))
  		  } catch (error) {
  		    console.error('[dsh-550c-boot] UEG 淡出时长写入失败', error)
  		  }
  		}

  		/** 语音闪避开关：'on' = UEG 人声播报时自动压低背景音乐至 25%；'off' = 保持原音量。 */
  		function readUegBgmDuck() {
  		  try {
  		    return window.localStorage.getItem(UEG_BGM_DUCK_KEY) === 'off' ? 'off' : 'on'
  		  } catch (error) {
  		    return 'on'
  		  }
  		}

  		function writeUegBgmDuck(value) {
  		  try {
  		    window.localStorage.setItem(UEG_BGM_DUCK_KEY, value === 'off' ? 'off' : 'on')
  		  } catch (error) {
  		    /* private mode */
  		  }
  		}

  		/** base64 → Uint8Array。只在迁移老曲库时用。 */
  		function base64ToBytes(text) {
  		  const binary = window.atob(text)
  		  const bytes = new Uint8Array(binary.length)
  		  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i)
  		  return bytes
  		}

  		/**
  		 * 读单曲的 Blob：先查 IndexedDB，没有再回落到 localStorage 里的旧 base64。
  		 *
  		 * 回落是迁移的一部分而不是历史包袱：老用户升级后的第一次开机可能还没跑迁移
  		 * （迁移在设置页打开时才触发），此时片头必须还能放出他选的那首歌。
  		 *
  		 * @returns Promise<Blob|null>
  		 */
  		async function readBgmBlob(id) {
  		  const stored = await getBgmBlob(id)
  		  if (stored instanceof Blob) return stored
  		  let raw = null
  		  try {
  		    raw = window.localStorage.getItem('dsh-550c-boot:bgm:data:' + id)
  		  } catch (error) {
  		    return null
  		  }
  		  if (raw === null || raw === '') return null
  		  try {
  		    const bytes = base64ToBytes(raw)
  		    const mime = readBgmIndex().find((item) => item.id === id)?.mime ?? 'audio/mpeg'
  		    return new Blob([bytes], { type: mime })
  		  } catch (error) {
  		    console.error('[dsh-550c-boot] 旧曲目数据读不出来', error)
  		    return null
  		  }
  		}

  		/**
  		 * 把 localStorage 里的老曲库搬进 IndexedDB。
  		 *
  		 * 幂等：已搬完的曲目在 IndexedDB 里已经有 Blob，migrateLegacyBgmLibrary 会跳过。
  		 * 失败不抛 —— 存储是配菜，不能把设置页带下去。
  		 */
  		function migrateBgmLibrary() {
  		  const ids = readBgmIndex().map((item) => item.id)
  		  return migrateLegacyBgmLibrary(
  		    ids,
  		    base64ToBytes,
  		    (bytes) => {
  		      const first = readBgmIndex()[0]
  		      return new Blob([bytes], { type: first?.mime ?? 'audio/mpeg' })
  		    },
  		  ).catch((error) => {
  		    console.error('[dsh-550c-boot] 曲库迁移失败', error)
  		    return { moved: 0, failed: 0 }
  		  })
  		}

  		/** 秒 → m:ss。 */
  		function formatBgmDuration(seconds) {
  		  const total = Math.max(0, Math.round(Number(seconds) || 0))
  		  const minutes = Math.floor(total / 60)
  		  const rest = total % 60
  		  return String(minutes) + ':' + (rest < 10 ? '0' : '') + String(rest)
  		}

  		/** 字节 → MB（一位小数）。 */
  		function formatBgmSize(bytes) {
  		  return (Math.max(0, Number(bytes) || 0) / 1024 / 1024).toFixed(1)
  		}

  		/**
  		 * 真实解码验证：建一个 blob URL 让 <audio> 读一次 metadata。
  		 *
  		 * 能读出时长才算这个文件真的能被环境解出来 —— 光看魔数不够，
  		 * 一个套着 WAV 头、内容却是垃圾的假文件在这一步会被拦下。
  		 *
  		 * @returns 时长（秒），解不出来时是 null
  		 */
  		function probeBgmDuration(bytes, mime) {
  		  return new Promise((resolve) => {
  		    let url = null
  		    try {
  		      url = URL.createObjectURL(new Blob([bytes], { type: mime }))
  		    } catch (error) {
  		      console.error('[dsh-550c-boot] 音频 blob 建不出来', error)
  		      resolve(null)
  		      return
  		    }
  		    const audio = document.createElement('audio')
  		    let settled = false
  		    const finish = (value) => {
  		      if (settled) return
  		      settled = true
  		      window.clearTimeout(timer)
  		      try {
  		        URL.revokeObjectURL(url)
  		      } catch (error) {
  		        /* 已经释放过 */
  		      }
  		      resolve(value)
  		    }
  		    // 兜底：有些环境既不报 error 也不报 metadata，别让导入界面一直转。
  		    const timer = window.setTimeout(() => finish(null), 8000)
  		    audio.preload = 'metadata'
  		    audio.addEventListener('loadedmetadata', () => {
  		      const duration = Number(audio.duration)
  		      finish(Number.isFinite(duration) && duration > 0 ? duration : null)
  		    })
  		    audio.addEventListener('error', () => finish(null))
  		    audio.src = url
  		  })
  		}

  		/**
  		 * 导入一个本地音频文件。
  		 *
  		 * 三道关，顺序固定：
  		 *   ① 魔数嗅探 —— 不信扩展名，也不信 file.type
  		 *   ② canPlayType —— 环境根本解不了这个格式就别装进来
  		 *   ③ 真实解码 —— blob 交给 <audio> 读一次 metadata，能读出时长才算数
  		 *
  		 * @returns {ok: boolean, text: string}
  		 */
  		async function importBgmFile(file) {
  		  const size = Number(file && file.size) || 0
  		  if (size > BGM_SINGLE_MAX_BYTES) {
  		    return {
  		      ok: false,
  		      text: '文件 ' + formatBgmSize(size) + ' MB，超出 ' + String(BGM_SINGLE_MAX_BYTES / 1024 / 1024) + ' MB 上限。',
  		    }
  		  }
  		  const index = readBgmIndex()
  		  const used = index.reduce((sum, item) => sum + (Number(item.bytes) || 0), 0)
  		  if (used + size > BGM_TOTAL_MAX_BYTES) {
  		    return { ok: false, text: '曲库已满，请先删除一首。' }
  		  }
  		  let bytes = null
  		  try {
  		    bytes = new Uint8Array(await file.arrayBuffer())
  		  } catch (error) {
  		    console.error('[dsh-550c-boot] 文件读不出来', error)
  		    return { ok: false, text: '文件读不出来，请重试。' }
  		  }
  		  const mime = sniffAudioMime(bytes, bgmCanPlayType)
  		  if (mime === null) {
  		    return { ok: false, text: '无法识别音频格式，只支持 MP3 / WAV / OGG / FLAC / M4A。' }
  		  }
  		  const support = bgmCanPlayType(mime)
  		  if (support === 'no' || support === '') {
  		    // AIFF 是 Mac 录音的默认格式，撞上的人不少，单独说一句人话。
  		    if (mime === 'audio/aiff') {
  		      return { ok: false, text: 'AIFF 不受支持（Mac 录音默认格式），请转成 WAV 或 MP3。' }
  		    }
  		    const label = BGM_FORMAT_LABELS[mime] ?? mime
  		    return { ok: false, text: '当前环境不支持 ' + label + ' 格式，请转成 MP3 / WAV / OGG。' }
  		  }
  		  const duration = await probeBgmDuration(bytes, mime)
  		  if (duration === null) {
  		    return { ok: false, text: '文件无法解码，换一个文件试试。' }
  		  }
  		  const id = 't' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
  		  const name = typeof file.name === 'string' && file.name !== '' ? file.name : '未命名'
  		  // 直接存 Blob：没有 base64 膨胀，也不占 localStorage 配额。
  		  // 先写音频再写索引；索引写失败就把刚写的 Blob 收掉，不留孤儿。
  		  let blob = null
  		  try {
  		    blob = new Blob([bytes], { type: mime })
  		  } catch (error) {
  		    console.error('[dsh-550c-boot] 音频 blob 建不出来', error)
  		    return { ok: false, text: '文件装不进内存，请换一个更小的文件。' }
  		  }
  		  const stored = await putBgmBlob(id, blob)
  		  if (!stored) {
  		    return { ok: false, text: '浏览器存储写不下了，请先删除一首再试。' }
  		  }
  		  const next = index.concat([{ id: id, name: name, mime: mime, bytes: size, duration: duration, createdAt: Date.now() }])
  		  if (!writeBgmIndex(next)) {
  		    await deleteBgmBlob(id)
  		    return { ok: false, text: '曲库索引写不进去，请重试。' }
  		  }
  		  // 第一首曲子直接设为开机曲目：曲库里没有别的东西可播。
  		  if (readBgmCurrent() === '') writeBgmCurrent(id)
  		  return { ok: true, text: '已导入 ' + name + '（' + formatBgmDuration(duration) + '）。', id: id }
  		}

  		/* ── 播放器 ────────────────────────────────────────────────────────────── */

  		/**
  		 * 正在放的东西。开机配乐和设置页试听共用一套播放器，
  		 * 所以它们天然互斥 —— 新的一个开播之前，旧的一定先停。
  		 */
  		const bgmPlayer = {
  		  audio: null,
  		  url: null,
  		  context: null,
  		  gain: null,
  		  source: null,
  		  kind: null,
  		  trackId: null,
  		  baseVolume: 0,
  		  fading: false,
  		  ducked: false,
  		  hiddenPaused: false,
  		  fadeTimer: null,
  		  levelTimer: null,
  		  duckReleaseTimer: null,
  		  handoffTimer: null,
  		}

  		/** 播放状态变化的订阅者（设置页靠它把「试听」按钮切成「停止」）。 */
  		const bgmListeners = new Set()
  		/** 曲库索引变化的订阅者（550C 页签与 UEG 页签共用同一本机曲库，一边导入/改名/删歌另一边实时同步）。 */
  		const bgmLibraryListeners = new Set()

  		function notifyBgm() {
  		  for (const listener of bgmListeners) {
  		    try {
  		      listener()
  		    } catch (error) {
  		      console.error('[dsh-550c-boot] 播放状态回调出错', error)
  		    }
  		  }
  		}

  		function notifyBgmLibrary() {
  		  for (const listener of bgmLibraryListeners) {
  		    try {
  		      listener()
  		    } catch (error) {
  		      console.error('[dsh-550c-boot] 曲库同步回调出错', error)
  		    }
  		  }
  		}

  		/** 当前正在试听的曲目 id（不在试听时是 null）。 */
  		function readPreviewTrackId() {
  		  return bgmPlayer.kind === 'preview' ? bgmPlayer.trackId : null
  		}

  		/**
  		 * 把音轨接进 AudioContext 的增益节点。
  		 *
  		 * 只有 context 真的在跑（state 是 running）才接：接上的那一刻元素的声音
  		 * 就被重定向进图里，context 若是挂起状态，声音会直接消失。
  		 * 没有可用 context 时退回 element.volume。
  		 */
  		function attachBgmGain(audio, volume) {
  		  const Ctor = window.AudioContext ?? window.webkitAudioContext
  		  if (typeof Ctor !== 'function') return null
  		  let context = null
  		  try {
  		    context = new Ctor()
  		  } catch (error) {
  		    console.error('[dsh-550c-boot] AudioContext 建不出来，退回 element.volume', error)
  		    return null
  		  }
  		  if (context.state !== 'running') {
  		    // context 挂起时不能接增益图（接上的那一刻元素的声音就被重定向进图里，
  		    // 挂起的图等于把声音吞了）。但它已经开着了，不关掉就是白占一个 context
  		    // ——浏览器给每个页面的 AudioContext 数量是有上限的。
  		    try {
  		      context.close()
  		    } catch (error) {
  		      /* 关不掉就算了，它没接上任何东西 */
  		    }
  		    return null
  		  }
  		  try {
  		    const source = context.createMediaElementSource(audio)
  		    const gain = context.createGain()
  		    gain.gain.value = volume
  		    source.connect(gain)
  		    gain.connect(context.destination)
  		    bgmPlayer.context = context
  		    bgmPlayer.source = source
  		    bgmPlayer.gain = gain
  		    return gain
  		  } catch (error) {
  		    console.error('[dsh-550c-boot] 音频图接不上，退回 element.volume', error)
  		    return null
  		  }
  		}

  		/**
  		 * 把音量线性拉到 target，耗时 ms。
  		 *
  		 * 有增益节点就走 linearRampToValueAtTime（采样点之间是连续的，没有爆音）；
  		 * 没有就退回 element.volume，按 40ms 一档慢慢降 —— 效果糙一点，但不会硬切。
  		 */
  		function rampBgmLevel(target, ms) {
  		  const audio = bgmPlayer.audio
  		  if (audio === null) return
  		  if (bgmPlayer.gain !== null && bgmPlayer.context !== null) {
  		    try {
  		      const now = bgmPlayer.context.currentTime
  		      const gain = bgmPlayer.gain.gain
  		      gain.cancelScheduledValues(now)
  		      gain.setValueAtTime(gain.value, now)
  		      gain.linearRampToValueAtTime(target, now + ms / 1000)
  		      return
  		    } catch (error) {
  		      /* context 已经没了，落到下面的 element 兜底 */
  		    }
  		  }
  		  if (bgmPlayer.levelTimer !== null) window.clearTimeout(bgmPlayer.levelTimer)
  		  const from = audio.volume
  		  const started = Date.now()
  		  const step = () => {
  		    const ratio = ms <= 0 ? 1 : Math.min(1, (Date.now() - started) / ms)
  		    audio.volume = Math.max(0, from + (target - from) * ratio)
  		    if (ratio < 1) {
  		      bgmPlayer.levelTimer = window.setTimeout(step, 40)
  		    } else {
  		      bgmPlayer.levelTimer = null
  		    }
  		  }
  		  step()
  		}

  		/** 放一首曲子。kind 是 'boot'（550C 片头）、'ueg'（UEG 授权）或 'preview'（设置页试听）。 */
  		function playBgmTrack(track, blob, kind, options) {
  		  const opts = options || {}
  		  // 任何新曲开播前必须强制清掉旧曲（含正在淡出的旧曲），从物理上杜绝双音轨叠播。
  		  stopBgmImmediate()
  		  let url = null
  		  try {
  		    url = URL.createObjectURL(blob)
  		  } catch (error) {
  		    console.error('[dsh-550c-boot] 音频 blob 建不出来', error)
  		    return
  		  }
  		  const audio = document.createElement('audio')
  		  audio.preload = 'auto'
  		  // 只播一遍，绝不循环。
  		  audio.loop = false
  		  const baseVolume = typeof opts.volume === 'number' ? Math.min(1, Math.max(0, opts.volume)) : readBgmVolume()
  		  const initialDuck = kind === 'ueg' && uegVoiceSpeaking && readUegBgmDuck() === 'on'
  		  const targetVolume = initialDuck ? baseVolume * UEG_BGM_DUCK_FACTOR : baseVolume
  		  const fadeInMs = typeof opts.fadeInMs === 'number' && opts.fadeInMs > 0 ? opts.fadeInMs : 0
  		  const startVolume = fadeInMs > 0 ? Math.min(targetVolume, 0.001) : targetVolume
  		  audio.volume = startVolume
  		  const gain = attachBgmGain(audio, startVolume)
  		  if (gain !== null) audio.volume = 1
  		  // 接增益图必须在给 src 之前：createMediaElementSource 之后元素的声音
  		  // 就被重定向进图里了，顺序反了会丢头一段。
  		  audio.src = url
  		  bgmPlayer.audio = audio
  		  bgmPlayer.url = url
  		  bgmPlayer.kind = kind
  		  bgmPlayer.trackId = track.id
  		  bgmPlayer.baseVolume = baseVolume
  		  bgmPlayer.ducked = initialDuck
  		  bgmPlayer.hiddenPaused = false
  		  audio.addEventListener('ended', () => {
  		    if (bgmPlayer.audio !== audio) return
  		    // 曲子先播完：短淡一下再停，直接切会爆音。
  		    fadeBgm(BGM_END_FADE_MS)
  		  })
  		  audio.addEventListener('error', () => {
  		    if (bgmPlayer.audio !== audio) return
  		    console.error('[dsh-550c-boot] 音频播放出错', audio.error)
  		    stopBgm()
  		  })
  		  const startPlayback = () => {
  		    if (bgmPlayer.audio !== audio) return
  		    let started = null
  		    try {
  		      started = audio.play()
  		    } catch (error) {
  		      console.error('[dsh-550c-boot] 音频起不来', error)
  		      stopBgm()
  		      return
  		    }
  		    if (fadeInMs > 0) {
  		      const dest = bgmPlayer.ducked ? bgmPlayer.baseVolume * UEG_BGM_DUCK_FACTOR : bgmPlayer.baseVolume
  		      rampBgmLevel(dest, fadeInMs)
  		    }
  		    if (started !== undefined && typeof started.catch === 'function') {
  		      started.catch((error) => {
  		        if (bgmPlayer.audio !== audio) return
  		        // UEG 遇浏览器自动播放拦截（NotAllowedError）：挂起等待用户首次点击再补播，不报错。
  		        if (kind === 'ueg' && error && error.name === 'NotAllowedError' && typeof opts.onBlocked === 'function') {
  		          opts.onBlocked(startPlayback)
  		          return
  		        }
  		        console.error('[dsh-550c-boot] 音频自动播放被拒绝', error)
  		        stopBgm()
  		      })
  		    }
  		  }
  		  startPlayback()
  		  notifyBgm()
  		}

  		/** 淡出到 0 然后停下。 */
  		function fadeBgm(ms) {
  		  if (bgmPlayer.audio === null) return
  		  // 已经在淡出：不要重开一条斜坡（否则收口/拆除阶段会把正在跑的淡出打断重来）✗
  		  if (bgmPlayer.fading === true) return
  		  bgmPlayer.fading = true

  		  if (bgmPlayer.fadeTimer !== null) window.clearTimeout(bgmPlayer.fadeTimer)
  		  const duration = Math.max(0, ms)
  		  rampBgmLevel(0, duration)
  		  // 双保险：GainNode 可能因为 AudioContext 挂起/没连上而根本不生效，
  		  // 那种情况下声音会在 duration 结束后被 stopBgm 硬切 —— 听感就是"戛然而止" ✗
  		  // 所以这里同时把【元素音量】也按同样的时长降下来，两条任一生效都能听见淡出 ✓
  		  const audio = bgmPlayer.audio
  		  if (bgmPlayer.levelTimer !== null) window.clearTimeout(bgmPlayer.levelTimer)
  		  const from = audio.volume
  		  const started = Date.now()
  		  const step = () => {
  		    const ratio = duration <= 0 ? 1 : Math.min(1, (Date.now() - started) / duration)
  		    audio.volume = Math.max(0, from * (1 - ratio))
  		    if (ratio < 1) { bgmPlayer.levelTimer = window.setTimeout(step, 40) } else { bgmPlayer.levelTimer = null }
  		  }
  		  step()
  		  bgmPlayer.fadeTimer = window.setTimeout(() => {
  		    bgmPlayer.fadeTimer = null
  		    bgmPlayer.fading = false
  		    stopBgmNow()
  		  }, duration + 180)
  		}

  		/** 停：先淡出再真正停。同时递增代次，作废任何在途的 IndexedDB 异步读盘。 */
  		function stopBgm() {
  		  bgmPlayEpoch += 1
  		  pendingBootFade = null
  		  if (bootFadeTimer !== null) {
  		    window.clearTimeout(bootFadeTimer)
  		    bootFadeTimer = null
  		  }
  		  if (bgmPlayer.audio === null) { stopBgmNow(); return }
  		  fadeBgm(Math.max(120, readBgmFade()))
  		}
  		/** 强制立刻停：无视 fading，专供新曲接管或插件卸载时彻底清场。 */
  		function stopBgmImmediate() {
  		  bgmPlayer.fading = false
  		  stopBgmNow()
  		}

  		/** 立刻停：暂停、释放 blob URL、断开增益图。 */
  		function stopBgmNow() {
  		  // 淡出还在跑：不要抢停（桌面端拆除脚手架时会调到这里，
  		  // 一停就是"淡到一半突然没了"，正是用户听到的那一帧）✗
  		  if (bgmPlayer.fading === true) return
  		  bgmPlayer.fading = false
  		  bgmPlayer.ducked = false
  		  bgmPlayer.hiddenPaused = false
  		  if (bgmPlayer.fadeTimer !== null) {
  		    window.clearTimeout(bgmPlayer.fadeTimer)
  		    bgmPlayer.fadeTimer = null
  		  }
  		  if (bgmPlayer.levelTimer !== null) {
  		    window.clearTimeout(bgmPlayer.levelTimer)
  		    bgmPlayer.levelTimer = null
  		  }
  		  if (bgmPlayer.duckReleaseTimer !== null) {
  		    window.clearTimeout(bgmPlayer.duckReleaseTimer)
  		    bgmPlayer.duckReleaseTimer = null
  		  }
  		  if (bgmPlayer.handoffTimer !== null) {
  		    window.clearTimeout(bgmPlayer.handoffTimer)
  		    bgmPlayer.handoffTimer = null
  		  }
  		  const audio = bgmPlayer.audio
  		  const ctx = bgmPlayer.context
  		  // 先把状态清掉再动元素：load() 会抛一个 error 事件，
  		  // 那时如果还认得这个 audio，处理器会再停一次。
  		  bgmPlayer.audio = null
  		  bgmPlayer.gain = null
  		  bgmPlayer.source = null
  		  bgmPlayer.context = null
  		  bgmPlayer.kind = null
  		  bgmPlayer.trackId = null
  		  bgmPlayer.baseVolume = 0
  		  if (audio !== null) {
  		    try {
  		      audio.pause()
  		      audio.removeAttribute('src')
  		      audio.load()
  		    } catch (error) {
  		      /* 元素已经不在了 */
  		    }
  		  }
  		  if (ctx !== null) {
  		    try {
  		      ctx.close()
  		    } catch (error) {
  		      /* 已经关了 */
  		    }
  		  }
  		  if (bgmPlayer.url !== null) {
  		    try {
  		      URL.revokeObjectURL(bgmPlayer.url)
  		    } catch (error) {
  		      /* 已经释放过 */
  		    }
  		    bgmPlayer.url = null
  		  }
  		  notifyBgm()
  		}

  		/**
  		 * 单调递增的播放代次：IndexedDB 读 Blob 是异步的，每次发起新播放 / 淡出 / 停止
  		 * 都推进代次，旧请求回调醒来发现代次不对就立刻退场 —— 绝不漏音、绝不抢播。
  		 */
  		let bgmPlayEpoch = 0
  		/** 在途的开机淡出排程：scheduleBootFade 早于 Blob 读完时暂存，起播瞬间立刻补挂。 */
  		let pendingBootFade = null

  		/** UEG 独占开场（未开连播）时自带独立声景与配音，开机音乐自动让位避免撞声。 */
  		function isUegLoginScreen() {
  		  try {
  		    if (typeof readLoginScreen !== 'function' || readLoginScreen() !== 'ueg') return false
  		    if (typeof readLoginChain === 'function' && readLoginChain() === 'on') return false
  		    return true
  		  } catch (error) {
  		    return false
  		  }
  		}

  		/**
  		 * 开机配乐：片头一开始就放。只播一遍，片头结束由 finish() 收。
  		 *
  		 * 整个函数吞掉自己的异常：音乐是配菜，片头是主菜 ——
  		 * 配菜出问题绝不能把主菜带下去。
  		 */
  		function startBootMusic() {
  		  try {
  		    if (!readBgmEnabled()) return
  		    if (isUegLoginScreen()) return
  		    const track = currentBgmTrack()
  		    if (track === null) return
  		    const epoch = ++bgmPlayEpoch
  		    pendingBootFade = null
  		    // 读 Blob 是异步的；片头不等音乐，但也不能因为「还没读出来」就永远静默。
  		    readBgmBlob(track.id).then((blob) => {
  		      // 读回来时片头可能已收口/跳过/被新请求顶掉：任何一条成立都绝不漏音。
  		      if (
  		        epoch !== bgmPlayEpoch ||
  		        blob === null ||
  		        pluginTornDown ||
  		        liveOverlay === null ||
  		        liveOverlay.finished === true
  		      ) {
  		        return
  		      }
  		      try {
  		        playBgmTrack(track, blob, 'boot')
  		        // scheduleBootFade 往往在 Blob 读完前就已同步调用；这里按已流逝时长补挂定时淡出。
  		        if (pendingBootFade !== null && pendingBootFade.epoch === epoch) {
  		          const elapsed = Math.max(0, performance.now() - pendingBootFade.startedAt)
  		          const remaining = Math.max(0, pendingBootFade.totalMs - elapsed)
  		          pendingBootFade = null
  		          scheduleBootFade(remaining)
  		        }
  		      } catch (error) {
  		        console.error('[dsh-550c-boot] 开机音乐起不来', error)
  		      }
  		    })
  		  } catch (error) {
  		    console.error('[dsh-550c-boot] 开机音乐起不来', error)
  		  }
  		}

  		/** 当前生效的 UEG 背景曲目。 */
  		function currentUegBgmTrack() {
  		  const id = readUegBgmCurrent()
  		  if (id === '') return null
  		  const found = readBgmIndex().find((item) => item.id === id)
  		  return found === undefined ? null : found
  		}

  		/** UEG 人声是否正在播报（父页通过 iframe postMessage 同步）。 */
  		let uegVoiceSpeaking = false
  		/** 浏览器拦截自动播放时挂起的 UEG 音乐补播句柄。 */
  		let pendingUegMusicRetry = null

  		/**
  		 * 550C → UEG 连播且两边选了同一首歌：不要先淡到 0 再重头播，
  		 * 而是平滑滑向 UEG 音量并设 2 秒兜底定时器，等 UEG 挂载立刻接管。
  		 */
  		function canHandoffBootToUegMusic() {
  		  try {
  		    if (!readUegBgmEnabled()) return false
  		    if (bgmPlayer.audio === null || bgmPlayer.kind !== 'boot' || bgmPlayer.audio.ended) return false
  		    const uegTrack = currentUegBgmTrack()
  		    return uegTrack !== null && bgmPlayer.trackId === uegTrack.id
  		  } catch (error) {
  		    return false
  		  }
  		}

  		function handoffBootMusicToUeg() {
  		  try {
  		    if (bootFadeTimer !== null) {
  		      window.clearTimeout(bootFadeTimer)
  		      bootFadeTimer = null
  		    }
  		    pendingBootFade = null
  		    if (bgmPlayer.audio === null) return
  		    const dest = readUegBgmVolume()
  		    bgmPlayer.baseVolume = dest
  		    rampBgmLevel(dest, 420)
  		    if (bgmPlayer.handoffTimer !== null) window.clearTimeout(bgmPlayer.handoffTimer)
  		    // 兜底：若 UEG 因任何异常未能接管，2 秒后自动淡出，绝不永久空放。
  		    bgmPlayer.handoffTimer = window.setTimeout(() => {
  		      bgmPlayer.handoffTimer = null
  		      if (bgmPlayer.kind === 'boot') fadeBgm(readBgmFade())
  		    }, 2000)
  		  } catch (error) {
  		    console.error('[dsh-550c-boot] 连播音乐接力失败', error)
  		  }
  		}

  		/**
  		 * UEG 背景音乐启动：
  		 *   ① 若刚从 550C 连播切入且同曲正在播 → 取消淡出、无缝接管为 'ueg' 声道；
  		 *   ② 若 UEG 关了背景音乐 → 顺手把连播残留的 550C 音乐短淡收掉，绝不撞 UEG 语音；
  		 *   ③ 否则异步读 IndexedDB Blob，用代次锁防漏音，并以淡入 + 语音闪避平稳起播。
  		 */
  		function startUegMusic() {
  		  try {
  		    uegVoiceSpeaking = false
  		    pendingUegMusicRetry = null
  		    if (!readUegBgmEnabled() || pluginTornDown) {
  		      if (bgmPlayer.kind === 'boot' && bgmPlayer.audio !== null) fadeBgm(320)
  		      return
  		    }
  		    const track = currentUegBgmTrack()
  		    if (track === null) {
  		      if (bgmPlayer.kind === 'boot' && bgmPlayer.audio !== null) fadeBgm(320)
  		      return
  		    }
  		    if (bgmPlayer.audio !== null && bgmPlayer.kind === 'boot' && bgmPlayer.trackId === track.id && !bgmPlayer.audio.ended) {
  		      if (bgmPlayer.handoffTimer !== null) {
  		        window.clearTimeout(bgmPlayer.handoffTimer)
  		        bgmPlayer.handoffTimer = null
  		      }
  		      if (bgmPlayer.fadeTimer !== null) {
  		        window.clearTimeout(bgmPlayer.fadeTimer)
  		        bgmPlayer.fadeTimer = null
  		      }
  		      if (bootFadeTimer !== null) {
  		        window.clearTimeout(bootFadeTimer)
  		        bootFadeTimer = null
  		      }
  		      bgmPlayer.fading = false
  		      bgmPlayer.kind = 'ueg'
  		      bgmPlayer.baseVolume = readUegBgmVolume()
  		      const want = uegVoiceSpeaking && readUegBgmDuck() === 'on'
  		        ? bgmPlayer.baseVolume * UEG_BGM_DUCK_FACTOR
  		        : bgmPlayer.baseVolume
  		      bgmPlayer.ducked = uegVoiceSpeaking && readUegBgmDuck() === 'on'
  		      rampBgmLevel(want, 260)
  		      notifyBgm()
  		      return
  		    }
  		    // 不同曲或独立进入 UEG：停掉试听/550C 残留，递增代次后读盘起播。
  		    const epoch = ++bgmPlayEpoch
  		    pendingBootFade = null
  		    if (bootFadeTimer !== null) {
  		      window.clearTimeout(bootFadeTimer)
  		      bootFadeTimer = null
  		    }
  		    if (bgmPlayer.audio !== null) fadeBgm(260)
  		    readBgmBlob(track.id).then((blob) => {
  		      if (
  		        epoch !== bgmPlayEpoch ||
  		        blob === null ||
  		        pluginTornDown ||
  		        (typeof liveLogin !== 'undefined' && liveLogin === null)
  		      ) {
  		        return
  		      }
  		      try {
  		        playBgmTrack(track, blob, 'ueg', {
  		          volume: readUegBgmVolume(),
  		          fadeInMs: UEG_BGM_FADE_IN_MS,
  		          onBlocked: (retry) => {
  		            pendingUegMusicRetry = { epoch: epoch, retry: retry, until: performance.now() + 8000 }
  		          },
  		        })
  		      } catch (error) {
  		        console.error('[dsh-550c-boot] UEG 背景音乐起不来', error)
  		      }
  		    })
  		  } catch (error) {
  		    console.error('[dsh-550c-boot] UEG 背景音乐起不来', error)
  		  }
  		}

  		/** 语音闪避（Ducking）：UEG 播报人声时把背景音乐平滑压到 25%，说完后延迟 120ms 回升。 */
  		function duckUegMusic(speaking) {
  		  try {
  		    uegVoiceSpeaking = speaking === true
  		    if (bgmPlayer.kind !== 'ueg' || bgmPlayer.audio === null || bgmPlayer.fading) return
  		    if (readUegBgmDuck() !== 'on') return
  		    if (bgmPlayer.duckReleaseTimer !== null) {
  		      window.clearTimeout(bgmPlayer.duckReleaseTimer)
  		      bgmPlayer.duckReleaseTimer = null
  		    }
  		    if (speaking) {
  		      bgmPlayer.ducked = true
  		      rampBgmLevel(bgmPlayer.baseVolume * UEG_BGM_DUCK_FACTOR, UEG_BGM_DUCK_DOWN_MS)
  		      return
  		    }
  		    bgmPlayer.duckReleaseTimer = window.setTimeout(() => {
  		      bgmPlayer.duckReleaseTimer = null
  		      if (bgmPlayer.kind !== 'ueg' || bgmPlayer.audio === null || bgmPlayer.fading || uegVoiceSpeaking) return
  		      bgmPlayer.ducked = false
  		      rampBgmLevel(bgmPlayer.baseVolume, UEG_BGM_DUCK_UP_MS)
  		    }, UEG_BGM_DUCK_RELEASE_DELAY_MS)
  		  } catch (error) {
  		    /* 闪避失败不影响主流程 */
  		  }
  		}

  		/** 用户点击/按键后，若之前 UEG 背景音乐被自动播放策略拦截，立即补播。 */
  		function resumePendingUegMusic() {
  		  try {
  		    if (pendingUegMusicRetry === null) return
  		    const task = pendingUegMusicRetry
  		    pendingUegMusicRetry = null
  		    if (task.epoch !== bgmPlayEpoch || performance.now() > task.until) return
  		    task.retry()
  		  } catch (error) {
  		    /* 静默跳过 */
  		  }
  		}

  		/** 窗口切到后台时同步暂停 UEG 背景音乐，避免画面停住但音乐独奏。 */
  		function pauseUegMusicForHidden(hidden) {
  		  try {
  		    if (bgmPlayer.kind !== 'ueg' || bgmPlayer.audio === null || bgmPlayer.fading) return
  		    if (hidden) {
  		      if (!bgmPlayer.audio.paused) {
  		        bgmPlayer.hiddenPaused = true
  		        bgmPlayer.audio.pause()
  		      }
  		      return
  		    }
  		    if (bgmPlayer.hiddenPaused) {
  		      bgmPlayer.hiddenPaused = false
  		      bgmPlayer.audio.play().catch(() => {})
  		    }
  		  } catch (error) {
  		    /* 忽略 */
  		  }
  		}

  		/** UEG 结束或跳过：平滑淡出并失效所有在途读取。 */
  		function fadeOutUegMusic(overrideMs) {
  		  try {
  		    uegVoiceSpeaking = false
  		    pendingUegMusicRetry = null
  		    bgmPlayEpoch += 1
  		    if (bgmPlayer.duckReleaseTimer !== null) {
  		      window.clearTimeout(bgmPlayer.duckReleaseTimer)
  		      bgmPlayer.duckReleaseTimer = null
  		    }
  		    if (bgmPlayer.kind !== 'ueg' || bgmPlayer.audio === null) return
  		    const ms = typeof overrideMs === 'number' ? overrideMs : readUegBgmFade()
  		    fadeBgm(ms)
  		  } catch (error) {
  		    console.error('[dsh-550c-boot] UEG 背景音乐淡出失败', error)
  		  }
  		}

  		/** 当前生效的曲目。 */
  		function currentBgmTrack() {
  		  const id = readBgmCurrent()
  		  if (id === '') return null
  		  const found = readBgmIndex().find((item) => item.id === id)
  		  return found === undefined ? null : found
  		}

  		/**
  		 * 片头结束：音乐开始淡出。
  		 *
  		 * 这条路径在 finish() 里，而 finish() 是片头唯一的收口 —— 它要是抛出去，
  		 * 遮罩就永远退不掉了（用户会卡在一块黑屏前，连设置都进不去）。所以这里
  		 * 同样吞掉自己的异常。
  		 */
  		function fadeOutBootMusic(overrideMs) {
  		  try {
  		    // 无论当前音频是否已从 IndexedDB 读出，先作废在途读盘并清掉排程定时器：
  		    // 避免秒按 Esc 跳过后，几十毫秒后 Blob 读完反而冒出声音。
  		    bgmPlayEpoch += 1
  		    pendingBootFade = null
  		    if (bootFadeTimer !== null) {
  		      window.clearTimeout(bootFadeTimer)
  		      bootFadeTimer = null
  		    }
  		    // 不再用 kind 做门禁：片头收口时不管当前是哪条路径起的，都要淡出，
  		    // 否则一旦 kind 不是 'boot'，这里直接 return，音乐就被后续 stopBgm 硬切 ✗
  		    if (bgmPlayer.audio === null) return
  		    // 优先用设置里的淡出时长（用户可调 0.3–4 秒）；只有显式传参时才覆盖 ✓
  		    const ms = typeof overrideMs === 'number' ? overrideMs : readBgmFade()
  		    fadeBgm(ms)
  		  } catch (error) {
  		    console.error('[dsh-550c-boot] 开机音乐淡出失败', error)
  		  }
  		}
  		/** 按片头总时长提前排好淡出：淡出正好收在画面结束后的余韵里 ✓ */
  		let bootFadeTimer = null
  		function scheduleBootFade(splashTotalMs) {
  		  try {
  		    if (bootFadeTimer !== null) window.clearTimeout(bootFadeTimer)
  		    bootFadeTimer = null
  		    const total = Number(splashTotalMs)
  		    if (!Number.isFinite(total)) return
  		    if (bgmPlayer.audio === null) {
  		      // Blob 还在异步从 IndexedDB 读取中：记下代次与起点，起播时立刻补挂定时淡出。
  		      if (bgmPlayEpoch > 0) {
  		        pendingBootFade = { epoch: bgmPlayEpoch, startedAt: performance.now(), totalMs: total }
  		      }
  		      return
  		    }
  		    pendingBootFade = null
  		    const fade = Math.max(BGM_FADE_MIN_MS, readBgmFade())
  		    // 让淡出在【画面结束后约 2.5 秒】才收完，听感上更自然 ✓（见 BGM_TAIL_MS）
  		    const delay = Math.max(0, total + BGM_TAIL_MS - fade)
  		    bootFadeTimer = window.setTimeout(() => {
  		      bootFadeTimer = null
  		      fadeBgm(fade)
  		    }, delay)
  		  } catch (error) {
  		    console.error('[dsh-550c-boot] 排程淡出失败', error)
  		  }
  		}

  		/**
  		 * 试听一首曲子（设置页用）。与开机配乐互斥：这里先把正在放的停掉。
  		 *
  		 * 返回值变成 Promise<boolean>：Blob 要从 IndexedDB 读，是异步的。
  		 */
  		async function previewBgm(track) {
  		  stopBgm()
  		  const epoch = ++bgmPlayEpoch
  		  const blob = await readBgmBlob(track.id)
  		  if (epoch !== bgmPlayEpoch || blob === null) return false
  		  playBgmTrack(track, blob, 'preview')
  		  return true
  		}

  		/** 停掉正在试听的曲子。 */
  		function stopPreviewBgm() {
  		  if (bgmPlayer.kind !== 'preview') return
  		  stopBgm()
  		}

  		/**
  		 * 把连续变化的值延迟写进存储（滑杆拖动时别每像素写一次）。
  		 *
  		 * 依赖数组只放 value：write 是模块级函数，换它没有意义 —— 这一点和原来的两段
  		 * useEffect 完全一致，只是把重复的两份合成一份。
  		 */
  		function useDebouncedWrite(value, write) {
  		  React.useEffect(() => {
  		    const timer = window.setTimeout(() => write(value), 200)
  		    return () => window.clearTimeout(timer)
  		  }, [value])
  		}

  		/**
  		 * 重命名后的新索引；名字为空 / 没变化 / 找不到 id 都返回 null（调用方据此不落盘）。
  		 *
  		 * 抽成纯函数的理由：这段判断是曲库唯一有点分支的地方，留在回调里只能靠手点验。
  		 */
  		function renameInIndex(index, id, name) {
  		  const track = index.find((item) => item.id === id)
  		  if (track === undefined || name === '' || name === track.name) return null
  		  return index.map((item) => (item.id === id ? Object.assign({}, item, { name: name }) : item))
  		}

  		/* ── 设置页组件 ────────────────────────────────────────────────────────── */

  		const MUSIC_STYLE_ID = 'dsh550c-boot-music-style'

  		/** 开机音乐区块自己的样式表：跟随 DSH 的明暗主题，只用中性底 + 一处强调色。 */
  		const MUSIC_CSS = [
  		  '.dsh550c-music{display:flex;flex-direction:column;gap:10px;padding:12px 0 4px;min-width:0}',
  		  '.dsh550c-music-controls{display:flex;align-items:center;gap:16px;flex-wrap:wrap;min-width:0}',
  		  '.dsh550c-music-slider{display:flex;align-items:center;gap:8px;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary,#666);white-space:nowrap}',
  		  '.dsh550c-music-slider input[type=range]{width:120px;accent-color:var(--dsw-alias-brand-primary,#4d6bfe)}',
  		  '.dsh550c-music-value{font-variant-numeric:tabular-nums;min-width:40px;text-align:right;color:var(--dsw-alias-label-primary,#191919)}',
  		  '.dsh550c-music-list{display:flex;flex-direction:column;gap:8px;min-width:0}',
  		  '.dsh550c-music-item{border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.35));border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;gap:8px;min-width:0}',
  		  '.dsh550c-music-head{display:flex;align-items:baseline;gap:10px;flex-wrap:wrap;min-width:0}',
  		  '.dsh550c-music-name{font-size:13px;line-height:1.5;font-weight:600;color:var(--dsw-alias-label-primary,#191919);word-break:break-all;min-width:0}',
  		  '.dsh550c-music-meta{font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary,#666);white-space:nowrap;margin-left:auto}',
  		  '.dsh550c-music-tag{font-size:11px;line-height:1.6;color:var(--dsw-alias-brand-primary,#4d6bfe);border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.35));border-radius:4px;padding:0 5px}',
  		  '.dsh550c-music-acts{display:flex;align-items:center;gap:8px;flex-wrap:wrap}',
  		  '.dsh550c-music-empty{font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary,#666)}',
  		].join('\n')

  		function ensureMusicStyle() {
  		  if (document.getElementById(MUSIC_STYLE_ID) !== null) return
  		  const style = document.createElement('style')
  		  style.id = MUSIC_STYLE_ID
  		  style.textContent = MUSIC_CSS
  		  document.head.appendChild(style)
  		}

  		/** 文件选择框的 id 序号：同一个设置页可能同时挂着两份（通用页 + 550C 页）。 */
  		let bgmFileSeq = 0

  		/**
  		 * 「开机音乐」区块的组件树。
  		 *
  		 * 这块原来是一个 295 行的函数：开关、导入、两个滑杆、曲库列表、每首曲目的
  		 * 试听 / 重命名 / 删除、空库提示，全挤在一个闭包里 —— 改一处要顺着往下读两百行。
  		 *
  		 * 现在拆成六块，状态只留在外壳：
  		 *
  		 *   MusicRow         外壳：持有全部状态与副作用（存储去抖、播放状态订阅）
  		 *   MusicToggle      开关（关闭 / 开启）
  		 *   MusicTransport   导入按钮 + 音量 + 淡出
  		 *   MusicLibrary     曲库容器（逐首下发）
  		 *   MusicTrackItem   单首：试听 / 设为开机 / 重命名 / 删除
  		 *   MusicEmptyHint   空库提示
  		 *
  		 * 规矩：子组件不读也不写 localStorage，一律由外壳通过 props 下发状态与回调。
  		 * 以前"同一份状态被五处各自读一遍"，改一次要改五处 —— 别再退回去。
  		 */
  		/**
  		 * 曲库的状态与写入口，一个自定义 hook。
  		 *
  		 * 为什么单独抽：这堆东西（9 个状态 / 4 个 effect / 9 个回调）跟渲染没有关系，
  		 * 留在组件里只会让"外壳"重新长成两百行 —— 也就是这轮要消掉的那种结构。
  		 * 抽出来之后，外壳只负责拼装，逻辑要单测也能单独喂。
  		 */
  		function useMusicLibrary(scope) {
  		  const isUeg = scope === 'ueg'
  		  const readEnabled = isUeg ? readUegBgmEnabled : readBgmEnabled
  		  const writeEnabled = isUeg ? writeUegBgmEnabled : writeBgmEnabled
  		  const readCurrent = isUeg ? readUegBgmCurrent : readBgmCurrent
  		  const writeCurrent = isUeg ? writeUegBgmCurrent : writeBgmCurrent
  		  const readVolume = isUeg ? readUegBgmVolume : readBgmVolume
  		  const writeVolume = isUeg ? writeUegBgmVolume : writeBgmVolume
  		  const readFade = isUeg ? readUegBgmFade : readBgmFade
  		  const writeFade = isUeg ? writeUegBgmFade : writeBgmFade

  		  const [enabled, setEnabled] = React.useState(readEnabled)
  		  const [volume, setVolume] = React.useState(readVolume)
  		  const [fade, setFade] = React.useState(readFade)
  		  const [duck, setDuck] = React.useState(readUegBgmDuck)
  		  const [index, setIndex] = React.useState(readBgmIndex)
  		  const [current, setCurrent] = React.useState(readCurrent)
  		  const [note, setNote] = React.useState(null)
  		  const [editing, setEditing] = React.useState(null)
  		  const [confirming, setConfirming] = React.useState(null)
  		  const [previewing, setPreviewing] = React.useState(readPreviewTrackId)
  		  const [fileId] = React.useState(() => 'dsh550c-bgm-file-' + String(++bgmFileSeq))

  		  React.useEffect(() => {
  		    ensureRowStyle()
  		    ensureMusicStyle()
  		  }, [])

  		  // 老曲库搬进 IndexedDB：只在设置页打开时跑一次，幂等。
  		  // 失败不提示（下次打开再试），成功也不提示（用户不需要知道存储层换了）。
  		  React.useEffect(() => {
  		    migrateBgmLibrary().then(() => {
  		      // 搬完之后对一次账：IndexedDB 里有没有索引里已经没有的孤儿。
  		      // 只读不删 —— 删除不可逆，宁可留一点垃圾也不误删用户的歌。
  		      findOrphanBgmBlobs(readBgmIndex().map((item) => item.id)).then((orphans) => {
  		        if (orphans.length === 0) return
  		        console.info('[dsh-550c-boot] 发现 ' + String(orphans.length) + ' 首孤儿曲目，已保留未删')
  		      })
  		    })
  		  }, [])

  		  // 播放状态是模块里的，界面靠这个订阅跟着变（试听按钮在「试听 / 停止」之间切）。
  		  React.useEffect(() => {
  		    const listener = () => setPreviewing(readPreviewTrackId())
  		    bgmListeners.add(listener)
  		    return () => {
  		      bgmListeners.delete(listener)
  		    }
  		  }, [])

  		  // 550C 与 UEG 页签共享曲库：任一侧导入/改名/删歌后，另一侧立即刷新列表。
  		  React.useEffect(() => {
  		    const syncLib = () => {
  		      setIndex(readBgmIndex())
  		      setCurrent(readCurrent())
  		    }
  		    bgmLibraryListeners.add(syncLib)
  		    return () => {
  		      bgmLibraryListeners.delete(syncLib)
  		    }
  		  }, [])

  		  // 滑杆是连续拖动的：写存储按 200ms 收一次，不然拖一次写几十次。
  		  useDebouncedWrite(volume, writeVolume)
  		  useDebouncedWrite(fade, writeFade)

  		  /* ── 唯一的写入口：子组件只调这些，不碰存储 ───────────────────────── */

  		  const toggleEnabled = (next) => {
  		    writeEnabled(next)
  		    setEnabled(next)
  		  }

  		  const toggleDuck = (next) => {
  		    writeUegBgmDuck(next)
  		    setDuck(readUegBgmDuck())
  		  }

  		  const pickFile = () => {
  		    const input = document.getElementById(fileId)
  		    if (input === null) return
  		    input.click()
  		  }

  		  const onFilePicked = (event) => {
  		    const input = event.target
  		    const file = input.files && input.files[0]
  		    // 选同一个文件不会再触发 change，先把值清空。
  		    input.value = ''
  		    if (!file) return
  		    const wasEmpty = readBgmIndex().length === 0
  		    const wasEnabled = readEnabled()
  		    importBgmFile(file).then((result) => {
  		      if (result.ok) {
  		        if (isUeg && result.id) writeUegBgmCurrent(result.id)
  		        if ((wasEmpty || isUeg) && !wasEnabled) {
  		          writeEnabled(true)
  		          setEnabled(true)
  		          result.text = result.text + (isUeg ? '已设为 UEG 背景曲目并开启。' : '已设为开机曲目，开机音乐已打开。')
  		        }
  		        setIndex(readBgmIndex())
  		        setCurrent(readCurrent())
  		        notifyBgmLibrary()
  		      }
  		      setNote({ ok: result.ok, text: result.text })
  		    })
  		  }

  		  const setCurrentTrack = (id) => {
  		    writeCurrent(id)
  		    setCurrent(id)
  		    setNote({ ok: true, text: isUeg ? '已设为 UEG 背景曲目。' : '已设为开机曲目。' })
  		  }

  		  const startRename = (id) => {
  		    setConfirming(null)
  		    setEditing(id)
  		  }

  		  const commitRename = (id, value) => {
  		    const next = renameInIndex(readBgmIndex(), id, String(value ?? '').trim())
  		    setEditing(null)
  		    if (next !== null && writeBgmIndex(next)) {
  		      setIndex(next)
  		      notifyBgmLibrary()
  		    }
  		  }

  		  const removeTrack = async (id) => {
  		    const track = readBgmIndex().find((item) => item.id === id)
  		    stopPreviewBgm()
  		    // 索引先落盘，Blob 后删：反过来的话，索引写失败会留下悬空条目。
  		    const next = readBgmIndex().filter((item) => item.id !== id)
  		    writeBgmIndex(next)
  		    if (readBgmCurrent() === id) writeBgmCurrent(next.length > 0 ? next[0].id : '')
  		    try {
  		      if (window.localStorage.getItem(UEG_BGM_CURRENT_KEY) === id) {
  		        writeUegBgmCurrent(next.length > 0 ? next[0].id : '')
  		      }
  		    } catch (error) {
  		      /* private mode */
  		    }
  		    try {
  		      await deleteBgmBlob(id)
  		    } catch (error) {
  		      /* 删不掉最多留一点垃圾，不影响功能 */
  		    }
  		    setIndex(next)
  		    setCurrent(readCurrent())
  		    setConfirming(null)
  		    notifyBgmLibrary()
  		    setNote({ ok: true, text: '已删除' + (track === undefined ? '' : '「' + track.name + '」') + '。' })
  		  }

  		  const togglePreview = async (track) => {
  		    if (previewing === track.id) {
  		      stopPreviewBgm()
  		      setPreviewing(null)
  		      return
  		    }
  		    // 试听和开机配乐互斥：开新的之前先停旧的。
  		    const started = await previewBgm(track)
  		    if (!started) {
  		      setNote({ ok: false, text: '这条曲目的音频数据读不出来，删掉重导一次。' })
  		      return
  		    }
  		    setPreviewing(track.id)
  		  }

  		  const used = index.reduce((sum, item) => sum + (Number(item.bytes) || 0), 0)

  		  return {
  		    enabled: enabled,
  		    volume: volume,
  		    fade: fade,
  		    duck: duck,
  		    index: index,
  		    current: current,
  		    note: note,
  		    editing: editing,
  		    confirming: confirming,
  		    previewing: previewing,
  		    fileId: fileId,
  		    used: used,
  		    setVolume: setVolume,
  		    setFade: setFade,
  		    toggleDuck: toggleDuck,
  		    setConfirming: setConfirming,
  		    toggleEnabled: toggleEnabled,
  		    pickFile: pickFile,
  		    onFilePicked: onFilePicked,
  		    setCurrentTrack: setCurrentTrack,
  		    startRename: startRename,
  		    commitRename: commitRename,
  		    removeTrack: removeTrack,
  		    togglePreview: togglePreview,
  		  }
  		}

  		function MusicRow() {
  		  const music = useMusicLibrary()
  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-music' },
  		    React.createElement(MusicToggle, { enabled: music.enabled, onToggle: music.toggleEnabled }),
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-note' },
  		      '无需提前裁剪：完整档约 17 秒 · 简易档约 4 秒，完整音频可直接导入本机曲库（IndexedDB，上限 200 MB），超出片头部分自动渐弱淡出。',
  		    ),
  		    React.createElement(MusicTransport, {
  		      fileId: music.fileId,
  		      volume: music.volume,
  		      fade: music.fade,
  		      onPickFile: music.pickFile,
  		      onFilePicked: music.onFilePicked,
  		      onVolume: music.setVolume,
  		      onFade: music.setFade,
  		    }),
  		    // 导入结果紧跟在操作行下面：反馈离动作越近越好，
  		    // 隔着一行容量信息的话，导入失败时用户会先去找别的问题。
  		    music.note === null
  		      ? null
  		      : React.createElement('div', { className: 'dsh550c-note ' + (music.note.ok ? 'up' : 'bad') }, music.note.text),
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-note' },
  		      '曲库已用 ' + formatBgmSize(music.used) + ' / ' + String(Math.round(BGM_TOTAL_MAX_BYTES / 1024 / 1024 * 10) / 10) + ' MB',
  		    ),
  		    music.index.length === 0
  		      ? React.createElement(MusicEmptyHint)
  		      : React.createElement(MusicLibrary, {
  		          tracks: music.index,
  		          current: music.current,
  		          editing: music.editing,
  		          confirming: music.confirming,
  		          previewing: music.previewing,
  		          onPreview: music.togglePreview,
  		          onSetCurrent: music.setCurrentTrack,
  		          onStartRename: music.startRename,
  		          onCommitRename: music.commitRename,
  		          onConfirm: music.setConfirming,
  		          onRemove: music.removeTrack,
  		        }),
  		  )
  		}

  		/** 开关行：关闭 / 开启。 */
  		function MusicToggle(props) {
  		  const options = [
  		    { value: false, label: '关闭' },
  		    { value: true, label: '开启' },
  		  ]
  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-row' },
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-row-text' },
  		      React.createElement('div', { className: 'dsh550c-row-title' }, '开机音乐'),
  		      React.createElement('div', { className: 'dsh550c-row-desc' }, '片头播放时播放该音频，片头结束前渐弱淡出。音乐要比片头长 2 秒以上，否则会先播完。'),
  		    ),
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-row-ctrl' },
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-seg' },
  		        options.map((option) =>
  		          React.createElement(
  		            'button',
  		            {
  		              key: String(option.value),
  		              type: 'button',
  		              className: props.enabled === option.value ? 'on' : '',
  		              onClick: () => props.onToggle(option.value),
  		            },
  		            option.label,
  		          ),
  		        ),
  		      ),
  		    ),
  		  )
  		}

  		/** 操作行：导入按钮（+ 隐藏的文件框）、音量、淡出。 */
  		function MusicTransport(props) {
  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-row' },
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-music-controls' },
  		      React.createElement('button', { type: 'button', className: 'dsh550c-preview', onClick: props.onPickFile }, '导入音频'),
  		      React.createElement('input', {
  		        type: 'file',
  		        id: props.fileId,
  		        accept: 'audio/*',
  		        style: { display: 'none' },
  		        onChange: props.onFilePicked,
  		      }),
  		      React.createElement(
  		        'label',
  		        { className: 'dsh550c-music-slider' },
  		        '音量',
  		        React.createElement('input', {
  		          type: 'range',
  		          min: 0,
  		          max: 1,
  		          step: 0.05,
  		          value: props.volume,
  		          onChange: (event) => props.onVolume(Number(event.target.value)),
  		        }),
  		        React.createElement('span', { className: 'dsh550c-music-value' }, Math.round(props.volume * 100) + '%'),
  		      ),
  		      React.createElement(
  		        'label',
  		        { className: 'dsh550c-music-slider' },
  		        '淡出',
  		        React.createElement('input', {
  		          type: 'range',
  		          min: BGM_FADE_MIN_MS,
  		          max: BGM_FADE_MAX_MS,
  		          step: 100,
  		          value: props.fade,
  		          onChange: (event) => props.onFade(Number(event.target.value)),
  		        }),
  		        React.createElement('span', { className: 'dsh550c-music-value' }, (props.fade / 1000).toFixed(1) + 's'),
  		      ),
  		    ),
  		  )
  		}

  		/** 曲库容器：只管遍历，不持有状态。 */
  		function MusicLibrary(props) {
  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-music-list' },
  		    props.tracks.map((track) =>
  		      React.createElement(MusicTrackItem, {
  		        key: track.id,
  		        track: track,
  		        isCurrent: props.current === track.id,
  		        selectLabel: props.selectLabel || '设为开机',
  		        isEditing: props.editing === track.id,
  		        isConfirming: props.confirming === track.id,
  		        isPreviewing: props.previewing === track.id,
  		        onPreview: props.onPreview,
  		        onSetCurrent: props.onSetCurrent,
  		        onStartRename: props.onStartRename,
  		        onCommitRename: props.onCommitRename,
  		        onConfirm: props.onConfirm,
  		        onRemove: props.onRemove,
  		      }),
  		    ),
  		  )
  		}

  		/** 单首曲目：试听 / 设为当前 / 重命名（Enter 或失焦提交）/ 删除（二次确认）。 */
  		function MusicTrackItem(props) {
  		  const track = props.track
  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-music-item' },
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-music-head' },
  		      props.isEditing
  		        ? React.createElement('input', {
  		            className: 'dsh550c-input',
  		            type: 'text',
  		            defaultValue: track.name,
  		            autoFocus: true,
  		            onKeyDown: (event) => {
  		              if (event.key === 'Enter') props.onCommitRename(track.id, event.target.value)
  		            },
  		            onBlur: (event) => props.onCommitRename(track.id, event.target.value),
  		          })
  		        : React.createElement('span', { className: 'dsh550c-music-name' }, track.name),
  		      React.createElement(
  		        'span',
  		        { className: 'dsh550c-music-meta' },
  		        formatBgmDuration(track.duration) + ' · ' + formatBgmSize(track.bytes) + ' MB',
  		      ),
  		      props.isCurrent ? React.createElement('span', { className: 'dsh550c-music-tag' }, '当前') : null,
  		    ),
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-music-acts' },
  		      React.createElement(
  		        'button',
  		        { type: 'button', className: 'dsh550c-preview', onClick: () => props.onPreview(track) },
  		        props.isPreviewing ? '停止' : '试听',
  		      ),
  		      props.isCurrent
  		        ? null
  		        : React.createElement(
  		            'button',
  		            { type: 'button', className: 'dsh550c-preview', onClick: () => props.onSetCurrent(track.id) },
  		            props.selectLabel || '设为开机',
  		          ),
  		      props.isEditing
  		        ? null
  		        : React.createElement(
  		            'button',
  		            { type: 'button', className: 'dsh550c-preview', onClick: () => props.onStartRename(track.id) },
  		            '重命名',
  		          ),
  		      props.isConfirming
  		        ? React.createElement(
  		            'button',
  		            { type: 'button', className: 'dsh550c-preview', onClick: () => props.onRemove(track.id) },
  		            '确认删除？',
  		          )
  		        : React.createElement(
  		            'button',
  		            { type: 'button', className: 'dsh550c-preview', onClick: () => props.onConfirm(track.id) },
  		            '删除',
  		          ),
  		    ),
  		  )
  		}

  		/** 空库提示。 */
  		function MusicEmptyHint() {
  		  return React.createElement('div', { className: 'dsh550c-music-empty' }, '曲库为空。点「导入音频」选一个本地音频文件。')
  		}

  		/** UEG 背景音乐区块：与 550C 共用本机 IndexedDB 曲库，但拥有独立开关 / 选曲 / 音量 / 淡出 / 语音闪避。 */
  		function UegMusicRow() {
  		  const music = useMusicLibrary('ueg')
  		  const toggleOptions = [
  		    { value: false, label: '关闭' },
  		    { value: true, label: '开启' },
  		  ]
  		  const duckOptions = [
  		    { value: 'on', label: '自动压低' },
  		    { value: 'off', label: '保持原音量' },
  		  ]
  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-music' },
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-row' },
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-row-text' },
  		        React.createElement('div', { className: 'dsh550c-row-title' }, 'UEG 背景音乐'),
  		        React.createElement('div', { className: 'dsh550c-row-desc' }, '与 550C 共享本地曲库，可独立选曲、调音量与淡出；与 550C 连播同曲时无缝衔接，不同曲自动切换。'),
  		      ),
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-row-ctrl' },
  		        React.createElement(
  		          'div',
  		          { className: 'dsh550c-seg' },
  		          toggleOptions.map((option) =>
  		            React.createElement(
  		              'button',
  		              {
  		                key: String(option.value),
  		                type: 'button',
  		                className: music.enabled === option.value ? 'on' : '',
  		                onClick: () => music.toggleEnabled(option.value),
  		              },
  		              option.label,
  		            ),
  		          ),
  		        ),
  		      ),
  		    ),
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-row' },
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-row-text' },
  		        React.createElement('div', { className: 'dsh550c-row-title' }, '人声闪避'),
  		        React.createElement('div', { className: 'dsh550c-row-desc' }, 'UEG 语音播报时自动把背景音乐平滑压低至 25%，说完自动回升，防止与人声冲突。'),
  		      ),
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-row-ctrl' },
  		        React.createElement(
  		          'div',
  		          { className: 'dsh550c-seg' },
  		          duckOptions.map((option) =>
  		            React.createElement(
  		              'button',
  		              {
  		                key: option.value,
  		                type: 'button',
  		                className: music.duck === option.value ? 'on' : '',
  		                onClick: () => music.toggleDuck(option.value),
  		              },
  		              option.label,
  		            ),
  		          ),
  		        ),
  		      ),
  		    ),
  		    React.createElement(MusicTransport, {
  		      fileId: music.fileId,
  		      volume: music.volume,
  		      fade: music.fade,
  		      onPickFile: music.pickFile,
  		      onFilePicked: music.onFilePicked,
  		      onVolume: music.setVolume,
  		      onFade: music.setFade,
  		    }),
  		    music.note === null
  		      ? null
  		      : React.createElement('div', { className: 'dsh550c-note ' + (music.note.ok ? 'up' : 'bad') }, music.note.text),
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-note' },
  		      '共享曲库已用 ' + formatBgmSize(music.used) + ' / ' + String(Math.round(BGM_TOTAL_MAX_BYTES / 1024 / 1024 * 10) / 10) + ' MB',
  		    ),
  		    music.index.length === 0
  		      ? React.createElement(MusicEmptyHint)
  		      : React.createElement(MusicLibrary, {
  		          tracks: music.index,
  		          current: music.current,
  		          selectLabel: '设为 UEG',
  		          editing: music.editing,
  		          confirming: music.confirming,
  		          previewing: music.previewing,
  		          onPreview: music.togglePreview,
  		          onSetCurrent: music.setCurrentTrack,
  		          onStartRename: music.startRename,
  		          onCommitRename: music.commitRename,
  		          onConfirm: music.setConfirming,
  		          onRemove: music.removeTrack,
  		        }),
  		  )
  		}
  		//#endregion

  		//#region src/login-css.js
  		/**
  		 * 「550C」设置行用到的样式表（在 shadow root 里注入）。
  		 *
  		 * 纯粹是字符串拼装，和编排逻辑分开 —— login.js 原本 969 行，
  		 * 光这一个函数就占 189 行，混在一起看代码很累。
  		 *
  		 * 注意：本文件会被 build.mjs 拼进一个模板字符串里，
  		 * 所以【绝对不能出现反引号或美元加大括号】。
  		 */

  		function loginShadowCss() {
  		  return `
  		:host{all:initial}
  		*{box-sizing:border-box;margin:0;padding:0}
  		.screen{position:absolute;inset:0;overflow:hidden;font-family:var(--font);color:var(--ink);
  		  background:var(--bg);-webkit-font-smoothing:antialiased}
  		.screen *{color:inherit}

  		/* ── atmosphere ─────────────────────────────────────────────────────────── */
  		.grain,.scanlines,.vignette{position:absolute;inset:0;pointer-events:none}
  		.grain{opacity:.5;background-image:
  		  repeating-linear-gradient(0deg,rgba(255,255,255,.020) 0 1px,transparent 1px 2px),
  		  repeating-linear-gradient(90deg,rgba(255,255,255,.014) 0 1px,transparent 1px 3px)}
  		.scanlines{background:repeating-linear-gradient(180deg,transparent 0 2px,rgba(0,0,0,.16) 2px 3px)}
  		.vignette{background:radial-gradient(120% 100% at 50% 50%,transparent 52%,rgba(0,0,0,.42) 100%)}
  		.sweep{position:absolute;top:0;bottom:0;width:34%;pointer-events:none;opacity:0;
  		  background:linear-gradient(100deg,transparent,var(--accent),transparent);filter:blur(2px)}
  		.sweep.on{animation:l-sweep 1100ms cubic-bezier(.4,0,.2,1) both}
  		@keyframes l-sweep{from{left:-40%;opacity:0}30%{opacity:.35}to{left:112%;opacity:0}}
  		.scanline{position:absolute;left:0;right:0;height:2px;top:-14%;pointer-events:none;opacity:0;
  		  background:linear-gradient(90deg,transparent,var(--accent),transparent);filter:blur(.4px)}
  		.scanline.on{animation:l-scan 3.6s linear infinite}
  		@keyframes l-scan{0%{top:-14%;opacity:0}10%{opacity:.85}86%{opacity:.85}100%{top:102%;opacity:0}}

  		/* ── the over-exposure wash ─────────────────────────────────────────────── */
  		.wash{position:absolute;inset:0;pointer-events:none;background:var(--wash,#fff);opacity:0}
  		.wash.on{animation:l-wash 900ms cubic-bezier(.22,.9,.28,1) both}
  		@keyframes l-wash{0%{opacity:0}22%{opacity:1}55%{opacity:.86}100%{opacity:0}}

  		/* ── the board, wiped on left to right ──────────────────────────────────── */
  		.board{position:absolute;inset:0;display:flex;flex-direction:column;opacity:0;
  		  clip-path:inset(0 100% 0 0)}
  		.board.on{animation:l-board 900ms cubic-bezier(.16,1,.3,1) 120ms both}
  		@keyframes l-board{0%{opacity:0;clip-path:inset(0 100% 0 0)}12%{opacity:1}
  		  100%{opacity:1;clip-path:inset(0 0 0 0)}}
  		.frame{position:absolute;inset:26px;border:1px solid var(--line)}
  		.corner{position:absolute;width:22px;height:22px;border:2px solid var(--accent);opacity:0}
  		.board.on .corner{animation:l-fade 520ms ease-out 520ms both}
  		.corner.tl{top:26px;left:26px;border-right:0;border-bottom:0}
  		.corner.tr{top:26px;right:26px;border-left:0;border-bottom:0}
  		.corner.bl{bottom:26px;left:26px;border-right:0;border-top:0}
  		.corner.br{bottom:26px;right:26px;border-left:0;border-top:0}
  		@keyframes l-fade{from{opacity:0}to{opacity:1}}

  		.head{display:flex;justify-content:space-between;align-items:flex-start;padding:46px 58px 0;
  		  font-family:var(--mono,var(--font));font-size:11px;letter-spacing:var(--letter);text-transform:uppercase;
  		  color:var(--ink-dim);opacity:0}
  		.board.on .head{animation:l-fade 600ms ease-out 420ms both}
  		.head b{color:var(--ink);font-weight:600}
  		.brandline{position:absolute;left:58px;top:26px;display:flex;align-items:center;gap:12px;
  		  font-family:var(--mono,var(--font));font-size:11px;letter-spacing:var(--letter);color:var(--ink-dim)}
  		.mark{width:26px;height:26px;color:var(--accent)}
  		.mark path{fill:none;stroke:currentColor;stroke-width:1.6;stroke-linejoin:round;stroke-linecap:round;
  		  stroke-dasharray:320;stroke-dashoffset:320}
  		.board.on .mark path{animation:l-draw 1500ms cubic-bezier(.5,0,.2,1) 240ms both}
  		@keyframes l-draw{to{stroke-dashoffset:0}}

  		/* ── the title: letter-spacing draws it in, the sweep glints across ──────── */
  		.body{flex:1;display:flex;flex-direction:column;justify-content:center;gap:24px;padding:0 58px;
  		  position:relative;z-index:2}
  		.kicker{font-family:var(--mono,var(--font));font-size:11px;letter-spacing:var(--letter);color:var(--accent);
  		  text-transform:uppercase;display:flex;align-items:center;gap:12px;opacity:0}
  		.kicker::before{content:"";width:0;height:1px;background:var(--accent)}
  		.step.on .kicker{animation:l-fade 420ms ease-out both}
  		.step.on .kicker::before{animation:l-rule 520ms cubic-bezier(.16,1,.3,1) 60ms both}
  		@keyframes l-rule{to{width:34px}}
  		h1{font-size:clamp(30px,5.4vw,62px);line-height:1.03;font-weight:600;letter-spacing:.34em;
  		  white-space:pre-wrap;opacity:1}
  		.step.on h1{animation:l-title 900ms cubic-bezier(.16,1,.3,1) both}
  		@keyframes l-title{0%{opacity:0;letter-spacing:.44em;filter:blur(6px)}
  		  55%{opacity:1;filter:blur(0)}100%{opacity:1;letter-spacing:.02em;filter:blur(0)}}
  		.sub{font-family:var(--mono,var(--font));font-size:clamp(11px,1.3vw,14px);letter-spacing:var(--letter);
  		  color:var(--ink-dim);text-transform:uppercase;min-height:1.4em;white-space:pre}
  		.cursor{display:inline-block;width:8px;height:1em;vertical-align:-2px;background:var(--accent);
  		  margin-left:4px;animation:l-blink 1s steps(1) infinite}
  		@keyframes l-blink{50%{opacity:0}}
  		ul{list-style:none;display:flex;flex-direction:column;gap:8px;font-family:var(--mono,var(--font));
  		  font-size:clamp(11px,1.35vw,14px);color:var(--ink-dim);letter-spacing:.04em}
  		li{opacity:0;clip-path:inset(0 100% 0 0)}
  		.step.on li{animation:l-wipe 560ms cubic-bezier(.16,1,.3,1) both}
  		.step.on li:nth-child(1){animation-delay:260ms}
  		.step.on li:nth-child(2){animation-delay:400ms}
  		.step.on li:nth-child(3){animation-delay:540ms}
  		@keyframes l-wipe{0%{opacity:0;clip-path:inset(0 100% 0 0)}60%{opacity:1}
  		  100%{opacity:1;clip-path:inset(0 0 0 0)}}

  		/* ── the identity card, wiped in as a plate ─────────────────────────────── */
  		.card{display:flex;flex-direction:column;gap:10px;padding:18px 20px;border:1px solid var(--line);
  		  background:var(--bg-deep);opacity:0;clip-path:inset(0 0 100% 0);max-width:520px;
  		  font-family:var(--mono,var(--font));font-size:clamp(11px,1.35vw,14px);color:var(--ink-dim)}
  		.card:empty{display:none}
  		.step.on .card{animation:l-plate 620ms cubic-bezier(.16,1,.3,1) 320ms both}
  		@keyframes l-plate{from{opacity:0;clip-path:inset(0 0 100% 0)}to{opacity:1;clip-path:inset(0 0 0 0)}}

  		/* ── the ring reticle: blooms on every step change, spins throughout ─────── */
  		.reticle{position:absolute;right:74px;bottom:74px;width:150px;height:150px;pointer-events:none;opacity:0}
  		.reticle.on{animation:l-fade 700ms ease-out both}
  		.reticle::before,.reticle::after{content:"";position:absolute;border-radius:50%}
  		.reticle::before{inset:0;border:1px solid var(--line)}
  		.reticle::after{inset:16px;border:1px dashed var(--accent);opacity:.6;animation:l-spin 11s linear infinite}
  		.reticle i{position:absolute;left:50%;top:-4px;width:8px;height:8px;margin-left:-4px;background:var(--accent);
  		  box-shadow:0 0 12px var(--glow)}
  		.reticle i:nth-child(2){top:auto;bottom:-4px;opacity:.6}
  		@keyframes l-spin{to{transform:rotate(360deg)}}
  		.bloom{position:absolute;inset:0;pointer-events:none;opacity:0;border-radius:50%;
  		  border:1px solid var(--accent)}
  		.bloom.on{animation:l-bloom 900ms cubic-bezier(.2,.8,.2,1) both}
  		@keyframes l-bloom{0%{opacity:0;transform:scale(.08)}20%{opacity:.9;transform:scale(.42)}
  		  58%{opacity:.7;transform:scale(.96)}100%{opacity:0;transform:scale(1.42)}}
  		.streak{position:absolute;left:50%;top:50%;height:2px;background:var(--accent);opacity:0;
  		  transform:translate(-50%,-50%);box-shadow:0 0 18px var(--glow)}
  		.streak.on{animation:l-streak 1000ms cubic-bezier(.16,1,.3,1) both}
  		@keyframes l-streak{0%{opacity:0;width:0;height:1px}26%{opacity:1;width:62vw;height:3px}
  		  60%{opacity:.6;width:96vw;height:2px}100%{opacity:0;width:132vw;height:1px}}

  		/* ── progress pips and footer ───────────────────────────────────────────── */
  		.progress{display:flex;gap:10px;align-items:center}
  		.pip{width:28px;height:3px;background:var(--line);transform-origin:left center}
  		.pip.on{background:var(--accent);box-shadow:0 0 12px var(--glow);animation:l-pip 420ms ease-out both}
  		.pip.now{background:var(--accent);box-shadow:0 0 18px var(--glow);animation:l-pulse 1.5s ease-in-out infinite}
  		@keyframes l-pip{from{transform:scaleX(0)}to{transform:scaleX(1)}}
  		@keyframes l-pulse{0%,100%{opacity:1}50%{opacity:.45}}
  		.foot{display:flex;justify-content:space-between;align-items:center;gap:20px;padding:0 58px 46px;
  		  font-family:var(--mono,var(--font));font-size:11px;letter-spacing:var(--letter);color:var(--ink-dim);
  		  text-transform:uppercase;opacity:0}
  		.board.on .foot{animation:l-fade 600ms ease-out 600ms both}
  		.hint{color:var(--accent)}
  		button.skip{font:inherit;font-family:var(--mono,var(--font));letter-spacing:var(--letter);
  		  text-transform:uppercase;color:var(--ink);background:transparent;border:1px solid var(--line);
  		  padding:9px 16px;cursor:pointer;pointer-events:auto;position:relative;overflow:hidden;
  		  transition:border-color 180ms ease,box-shadow 180ms ease}
  		button.skip:hover{border-color:var(--accent);box-shadow:0 0 16px var(--glow)}
  		button.skip:focus-visible{outline:2px solid var(--accent);outline-offset:2px}

  		/* ── the hex waterfall ─────────────────────────────────────────────────── */
  		.waterfall{position:absolute;inset:0;pointer-events:none;overflow:hidden;opacity:0}
  		.waterfall.on{animation:l-fade 500ms ease-out both}
  		.waterfall i{position:absolute;top:-30%;font-family:var(--mono,var(--font));font-size:11px;line-height:1.7;
  		  color:var(--accent);opacity:.5;white-space:pre;animation:l-fall 1.6s linear infinite}
  		@keyframes l-fall{to{transform:translateY(150vh)}}

  		/* ── the verdict seal ──────────────────────────────────────────────────── */
  		.seal{position:absolute;right:74px;top:46%;border:2px solid var(--accent);color:var(--accent);
  		  font-family:var(--mono,var(--font));letter-spacing:var(--letter);padding:12px 18px;font-size:13px;
  		  text-transform:uppercase;box-shadow:0 0 30px var(--glow);opacity:0}
  		.seal.on{animation:l-stamp 460ms cubic-bezier(.2,1.7,.4,1) both}
  		@keyframes l-stamp{0%{opacity:0;transform:rotate(-14deg) scale(1.7)}60%{opacity:1}
  		  100%{opacity:1;transform:rotate(-8deg) scale(1)}}

  		/* ── the chromatic aberration, ported from upstream ────────────────────── */
  		.glitch{position:relative;display:inline-block}
  		.glitch[data-text]::before,.glitch[data-text]::after{content:attr(data-text);position:absolute;left:0;top:0;
  		  width:100%;opacity:0;pointer-events:none;filter:blur(.5px)}
  		.glitch[data-text]::before{color:var(--glitch-1)}
  		.glitch[data-text]::after{color:var(--glitch-2)}
  		.glitch.on::before{animation:l-gx 430ms steps(3,end) 2 both}
  		.glitch.on::after{animation:l-gy 430ms steps(3,end) 2 both}
  		@keyframes l-gx{0%{transform:translate(0,0);opacity:0;clip-path:inset(0 0 100% 0)}
  		  14%{transform:translate(-3px,0);opacity:.7;clip-path:inset(6% 0 68% 0)}
  		  34%{transform:translate(2px,0);opacity:.5;clip-path:inset(54% 0 28% 0)}
  		  56%{transform:translate(-2px,0);opacity:.6;clip-path:inset(22% 0 56% 0)}
  		  100%{transform:translate(0,0);opacity:0;clip-path:inset(0 0 100% 0)}}
  		@keyframes l-gy{0%{transform:translate(0,0);opacity:0;clip-path:inset(0 0 100% 0)}
  		  14%{transform:translate(3px,0);opacity:.7;clip-path:inset(62% 0 14% 0)}
  		  34%{transform:translate(-2px,0);opacity:.5;clip-path:inset(8% 0 74% 0)}
  		  56%{transform:translate(2px,0);opacity:.6;clip-path:inset(44% 0 34% 0)}
  		  100%{transform:translate(0,0);opacity:0;clip-path:inset(0 0 100% 0)}}
  		.reveal{position:absolute;inset:0;background:var(--bg);clip-path:inset(0 0 0 0);pointer-events:none}
  		.reveal.on{animation:l-reveal 900ms cubic-bezier(.7,0,.2,1) 260ms both}
  		@keyframes l-reveal{from{clip-path:inset(0 0 0 0)}to{clip-path:inset(0 0 0 100%)}}

  		@media (prefers-reduced-motion: reduce){
  		  .sweep.on,.scanline.on,.wash.on,.board.on,.step.on *,.reticle::after,.pip.now,.waterfall i,
  		  .bloom.on,.streak.on,.seal.on,.glitch.on::before,.glitch.on::after,.reveal.on{animation:none !important}
  		  .board,.head,.foot,.kicker,h1,li,.card,.mark path,.reticle,.seal{opacity:1 !important;
  		    clip-path:none !important;stroke-dashoffset:0 !important}
  		}
  		`
  		}
  		//#endregion

  		//#region src/login-ueg.js
  		/**
  		 * UEG 档：三幕登入动画（自包含的一页，由宿主以同源 iframe 提供 /ueg/）。
  		 *
  		 * 这一段原来塞在 mountLoginGate 里，跟终端档共用同一个 450 行的闭包 ——
  		 * 但两条路没有任何共享状态：UEG 这边只有一个 iframe 加几个 postMessage，
  		 * 终端档那边是五步时间轴加语音时序。拆开是纯搬家，收益是可读性。
  		 *
  		 * 与父页的三条约定（改动时三条都要一起看）：
  		 *   ① 头像/二维码绝不放进 query：base64 会把 URL 撑爆（实测 431），改由 postMessage 递
  		 *   ② iframe load 之后才撤退宿主黑帧：早撤会露出 DSH 原生加载卡
  		 *   ③ 收场时【不】清空 liveLogin：清了会让下一次相位钩子再挂一个 iframe，动画从头重播
  		 *
  		 * 注意：本文件会被 build.mjs 拼进一个模板字符串里，
  		 * 所以【绝对不能出现反引号或美元加大括号】—— 那会把外层字符串当场撕开。
  		 */

  		/** 挂 UEG 三幕动画。返回 disposer 记录；已挂过时由调用方负责先收旧。 */
  		function mountUegCinema() {
  		  // 首帧守卫：load / error / 永不 load / route 404 / teardown 五条路都必须放掉宿主首帧。
  		  // 宿主侧自己的 12 秒上限仍然保留；这里只是把「失败」从 12 秒缩到 4 秒。
  		  const firstFrameGuard = createUegFirstFrameGuard(releaseFirstFrame)
  		  const failTimer = window.setTimeout(() => {
  		    firstFrameGuard.timeout()
  		  }, UEG_FIRST_FRAME_TIMEOUT_MS)
  		  const clearFailTimer = () => window.clearTimeout(failTimer)
  		  // 路由不存在（route 404）时 iframe 一样画不出来：先探测，探测失败立刻释放，
  		  // 不让用户对着宿主黑帧等到 12 秒。
  		  try {
  		    probeUegRoute(window.fetch ? window.fetch.bind(window) : null, '/ueg/').then((verdict) => {
  		      if (verdict === 'missing') {
  		        clearFailTimer()
  		        firstFrameGuard.routeMissing()
  		      }
  		    })
  		  } catch (error) {
  		    /* 探测本身抛错：不算 404，交给 iframe error + 4 秒超时 */
  		  }

  		  const frame = document.createElement('div')
  		  frame.className = 'dsh550c-ueg-cinema'
  		  // 让窗口右上角那三个原生按钮也「浮」在这次动画上 —— 和片头用的是同一套：
  		  // adaptCaption 会注入一段 CSS 把 DSH 的探针 span 背景改成 transparent，
  		  // Desktop 的 preload 重新测量后经 IPC 把 titleBarOverlay 也设成透明。
  		  // 浏览器标签里没有 data-platform，这个调用天然是 no-op。
  		  let captionDispose = null
  		  try {
  		    if (typeof adaptCaption === 'function') captionDispose = adaptCaption(document.body)
  		  } catch (error) {
  		    console.error('[dsh-550c-boot] caption adapt failed', error)
  		  }
  		  frame.style.cssText =
  		    'position:fixed;inset:0;z-index:2147483000;background:#05060a;opacity:1;transition:opacity 650ms ease'
  		  const inner = document.createElement('iframe')
  		  // 把设置里的 DIY 项与配音开关（音色 + 语言）一起带进动画页。
  		  // 头像不在这里 —— 见下面那条注释。
  		  const params = new URLSearchParams()
  		  const operator = readLoginPref(LOGIN_USER_KEY, '')
  		  const voiceChoice = readLoginVoice()
  		  const voiceLang = typeof readLoginVoiceLang === 'function' ? readLoginVoiceLang() : 'en'
  		  if (operator !== '') params.set('name', operator)
  		  // 头像【绝不放进 query】：base64 太长会把 URL 撑爆 —— 实测直接 431（请求头过大），
  		  // iframe 就加载失败，表现正是"进得去网页、打不开 DSH"。
  		  // 动画页改成自己从 localStorage 读那张图（同源，读得到）；桌面端读不到时由 postMessage 递。
  		  for (const [key] of LOGIN_CARD_KEYS) {
  		    const value = readLoginPref(LOGIN_CARD_KEY(key), '')
  		    if (value !== '') params.set(key, value)
  		  }
  		  if (readLoginPref(LOGIN_AUTOPLAY_KEY, 'on') === 'off') params.set('auto', '0')
  		  if (voiceChoice === 'off') {
  		    params.set('audio', '0')
  		  } else {
  		    params.set('voice', voiceChoice)
  		    if (voiceLang === 'zh') params.set('lang', 'zh')
  		  }
  		  inner.src = '/ueg/' + (params.size === 0 ? '' : '?' + params.toString())
  		  // 动画页画出来之后再撤退宿主的首帧黑帧 —— 这样从开机到 UEG 第一帧没有空档。
  		  inner.addEventListener('load', () => {
  		    clearFailTimer()
  		    // 头像主动推一次：桌面端 iframe 读不到 localStorage（主窗口被宿主代理接管了），
  		    // 只能由父页递进去；iframe 自己也会发 ueg:need-photo 来要，两条路都通。
  		    try {
  		      const photoNow = readLoginPref(LOGIN_PHOTO_KEY, '')
  		      if (photoNow !== '') inner.contentWindow.postMessage({ type: 'ueg:photo', photo: photoNow }, '*')
  		      // 二维码同理：动画页自己会读 localStorage，但桌面端 iframe 读不到代理层，
  		      // 所以父页主动递一次；动画页发 ueg:need-qr 时再补一次。
  		      const qrNow = readLoginPref(LOGIN_QR_KEY, '')
  		      if (qrNow !== '') inner.contentWindow.postMessage({ type: 'ueg:qr', qr: qrNow }, '*')
  		    } catch (error) {
  		      /* 窗口还没就绪，等它来要 */
  		    }
  		    firstFrameGuard.load()
  		  }, { once: true })
  		  // iframe 自己报错（404 / 跨域被拦 / 文档损坏）：不能等 4 秒，立刻放掉宿主首帧。
  		  inner.addEventListener('error', () => {
  		    clearFailTimer()
  		    firstFrameGuard.error()
  		  }, { once: true })
  		  inner.setAttribute('title', 'UEG 访问终端')
  		  inner.style.cssText = 'width:100%;height:100%;border:0;display:block'
  		  frame.appendChild(inner)
  		  document.body.appendChild(frame)

  		  let uegAudioClosed = false
  		  const closeUegMusic = (overrideMs) => {
  		    if (uegAudioClosed) return
  		    uegAudioClosed = true
  		    if (typeof fadeOutUegMusic === 'function') fadeOutUegMusic(overrideMs)
  		  }

  		  const dismiss = () => {
  		    clearFailTimer()
  		    closeUegMusic(pluginTornDown ? 120 : 380)
  		    // teardown：iframe 被摘掉（插件禁用 / 收场）时首帧必须已经放掉。
  		    firstFrameGuard.teardown()
  		    if (captionDispose !== null) {
  		      try {
  		        captionDispose()
  		      } catch (error) {
  		        /* 已经收掉了 */
  		      }
  		      captionDispose = null
  		    }
  		    window.removeEventListener('message', onMessage)
  		    frame.style.opacity = '0'
  		    window.setTimeout(() => frame.remove(), 700)
  		    // 这里【刻意不清空 liveLogin】，理由见文件头第 ③ 条。
  		  }

  		  const onMessage = (event) => {
  		    if (event.source !== inner.contentWindow) return
  		    if (event.data === 'ueg:voice-start') {
  		      if (typeof duckUegMusic === 'function') duckUegMusic(true)
  		      return
  		    }
  		    if (event.data === 'ueg:voice-end') {
  		      if (typeof duckUegMusic === 'function') duckUegMusic(false)
  		      return
  		    }
  		    if (event.data === 'ueg:gesture') {
  		      if (typeof resumePendingUegMusic === 'function') resumePendingUegMusic()
  		      return
  		    }
  		    if (event.data === 'ueg:hidden') {
  		      if (typeof pauseUegMusicForHidden === 'function') pauseUegMusicForHidden(true)
  		      return
  		    }
  		    if (event.data === 'ueg:visible') {
  		      if (typeof pauseUegMusicForHidden === 'function') pauseUegMusicForHidden(false)
  		      return
  		    }
  		    if (event.data === 'ueg:skip') {
  		      closeUegMusic(380)
  		      return
  		    }
  		    if (event.data === 'ueg:done') {
  		      // 正常播完按 UEG 设置里的淡出时长收尾；若此前已收到 ueg:skip 则保留短淡出。
  		      closeUegMusic()
  		      dismiss()
  		      return
  		    }
  		    // 桌面端（DSH Desktop）把主窗口的 localStorage 换成了宿主存储代理，
  		    // iframe 是独立 realm，拿不到那层覆写 —— 读原生存储是空的，头像就永远是占位符。
  		    // 所以头像既不塞 URL（base64 会撞 431），也不指望 localStorage，改由这里递进去。
  		    if (event.data === 'ueg:need-qr') {
  		      let qrPayload = ''
  		      try {
  		        qrPayload = readLoginPref(LOGIN_QR_KEY, '')
  		      } catch (error) {
  		        qrPayload = ''
  		      }
  		      try {
  		        inner.contentWindow.postMessage({ type: 'ueg:qr', qr: qrPayload }, '*')
  		      } catch (error) {
  		        /* 窗口已关闭 */
  		      }
  		      return
  		    }
  		    if (event.data === 'ueg:need-photo') {
  		      let photo = ''
  		      try {
  		        photo = readLoginPref(LOGIN_PHOTO_KEY, '')
  		      } catch (error) {
  		        photo = ''
  		      }
  		      if (photo !== '') {
  		        try {
  		          inner.contentWindow.postMessage({ type: 'ueg:photo', photo: photo }, '*')
  		        } catch (error) {
  		          /* 窗口已关闭 */
  		        }
  		      }
  		    }
  		  }

  		  const record = { dispose: dismiss, dismiss: dismiss }
  		  window.addEventListener('message', onMessage)
  		  liveLogin = record
  		  if (typeof startUegMusic === 'function') startUegMusic()
  		  return record
  		}
  		//#endregion

  		//#region src/login-gate.js
  		/**
  		 * 登录相位的调度与终端档实现。
  		 *
  		 *   mountLoginGate(force)   调度器：ueg → src/login-ueg.js，off → 不放，其余 → 终端档
  		 *   mountTerminalGate(s)    终端档：五步授权 → 打字机 → 逐句配音 → 收尾
  		 *
  		 * 两条实现没有任何共享状态，所以 UEG 那条搬进了独立文件 —— 这个文件原来
  		 * 450 行里有一半是 iframe 与 postMessage，跟终端档的五步时间轴混在一起，
  		 * 想改其中一条得先读完另一条。
  		 *
  		 * 终端档本身仍是一个闭包（时间轴 / 打字机 / 配音 / 清理共享同一批状态）：
  		 * 硬拆成"状态机"只会把状态搬来搬去，风险远大于收益 —— 本轮只挪位置，逻辑一行未改。
  		 *
  		 * 注意：本文件会被 build.mjs 拼进一个模板字符串里，
  		 * 所以【绝对不能出现反引号或美元加大括号】。
  		 */

  		/** 归一化档位 → 收掉上一条 → 分派；语义见文件头。 */
  		function mountLoginGate(force) {
  		  if (liveLogin !== null) {
  		    if ((force ?? null) === null) return liveLogin
  		    try {
  		      liveLogin.dispose()
  		    } catch (error) {
  		      /* 已经收掉了 */
  		    }
  		    liveLogin = null
  		  }

  		  const screen = force ?? readLoginScreen()
  		  if (screen === 'ueg') return mountUegCinema()
  		  if (screen === 'off') return null
  		  return mountTerminalGate(screen)
  		}

  		/**
  		 * 终端档：五步授权（洗白 → 擦出 → 五步 → 色散）。
  		 *
  		 * 【当前不可达 —— 2026-10-24 实测】设置里的档位白名单只剩 'off' / 'ueg'
  		 * （见 src/login.js 的 LOGIN_VALUES），预览按钮也只会传 'ueg'，所以调度器
  		 * 走不到这里的 terminal 分支。它是 0.4 之前的「550C 控制终端」登录档遗留实现。
  		 *
  		 * 为什么留着而不是删掉：这是一整块可见的产品能力（五步授权 + 打字机 + 语音），
  		 * 删它属于产品决定，不属于代码清理。留着就一件事要注意 —— 它没有运行时断言，
  		 * 真要重新开放这一档，先补一条"全流程走完"的探针再改它。
  		 *
  		 * 这里是一个闭包：时间轴、打字机、配音、清理共享同一批状态，
  		 * 硬拆成"状态机"只会把状态搬来搬去，风险远大于收益。
  		 */
  		function mountTerminalGate(screen) {
  		  ensureLoginSheet()


  		  const schemeId = readScheme()
  		  const theme = loginTheme(screen, schemeId)
  		  const speedId = LOGIN_SPEEDS.some((candidate) => candidate.id === readLoginPref(LOGIN_SPEED_KEY, 'normal'))
  		    ? readLoginPref(LOGIN_SPEED_KEY, 'normal')
  		    : 'normal'
  		  const user = readLoginPref(LOGIN_USER_KEY, '操作员')

  		  const host = document.createElement('div')
  		  host.className = 'dsh550c-login'
  		  host.dataset.dsh550cLogin = ''
  		  host.setAttribute('aria-hidden', 'true')
  		  for (const [name, value] of Object.entries(theme.vars)) host.style.setProperty(name, value)
  		  host.style.setProperty('--wash', theme.wash)

  		  const shadow = host.attachShadow({ mode: 'open' })
  		  const sheet = document.createElement('style')
  		  sheet.textContent = loginShadowCss()
  		  shadow.appendChild(sheet)

  		  const element = document.createElement('div')
  		  element.className = 'screen'
  		  element.innerHTML = [
  		    '<div class="grain"></div>',
  		    '<div class="scanlines"></div>',
  		    '<div class="vignette"></div>',
  		    '<div class="scanline" data-login="scanline"></div>',
  		    '<div class="board" data-login="board">',
  		    '  <div class="frame"></div>',
  		    '  <div class="corner tl"></div><div class="corner tr"></div>',
  		    '  <div class="corner bl"></div><div class="corner br"></div>',
  		    '  <div class="brandline">',
  		    '    <svg class="mark" viewBox="0 0 64 64" aria-hidden="true"><path d="' + EMBLEM_PATH + '"></path></svg>',
  		    '    <span data-login="brand"></span>',
  		    '  </div>',
  		    '  <div class="head"><span data-login="head-left"></span><b data-login="head-right"></b></div>',
  		    '  <div class="body">',
  		    '    <div class="step" data-login="step">',
  		    '      <div class="kicker" data-login="kicker"></div>',
  		    '      <h1 class="glitch" data-login="main"></h1>',
  		    '      <div class="sub"><span data-login="sub"></span><span class="cursor"></span></div>',
  		    '      <div class="card" data-login="card"></div>',
  		    '      <ul data-login="detail"></ul>',
  		    '      <div class="progress" data-login="progress"></div>',
  		    '    </div>',
  		    '  </div>',
  		    '  <div class="foot">',
  		    '    <span data-login="foot-left"></span>',
  		    '    <span class="hint" data-login="action"></span>',
  		    '    <button class="skip" type="button" data-login="skip">跳过 / SKIP</button>',
  		    '  </div>',
  		    '</div>',
  		    '<div class="reticle" data-login="reticle"><i></i><i></i><span class="bloom" data-login="bloom"></span></div>',
  		    '<div class="streak" data-login="streak"></div>',
  		    '<div class="waterfall" data-login="waterfall"></div>',
  		    '<div class="seal" data-login="seal"></div>',
  		    '<div class="sweep" data-login="sweep"></div>',
  		    '<div class="wash" data-login="wash"></div>',
  		    '<div class="reveal" data-login="reveal"></div>',
  		  ].join('')
  		  shadow.appendChild(element)

  		  const ui = {}
  		  for (const node of element.querySelectorAll('[data-login]')) ui[node.dataset.login] = node

  		  const ticket = String(Math.floor(Math.random() * 900000) + 100000)
  		  const clearance = readLoginPref('dsh-550c-boot:login-clearance', 'LEVEL-2 / 观察员')
  		  const fill = (text) =>
  		    String(text).replaceAll('{user}', user).replaceAll('{clearance}', clearance).replaceAll('{ticket}', ticket)

  		  ui.brand.textContent = theme.brand
  		  ui['head-left'].textContent = theme.head
  		  ui['head-right'].textContent = new Date().toISOString().slice(0, 19).replace('T', ' ') + 'Z'
  		  ui['foot-left'].textContent = theme.id === 'ueg' ? '授权范围：本机会话' : 'SESSION LOCAL ONLY'

  		  let index = -1
  		  let timer = null
  		  let typed = []
  		  let finished = false
  		  let disposed = false
  		  let audio = null

  		  const record = {
  		    dispose() {
  		      disposed = true
  		      finished = true
  		      stopTimers()
  		      stopVoice()
  		      document.removeEventListener('keydown', onKey, true)
  		      host.remove()
  		      if (liveLogin === record) liveLogin = null
  		    },
  		  }

  		  function stopTimers() {
  		    if (timer !== null) window.clearTimeout(timer)
  		    timer = null
  		    for (const id of typed) window.clearTimeout(id)
  		    typed = []
  		  }

  		  function stopVoice() {
  		    try {
  		      window.speechSynthesis?.cancel()
  		    } catch {
  		      /* no speech API */
  		    }
  		  }

  		  function blip(frequency, durationMs) {
  		    try {
  		      audio ??= new (window.AudioContext ?? window.webkitAudioContext)()
  		      const oscillator = audio.createOscillator()
  		      const gain = audio.createGain()
  		      oscillator.type = theme.id === 'ueg' ? 'sine' : 'square'
  		      oscillator.frequency.value = frequency
  		      gain.gain.value = 0.05
  		      gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + durationMs / 1000)
  		      oscillator.connect(gain).connect(audio.destination)
  		      oscillator.start()
  		      oscillator.stop(audio.currentTime + durationMs / 1000)
  		    } catch {
  		      /* audio is a bonus */
  		    }
  		  }

  		  /** Play a one-shot animation by class, restarting it if it is already running. */
  		  function play(role, className = 'on') {
  		    const node = ui[role]
  		    if (node === undefined) return
  		    node.classList.remove(className)
  		    void node.offsetWidth
  		    node.classList.add(className)
  		  }

  		  const stepMs = () => LOGIN_STEP_MS[speedId] ?? LOGIN_STEP_MS.normal

  		  function typeSubtitle(text) {
  		    ui.sub.textContent = ''
  		    for (let position = 0; position < text.length; position += 1) {
  		      typed.push(
  		        window.setTimeout(
  		          () => {
  		            ui.sub.textContent = text.slice(0, position + 1)
  		          },
  		          position * (theme.id === 'ueg' ? 20 : 30),
  		        ),
  		      )
  		    }
  		  }

  		  function paint() {
  		    const step = theme.steps[index]
  		    ui.kicker.textContent =
  		      index === 0 && theme.id === 'ueg'
  		        ? '访问授权 / ACCESS CONTROL'
  		        : 'STEP ' + String(index + 1) + ' / ' + String(theme.steps.length)
  		    ui.main.textContent = fill(step.main)
  		    ui.main.dataset.text = fill(step.main)
  		    typeSubtitle(step.sub)
  		    ui.detail.textContent = ''
  		    for (const line of step.detail) {
  		      const item = document.createElement('li')
  		      item.textContent = fill(line)
  		      ui.detail.appendChild(item)
  		    }
  		    ui.card.textContent = ''
  		    ui.detail.style.display = step.card === true ? 'none' : ''
  		    if (step.card === true) {
  		      for (const line of step.detail) {
  		        const row = document.createElement('div')
  		        row.textContent = fill(line)
  		        ui.card.appendChild(row)
  		      }
  		    }
  		    ui.action.textContent = step.action === null ? '' : fill(step.action) + ' ▸'
  		    ui.progress.textContent = ''
  		    for (let position = 0; position < theme.steps.length; position += 1) {
  		      const pip = document.createElement('span')
  		      pip.className = position < index ? 'pip on' : position === index ? 'pip now' : 'pip'
  		      ui.progress.appendChild(pip)
  		    }

  		    // Every step plays the same motion kit. The class is removed and re-added so the
  		    // CSS animation restarts even when the same step is painted twice.
  		    ui.step.classList.remove('on')
  		    void ui.step.offsetWidth
  		    ui.step.classList.add('on')

  		    ui.waterfall.textContent = ''
  		    ui.waterfall.classList.toggle('on', step.waterfall === true)
  		    if (step.waterfall === true) {
  		      for (let column = 0; column < 7; column += 1) {
  		        const stream = document.createElement('i')
  		        stream.style.left = String(6 + column * 13) + '%'
  		        stream.style.animationDelay = String(column * 0.17) + 's'
  		        let dump = ''
  		        for (let row = 0; row < 16; row += 1) {
  		          dump += Math.floor(Math.random() * 65535)
  		            .toString(16)
  		            .toUpperCase()
  		            .padStart(4, '0')
  		          dump += '\n'
  		        }
  		        stream.textContent = dump
  		        ui.waterfall.appendChild(stream)
  		      }
  		    }

  		    play('bloom')
  		    play('streak')
  		    play('sweep')
  		    if (step.seal === true) {
  		      ui.seal.textContent = theme.id === 'ueg' ? '核验通过 · VERIFIED' : 'VERIFIED'
  		      play('seal')
  		    }
  		    blip(theme.id === 'ueg' ? 620 : 880, 90)
  		  }

  		  function advance() {
  		    stopTimers()
  		    index += 1
  		    if (index >= theme.steps.length) {
  		      finish()
  		      return
  		    }
  		    present()
  		  }

  		  function speak(text, onDone) {
  		    if (typeof window.SpeechSynthesisUtterance !== 'function') {
  		      timer = window.setTimeout(onDone, stepMs())
  		      return
  		    }
  		    try {
  		      const utterance = new window.SpeechSynthesisUtterance(text)
  		      utterance.lang = 'zh-CN'
  		      utterance.rate = speedId === 'slow' ? 0.9 : speedId === 'fast' ? 1.25 : 1.05
  		      let settled = false
  		      const settle = () => {
  		        if (settled || disposed) return
  		        settled = true
  		        onDone()
  		      }
  		      utterance.onend = settle
  		      utterance.onerror = settle
  		      timer = window.setTimeout(settle, stepMs() * 4)
  		      window.speechSynthesis.speak(utterance)
  		    } catch {
  		      timer = window.setTimeout(onDone, stepMs())
  		    }
  		  }

  		  function present() {
  		    const step = theme.steps[index]
  		    paint()
  		    if (step.finale === true) {
  		      // The finale glitches, then the curtain wipes away.
  		      play('main', 'on')
  		      speak(fill(step.say), () => {
  		        play('main', 'on')
  		        timer = window.setTimeout(finish, 900)
  		      })
  		      return
  		    }
  		    speak(fill(step.say), advance)
  		  }

  		  function hurry() {
  		    if (finished) return
  		    stopVoice()
  		    advance()
  		  }

  		  function skip() {
  		    if (finished) return
  		    stopTimers()
  		    stopVoice()
  		    index = theme.steps.length - 1
  		    paint()
  		    timer = window.setTimeout(finish, 520)
  		  }

  		  function finish() {
  		    if (finished) return
  		    finished = true
  		    stopTimers()
  		    document.removeEventListener('keydown', onKey, true)
  		    play('reveal')
  		    host.classList.add('dsh550c-login-out')
  		    timer = window.setTimeout(() => {
  		      record.dispose()
  		      document.dispatchEvent(new CustomEvent(LOGIN_DONE_EVENT, { detail: { theme: theme.id } }))
  		    }, 560)
  		  }

  		  function onKey(event) {
  		    if (event.key === 'Escape') {
  		      event.preventDefault()
  		      skip()
  		      return
  		    }
  		    if (event.key === 'Enter' || event.key === ' ') {
  		      event.preventDefault()
  		      hurry()
  		    }
  		  }

  		  document.addEventListener('keydown', onKey, true)
  		  host.addEventListener('click', (event) => {
  		    if (event.target instanceof Element && event.target.closest('button.skip') !== null) return
  		    hurry()
  		  })
  		  ui.skip.addEventListener('click', (event) => {
  		    event.stopPropagation()
  		    skip()
  		  })

  		  /** Act 0: the wash blows out, the board wipes on underneath it. */
  		  function start() {
  		    play('wash')
  		    play('sweep')
  		    timer = window.setTimeout(
  		      () => {
  		        play('board')
  		        play('scanline')
  		        play('reticle')
  		        timer = window.setTimeout(advance, Math.round(stepMs() * 0.35))
  		      },
  		      Math.round((WASH_MS[speedId] ?? WASH_MS.normal) * 0.55),
  		    )
  		  }

  		  document.body.appendChild(host)
  		  start()
  		  liveLogin = record
  		  return record
  		}
  		//#endregion

  		//#region src/login-themes.js
  		/**
  		 * 「550C」登录阶段用的主题表：每个主题一套配色与一段文案。
  		 *
  		 * 纯数据，和编排逻辑分开放 —— login.js 已经太长了（一千多行、其中 mountLoginGate
  		 * 一个函数就占四成），把它挪出来至少让配色改动不必在大文件里翻。
  		 *
  		 * 注意：本文件会被 build.mjs 拼进一个模板字符串里，
  		 * 所以【绝对不能出现反引号或美元加大括号】。
  		 */

  		const LOGIN_THEMES = [
  		  {
  		    id: 'ueg',
  		    label: 'UEG 联合政府',
  		    wash: '#ffffff',
  		    brand: 'UEG · 联合政府 · 访问终端',
  		    head: 'UEG INFORMATION SYSTEM',
  		    vars: {
  		      '--bg': '#e7ebef',
  		      '--bg-deep': '#f7fafc',
  		      '--ink': '#101d29',
  		      '--ink-dim': '#5b6f80',
  		      '--accent': '#2f6fb3',
  		      '--line': 'rgba(16, 29, 41, 0.18)',
  		      '--glow': 'rgba(47, 111, 179, 0.35)',
  		      '--font': '"Inter", "Noto Sans SC", "Segoe UI", system-ui, sans-serif',
  		      '--letter': '0.10em',
  		      '--glitch-1': '#e8342f',
  		      '--glitch-2': '#1f8fd8',
  		    },
  		    steps: [
  		      {
  		        main: '需要访问许可',
  		        sub: 'ACCESS PERMISSION REQUIRED',
  		        say: '需要访问许可。',
  		        detail: ['本终端受 UEG 联合政府信息系统管辖', '继续操作即表示你已阅读并同意访问条款'],
  		        action: '点击以继续',
  		      },
  		      {
  		        main: '身份资料确认',
  		        sub: 'IDENTITY VERIFICATION',
  		        say: '身份资料确认。',
  		        detail: ['姓名：{user}', '权限等级：{clearance}', '凭据来源：本机 profile'],
  		        action: '确认',
  		        card: true,
  		      },
  		      {
  		        main: '接收访问需求',
  		        sub: 'ACCESS REQUEST RECEIVED',
  		        say: '已接收访问需求。',
  		        detail: ['需求编号：{ticket}', '受理节点：550C 控制终端', '正在分配核验通道'],
  		        action: null,
  		      },
  		      {
  		        main: '开始读取权限',
  		        sub: 'PERMISSION READ STARTED',
  		        say: '开始读取权限。',
  		        detail: ['逐项比对授权清单', '只读取本机 DSH 会话所需的权限'],
  		        action: null,
  		        waterfall: true,
  		      },
  		      {
  		        main: '读取完毕 · 核验通过',
  		        sub: 'READ COMPLETE · VERIFIED',
  		        say: '读取完毕，核验通过。',
  		        detail: ['授权范围已写入本机会话', '欢迎访问，{user}'],
  		        action: null,
  		        seal: true,
  		        finale: true,
  		      },
  		    ],
  		  },
  		  {
  		    id: '550c',
  		    label: '550C 控制终端',
  		    wash: '#fff3d6',
  		    brand: '550C · CONTROL TERMINAL',
  		    head: '550C CONTROL TERMINAL',
  		    vars: {
  		      '--bg': '#050403',
  		      '--bg-deep': '#0b0906',
  		      '--ink': '#e8a020',
  		      '--ink-dim': '#8a6a24',
  		      '--accent': '#e8a020',
  		      '--line': 'rgba(232, 160, 32, 0.28)',
  		      '--glow': 'rgba(232, 160, 32, 0.45)',
  		      '--font': '"JetBrains Mono", "Cascadia Mono", Consolas, monospace',
  		      '--letter': '0.16em',
  		      '--glitch-1': '#e8342f',
  		      '--glitch-2': '#3fd8e0',
  		    },
  		    steps: [
  		      {
  		        main: '550C · POST',
  		        sub: 'POWER ON SELF TEST',
  		        say: '五百五十C，开机自检完成，等待操作员接入。',
  		        detail: ['内存校验 …………… OK', '光路阵列 …………… OK', '等待操作员接入'],
  		        action: '点击以接入',
  		      },
  		      {
  		        main: '操作员身份',
  		        sub: 'OPERATOR IDENTITY',
  		        say: '请确认操作员身份。',
  		        detail: ['操作员：{user}', '权限：{clearance}', '工作站：本机 DSH profile'],
  		        action: '确认',
  		        card: true,
  		      },
  		      {
  		        main: '接入请求已受理',
  		        sub: 'REQUEST ACCEPTED',
  		        say: '接入请求已受理。',
  		        detail: ['工单：{ticket}', '通道：550C-0', '正在装载授权表'],
  		        action: null,
  		      },
  		      {
  		        main: '读取授权表',
  		        sub: 'READING PERMISSION TABLE',
  		        say: '正在读取授权表。',
  		        detail: ['逐扇区比对', '不写入任何未授权区域'],
  		        action: null,
  		        waterfall: true,
  		      },
  		      {
  		        main: '核验通过',
  		        sub: 'VERIFIED',
  		        say: '核验通过。欢迎回来。',
  		        detail: ['会话已建立', '欢迎回来，{user}'],
  		        action: null,
  		        seal: true,
  		        finale: true,
  		      },
  		    ],
  		  },
  		]
  		//#endregion

  		//#region src/login.js
  		/**
  		 * The login / access-authorization phase — the middle act of this plugin.
  		 *
  		 *   boot (src/show.js)  →  LOGIN (this file)  →  the real UI
  		 *
  		 * Two themes share one timeline:
  		 *
  		 *   ueg   — UEG 联合政府：暖白、全息、官样文书
  		 *   550c  — 550C 控制终端：磷光 CRT；配色跟随设置里已选的磷光方案
  		 *
  		 * MOTION, not slides. The first version swapped text and called it a login; it read
  		 * as a slide deck because nothing moved. The animation vocabulary here is ported
  		 * from `6shenhonghong9/dsh-startup-screen` (MIT © 沈宏宏) — see CREDITS.md:
  		 *
  		 *   over-exposure wash   the screen blows out to white, then settles on the board
  		 *   letter-spacing draw  the title tightens as it fades in, with a light sweep
  		 *   clip-path wipes      every line is wiped on, left to right or top to bottom
  		 *   bloom + streak       a ring blooms and a streak crosses on each step change
  		 *   scan line            a thin bright line sweeps the whole screen, always running
  		 *   stroke-draw mark     the emblem is an SVG path drawn by stroke-dashoffset
  		 *   chromatic glitch     the finale duplicates the text twice, blurs 0.5px and
  		 *                        slices it with clip-path in steps(3) — so it reads as a
  		 *                        lens aberration rather than three copies of a word
  		 *
  		 * The acts are driven by CLASSES and every animation is declared in CSS. That is the
  		 * whole trick: JS decides *when*, CSS decides *how*, and nothing is a hard cut.
  		 *
  		 * No bundled media: TTS for speech, WebAudio for the blips.
  		 */

  		const LOGIN_KEY = 'dsh-550c-boot:login'

  		/* 界面档位白名单：读/写都会拿它归一化 —— 少了它，读写都会抛错并被 catch 吞掉，
  		   表现就是「点 UEG 高亮不动」。550C 那一档已删，只剩关闭 / UEG。 */
  		const LOGIN_VALUES = ['off', 'ueg']
  		/* 配音：关闭 / 女声 / 男声 + 语言：英文 / 中文 —— 映射到 UEG 动画页的 ?voice=、?lang= 与 ?audio=0。 */
  		const LOGIN_VOICES = [
  		  { id: 'off', label: '关闭' },
  		  { id: 'female', label: '女声' },
  		  { id: 'male', label: '男声' },
  		]
  		const LOGIN_VOICE_KEY = 'dsh-550c-boot:login-voice'
  		const LOGIN_VOICE_LANGS = [
  		  { id: 'en', label: '英文' },
  		  { id: 'zh', label: '中文' },
  		]
  		const LOGIN_VOICE_LANG_KEY = 'dsh-550c-boot:login-voice-lang'
  		/* 自动播放：由用户决定要不要自动进入第二幕（默认开） */
  		const LOGIN_AUTOPLAY_KEY = 'dsh-550c-boot:login-autoplay'
  		const LOGIN_AUTOPLAYS = [
  		  { id: 'on', label: '自动' },
  		  { id: 'off', label: '手动' },
  		]
  		/* 片头连播：默认关闭（UEG 独立开场）；开启后先播 550C 片头再无缝接 UEG 授权。 */
  		const LOGIN_CHAIN_KEY = 'dsh-550c-boot:login-chain'
  		const LOGIN_CHAINS = [
  		  { id: 'off', label: '独立' },
  		  { id: 'on', label: '连播' },
  		]
  		const LOGIN_PHOTO_KEY = 'dsh-550c-boot:login-photo'
  		// 身份卡二维码：存的是【位矩阵载荷】（模块数:base64 的位），不是图片。
  		// 这样一是不占空间（25x25 只有 110 个字符），二是动画页不用带编码器。
  		const LOGIN_QR_KEY = 'dsh-550c-boot:login-qr'
  		const LOGIN_QR_TEXT_KEY = 'dsh-550c-boot:login-qr-text'
  		/* 身份卡上还能 DIY 的字段：[参数名, 标签, 默认值] */
  		const LOGIN_CARD_KEYS = [
  		  ['en', '英文名 / 拼音', ''],
  		  ['post', '职务 / 所属单位', ''],
  		  ['level', '授权等级', 'LEVEL 3 · 生活区通行'],
  		  ['issuer', '签发机构', 'UEG 联合政府 · 身份管理局'],
  		  ['valid', '有效期', '本次会话 · 随登出失效'],
  		  ['scope', '许可范围', '550C 终端 · 只读查询'],
  		  ['bio', '生物特征', '虹膜 · 指纹'],
  		]
  		const LOGIN_CARD_KEY = (name) => 'dsh-550c-boot:login-card:' + name   // 模板字符串不能用：build 会把 src/*.js 插进模板字符串
  		const LOGIN_USER_KEY = 'dsh-550c-boot:login-user'
  		const LOGIN_SPEED_KEY = 'dsh-550c-boot:login-speed'
  		const LOGIN_DONE_EVENT = 'dsh550c:login-done'
  		const LOGIN_SHEET_ID = 'dsh-550c-boot-login-sheet'

  		/** Per-step ceiling when there is no voice to wait for. */
  		const LOGIN_STEP_MS = { slow: 3400, normal: 2200, fast: 1200 }
  		/** How long the wash holds before the board wipes on. */
  		const WASH_MS = { slow: 1500, normal: 1100, fast: 750 }

  		const LOGIN_SPEEDS = [
  		  { id: 'slow', label: '慢' },
  		  { id: 'normal', label: '标准' },
  		  { id: 'fast', label: '快' },
  		]

  		/** The four phosphor schemes, mirroring the splash so the two read as one machine. */
  		const LOGIN_SCHEMES = {
  		  amber: { ink: '#e8a020', dim: '#8a6a24', bg: '#050403', deep: '#0b0906' },
  		  green: { ink: '#3ddc84', dim: '#25764a', bg: '#030604', deep: '#08120c' },
  		  cyan: { ink: '#3fd8e0', dim: '#1f6f76', bg: '#020607', deep: '#07131a' },
  		  white: { ink: '#e8eef4', dim: '#8b98a6', bg: '#04050a', deep: '#0b0f18' },
  		}

  		/** An abstract emblem, drawn as one continuous path so it can be stroke-drawn. */
  		const EMBLEM_PATH =
  		  'M32 4 L58 18 L58 46 L32 60 L6 46 L6 18 Z M32 14 L18 22 L18 42 L32 50 L46 42 L46 22 Z M32 24 L32 40 M24 32 L40 32'


  		function readLoginScreen() {
  		  try {
  		    const raw = window.localStorage.getItem(LOGIN_KEY)
  		    return LOGIN_VALUES.includes(raw) ? raw : 'off'
  		  } catch {
  		    return 'off'
  		  }
  		}

  		function writeLoginScreen(screen) {
  		  try {
  		    window.localStorage.setItem(LOGIN_KEY, LOGIN_VALUES.includes(screen) ? screen : 'off')
  		  } catch {
  		    /* private mode */
  		  }
  		}

  		function readLoginVoice() {
  		  const stored = readLoginPref(LOGIN_VOICE_KEY, 'off')
  		  if (stored === 'off' || stored === 'female' || stored === 'male') return stored
  		  // 过渡版本留下的 system 档位平滑迁回女声。
  		  return 'female'
  		}

  		function readLoginVoiceLang() {
  		  return readLoginPref(LOGIN_VOICE_LANG_KEY, 'en') === 'zh' ? 'zh' : 'en'
  		}

  		function readLoginChain() {
  		  return readLoginPref(LOGIN_CHAIN_KEY, 'off') === 'on' ? 'on' : 'off'
  		}

  		function writeLoginChain(value) {
  		  writeLoginPref(LOGIN_CHAIN_KEY, value === 'on' ? 'on' : 'off')
  		}

  		function readLoginPref(key, fallback) {
  		  try {
  		    const raw = window.localStorage.getItem(key)
  		    return raw === null || raw === '' ? fallback : raw
  		  } catch {
  		    return fallback
  		  }
  		}

  		function writeLoginPref(key, value) {
  		  try {
  		    window.localStorage.setItem(key, String(value))
  		  } catch {
  		    /* private mode */
  		  }
  		}

  		function loginTheme(id, schemeId) {
  		  const theme = LOGIN_THEMES.find((candidate) => candidate.id === id) ?? LOGIN_THEMES[0]
  		  if (theme.id !== '550c') return theme
  		  const scheme = LOGIN_SCHEMES[schemeId] ?? LOGIN_SCHEMES.amber
  		  return {
  		    ...theme,
  		    vars: {
  		      ...theme.vars,
  		      '--bg': scheme.bg,
  		      '--bg-deep': scheme.deep,
  		      '--ink': scheme.ink,
  		      '--ink-dim': scheme.dim,
  		      '--accent': scheme.ink,
  		      '--line': scheme.ink + '47',
  		      '--glow': scheme.ink + '73',
  		    },
  		  }
  		}

  		function ensureLoginSheet() {
  		  if (document.getElementById(LOGIN_SHEET_ID) !== null) return
  		  const style = document.createElement('style')
  		  style.id = LOGIN_SHEET_ID
  		  style.textContent = [
  		    'body>.dsh550c-login{position:fixed !important;inset:0 !important;z-index:2147483085 !important;',
  		    'background:var(--bg,#050403) !important;pointer-events:auto !important;opacity:1;',
  		    'transition:opacity 420ms cubic-bezier(.4,0,.2,1)}',
  		    'body>.dsh550c-login.dsh550c-login-out{opacity:0;pointer-events:none !important}',
  		    '@media (prefers-reduced-motion: reduce){body>.dsh550c-login{transition:none}}',
  		  ].join('')
  		  document.head.appendChild(style)
  		}


  		let liveLogin = null
  		// 登录相位只走一次。splash 被摘掉或重复触发时，UEG 否则会一遍遍重播，
  		// 表现就是进不去对话界面、动画循环播放。
  		let loginPhaseDone = false

  		/**
  		 * Mount the login phase. Returns a disposer, or null when it is switched off.
  		 * `force` is what the settings preview button uses.
  		 */

  		/** The settings row: which login screen, speed, operator name and a preview. */
  		/**
  		 * 「550C」设置页的外壳：这个系列（boot / skin / …）共用同一个入口。
  		 * 页与子插槽都由本插件声明，所以 skin 没装 / 被关掉时，boot 的设置行照样在。
  		 * skin 也注册同一个 id（550c）—— 插槽按 id 唯一，同时在场也只会有一个标签。
  		 */
  		/** 页面顶部可选的分组：以后再加启动动画，就往这里加一项 + 一个插槽。 */


  		/**
  		 * jsQR 的多尺度重试目标（长边像素）。
  		 *
  		 * 为什么要试这么多档：同一张微信二维码，原尺寸（968×1433）解不出，
  		 * 缩到约 900px 才成功；太小的图又需要放大。命中即止，最后再补一次原尺寸。
  		 * 删档之前先拿真图各试一遍 —— 这几个数是实测出来的，不是凑的。
  		 */
  		const QR_DECODE_TARGETS = [900, 700, 1100, 1400]

  		/** 头像控件插在哪个字段之后（保持原来的视觉顺序：姓名 → 拼音 → 职务 → 头像）。 */
  		const CARD_PHOTO_AFTER = 'post'

  		/**
  		 * 按需加载插件自己的二维码脚本（编码器 / 解码器）。
  		 *
  		 * 这两个脚本住在插件静态目录里（宿主以 /ueg/assets/ 提供），登录动画页不会加载它们，
  		 * 只有设置页真的要用时才拉。同一个脚本只插一次：`data-dsh550c-qr` 是去重标记。
  		 *
  		 * 【回归记录 2026-10-26】0.5.2 拆 LoginRow 时，这个函数原本是组件内的 const，
  		 * 被整段删掉却没搬到模块级 —— 结果链接生成与图片识别全废（调用点还在，定义没了）。
  		 * 现在放在模块级；test-host 有一条断言钉着"定义必须存在"。
  		 */
  		function loadQrScript(name) {
  		  return new Promise((resolve, reject) => {
  		    const url = '/ueg/assets/' + name
  		    const exist = document.querySelector('script[data-dsh550c-qr="' + name + '"]')
  		    if (exist) {
  		      resolve()
  		      return
  		    }
  		    const el = document.createElement('script')
  		    el.src = url
  		    el.async = true
  		    el.setAttribute('data-dsh550c-qr', name)
  		    el.onload = () => resolve()
  		    el.onerror = () => reject(new Error('加载失败：' + url))
  		    document.head.appendChild(el)
  		  })
  		}

  		/**
  		 * 从一张图片里识别二维码。**不碰组件状态**：输入 File，返回结果。
  		 *
  		 * 抽出来的原因：多尺度重试是本文件最值得单测的一段逻辑
  		 * （同一张微信二维码，原尺寸解不出、缩到约 900px 才成功），
  		 * 而它原来内联在 LoginRow 里，只能靠手点界面验。
  		 *
  		 * @returns Promise<{ ok: true, text: string } | { ok: false, reason: string }>
  		 */
  		async function decodeQrImage(file) {
  		  try {
  		    if (typeof window.jsQR !== 'function') await loadQrScript('jsqr.js')
  		    const dataUrl = await new Promise((resolve, reject) => {
  		      const reader = new FileReader()
  		      reader.onload = () => resolve(String(reader.result))
  		      reader.onerror = () => reject(new Error('读取图片失败'))
  		      reader.readAsDataURL(file)
  		    })
  		    const image = await new Promise((resolve, reject) => {
  		      const img = new Image()
  		      img.onload = () => resolve(img)
  		      img.onerror = () => reject(new Error('图片解析失败'))
  		      img.src = dataUrl
  		    })
  		    // jsQR 对图片尺寸很敏感：按几个不同的长边尺寸各试一次，命中即止；都不行再提示。
  		    const longSide = Math.max(image.width, image.height)
  		    const targets = QR_DECODE_TARGETS.concat([longSide])
  		    for (const target of targets) {
  		      const scale = Math.min(3, target / longSide)
  		      const w = Math.max(1, Math.round(image.width * scale))
  		      const h = Math.max(1, Math.round(image.height * scale))
  		      const canvas = document.createElement('canvas')
  		      canvas.width = w
  		      canvas.height = h
  		      const context = canvas.getContext('2d')
  		      context.drawImage(image, 0, 0, w, h)
  		      const pixels = context.getImageData(0, 0, w, h)
  		      let result = null
  		      try {
  		        result = window.jsQR(pixels.data, w, h, { inversionAttempts: 'attemptBoth' })
  		      } catch (error) {
  		        result = null
  		      }
  		      if (result !== null && result.data) return { ok: true, text: result.data }
  		    }
  		    return { ok: false, reason: '没识别出二维码，换一张清晰、四周留白的图试试' }
  		  } catch (error) {
  		    return { ok: false, reason: '识别失败：' + error.message }
  		  }
  		}

  		/** 把一张文本编码成位矩阵载荷（模块数:base64 的位），存进 localStorage 而不是存图片。 */
  		function makeQrPayload(text) {
  		  const qr = window.qrcode(0, 'M')
  		  qr.addData(text, 'Byte')
  		  qr.make()
  		  const count = qr.getModuleCount()
  		  const bytes = new Uint8Array(Math.ceil((count * count) / 8))
  		  for (let y = 0; y < count; y += 1) {
  		    for (let x = 0; x < count; x += 1) {
  		      if (!qr.isDark(y, x)) continue
  		      const index = y * count + x
  		      bytes[index >> 3] |= 1 << (7 - (index & 7))
  		    }
  		  }
  		  let binary = ''
  		  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i])
  		  return count + ':' + window.btoa(binary)
  		}

  		/**
  		 * 「登录授权界面」设置行。
  		 *
  		 * 原来是一个 340 行的函数：三组胶囊、二维码（生成 / 清除 / 识别）、七个卡片字段、
  		 * 头像，全挤在一起。现在拆成外壳 + 五个子组件：
  		 *
  		 *   LoginRow        外壳：三组档位与头像的状态、拼装
  		 *   ScreenModeRow   关闭 / UEG
  		 *   AutoplayRow     自动 / 手动
  		 *   VoiceRow        关闭 / 女声 / 男声
  		 *   QrRow           二维码：生成 / 清除 / 选图识别（状态自带，外壳不需要知道）
  		 *   CardFields      姓名 + 七个卡片字段 + 头像 + 预览按钮
  		 *
  		 * 规矩同 music：子组件不各自读存储，值由外壳下发、写入由外壳的回调完成。
  		 */
  		function LoginRow() {
  		  const [screen, setScreen] = React.useState(readLoginScreen)
  		  const [user, setUser] = React.useState(() => readLoginPref(LOGIN_USER_KEY, ''))
  		  const [voice, setVoice] = React.useState(readLoginVoice)
  		  const [voiceLang, setVoiceLang] = React.useState(readLoginVoiceLang)
  		  const [photo, setPhoto] = React.useState(() => readLoginPref(LOGIN_PHOTO_KEY, ''))
  		  const [autoplay, setAutoplay] = React.useState(() => readLoginPref(LOGIN_AUTOPLAY_KEY, 'on'))
  		  const [chain, setChain] = React.useState(readLoginChain)
  		  const [hint, setHint] = React.useState('')

  		  React.useEffect(() => {
  		    const sync = () => {
  		      setScreen(readLoginScreen())
  		      setChain(readLoginChain())
  		    }
  		    window.addEventListener('dsh550c:boot-mode-changed', sync)
  		    return () => window.removeEventListener('dsh550c:boot-mode-changed', sync)
  		  }, [])

  		  const choose = (next) => {
  		    const notes = []
  		    if (next !== 'off' && readLoginChain() !== 'on') {
  		      if (typeof readMode === 'function' && readMode() !== 'off') {
  		        writeMode('off')
  		        notes.push('550C 片头')
  		      }
  		    }
  		    writeLoginScreen(next)
  		    setScreen(readLoginScreen())
  		    setHint(notes.length > 0 ? '已自动关闭 ' + notes.join('、') + '，避免开机重复播放。' : '')
  		    if (typeof notifyBootSummary === 'function') notifyBootSummary()
  		  }
  		  const chooseAutoplay = (next) => {
  		    writeLoginPref(LOGIN_AUTOPLAY_KEY, next)
  		    setAutoplay(next)
  		  }
  		  const chooseChain = (next) => {
  		    writeLoginChain(next)
  		    setChain(readLoginChain())
  		    if (next === 'on' && screen === 'ueg' && typeof readMode === 'function' && readMode() === 'off') {
  		      writeMode('simple')
  		      setHint('已开启连播并自动恢复 550C 简易片头，启动时将先播片头再接 UEG 授权。')
  		    } else if (next === 'off' && screen === 'ueg' && typeof readMode === 'function' && readMode() !== 'off') {
  		      writeMode('off')
  		      setHint('已切回独立模式并关闭 550C 片头，避免重复播放。')
  		    } else {
  		      setHint('')
  		    }
  		    if (typeof notifyBootSummary === 'function') notifyBootSummary()
  		  }
  		  const chooseVoice = (next) => {
  		    writeLoginPref(LOGIN_VOICE_KEY, next)
  		    setVoice(next)
  		  }
  		  const chooseVoiceLang = (next) => {
  		    writeLoginPref(LOGIN_VOICE_LANG_KEY, next)
  		    setVoiceLang(next)
  		  }
  		  const preview = () => mountLoginGate(screen === 'off' ? 'ueg' : screen)

  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-stack' },
  		    React.createElement(SectionHead, { title: 'UEG 访问授权' }),
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-row' },
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-row-text' },
  		        React.createElement('div', { className: 'dsh550c-row-title' }, '登录授权界面'),
  		        React.createElement('div', { className: 'dsh550c-row-desc' }, '过曝洗白 → 底板擦出 → 五步授权 → 色散揭幕；点击或 Enter 推进，Esc 跳过。'),
  		        hint !== '' ? React.createElement('div', { className: 'dsh550c-note up' }, hint) : null,
  		      ),
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-row-ctrl dsh550c-boot-controls' },
  		        React.createElement(ScreenModeRow, { screen: screen, onChoose: choose }),
  		        React.createElement('button', { type: 'button', className: 'dsh550c-preview primary', onClick: preview }, '预览'),
  		      ),
  		    ),
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-row' },
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-row-text' },
  		        React.createElement('div', { className: 'dsh550c-row-title' }, '播放节奏'),
  		        React.createElement('div', { className: 'dsh550c-row-desc' }, '选择自动推进或每幕手动点击确认。'),
  		      ),
  		      React.createElement('div', { className: 'dsh550c-row-ctrl' }, React.createElement(AutoplayRow, { autoplay: autoplay, onChoose: chooseAutoplay })),
  		    ),
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-row' },
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-row-text' },
  		        React.createElement('div', { className: 'dsh550c-row-title' }, '与 550C 片头衔接'),
  		        React.createElement('div', { className: 'dsh550c-row-desc' }, '默认仅播 UEG；选「连播」可先播 550C 片头，收尾后自动衔接 UEG 授权。'),
  		      ),
  		      React.createElement('div', { className: 'dsh550c-row-ctrl' }, React.createElement(ChainRow, { chain: chain, onChoose: chooseChain })),
  		    ),
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-row' },
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-row-text' },
  		        React.createElement('div', { className: 'dsh550c-row-title' }, '授权播报配音'),
  		        React.createElement('div', { className: 'dsh550c-row-desc' }, '内置 MiMo 合成中/英双语与女/男双音色配音；离线异常时自动回落系统语音。'),
  		      ),
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-row-ctrl dsh550c-boot-controls' },
  		        React.createElement(VoiceRow, { voice: voice, onChoose: chooseVoice }),
  		        React.createElement(VoiceLangRow, { lang: voiceLang, onChoose: chooseVoiceLang }),
  		      ),
  		    ),
  		    React.createElement(SectionHead, { title: '身份卡二维码' }),
  		    React.createElement(QrRow),
  		    React.createElement(SectionHead, { title: '身份卡信息 DIY' }),
  		    React.createElement(CardFields, { user: user, onUser: setUser, photo: photo, onPhoto: setPhoto, onPreview: preview }),
  		  )
  		}

  		/** 档位胶囊：关闭 / UEG（550C 那一档已删，LOGIN_THEMES 里仍留着主题定义）。 */
  		function ScreenModeRow(props) {
  		  const options = [
  		    { value: 'off', label: '关闭' },
  		    ...LOGIN_THEMES.filter((theme) => theme.id !== '550c').map((theme) => ({ value: theme.id, label: theme.label.split(' ')[0] })),
  		  ]
  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-seg' },
  		    options.map((option) =>
  		      React.createElement(
  		        'button',
  		        {
  		          key: option.value,
  		          type: 'button',
  		          className: props.screen === option.value ? 'on' : '',
  		          // 不禁用，只在该拦的时候拦 —— 禁用会让「当前档位明明是关闭」的人也点不动这一档。
  		          onClick: () => props.onChoose(option.value),
  		        },
  		        option.label,
  		      ),
  		    ),
  		  )
  		}

  		/** 自动播放：自动 / 手动 —— 有人不想点第一幕那个按钮，这个开关交给他决定。 */
  		function AutoplayRow(props) {
  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-seg' },
  		    LOGIN_AUTOPLAYS.map((option) =>
  		      React.createElement(
  		        'button',
  		        {
  		          key: option.id,
  		          type: 'button',
  		          className: props.autoplay === option.id ? 'on' : '',
  		          onClick: () => props.onChoose(option.id),
  		        },
  		        option.label,
  		      ),
  		    ),
  		  )
  		}

  		/** 片头衔接：独立（默认，只播 UEG）/ 连播（先播 550C 片头再无缝进 UEG）。 */
  		function ChainRow(props) {
  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-seg' },
  		    LOGIN_CHAINS.map((option) =>
  		      React.createElement(
  		        'button',
  		        {
  		          key: option.id,
  		          type: 'button',
  		          className: props.chain === option.id ? 'on' : '',
  		          onClick: () => props.onChoose(option.id),
  		        },
  		        option.label,
  		      ),
  		    ),
  		  )
  		}

  		/** 配音：关闭 / 女声 / 男声。 */
  		function VoiceRow(props) {
  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-seg' },
  		    LOGIN_VOICES.map((option) =>
  		      React.createElement(
  		        'button',
  		        {
  		          key: option.id,
  		          type: 'button',
  		          className: props.voice === option.id ? 'on' : '',
  		          onClick: () => props.onChoose(option.id),
  		        },
  		        option.label,
  		      ),
  		    ),
  		  )
  		}

  		/** 配音语言：英文 / 中文。 */
  		function VoiceLangRow(props) {
  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-seg' },
  		    LOGIN_VOICE_LANGS.map((option) =>
  		      React.createElement(
  		        'button',
  		        {
  		          key: option.id,
  		          type: 'button',
  		          className: props.lang === option.id ? 'on' : '',
  		          onClick: () => props.onChoose(option.id),
  		        },
  		        option.label,
  		      ),
  		    ),
  		  )
  		}

  		/**
  		 * 身份卡二维码：填内容 → 本机编码成位矩阵；也可以选一张现成的二维码图片本机识别。
  		 * 两条路都不联网。状态是这一块自己的 —— 外壳不需要知道用户在输入什么。
  		 */
  		function QrRow() {
  		  const [text, setText] = React.useState(() => readLoginPref(LOGIN_QR_TEXT_KEY, ''))
  		  const [status, setStatus] = React.useState(() => {
  		    const saved = readLoginPref(LOGIN_QR_KEY, '')
  		    return saved === '' ? '未设置 · 用证件编号生成装饰点阵' : '已设置 · ' + saved.split(':')[0] + '×' + saved.split(':')[0]
  		  })

  		  const apply = async () => {
  		    const next = text.trim()
  		    if (next === '') {
  		      writeLoginPref(LOGIN_QR_KEY, '')
  		      writeLoginPref(LOGIN_QR_TEXT_KEY, '')
  		      setStatus('未设置：用证件编号生成的装饰点阵')
  		      return
  		    }
  		    if (next.length > 400) {
  		      window.alert('内容太长了，二维码会太密扫不出，建议 80 个字符以内')
  		      return
  		    }
  		    setStatus('正在生成…')
  		    try {
  		      if (typeof window.qrcode !== 'function') await loadQrScript('qrcode-gen.js')
  		      const payload = makeQrPayload(next)
  		      writeLoginPref(LOGIN_QR_KEY, payload)
  		      writeLoginPref(LOGIN_QR_TEXT_KEY, next)
  		      const count = payload.split(':')[0]
  		      setStatus('已生成 ' + count + 'x' + count + '，共 ' + text.length + ' 个字符')
  		    } catch (error) {
  		      setStatus('生成失败：' + error.message)
  		    }
  		  }

  		  const clear = () => {
  		    writeLoginPref(LOGIN_QR_KEY, '')
  		    writeLoginPref(LOGIN_QR_TEXT_KEY, '')
  		    setText('')
  		    setStatus('未设置：用证件编号生成的装饰点阵')
  		  }

  		  const pickImage = async (event) => {
  		    const file = event.target.files && event.target.files[0]
  		    if (!file) return
  		    setStatus('正在识别图片…')
  		    const result = await decodeQrImage(file)
  		    if (!result.ok) {
  		      setStatus(result.reason)
  		      return
  		    }
  		    setText(result.text)
  		    setStatus('识别成功，点「生成」生效')
  		  }

  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-row' },
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-row-text' },
  		      React.createElement('div', { className: 'dsh550c-row-title' }, '二维码内容'),
  		      React.createElement('div', { className: 'dsh550c-row-desc' }, status),
  		    ),
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-row-ctrl', style: { display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center', flex: '1 1 320px', minWidth: 0 } },
  		      React.createElement('input', {
  		        className: 'dsh550c-input',
  		        style: { flex: '1 1 200px', minWidth: 0 },
  		        type: 'text',
  		        value: text,
  		        placeholder: '链接 / 文本，留空＝默认装饰码',
  		        onChange: (event) => setText(event.target.value),
  		      }),
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-seg' },
  		        React.createElement('button', { type: 'button', onClick: () => { apply() } }, '生成'),
  		        React.createElement('button', { type: 'button', onClick: clear }, '清除'),
  		      ),
  		      React.createElement('input', {
  		        className: 'dsh550c-input',
  		        type: 'file',
  		        accept: 'image/*',
  		        title: '选一张二维码图片，本地识别出内容',
  		        onChange: pickImage,
  		      }),
  		    ),
  		  )
  		}

  		/**
  		 * 身份卡字段：姓名 + LOGIN_CARD_KEYS 里的七项 + 头像，每格带独立标题标签。
  		 */
  		function CardFields(props) {
  		  const children = []

  		  children.push(
  		    React.createElement(
  		      'label',
  		      { key: 'name', className: 'dsh550c-field' },
  		      React.createElement('span', { className: 'dsh550c-field-label' }, '操作员姓名'),
  		      React.createElement('input', {
  		        className: 'dsh550c-input',
  		        type: 'text',
  		        placeholder: '操作员姓名',
  		        value: props.user,
  		        onChange: (event) => {
  		          props.onUser(event.target.value)
  		          writeLoginPref(LOGIN_USER_KEY, event.target.value)
  		        },
  		      }),
  		    ),
  		  )

  		  const photoPicked = (event) => {
  		    const file = event.target.files && event.target.files[0]
  		    if (!file) return
  		    const reader = new FileReader()
  		    reader.onload = () => {
  		      const image = new Image()
  		      image.onload = () => {
  		        // 缩到 256px 再存 data URL：localStorage 装得下，也不必把长 base64 塞进 iframe 的 query。
  		        const side = 256
  		        const canvas = document.createElement('canvas')
  		        canvas.width = side
  		        canvas.height = side
  		        const context = canvas.getContext('2d')
  		        const scale = Math.max(side / image.width, side / image.height)
  		        const w = image.width * scale
  		        const h = image.height * scale
  		        context.drawImage(image, (side - w) / 2, (side - h) / 2, w, h)
  		        try {
  		          const data = canvas.toDataURL('image/jpeg', 0.85)
  		          writeLoginPref(LOGIN_PHOTO_KEY, data)
  		          props.onPhoto(data)
  		        } catch (error) {
  		          /* 取图失败就不改 */
  		        }
  		      }
  		      image.src = String(reader.result)
  		    }
  		    reader.readAsDataURL(file)
  		  }

  		  for (const field of LOGIN_CARD_KEYS) {
  		    const name = field[0]
  		    children.push(
  		      React.createElement(
  		        'label',
  		        { key: name, className: 'dsh550c-field' },
  		        React.createElement('span', { className: 'dsh550c-field-label' }, field[1]),
  		        React.createElement('input', {
  		          className: 'dsh550c-input',
  		          type: 'text',
  		          placeholder: field[2] !== '' ? field[2] : field[1],
  		          defaultValue: readLoginPref(LOGIN_CARD_KEY(name), ''),
  		          onChange: (event) => writeLoginPref(LOGIN_CARD_KEY(name), event.target.value),
  		        }),
  		      ),
  		    )
  		    // 头像保持在原来的位置（职务之后），并排带预览缩略图。
  		    if (name === CARD_PHOTO_AFTER) {
  		      children.push(
  		        React.createElement(
  		          'label',
  		          { key: 'photo-file', className: 'dsh550c-field' },
  		          React.createElement('span', { className: 'dsh550c-field-label' }, '证件头像'),
  		          React.createElement(
  		            'div',
  		            { className: 'dsh550c-field-photo' },
  		            React.createElement('input', {
  		              className: 'dsh550c-input',
  		              type: 'file',
  		              accept: 'image/*',
  		              onChange: photoPicked,
  		            }),
  		            props.photo !== ''
  		              ? React.createElement('img', {
  		                  key: 'photo-preview',
  		                  src: props.photo,
  		                  alt: '头像预览',
  		                })
  		              : null,
  		          ),
  		        ),
  		      )
  		    }
  		  }

  		  return React.createElement('div', { className: 'dsh550c-card-fields' }, children)
  		}

  		/**
  		 * The phase hook the splash calls when it has finished fading out: this is what
  		 * keeps the two acts from overlapping. Safe to call when nothing is enabled.
  		 */
  		function startLoginPhase() {
  		  if (loginPhaseDone) return
  		  loginPhaseDone = true
  		  if (liveLogin !== null) return
  		  mountLoginGate(null)
  		  document.dispatchEvent(new CustomEvent('dsh550c:boot-done'))
  		}
  		//#endregion

  		//#region src/rows.js
  		/**
  		 * 「550C」设置页里的三个行组件：外观行、版本行、配色行。
  		 *
  		 * 都是纯 UI，和插件装载逻辑（apply / mountOverlay / adaptCaption）分开 ——
  		 * client.js 原本 971 行，这三兄弟就占了三分之一。
  		 *
  		 * 注意：本文件会被 build.mjs 拼进一个模板字符串里，
  		 * 所以【绝对不能出现反引号或美元加大括号】。
  		 */

  		/** The General-settings row: mode segmented control + a preview button. */
  		function SettingsRow() {
  		  const [mode, setMode] = React.useState(readMode)
  		  const [hint, setHint] = React.useState('')

  		  React.useEffect(() => {
  		    ensureRowStyle()
  		    const sync = () => setMode(readMode())
  		    window.addEventListener('dsh550c:boot-mode-changed', sync)
  		    return () => window.removeEventListener('dsh550c:boot-mode-changed', sync)
  		  }, [])

  		  const choose = React.useCallback((next) => {
  		    const notes = []
  		    const chained = typeof readLoginChain === 'function' && readLoginChain() === 'on'
  		    if (next !== 'off' && !chained) {
  		      if (typeof readLoginScreen === 'function' && readLoginScreen() !== 'off') {
  		        writeLoginScreen('off')
  		        notes.push('UEG 授权')
  		      }
  		    }
  		    writeMode(next)
  		    setMode(next)
  		    setHint(notes.length > 0 ? '已自动关闭 ' + notes.join('、') + '，避免开机重复播放。' : '')
  		    if (typeof notifyBootSummary === 'function') notifyBootSummary()
  		  }, [])

  		  const options = [
  		    { value: 'off', label: '关闭' },
  		    { value: 'simple', label: '简易' },
  		    { value: 'full', label: '完整' },
  		  ]

  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-row' },
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-row-text' },
  		      React.createElement('div', { className: 'dsh550c-row-title' }, '550C 开机动画'),
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-row-desc' },
  		        '启动时播放 550C 片头；完整模式可用点击或 Esc 跳过。',
  		      ),
  		      hint !== '' ? React.createElement('div', { className: 'dsh550c-note up' }, hint) : null,
  		    ),
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-row-ctrl dsh550c-boot-controls' },
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-seg', role: 'group', 'aria-label': '片头档位' },
  		        options.map((option) =>
  		          React.createElement(
  		            'button',
  		            {
  		              key: option.value,
  		              type: 'button',
  		              className: mode === option.value ? 'on' : '',
  		              'aria-pressed': mode === option.value,
  		              onClick: () => choose(option.value),
  		            },
  		            option.label,
  		          ),
  		        ),
  		      ),
  		      React.createElement(
  		        'button',
  		        { type: 'button', className: 'dsh550c-preview primary', onClick: () => mountOverlay(true) },
  		        '预览',
  		      ),
  		    ),
  		  )
  		}

  		/** 550C 片头播放倍速行：0.75× / 1× / 1.5× / 2×，默认 1× 原作速度。 */
  		function SpeedRow() {
  		  const [speed, setSpeed] = React.useState(readSpeed)

  		  React.useEffect(() => {
  		    ensureRowStyle()
  		  }, [])

  		  const choose = React.useCallback((next) => {
  		    writeSpeed(next)
  		    setSpeed(readSpeed())
  		  }, [])

  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-row' },
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-row-text' },
  		      React.createElement('div', { className: 'dsh550c-row-title' }, '播放倍速'),
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-row-desc' },
  		        '调节 550C 片头的播放节奏；默认 1× 为原作速度，切换后点上方「预览」即可体验。',
  		      ),
  		    ),
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-row-ctrl' },
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-seg', role: 'group', 'aria-label': '550C 片头播放倍速' },
  		        SPEED_VALUES.map((value) =>
  		          React.createElement(
  		            'button',
  		            {
  		              key: String(value),
  		              type: 'button',
  		              className: speed === value ? 'on' : '',
  		              'aria-pressed': speed === value,
  		              onClick: () => choose(value),
  		            },
  		            String(value) + '×',
  		          ),
  		        ),
  		      ),
  		    ),
  		  )
  		}

  		/**
  		 * The version row: what is installed, whether anything newer exists, and — when
  		 * the host is allowed to do it — the update itself.
  		 *
  		 * DSH has no plugin updater of its own (the inventory surface is read-only), so
  		 * this is the one place a user can ask. Both calls go to the HOST half's routes
  		 * (`GET /dsh-550c-boot/update`, `POST /dsh-550c-boot/update/apply`), not to the
  		 * registry: the served document's CSP is restrictive and the host process already
  		 * owns outbound network access, so same-origin calls keep the client free of CORS
  		 * and CSP questions. The check reads npm (the host tries the npmmirror mirror
  		 * first, then the official registry); the update runs the profile's own package
  		 * manager through the DSH CLI, which is the only supported way to change a
  		 * profile's plugins. Nothing happens until a button is pressed.
  		 */
  		function VersionRow() {
  		  const view = useVersionCheck()
  		  const payload = view.state.payload
  		  const outdated = view.state.status === 'done' && payload !== null && payload.state === 'outdated'
  		  const canApply = payload?.canApply === true
  		  // 宿主半边随进程启动加载，客户端半边随页面刷新加载 —— 刷新过页面但没重启客户端时，
  		  // 这一行会显示出来，而宿主那边根本没有这两条路由。
  		  const hostStale = view.current === null
  		  const note = versionNote({
  		    state: view.state,
  		    applying: view.applying,
  		    copied: view.copied,
  		    payload: payload,
  		    outdated: outdated,
  		    canApply: canApply,
  		    current: view.current,
  		    onOpenPage: view.openPackagePage,
  		    onCopy: view.copy,
  		  })

  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-row' },
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-row-text' },
  		      React.createElement('div', { className: 'dsh550c-row-title' }, '版本与更新'),
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-row-desc' },
  		        view.current === null ? '从 npm 查询最新版本。' : '当前 v' + view.current + '，从 npm 查询最新版本。',
  		      ),
  		      hostStale && view.state.status === 'idle'
  		        ? React.createElement('div', { className: 'dsh550c-note bad' }, '宿主半边是旧版本，重启客户端后可用。')
  		        : null,
  		      note,
  		    ),
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-row-ctrl' },
  		      React.createElement(
  		        'button',
  		        {
  		          type: 'button',
  		          className: 'dsh550c-preview',
  		          disabled: view.state.status === 'checking',
  		          onClick: view.check,
  		        },
  		        view.state.status === 'checking' ? '检查中…' : '检查更新',
  		      ),
  		      outdated && canApply && view.applying.status !== 'done'
  		        ? React.createElement(
  		            'button',
  		            {
  		              type: 'button',
  		              className: 'dsh550c-preview',
  		              disabled: view.applying.status === 'running',
  		              onClick: view.apply,
  		            },
  		            view.applying.status === 'running' ? '更新中…' : '立即更新',
  		          )
  		        : null,
  		    ),
  		  )
  		}

  		/**
  		 * 版本行的状态与动作。
  		 *
  		 * 抽出来的理由和 MusicRow 一样：一堆状态 + 四个回调留在渲染函数里，
  		 * 外壳很快又会长回两百行。这里只管"状态怎么变"，不管"长什么样"。
  		 */
  		function useVersionCheck() {
  		  const [current] = React.useState(() =>
  		    typeof window[VERSION_GLOBAL] === 'string' && window[VERSION_GLOBAL] !== '' ? window[VERSION_GLOBAL] : null,
  		  )
  		  const [state, setState] = React.useState({ status: 'idle', payload: null, error: null })
  		  const [applying, setApplying] = React.useState({ status: 'idle', result: null })
  		  const [copied, setCopied] = React.useState(false)

  		  React.useEffect(() => {
  		    ensureRowStyle()
  		  }, [])

  		  const check = React.useCallback(() => {
  		    setState({ status: 'checking', payload: null, error: null })
  		    setApplying({ status: 'idle', result: null })
  		    setCopied(false)
  		    let failed = false
  		    fetch(UPDATE_ROUTE, { headers: { accept: 'application/json' } })
  		      .then((response) => {
  		        if (!response.ok) throw new Error('HTTP ' + String(response.status))
  		        return response.json()
  		      })
  		      .then((payload) => {
  		        if (!failed) setState({ status: 'done', payload: payload, error: null })
  		      })
  		      .catch((error) => {
  		        failed = true
  		        setState({ status: 'failed', payload: null, error: String(error?.message ?? error) })
  		      })
  		  }, [])

  		  const apply = React.useCallback(() => {
  		    setApplying({ status: 'running', result: null })
  		    fetch(APPLY_ROUTE, { method: 'POST', headers: { accept: 'application/json' } })
  		      .then((response) => response.json().then((payload) => ({ ok: response.ok, payload: payload })))
  		      .then((answer) => setApplying({ status: answer.payload?.ok === true ? 'done' : 'failed', result: answer.payload }))
  		      .catch((error) => setApplying({ status: 'failed', result: { hint: String(error?.message ?? error) } }))
  		  }, [])

  		  const copy = React.useCallback((text) => {
  		    setCopied(false)
  		    try {
  		      const clipboard = navigator.clipboard
  		      if (clipboard !== undefined && typeof clipboard.writeText === 'function') {
  		        clipboard.writeText(text).then(
  		          () => setCopied(true),
  		          () => setCopied(false),
  		        )
  		      }
  		    } catch (error) {
  		      /* 剪贴板拒绝：页面上有明文可手动选中 */
  		    }
  		  }, [])

  		  const openPackagePage = React.useCallback(() => {
  		    const url = state.payload?.url ?? PACKAGE_URL
  		    try {
  		      window.open(url, '_blank', 'noopener,noreferrer')
  		    } catch (error) {
  		      /* 弹窗被拦不值得报错：URL 本来就是公开的 */
  		    }
  		  }, [state.payload])

  		  return {
  		    current: current,
  		    state: state,
  		    applying: applying,
  		    copied: copied,
  		    check: check,
  		    apply: apply,
  		    copy: copy,
  		    openPackagePage: openPackagePage,
  		  }
  		}

  		/**
  		 * 版本行的说明文字：纯函数，同样的输入必然得到同样的输出。
  		 *
  		 * 八种形态，顺序就是优先级 —— 原来是一串 if/else if 嵌在渲染函数里，
  		 * 既读不出"一共有几种状态"，也没法单独测。
  		 */
  		function versionNote(view) {
  		  const state = view.state
  		  const applying = view.applying
  		  const payload = view.payload

  		  if (state.status === 'checking') {
  		    return React.createElement('div', { className: 'dsh550c-note' }, '检查中…')
  		  }
  		  if (state.status === 'failed') {
  		    return React.createElement(
  		      'div',
  		      { className: 'dsh550c-note bad' },
  		      /404/.test(state.error) ? '宿主半边是旧版本，重启客户端后可用。' : '检查失败：' + state.error,
  		      React.createElement('button', { type: 'button', className: 'dsh550c-link', onClick: view.onOpenPage }, '打开 npm 页面'),
  		    )
  		  }
  		  if (view.outdated && applying.status === 'running') {
  		    return React.createElement('div', { className: 'dsh550c-note up' }, '更新中…')
  		  }
  		  if (view.outdated && applying.status === 'done') {
  		    return React.createElement(
  		      'div',
  		      { className: 'dsh550c-note up' },
  		      '已更新到 v' + String(applying.result?.version ?? payload.latest) + '，重启客户端生效。',
  		    )
  		  }
  		  if (view.outdated && applying.status === 'failed') {
  		    return React.createElement(
  		      'div',
  		      { className: 'dsh550c-note bad' },
  		      String(applying.result?.hint ?? '更新失败。'),
  		      React.createElement('button', { type: 'button', className: 'dsh550c-link', onClick: () => view.onCopy(INSTALL_SPEC) }, view.copied ? '已复制' : '复制包名'),
  		    )
  		  }
  		  if (view.outdated) {
  		    return React.createElement(
  		      'div',
  		      { className: 'dsh550c-note up' },
  		      '有新版本 v' + String(payload.latest) + '。',
  		      view.canApply
  		        ? '点「立即更新」，然后重启客户端。'
  		        : React.createElement(
  		            'span',
  		            null,
  		            '在 设置 → 插件 里装 ',
  		            React.createElement('span', { className: 'dsh550c-code' }, INSTALL_SPEC),
  		            '，然后重启。',
  		          ),
  		      view.canApply
  		        ? null
  		        : React.createElement('button', { type: 'button', className: 'dsh550c-link', onClick: () => view.onCopy(INSTALL_SPEC) }, view.copied ? '已复制' : '复制包名'),
  		    )
  		  }
  		  if (state.status === 'done') {
  		    return React.createElement(
  		      'div',
  		      { className: 'dsh550c-note' },
  		      payload !== null && payload.state === 'unknown'
  		        ? '查不到最新版本。'
  		        : '已是最新 v' + String(payload?.current ?? view.current ?? '?') + '。',
  		      React.createElement('button', { type: 'button', className: 'dsh550c-link', onClick: view.onOpenPage }, '打开 npm 页面'),
  		    )
  		  }
  		  return null
  		}

  		/**
  		 * The colour-scheme row. Amber is the original author's palette — the default,
  		 * and the only one that overrides nothing at all.
  		 */
  		function SchemeRow() {
  		  const [scheme, setScheme] = React.useState(readScheme)

  		  React.useEffect(() => {
  		    ensureRowStyle()
  		  }, [])

  		  const choose = React.useCallback((next) => {
  		    writeScheme(next)
  		    setScheme(next)
  		  }, [])

  		  const options = [
  		    { value: 'amber', label: '琥珀' },
  		    { value: 'green', label: '绿' },
  		    { value: 'cyan', label: '青' },
  		    { value: 'white', label: '白' },
  		  ]

  		  return React.createElement(
  		    'div',
  		    { className: 'dsh550c-row' },
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-row-text' },
  		      React.createElement('div', { className: 'dsh550c-row-title' }, '开机动画配色'),
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-row-desc' },
  		        '琥珀是原作的配色，也是默认值。',
  		      ),
  		    ),
  		    React.createElement(
  		      'div',
  		      { className: 'dsh550c-row-ctrl' },
  		      React.createElement(
  		        'div',
  		        { className: 'dsh550c-seg' },
  		        options.map((option) =>
  		          React.createElement(
  		            'button',
  		            {
  		              key: option.value,
  		              type: 'button',
  		              className: scheme === option.value ? 'on' : '',
  		              onClick: () => choose(option.value),
  		            },
  		            option.label,
  		          ),
  		        ),
  		      ),
  		    ),
  		  )
  		}

  		/**
  		 * Mount both surfaces.
  		 *
  		 * Slot names are inlined as literals on purpose: the injector's pre-flight
  		 * check reads register() calls statically and cannot follow a constant.
  		 */
  		//#endregion

  		//#region src/client.js
  		/**
  		 * dsh-550c-boot — browser half.
  		 *
  		 * Two surfaces:
  		 *
  		 *   the splash            mounted IMPERATIVELY from apply(), not through a slot
  		 *                         — see mountOverlay() for why that matters
  		 *   550C 设置页           平等幂等注册（src/page-contract.js），行只落在三个子 slot
  		 *
  		 * The row is a plain React element (createElement, no JSX: the client loader
  		 * hands this module `require`, and `react` is one of the externals it resolves —
  		 * the same shape tsdown emits for the published client plugins). The splash is
  		 * plain DOM in a shadow root, so the original page's generic class names
  		 * (.w, .ln, .dt) cannot leak into DSH's own UI.
  		 *
  		 * The show plays once per client boot. `#app`'s markup is only mounted in full
  		 * mode, and the splash never waits for anything: it plays to the end and then
  		 * fades, whatever state the app behind it is in.
  		 */

  		const React = require('react')

  		const MODE_KEY = 'dsh-550c-boot:mode'
  		const MODE_VALUES = ['off', 'simple', 'full']
  		const DEFAULT_MODE = 'simple'
  		const SCHEME_KEY = 'dsh-550c-boot:scheme'
  		/** Amber is the original author's palette and the default: choosing it clears
  		 *  the data-scheme attribute entirely, so nothing is overridden. */
  		const SCHEME_VALUES = ['amber', 'green', 'cyan', 'white']
  		const DEFAULT_SCHEME = 'amber'
  		const SPEED_KEY = 'dsh-550c-boot:speed'
  		const SPEED_VALUES = [0.75, 1, 1.5, 2, 3]
  		const DEFAULT_SPEED = 1
  		/** Skip token: thrown through the show's awaits when the user skips. */
  		const CANCELLED = Symbol('dsh-550c-cancelled')
  		/** How long the whole hand-off takes: the content fade (200 ms) plus the delay
  		 *  and the backdrop fade (200 + 420 ms). Must match :host(.dsh550c-out). */
  		const FADE_MS = 620
  		/**
  		 * 片头**正常播完**时的音乐淡出时长（issue #10）。
  		 *
  		 * 比画面长得多：画面 620ms 收干净，声音再用 2.5 秒退场。跳过（Esc / 点击）
  		 * 不适用——那时用户是要立刻进去，声音多留一秒都是干扰，仍旧 620ms。
  		 */
  		const BOOT_TAIL_FADE_MS = 2500
  		const ROW_STYLE_ID = 'dsh-550c-boot-row-style'
  		/** Handshake with the host half's first frame (see endFirstFrame + lib/index.js). */
  		const FIRST_FRAME_GLOBAL = '__dsh550cFirstFrame'
  		/** The host half's injected version (see lib/index.js VERSION_GLOBAL). */
  		const VERSION_GLOBAL = '__dsh550cVersion'

  		/**
  		 * 片头时长的兜底值（毫秒）。这两个数不是拍的，也不是"哪个环境都能用"：
  		 *
  		 *   完整档  Web 端实测 14010ms、桌面端 17000ms
  		 *           （同一个 bundle、同一份 CSS；差在窗口合成开销与 preload 的标题栏重测）
  		 *   简易档  两端都约 3590ms（实测 3587）
  		 *
  		 * 所以常量只当兜底：先按 dataset.platform 选载体，首次播完再把实测值写进
  		 * localStorage，下次直接用实测值 —— 写死一边必然另一边偏（0.5.1 的教训）。
  		 */
  		const SPLASH_MS = {
  		  simple: { web: 3590, desktop: 3590 },
  		  full: { web: 14010, desktop: 17000 },
  		}
  		/** 实测时长的存储键前缀；完整键名 = 前缀 + 档位。 */
  		const SPLASH_MS_KEY_PREFIX = 'dsh-550c-boot:splash-ms:'
  		/** 只接受这个区间内的实测值：太小是跳过/异常，太大是看门狗，都不是"播完"。 */
  		const SPLASH_MS_MIN = 1000
  		const SPLASH_MS_MAX = 60000

  		/** 桌面端才有 data-platform（Electron preload 写的），浏览器标签里没有。 */
  		function meteredSplashMsDesktop() {
  		  const platform = document.documentElement.dataset.platform
  		  return platform !== undefined && platform !== ''
  		}

  		/** 读片头时长：上一轮实测 > 载体兜底。 */
  		function readSplashMs(mode) {
  		  const key = SPLASH_MS_KEY_PREFIX + mode
  		  try {
  		    const parsed = Number(window.localStorage.getItem(key))
  		    if (Number.isFinite(parsed) && parsed >= SPLASH_MS_MIN && parsed <= SPLASH_MS_MAX) return parsed
  		  } catch (error) {
  		    /* private mode：读不到就用兜底 */
  		  }
  		  const table = SPLASH_MS[mode]
  		  return meteredSplashMsDesktop() ? table.desktop : table.web
  		}

  		/** 写片头时长：只写合理值，写不进去就算了（下一轮继续用兜底）。 */
  		function rememberSplashMs(mode, measured) {
  		  if (!(Number.isFinite(measured) && measured >= SPLASH_MS_MIN && measured <= SPLASH_MS_MAX)) return
  		  const key = SPLASH_MS_KEY_PREFIX + mode
  		  try {
  		    window.localStorage.setItem(key, String(Math.round(measured)))
  		  } catch (error) {
  		    /* private mode：这次学到的东西不留下来 */
  		  }
  		}
  		/** The host half's update routes (see lib/index.js UPDATE_ROUTE / APPLY_ROUTE). */
  		const UPDATE_ROUTE = '/dsh-550c-boot/update'
  		const APPLY_ROUTE = '/dsh-550c-boot/update/apply'
  		/** Where the row sends anyone the check cannot help. */
  		const PACKAGE_URL = 'https://www.npmjs.com/package/dsh-550c-boot'
  		/** What to install to get a newer build; works in the in-app box and in the CLI. */
  		const INSTALL_SPEC = 'dsh-550c-boot@latest'
  		/** The host-document sheet that makes the Desktop caption strip see-through. */
  		const CAPTION_STYLE_ID = 'dsh-550c-boot-caption'
  		/** The host-document sheet that owns the overlay's geometry, drag guard and band. */
  		const HOST_SHEET_ID = 'dsh-550c-boot-host'

  		/** The one live splash; the boot trigger and the preview button share it. */
  		let liveOverlay = null
  		/** Set while the plugin is being disabled, so the teardown does not start the login. */
  		let pluginTornDown = false

  		function readMode() {
  		  try {
  		    const raw = window.localStorage.getItem(MODE_KEY)
  		    return MODE_VALUES.indexOf(raw) >= 0 ? raw : DEFAULT_MODE
  		  } catch (error) {
  		    return DEFAULT_MODE
  		  }
  		}

  		function writeMode(mode) {
  		  try {
  		    window.localStorage.setItem(MODE_KEY, mode)
  		  } catch (error) {
  		    /* private mode: the choice simply does not persist */
  		  }
  		}

  		function readScheme() {
  		  try {
  		    const raw = window.localStorage.getItem(SCHEME_KEY)
  		    return SCHEME_VALUES.indexOf(raw) >= 0 ? raw : DEFAULT_SCHEME
  		  } catch (error) {
  		    return DEFAULT_SCHEME
  		  }
  		}

  		function writeScheme(scheme) {
  		  try {
  		    window.localStorage.setItem(SCHEME_KEY, scheme)
  		  } catch (error) {
  		    /* private mode: the choice simply does not persist */
  		  }
  		}

  		function readSpeed() {
  		  try {
  		    const parsed = Number(window.localStorage.getItem(SPEED_KEY))
  		    return SPEED_VALUES.indexOf(parsed) >= 0 ? parsed : DEFAULT_SPEED
  		  } catch (error) {
  		    return DEFAULT_SPEED
  		  }
  		}

  		function writeSpeed(speed) {
  		  try {
  		    const next = SPEED_VALUES.indexOf(Number(speed)) >= 0 ? Number(speed) : DEFAULT_SPEED
  		    window.localStorage.setItem(SPEED_KEY, String(next))
  		  } catch (error) {
  		    /* private mode: the choice simply does not persist */
  		  }
  		}

  		/** The overlay's own sheet: host geometry + the extracted animation styles. */
  		const HOST_CSS = `
  		:host{position:fixed;inset:0;display:block;box-sizing:border-box;z-index:2147483000;background:var(--bg,#050403)}
  		/* The hand-off is deliberately two-phase, because a single cross-fade is ugly:
  		   the port ends on a big, bright logo, and dissolving that straight into the
  		   conversation page stamps a grey ghost of it over the UI for half a second
  		   (measured frame by frame). So the CONTENT goes first — the logo and panels
  		   fade into the splash's own background, which the host now paints itself — and
  		   only then does that clean backdrop fade away to reveal the app. The backdrop
  		   is read from the animation's own --bg, so both phases agree on the colour. */
  		:host(.dsh550c-out){opacity:0;transition:opacity calc(420ms / var(--dsh550c-fade-rate, 1)) cubic-bezier(.4,0,.2,1) calc(200ms / var(--dsh550c-fade-rate, 1))}
  		:host(.dsh550c-out) .dsh550c-stage{opacity:0;transition:opacity calc(200ms / var(--dsh550c-fade-rate, 1)) ease-out}
  		:host(.dsh550c-out) .dsh550c-stage *,:host(.dsh550c-out) .dsh550c-stage *::after{animation-play-state:paused !important}
  		/* Height only — deliberately NOT position:fixed. A fixed stage would create a
  		   stacking context and trap #boot's z-index 2000 inside it, which lets the
  		   ported vignette (z-index 899) and scanlines paint OVER the logo. In the
  		   original page #boot was a direct child of body and nothing wrapped it. */
  		.dsh550c-stage{height:100%}
  		`

  		/**
  		 * 分段控件的选中态：固定黑底白字。
  		 *
  		 * 不能借用主题变量（brand-primary / brand-text）—— 那两个值在深浅主题里是翻面的，
  		 * 皮肤还会改写它们，结果就是一会儿黑底黑字、一会儿白底白字（0.5.2 反复修过三次的那个 bug）。
  		 *
  		 * 皮肤仓库里有一份逐字相同的规则（dsh-550c-skin 的 .dsh550c-skin-seg button.on）。
  		 * 【改这里必须同步改那边】，两个包各自独立发布，靠这条注释维持一致。
  		 */
  		const SEG_ACTIVE_RULE = '.dsh550c-seg button.on{background:#111;color:#fff;font-weight:600}'

  		/** The General-settings row sheet; DSH tokens so it matches either theme. */
  		const ROW_CSS = `
  		.dsh550c-stack{display:flex;flex-direction:column;gap:2px;width:100%}
  		.dsh550c-row{display:flex;align-items:center;justify-content:space-between;gap:18px;padding:12px 0;flex-wrap:wrap;border-bottom:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.12))}
  		.dsh550c-row:last-child{border-bottom:0}
  		.dsh550c-row-text{flex:1;min-width:220px}
  		.dsh550c-row-title{font-size:13.5px;font-weight:500;line-height:1.45;color:var(--dsw-alias-label-primary,#191919)}
  		.dsh550c-row-desc{margin-top:3px;font-size:12px;line-height:1.5;color:var(--dsw-alias-label-secondary,#666)}
  		.dsh550c-row-ctrl{display:flex;align-items:center;gap:8px}
  		.dsh550c-boot-controls{flex-wrap:wrap}
  		.dsh550c-seg{display:inline-flex;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.35));border-radius:8px;overflow:hidden}
  		.dsh550c-seg button{border:0;background:transparent;color:var(--dsw-alias-label-secondary,#666);font-family:inherit;font-size:12.5px;line-height:1.4;padding:5px 14px;cursor:pointer}
  		.dsh550c-seg button+button{border-left:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.35))}
  		.dsh550c-seg button:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14))}
  		${SEG_ACTIVE_RULE}
  		/* 圆角胶囊造型与 dsh-550c-skin 保持一致，单独声明以免破坏 SEG_ACTIVE_RULE 逐字契约。 */
  		.dsh550c-seg{border-radius:999px;padding:2px;gap:2px;background:var(--dsw-alias-bg-layer-2,rgba(127,127,127,.06))}
  		.dsh550c-seg button{border-radius:999px;padding:4px 12px;transition:background .12s ease,color .12s ease}
  		.dsh550c-seg button+button{border-left:0}
  		.dsh550c-seg button.on{box-shadow:0 1px 2px rgba(0,0,0,.18)}
  		.dsh550c-preview{border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.35));background:transparent;color:var(--dsw-alias-label-primary,#191919);font-family:inherit;font-size:12.5px;line-height:1.4;padding:5px 14px;border-radius:999px;cursor:pointer;transition:background .12s ease,border-color .12s ease,opacity .12s ease}
  		.dsh550c-preview:hover{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14))}
  		.dsh550c-preview.primary{background:var(--dsw-alias-brand-primary,#191919);border-color:transparent;color:#fff;font-weight:500}
  		.dsh550c-preview.primary:hover{opacity:.88;background:var(--dsw-alias-brand-primary,#191919)}
  		.dsh550c-preview[disabled]{opacity:.55;cursor:default}
  		.dsh550c-input{border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.32));background:var(--dsw-alias-bg-layer-2,rgba(127,127,127,.04));color:var(--dsw-alias-label-primary,#111);border-radius:8px;padding:7px 10px;font:inherit;font-size:12.5px;min-width:120px}
  		.dsh550c-input:focus-visible{outline:2px solid var(--dsw-alias-brand-primary,#4d6bfe);outline-offset:1px}
  		.dsh550c-note{margin-top:6px;font-size:12px;line-height:1.6;color:var(--dsw-alias-label-secondary,#666)}
  		.dsh550c-note b{color:var(--dsw-alias-label-primary,#191919);font-weight:600}
  		.dsh550c-note.up{color:var(--dsw-alias-brand-primary,#4d6bfe)}
  		.dsh550c-note.bad{color:var(--dsw-alias-state-error-primary,#d4380d)}
  		.dsh550c-link{border:0;background:transparent;padding:0;margin:0 0 0 8px;font-family:inherit;font-size:12px;color:var(--dsw-alias-brand-primary,#4d6bfe);cursor:pointer;text-decoration:underline}
  		.dsh550c-code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:12px;background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14));border-radius:6px;padding:2px 6px}
  		.dsh550c-section-head{display:flex;align-items:center;gap:10px;margin:20px 0 4px;width:100%}
  		.dsh550c-section-head:first-child{margin-top:2px}
  		.dsh550c-section-name{font-size:11px;font-weight:600;letter-spacing:.14em;text-transform:uppercase;color:var(--dsw-alias-label-tertiary,#8a8a8a);white-space:nowrap}
  		.dsh550c-section-rule{flex:1;height:1px;background:var(--dsw-alias-border-l2,rgba(127,127,127,.22))}
  		/* 面板页壳（状态概览 + 吸顶胶囊切换条 + 卡片容器）来自 src/page-contract.js 的
  		   PANEL_SHELL_CSS —— 那一段与 dsh-550c-skin 逐字相同，由契约检查钉住。 */
  		/* 身份卡字段固定两列，每格带清晰标签，不再只靠 placeholder 猜字段 */
  		.dsh550c-card-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px 14px;align-items:end;width:100%;min-width:0;box-sizing:border-box;margin-top:8px}
  		.dsh550c-field{display:flex;flex-direction:column;gap:4px;min-width:0}
  		.dsh550c-field-label{font-size:11.5px;color:var(--dsw-alias-label-secondary,#666);letter-spacing:.02em}
  		.dsh550c-field-photo{display:flex;align-items:center;gap:8px;min-width:0}
  		.dsh550c-card-fields .dsh550c-input{width:100%;min-width:0;max-width:100%;box-sizing:border-box;flex:none}
  		.dsh550c-card-fields .dsh550c-preview{justify-self:start}
  		.dsh550c-card-fields input[type=file]{width:100%;min-width:0;max-width:100%;box-sizing:border-box;padding:5px 8px}
  		.dsh550c-card-fields img{flex:none;width:34px;height:34px;object-fit:cover;border-radius:6px;border:1px solid var(--dsw-alias-border-l2,rgba(127,127,127,.35))}
  		@media (max-width: 620px){.dsh550c-card-fields{grid-template-columns:minmax(0,1fr)}}
  		.dsh550c-row{min-width:0;max-width:100%}
  		.dsh550c-row-text{min-width:0}
  		.dsh550c-row-ctrl{min-width:0;max-width:100%;flex-wrap:wrap}
  		.dsh550c-input{min-width:0;max-width:100%;box-sizing:border-box;flex:1 1 190px}
  		`

  		function ensureRowStyle() {
  		  if (document.getElementById(ROW_STYLE_ID) !== null) return
  		  const style = document.createElement('style')
  		  style.id = ROW_STYLE_ID
  		  // 页壳样式来自 src/page-contract.js（与 skin 逐字相同），拼在行样式后面。
  		  style.textContent = ROW_CSS + '\n' + PANEL_SHELL_CSS
  		  document.head.appendChild(style)
  		}

  		/**
  		 * The host element's own sheet, in the DOCUMENT rather than the shadow root.
  		 *
  		 * Two separate reasons, both measured against real third-party sheets:
  		 *
  		 *   geometry   any document-level rule outranks a `:host` declaration, because
  		 *              the shadow root cannot defend its host from outside. The dsh-web
  		 *              family bundle ships exactly such a rule for a marker this plugin
  		 *              used to borrow —
  		 *              `[data-dsh-boot-splash]{position:fixed;inset:0;z-index:9999;
  		 *              background:var(--dsw-alias-bg-base,#1e1e20);pointer-events:none;
  		 *              transition:opacity 160ms …}` — which silently disabled
  		 *              click-to-skip (`pointer-events:none`), dropped the overlay under
  		 *              the app's own layers (9999), repainted it and replaced the
  		 *              hand-off transition. The marker is now this plugin's own
  		 *              (`data-dsh-550c-boot`, see mountOverlay) and these declarations
  		 *              are `!important`, so no third-party sheet can take the overlay
  		 *              over again.
  		 *
  		 *   drag       DSH's official base stylesheet turns every DIRECT body child into
  		 *              a `-webkit-app-region: no-drag` region on darwin — its selector,
  		 *              `html[data-platform=darwin] body>:not(#root)`, spares only the
  		 *              app's own root element. A viewport-spanning body child therefore
  		 *              subtracts the whole window from the draggable region: while the
  		 *              splash is up the window cannot be dragged by its title area and
  		 *              macOS stops running the system double-click action there.
  		 *              `pointer-events: none` does not exempt an element from that
  		 *              computation; only a declaration of its own does. `initial` is the
  		 *              initial value (`none`), which takes the element OUT of the
  		 *              computation instead of turning the whole overlay into a drag
  		 *              handle — click-to-skip keeps working. `!important` is required
  		 *              because the official selector outranks this one.
  		 *
  		 * `aria-hidden="true"` on the host is the second half of the drag story: the
  		 * family bundle exempts that standard attribute too, so an install that ships it
  		 * gets the same treatment without this plugin borrowing a family-private name.
  		 */
  		const HOST_SHEET_CSS = `
  		body>.dsh550c-host{position:fixed;inset:0;display:block;box-sizing:border-box;z-index:2147483000 !important;background:var(--bg,#050403);pointer-events:auto !important}
  		body>.dsh550c-host.dsh550c-out{opacity:0;transition:opacity 420ms cubic-bezier(.4,0,.2,1) 200ms !important}
  		html[data-platform="darwin"] body>.dsh550c-host{-webkit-app-region:initial !important}
  		/* A real drag region for the window's top strip while the splash plays. The HUD
  		   strip lives inside the shadow root, where the official rule
  		   html[data-platform=darwin] [data-window-drag]{-webkit-app-region:drag} can
  		   never match — the shell's own queries and that sheet are all in the document
  		   tree — so the band is a document-level element instead, and the property is
  		   declared explicitly so Windows (where that rule does not exist at all) drags
  		   too. It sits above the overlay, which is why clicks inside the top 40px go to
  		   the window rather than to skip-the-splash: press Esc, or click below the band. */
  		body>.dsh550c-dragband{position:fixed;top:0;left:0;right:0;height:40px;z-index:2147483001;-webkit-app-region:drag}
  		`

  		function ensureHostSheet() {
  		  if (document.getElementById(HOST_SHEET_ID) !== null) return
  		  const style = document.createElement('style')
  		  style.id = HOST_SHEET_ID
  		  style.textContent = HOST_SHEET_CSS
  		  document.head.appendChild(style)
  		}

  		/**
  		 * Retire the host half's first frame.
  		 *
  		 * Defined in src/boot-failsafe.js (endFirstFrame → releaseFirstFrame), which owns
  		 * the ordering contract: call handle.end() first, clear the handle only after it
  		 * succeeded, and remove the CSS cover even when handle.end() threw. Idempotent —
  		 * the second call is a no-op that returns the first recorded reason.
  		 *
  		 * 这里的注释只是说明「为什么这个文件里没有 endFirstFrame 的定义」：它必须只有一份，
  		 * 否则拼接出来的 bundle 里会出现两个同名声明。
  		 */

  		/**
  		 * Make the Desktop window's caption buttons belong to the splash.
  		 *
  		 * On Windows the shell hands Electron `titleBarStyle: 'hidden'` plus a
  		 * `titleBarOverlay` 40 px tall and ~138 px wide, and the buttons are drawn by the
  		 * browser process ABOVE the page: no z-index in this document can reach them
  		 * (the ported UI keeps its own ─ □ ✕ inside the fake window titles, which is
  		 * where the design wants them). Two things stop them reading as foreign chrome:
  		 *
  		 *   footprint  the stylesheet reserves the strip inside #hud-top, so the HUD's
  		 *              TIME / ● REC are not pushed under the buttons (data-caption).
  		 *   strip      the Desktop preload measures a probe element's computed
  		 *              `background-color` / `color` and pushes them to
  		 *              `setTitleBarOverlay({color, symbolColor})` over IPC, re-measuring
  		 *              whenever <head> mutates. Both values accept alpha, so the strip is
  		 *              made TRANSPARENT while the splash plays: the buttons float on the
  		 *              animation instead of sitting on an opaque bar, and the symbols are
  		 *              painted in the splash's accent so they stay legible on it.
  		 *
  		 * The colours are declared ON THE PROBE ELEMENT, not on :root. The probe is a
  		 * body-level `<span>` whose inline style reads the app's two tokens, and the app
  		 * defines them on `body`: custom properties resolve from the CLOSEST ancestor, so
  		 * a `:root` override never reaches it — `!important` on `html` loses to a plain
  		 * declaration on `body` (measured on the real window: the strip stayed opaque for
  		 * the whole splash while the sheet looked correct). Declaring both colours on the
  		 * probe sidesteps inheritance and leaves the app's own tokens — and its text
  		 * colour — untouched. `transparent` is a real value here: the preload normalises
  		 * it through a canvas to `rgba(0, 0, 0, 0)`, which the shell's own colour check
  		 * accepts, so the strip really does become see-through.
  		 *
  		 * Removing the sheet afterwards puts the app's own colours back, because that
  		 * mutation of <head> is itself the re-measure trigger.
  		 *
  		 * A browser tab has neither the strip nor `data-platform` (the Electron preload
  		 * never runs), so this is a no-op outside the Desktop app.
  		 *
  		 * @returns a disposer, or null when there is nothing to adapt
  		 */
  		function adaptCaption(host) {
  		  const platform = document.documentElement.dataset.platform
  		  if (platform === undefined || platform === '') return null

  		  const darwin = platform === 'darwin'
  		  host.dataset.caption = darwin ? 'darwin' : 'windows'

  		  // Mirror the shell's fullscreen flag onto the host, and keep it in sync: the
  		  // HUD's caption reservation has to collapse in fullscreen, because macOS hides
  		  // the traffic lights there and Windows hides the overlay buttons. The preload
  		  // writes html[data-fullscreen] for both platforms (desktop main process ->
  		  // dsh-desktop:window-fullscreen -> root.dataset.fullscreen), so watching that
  		  // one attribute is enough — and it also covers the user entering fullscreen
  		  // while the splash is on screen.
  		  const mirrorFullscreen = () => {
  		    if (document.documentElement.dataset.fullscreen === 'true') host.dataset.fullscreen = ''
  		    else delete host.dataset.fullscreen
  		  }
  		  mirrorFullscreen()
  		  const fullscreenObserver = new MutationObserver(mirrorFullscreen)
  		  fullscreenObserver.observe(document.documentElement, {
  		    attributes: true,
  		    attributeFilter: ['data-fullscreen'],
  		  })

  		  const dispose = () => {
  		    fullscreenObserver.disconnect()
  		    delete host.dataset.caption
  		    delete host.dataset.fullscreen
  		  }

  		  // macOS has no titleBarOverlay at all (the shell's whole bundle contains zero
  		  // `titlebar-area` hits): the preload's probe is never created there either,
  		  // because syncWindowsAppearance() returns early off win32. So the reservation
  		  // above is the entire darwin story — nothing to repaint, nothing to inject.
  		  if (darwin) return dispose

  		  // The accent follows the scheme for free: `--caption-symbol` is a literal on
  		  // :host (see ENHANCE_CSS), and the host's computed style is the scheme's answer.
  		  const symbol = getComputedStyle(host).getPropertyValue('--caption-symbol').trim() || '#e8a020'

  		  const style = document.createElement('style')
  		  style.id = CAPTION_STYLE_ID
  		  const probe = 'body>span[style*="dsw-specific-sidebar-fill"]'
  		  style.textContent =
  		    probe + '{background-color:transparent !important;color:' + symbol + ' !important}'
  		  // Appending to <head> is itself the trigger: the preload's MutationObserver
  		  // re-measures the probe and repaints the strip.
  		  document.head.appendChild(style)

  		  return () => {
  		    style.remove()
  		    dispose()
  		  }
  		}

  		/**
  		 * The splash, mounted imperatively into document.body.
  		 *
  		 * NOT through the `shell.overlay` slot: the shell — and with it every slot —
  		 * renders only after the client module system has loaded every plugin, which is
  		 * also the moment DSH's own boot card (`[data-dsh-boot]`, "HARNESS / Loading
  		 * plugins…") is disposed. A slot-based splash therefore always comes AFTER that
  		 * card, leaving a visible gap. apply() runs during the load phase instead, so
  		 * this is as early as a client plugin can draw.
  		 *
  		 * Even that is ~271 ms too late for the card (67 ms card, 338 ms this bundle,
  		 * 517 ms card disposal), which is why the frame on screen before this module
  		 * ever runs comes from the host half (lib/index.js) — this mount retires it in
  		 * the same task (endFirstFrame), so the two read as one animation.
  		 *
  		 * Every exit path — played out, skipped, or a throw inside the show — ends in
  		 * the same fade, so a broken animation can never trap anyone behind a black
  		 * screen.
  		 *
  		 * @param force - play even when the stored mode is 'off' (the preview button)
  		 * @returns the live overlay record, or null when nothing was mounted
  		 */
  		function mountOverlay(force) {
  		  // URL 旁路（?dsh-no-boot）：宿主半边已经不注入首帧，客户端也绝不自动挂片头。
  		  // 预览按钮是显式动作，不受影响。
  		  if (force !== true && bootBypassRequested()) {
  		    releaseFirstFrame('url-bypass')
  		    return null
  		  }
  		  // 非 force（自动播放）时每个文档只放一次：
  		  // 思考/流式输出期间客户端会重渲染，原来每次都会把片头重新拉起来 ✗
  		  if (force !== true) {
  		    if (dsh550cGet('splashPlayed') === true) return null
  		  }
  		  if (liveOverlay !== null) return liveOverlay

  		  const stored = readMode()
  		  if (!force && stored === 'off') return null
  		  if (!force) {
  		    const uegOn = typeof readLoginScreen === 'function' && readLoginScreen() === 'ueg'
  		    const chained = typeof readLoginChain === 'function' && readLoginChain() === 'on'
  		    if (uegOn && !chained) return null
  		  }
  		  const mode = stored === 'full' ? 'full' : 'simple'

  		  if (document.body === null) {
  		    // The factory can be evaluated while the document is still parsing; the
  		    // splash needs a body to attach to, so it waits for one.
  		    document.addEventListener('DOMContentLoaded', () => mountOverlay(force), { once: true })
  		    return null
  		  }

  		  // 三步挂载收进同一个 try/catch/finally（src/boot-failsafe.js）：任何一步抛错都
  		  // 主动放掉宿主首帧并拆掉已挂载的遮罩，绝不留下黑屏。
  		  // splashPlayed 只在启动成功后才置位 —— 失败时本次文档还能安全重试。
  		  const attempt = mountSplashSafely(overlayMountSteps(mode, force))
  		  return attempt.ok ? attempt.record : null
  		}

  		/**
  		 * mountSplashSafely 的 steps：把「怎么挂」和「失败怎么收」分开写。
  		 *
  		 * 抽出来的理由和 createOverlaySession 一样：mountOverlay 只该回答「要不要挂」，
  		 * 而这七个回调回答「挂的每一步做什么、失败时谁负责拆」。
  		 */
  		function overlayMountSteps(mode, force) {
  		  return {
  		    buildShell: () => buildOverlayShell(mode),
  		    createSession: (shell) => createOverlaySession(mode, shell.host, shell.dragBand),
  		    adopt: (record) => {
  		      liveOverlay = record
  		    },
  		    startShow: (record) => {
  		      startOverlayShow(record, mode)
  		      return true
  		    },
  		    commit: () => {
  		      if (force !== true) dsh550cSet('splashPlayed', true)
  		    },
  		    disposeRecord: (record) => record.dispose(),
  		    removeShell: (shell) => {
  		      shell.dragBand.remove()
  		      shell.host.remove()
  		    },
  		    release: (record) => {
  		      if (record !== null && liveOverlay === record) liveOverlay = null
  		    },
  		  }
  		}

  		/**
  		 * 建遮罩的宿主元素与拖拽带 —— 只碰 DOM，不碰时间轴。
  		 *
  		 * 两个元素都直接挂在 body 上（不是槽位），原因见 mountOverlay 的注释。
  		 * 返回 { host, dragBand }，由 createOverlaySession 持有并在卸载时删掉。
  		 */
  		function buildOverlayShell(mode) {
  		  const host = document.createElement('div')
  		  host.className = 'dsh550c-host'
  		  // This plugin's OWN marker. It used to borrow the dsh-web family's
  		  // `data-dsh-boot-splash`, which turned out to be a trap: that name is not an
  		  // exemption but a contract — the family styles it (opaque background,
  		  // pointer-events:none, z-index 9999, its own transition) and its boot shield
  		  // reuses and then REMOVES any div carrying it. Carrying it meant the splash lost
  		  // click-to-skip, its fade and its lifetime on every install that ships the family
  		  // bundle. aria-hidden="true" is the standard attribute that earns the same drag
  		  // exemption without borrowing a private name.
  		  host.dataset.dsh550cBoot = ''
  		  host.setAttribute('aria-hidden', 'true')
  		  ensureHostSheet()
  		  // The document-level drag band that makes the window draggable while the splash
  		  // plays (the HUD strip is inside the shadow root, where the official rule cannot
  		  // reach — see HOST_SHEET_CSS).
  		  const dragBand = document.createElement('div')
  		  dragBand.className = 'dsh550c-dragband'
  		  dragBand.setAttribute('data-window-drag', '')
  		  // The scheme is applied as data on the host, which is what the stylesheet's
  		  // :host([data-scheme=…]) blocks key on. Amber sets nothing on purpose.
  		  const scheme = readScheme()
  		  if (scheme !== DEFAULT_SCHEME) host.dataset.scheme = scheme
  		  // Recorded for the stylesheet: only the full mode mounts #hud-top, and the
  		  // caption strip's fill has to match whichever surface is at the top.
  		  host.dataset.mode = mode
  		  // Recorded before anything else: did the splash beat DSH's own boot card to
  		  // the screen? (Read by scripts/verify.mjs.)
  		  host.dataset.sawBootCard = String(document.querySelector('[data-dsh-boot]') !== null)
  		  document.body.appendChild(host)
  		  // Above the overlay, so the window can still be dragged by its title strip.
  		  document.body.appendChild(dragBand)
  		  return { host: host, dragBand: dragBand }
  		}

  		/**
  		 * 一次片头的生命周期记录：三条出口都集中在这里。
  		 *
  		 *   skip    点击 / Esc 走这条（取消 show，show 的 promise 随后 reject → finish）
  		 *   finish  播完、跳过、看门狗、启动异常都汇到这里（唯一的收口）
  		 *   dispose 淡出结束后真正拆 DOM，并把相位交给登录（唯一的出口）
  		 *
  		 * 拆出来的意义：原来这三条和 DOM 组装、时间轴启动混在一个 167 行的函数里，
  		 * 想确认"到底有几条退出路径"得通读全文。
  		 */
  		function createOverlaySession(mode, host, dragBand) {
  		  const record = {
  		    host: host,
  		    dragBand: dragBand,
  		    show: null,
  		    enhance: null,
  		    caption: null,
  		    finished: false,
  		    exitReason: null,
  		    fadeTimer: null,
  		    watchdog: null,
  		    dispose: null,
  		    startedAt: 0,
  		    speed: DEFAULT_SPEED,
  		  }

  		  record.skip = () => {
  		    if (record.show !== null) record.show.cancel()
  		  }

  		  record.onKey = (event) => {
  		    // Shift+Escape = 一键旁路：立刻放掉宿主首帧并拆遮罩，不等淡出。
  		    // 普通 Escape 仍然是片头自己的跳过（走淡出），不劫持任何其它按键。
  		    if (isBypassKey(event)) {
  		      releaseFirstFrame('shift-escape')
  		      record.finish('bypassed')
  		      return
  		    }
  		    if (event.key === 'Escape') record.skip()
  		  }

  		  record.dispose = () => {
  		    if (record.fadeTimer !== null) window.clearTimeout(record.fadeTimer)
  		    if (record.watchdog !== null) window.clearTimeout(record.watchdog)
  		    if (record.show !== null) record.show.cancel()
  		    if (record.enhance !== null) record.enhance()
  		    if (record.caption !== null) record.caption()
  		    host.removeEventListener('click', record.skip)
  		    window.removeEventListener('keydown', record.onKey, true)
  		    dragBand.remove()
  		    host.remove()
  		    if (liveOverlay === record) liveOverlay = null
  		    // The splash owns the first act and nothing else; the login phase (src/login.js)
  		    // starts here, from the single exit every path already funnels through. It also
  		    // announces the hand-off, so a separately installed login plugin can take over.
  		    // Shift+Escape 急救旁路必须直接进工作区，绝不再拉起第二段动画。
  		    if (!pluginTornDown && record.exitReason !== 'bypassed') startLoginPhase()
  		  }

  		  record.finish = (reason) => {
  		    if (record.finished) return
  		    record.finished = true
  		    record.exitReason = reason ?? null
  		    if (record.show !== null) record.show.cancel()
  		    // 只有"片子自己播完"才是有效样本：按倍速归一化回 1× 基准再回写，
  		    // 这样切倍速后开机音乐淡出依然按比例贴合片尾。
  		    if (reason === 'played' && record.startedAt > 0) {
  		      rememberSplashMs(mode, (performance.now() - record.startedAt) * (record.speed || DEFAULT_SPEED))
  		    }
  		    if (record.watchdog !== null) {
  		      window.clearTimeout(record.watchdog)
  		      record.watchdog = null
  		    }
  		    // 连播到 UEG：若两边选了同一首歌且正在播，无缝平滑过渡给 UEG 接管；
  		    // 否则按 fadeMs 紧收 550C 音乐，避免 2.5s 余韵和 UEG 语音/曲目撞车。
  		    const chainingUeg =
  		      reason !== 'bypassed' &&
  		      typeof readLoginScreen === 'function' &&
  		      readLoginScreen() === 'ueg' &&
  		      typeof readLoginChain === 'function' &&
  		      readLoginChain() === 'on'
  		    const fadeRate = Math.max(1, record.speed || DEFAULT_SPEED)
  		    const fadeMs = Math.round(FADE_MS / fadeRate)
  		    host.style.setProperty('--dsh550c-fade-rate', String(fadeRate))
  		    if (chainingUeg && typeof canHandoffBootToUegMusic === 'function' && canHandoffBootToUegMusic()) {
  		      handoffBootMusicToUeg()
  		    } else {
  		      fadeOutBootMusic(reason === 'played' && !chainingUeg ? BOOT_TAIL_FADE_MS : fadeMs)
  		    }
  		    host.classList.add('dsh550c-out')
  		    record.fadeTimer = window.setTimeout(record.dispose, fadeMs + 40)
  		  }

  		  return record
  		}

  		/**
  		 * 挂动画内容并启动时间轴：watchdog、音乐、淡出排程、首帧交接。
  		 *
  		 * 顺序是有讲究的，别随手调：
  		 *   ① enhanceShow 先跑 —— --caption-fill / --caption-symbol 由它定义，
  		 *      早读会静默落到兜底值，整场片头的标题栏颜色都错
  		 *   ② adaptCaption 再读那两个变量
  		 *   ③ endFirstFrame 必须是"把遮罩放上屏的同一任务"的最后一句，
  		 *      否则宿主黑帧和 shadow 根会在两帧里交接，看得见缝
  		 */
  		function startOverlayShow(record, mode) {
  		  const host = record.host
  		  const speed = readSpeed()
  		  record.speed = speed

  		  // Absolute watchdog. Scaled inversely with playback speed so 0.75x never
  		  // trips early and 2x doesn't linger unnecessarily if anything stalls.
  		  record.watchdog = window.setTimeout(() => {
  		    console.error('[dsh-550c-boot] watchdog fired; dismissing the splash')
  		    record.finish()
  		  }, Math.max(8000, Math.round((mode === 'full' ? 30000 : 12000) / speed)))

  		  try {
  		    const shadow = host.attachShadow({ mode: 'open' })
  		    const style = document.createElement('style')
  		    style.textContent = HOST_CSS + CSS_550C
  		    shadow.appendChild(style)

  		    const stage = document.createElement('div')
  		    stage.className = 'dsh550c-stage'
  		    shadow.appendChild(stage)

  		    stage.innerHTML = mode === 'full' ? BOOT_MARKUP + APP_MARKUP : BOOT_MARKUP
  		    record.enhance = enhanceShow(stage, { mode: mode })
  		    record.show = createShow(stage, { mode: mode, speed: speed, cancelled: CANCELLED })

  		    // After enhanceShow: --caption-fill / --caption-symbol are defined by the
  		    // enhancement sheet, so reading them any earlier silently falls back to the
  		    // built-in default and the strip keeps the wrong colour for the whole splash.
  		    record.caption = adaptCaption(host)

  		    // 550C 片头既已上屏（无论是独立片头还是 550C → UEG 连播），立刻在同一任务内接管宿主黑帧，
  		    // 避免任何情况下首帧黑屏盖在片头上面。
  		    host.addEventListener('click', record.skip)
  		    window.addEventListener('keydown', record.onKey, true)
  		    startBootMusic()
  		    // 片头总时长 = 上一轮 1× 实测 ÷ 当前倍速，淡出排程自动跟着倍速缩放。
  		    record.startedAt = performance.now()
  		    scheduleBootFade(Math.round(readSplashMs(mode) / speed))
  		    // 第一个回调 = 播完（可回写时长），第二个 = 被跳过/取消（不回写）。
  		    record.show.start().then(() => record.finish('played'), () => record.finish('skipped'))
  		    // Last statement of the same task that put the overlay on screen: the host
  		    // half's first frame and this shadow root swap inside one paint.
  		    endFirstFrame('splash-mounted')
  		  } catch (error) {
  		    console.error('[dsh-550c-boot] show failed to start', error)
  		    // 启动失败必须主动放掉宿主首帧：否则只能等宿主 12 秒兜底，
  		    // 表现就是用户对着黑屏干等。releaseFirstFrame 幂等且必移除 CSS cover。
  		    releaseFirstFrame('show-start-failed')
  		    record.finish()
  		  }
  		}

  		/**
  		 * 推荐行：只在没装 dsh-550c-skin 时出现。
  		 *
  		 * 判定走 state.js 的 dsh550cSkinInstalled()。这里曾经挂过一个 1.2 秒的轮询，
  		 * 理由是"window 上的旗子变了 React 不会重渲染" —— 但那个版本号是皮肤的宿主半边
  		 * 在 index-inject 阶段一次性注入的，页面生命周期里根本不会变，轮询纯属白烧 CPU。
  		 * 读一次就够；真要让它在运行时复活，那也得等插件启停机制先能热加载。
  		 */
  		function SkinPromoRow() {
  		  const [installed] = React.useState(dsh550cSkinInstalled)
  		  if (installed) return null
  		  return React.createElement("div", { className: "dsh550c-row" },
  		    React.createElement("div", { className: "dsh550c-row-text" },
  		      React.createElement("b", { style: { display: "block", fontSize: "13px", fontWeight: 600 } }, "推荐搭配：550C 皮肤"),
  		      React.createElement("span", null, "把整个 DSH 界面换成 550C 控制台配色 —— 磷光四色、扫描线、暗角、等宽字体。只改外观，不动布局。装上它之后这一行会自动消失。"),
  		    ),
  		    React.createElement("div", { className: "dsh550c-row-ctrl" },
  		      React.createElement("button", {
  		        type: "button",
  		        className: "dsh550c-preview",
  		        onClick: () => { try { window.open("https://www.npmjs.com/package/dsh-550c-skin", "_blank") } catch (error) { /* 打不开就算了 */ } },
  		      }, "去安装"),
  		    ),
  		  )
  		}

  		/**
  		 * 设置行：只往「550C」页的三个子 slot 里挂。
  		 *
  		 * 背景（实测）：两个插件曾经都往 `settings.general.item` 里插、还用了同一批 order 号
  		 * （26/27/28）。同号在稳定排序里按注册顺序排，结果通用页变成两个插件逐行交替。
  		 * 页面协调器（src/page-contract.js）保证「550C」页一定存在 —— 谁先加载谁创建 ——
  		 * 所以这里不再需要「先落通用页、等页出现再搬」的主从 fallback。
  		 *
  		 * boot 的行只落在两个 anim slot 与一个兜底的 look slot；register 一律走
  		 * dsh550cSafeRegister，重复 apply 不会抛。
  		 */
  		function installSettingsRows(ctx) {
  		  const placed = [
  		    ctx.slots.inject('settings.550c.anim.550c', () => {
  		      const disposers = [
  		        dsh550cSafeRegister(ctx, { name: 'settings.550c.anim.550c', id: 'boot-550c', order: 52 }, SettingsRow),
  		        dsh550cSafeRegister(ctx, { name: 'settings.550c.anim.550c', id: 'boot-550c-speed', order: 56 }, SpeedRow),
  		        dsh550cSafeRegister(ctx, { name: 'settings.550c.anim.550c', id: 'boot-550c-scheme', order: 60 }, SchemeRow),
  		        dsh550cSafeRegister(ctx, { name: 'settings.550c.anim.550c', id: 'boot-550c-sec-music', order: 68 }, () => React.createElement(SectionHead, { title: '开机音乐' })),
  		        dsh550cSafeRegister(ctx, { name: 'settings.550c.anim.550c', id: 'boot-550c-music', order: 70 }, MusicRow),
  		      ]
  		      return () => {
  		        for (const dispose of disposers) dispose()
  		      }
  		    }),
  		    ctx.slots.inject('settings.550c.anim.ueg', () => {
  		      const disposers = [
  		        dsh550cSafeRegister(ctx, { name: 'settings.550c.anim.ueg', id: 'boot-550c-login', order: 80 }, LoginRow),
  		        dsh550cSafeRegister(ctx, { name: 'settings.550c.anim.ueg', id: 'boot-550c-sec-ueg-music', order: 82 }, () => React.createElement(SectionHead, { title: 'UEG 背景音乐' })),
  		        dsh550cSafeRegister(ctx, { name: 'settings.550c.anim.ueg', id: 'boot-550c-ueg-music', order: 84 }, UegMusicRow),
  		      ]
  		      return () => {
  		        for (const dispose of disposers) dispose()
  		      }
  		    }),
  		  ]
  		  return () => {
  		    for (const dispose of placed) {
  		      if (typeof dispose === 'function') dispose()
  		    }
  		  }
  		}

  		/**
  		 * 参与「550C」设置页的平等选举 —— 页面不是 boot 独占的。
  		 *
  		 * 协议在 src/page-contract.js：谁先 claim 谁创建页面，后到者只挂自己的行；
  		 * owner 释放（disposer / 插件 teardown）时立刻重新选举，页面不会永久空白。
  		 * 皮肤在场与否【不参与】判断：让位的结果是两边都装时整页消失。
  		 */
  		function installPageClaim(ctx) {
  		  return dsh550cClaimPage(ctx, {
  		    id: 'dsh-550c-boot',
  		    order: 30,
  		    label: () => '550C',
  		    Component: Panel550cBoot,
  		  })
  		}

  		/**
  		 * 片头不播放、由登录授权独立开场时的入口。
  		 *
  		 * 两种情况都走这里：
  		 *   ① 550C 片头关闭 + UEG 开启；
  		 *   ② 550C 片头非关闭 + UEG 开启 + 连播关闭（UEG 独立开场，片头在 mountOverlay 阶段已让位）。
  		 * URL ?dsh-no-boot 旁路时绝不自动拉起 UEG。
  		 */
  		function installLoginWithoutSplash(ctx) {
  		  if (bootBypassRequested()) {
  		    releaseFirstFrame('url-bypass')
  		    return
  		  }
  		  const loginOn = readLoginScreen() !== 'off'
  		  const chained = typeof readLoginChain === 'function' && readLoginChain() === 'on'
  		  const splashWillPlay = readMode() !== 'off' && (!loginOn || chained)
  		  if (splashWillPlay || !loginOn) return
  		  ctx.effect(() => {
  		    const delay = readLoginScreen() === 'ueg' ? 0 : 150
  		    const timer = window.setTimeout(() => startLoginPhase(), delay)
  		    return () => window.clearTimeout(timer)
  		  }, 'dsh-550c-boot: login without the splash')
  		}

  		/**
  		 * 卸载：插件被禁用时把片头、登录、音乐全部收掉。
  		 *
  		 * 片头故意不是槽位贡献（原因见 mountOverlay 的注释），所以它没有天然的
  		 * 生命周期，只能由这个 effect 负责。
  		 */
  		function installTeardown(ctx, releaseRows, releasePage) {
  		  ctx.effect(
  		    () => () => {
  		      pluginTornDown = true
  		      // 页面与行的释放必须在最后：页面协调器在 owner 释放后会立刻重新选举，
  		      // 存活的插件接手重建，页面不会永久空白。
  		      releaseRows()
  		      releasePage()
  		      liveLogin?.dispose()
  		      if (bootSplash !== null) bootSplash.dispose()
  		      if (liveOverlay !== null) liveOverlay.dispose()
  		      // 插件被关掉时音乐必须立刻停：清掉在途读盘与淡出定时器。
  		      stopBgmImmediate()
  		      // 卸载必须放掉宿主首帧：遮罩拆了而 cover 还在，用户看到的就是永久黑屏。
  		      releaseFirstFrame('plugin-teardown')
  		    },
  		    'dsh-550c-boot: splash teardown',
  		  )
  		}

  		/**
  		 * 插件入口。
  		 *
  		 * 四件事分开装，各自能单独读：
  		 *   设置行（只往 550C 页的三个子 slot 挂）
  		 *   550C 页平等选举（谁先加载谁创建）
  		 *   无片头时的登录相位
  		 *   卸载清理（先释放行与页面，再拆片头）
  		 */
  		function apply(ctx) {
  		  // 客户端重连 / 热重挂载会再次调用 apply：
  		  // 重复 register 同一个 slot id 会抛错，抛错之后 550C 面板就注册不上了
  		  // —— 表现就是"设置里 550C 那个按键不见了，只能重启找回来" ✗
  		  // 所以：行与页面都走幂等注册（dsh550cSafeRegister / dsh550cClaimPage），
  		  // 这里只挡住片头与登录相位的重复启动。
  		  if (dsh550cGet('applied') === true) {
  		    console.info('[dsh-550c-boot] apply 已执行过，跳过重复启动（设置行与页面仍幂等重挂）')
  		  }
  		  dsh550cSet('applied', true)

  		  const releaseRows = installSettingsRows(ctx)
  		  const releasePage = () => {}
  		  installLoginWithoutSplash(ctx)
  		  installTeardown(ctx, releaseRows, releasePage)
  		}

  		/**
  		 * Mount the boot splash at MODULE EVALUATION time.
  		 *
  		 * This is as early as a client plugin can possibly draw: the factory below runs
  		 * while the module system is still draining, before cordis has resolved the
  		 * service graph and called apply(). Every millisecond here is a millisecond of
  		 * DSH's own "Loading plugins…" card that the splash covers instead.
  		 *
  		 * The lifecycle is still owned by the plugin: apply() registers the teardown
  		 * effect, so disabling the plugin removes whatever this started.
  		 */
  		const bootSplash = mountOverlay(false)

  		exports.name = 'boot-550c'
  		exports.inject = ['slots']
  		exports.apply = apply
  		//#endregion
  		return module.exports;
    })(require);

    /* ── merged shell: one page, one status line, one durable record ───── */
  /* ══════════════════════════════════════════════════════════════════════════
     dsh-550c-fullUI · merged browser half — the shell around the two inherited halves.

       The two halves above this block are the former `dsh-550c-skin` and
       `dsh-550c-boot` bundles, lifted verbatim and wrapped in their own closures, so
       neither had to be rewritten to be merged. This block owns what is genuinely
     new in the merge:

       · ONE SETTINGS PAGE. The old packages each registered the same `550c`
         section through an equal-election protocol: whoever loaded first created
         the page, the other only added rows. The merged package always ships both
         halves, so that coordination is dead weight; it registers the page itself,
         first, in the current client's own settings idiom (a titled, scrolling
         page of groups and cards) and the halves contribute rows into the three
         child slots it declares.
       · ONE STATUS LINE. What used to be a summary card with pills now reads the
         live state back from the document (`html[data-550c]`, the boot keys in
         localStorage) and prints one quiet line under the title.
       · ONE DURABLE RECORD for the boot preferences, which used to live only in
         localStorage and therefore reset on every Desktop launch.
     ══════════════════════════════════════════════════════════════════════════ */

  /** `settings.section` entry id — unchanged so bookmarks and docs keep working. */
  const PAGE_ID = '550c'
  const PAGE_ORDER = 30

  /** The three child slots both halves register rows into. */
  const LOOK_SLOT = 'settings.550c.item'
  const BOOT_SLOT = 'settings.550c.anim.550c'
  const UEG_SLOT = 'settings.550c.anim.ueg'
  const PAGE_SLOTS = {
    [LOOK_SLOT]: { kind: 'list', scope: 'root' },
    [BOOT_SLOT]: { kind: 'list', scope: 'root' },
    [UEG_SLOT]: { kind: 'list', scope: 'root' },
  }

  /** Durable boot record route (lib/index.js BOOT_STATE_ROUTE). */
  const BOOT_STATE_ROUTE = '/dsh-550c-fullUI/boot-state'
  const BOOT_KEY_PREFIX = 'dsh-550c-boot:'

  const PAGE_STYLE_ID = 'dsh-550c-settings-style'

  /**
   * Page chrome, in the current client's settings idiom.
   *
   * Geometry and type are copied from `ui-settings-general`'s page styles: an
   * 18/28 title, 13/22 group labels, and one card per group with a hairline
   * border, `--dsw-radius-xl` corners and 16px side padding. Row-level overrides
   * normalise the two inherited row systems (`dsh550c-row` from boot,
   * `dsh550c-skin-row` from the skin) onto that same 16px rhythm.
   *
   * The selected chip is drawn with the accent as TEXT and a 1px inset ring
   * rather than as a fill. Reason: the skin's palettes map `brand-primary` to the
   * phosphor accent and `brand-text` to the body text colour, so a filled
   * brand-on-brand chip would be amber-on-cream in every 550C scheme. Accent text
   * on a card surface is guaranteed legible in all five schemes and in stock
   * light/dark.
   */
  const PAGE_CSS = [
    '.d550c-page{display:flex;flex-direction:column;gap:26px;width:100%;min-width:0;padding:8px 0;color:var(--dsw-alias-label-primary)}',
    '.d550c-head{display:flex;flex-direction:column;gap:4px}',
    '.d550c-title{margin:0;font-size:18px;line-height:28px;font-weight:500}',
    '.d550c-sub{margin:0;font-size:12px;line-height:18px;color:var(--dsw-alias-label-tertiary)}',
    '.d550c-status{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 16px;margin-top:2px;font-size:12px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
    '.d550c-status-k{margin-right:6px;font-style:normal;color:var(--dsw-alias-label-tertiary)}',
    '.d550c-status-v{font-weight:500;color:var(--dsw-alias-label-primary)}',
    '.d550c-group{display:flex;flex-direction:column;gap:10px;min-width:0}',
    '.d550c-group-title{margin:0;font-size:13px;line-height:22px;font-weight:500;color:var(--dsw-alias-label-primary)}',
    '.d550c-card{min-width:0;padding:0 16px;border:0.5px solid var(--dsw-alias-settings-card-stroke,var(--dsw-alias-border-l2));border-radius:var(--dsw-radius-xl,20px);background:var(--dsw-alias-settings-card-fill,transparent)}',
    /* The inherited rows: one 16px rhythm and one hairline divider per card. */
    '.d550c-card .dsh550c-row,.d550c-card .dsh550c-skin-row{padding:16px 0;gap:16px;border-bottom:0.5px solid var(--dsw-alias-border-l2)}',
    '.d550c-card .dsh550c-row:last-child,.d550c-card .dsh550c-skin-row:last-child{border-bottom:0}',
    '.d550c-card .dsh550c-row-title,.d550c-card .dsh550c-skin-row-title{font-size:14px;font-weight:400;line-height:22px}',
    '.d550c-card .dsh550c-row-desc,.d550c-card .dsh550c-skin-row-desc{margin-top:2px;font-size:12px;line-height:18px}',
    /* Inner section captions: quieter than a group title, with no rule. */
    '.d550c-card .dsh550c-section-head,.d550c-card .dsh550c-skin-section-head{margin:18px 0 0}',
    '.d550c-card .dsh550c-section-head:first-child,.d550c-card .dsh550c-skin-section-head:first-child{margin-top:0}',
    '.d550c-card .dsh550c-section-name,.d550c-card .dsh550c-skin-section-name{font-size:11px;font-weight:500;letter-spacing:.12em}',
    '.d550c-card .dsh550c-section-rule,.d550c-card .dsh550c-skin-section-rule{display:none}',
    /* The first row of each card is a caption the group heading already says. */
    '.d550c-card>[data-slot]>[data-slot-item]:first-child .dsh550c-section-head,',
    '.d550c-card>[data-slot]>[data-slot-item]:first-child .dsh550c-skin-section-head{display:none}',
    /* Segmented controls in the current client's chip geometry. */
    '.d550c-card .dsh550c-seg,.d550c-card .dsh550c-skin-seg{border:0;border-radius:8px;padding:2px;gap:2px;background:var(--dsw-alias-bg-layer-1)}',
    '.d550c-card .dsh550c-seg button,.d550c-card .dsh550c-skin-seg button{border-radius:6px;padding:4px 10px;font-size:12.5px;line-height:18px;color:var(--dsw-alias-label-secondary)}',
    '.d550c-card .dsh550c-seg button:hover,.d550c-card .dsh550c-skin-seg button:hover{background:var(--dsw-alias-interactive-bg-hover)}',
    '.d550c-card .dsh550c-seg button.on,.d550c-card .dsh550c-skin-seg button.on{background:transparent;color:var(--dsw-alias-brand-primary);font-weight:600;box-shadow:inset 0 0 0 1px var(--dsw-alias-brand-primary)}',
    '.d550c-card .dsh550c-preview,.d550c-card .dsh550c-skin-btn{border-radius:8px;padding:4px 12px;font-size:12.5px;line-height:18px}',
    /* The about rows reuse the inherited row markup; they need their own divider. */
    '.d550c-about-row{border-bottom:0.5px solid var(--dsw-alias-border-l2)}',
    '.d550c-about-row:last-child{border-bottom:0}',
  ].join('\n')

  /** Install the page stylesheet once (a second mount must not double it). */
  function ensurePageStyle() {
    if (document.getElementById(PAGE_STYLE_ID) !== null) return
    const style = document.createElement('style')
    style.id = PAGE_STYLE_ID
    style.textContent = PAGE_CSS
    document.head.appendChild(style)
  }

  /**
   * Bridge the skin's font contract onto the current client's.
   *
   * The skin was written against `--dsw-font-family` / `--ds-font-family-code`
   * declared on `<html>`. DSH 0.3 declares both of those on `<body>` from its own
   * user-font variables (`--dsh-font-family-text/-code/-terminal`), and because
   * they sit on `body` itself the inherited `html` values are discarded for the
   * whole application: the 正文字体 row appeared to do nothing outside the
   * elements the skin declares a font on explicitly. Writing the three
   * `--dsh-font-family-*` variables therefore is what actually moves the app's
   * type, and `!important` is required because the theme presenter writes them as
   * inline styles on `body`.
   */
  const FONT_BRIDGE_STYLE_ID = 'dsh-550c-font-bridge'
  const FONT_BRIDGE_CSS = [
    'html[data-550c] body{',
    '--dsh-font-family-text:var(--dsh-550c-font-body)!important;',
    '--dsh-font-family-code:var(--dsh-550c-font-code)!important;',
    '--dsh-font-family-terminal:var(--dsh-550c-font-terminal)!important;',
    '}',
  ].join('')

  /**
   * Fit the two inherited halves onto the current client's geometry.
   *
   * Both fixes come from the 0.3 shell, not from a taste change:
   *
   *   COMPOSER. The skin replaced the composer card's fill with a transparent
   *   "pool of light" and that was correct when the card floated over its own
   *   reserved space. The current transcript scrolls right up to the card's top
   *   edge, so the console header (and the fader beside it) read the last message
   *   line THROUGH the card — text under instrument labels. Keeping the bloom but
   *   giving it an opaque base restores a surface without bringing back the box:
   *   the base is the page's own background, so only the light is visible.
   *
   *   FADER. The rheostat used to be the greedy item of a row with a wide empty
   *   middle. The current row also carries the search chip and the model selector,
   *   and a stretching fader squeezed them; it now takes a fixed seat after the
   *   permission selector and lets the row's own spacer do its job.
   */
  const FIT_STYLE_ID = 'dsh-550c-client-fit'
  const FIT_CSS = [
    'html[data-550c][data-550c-tone] [data-composer-card]{',
    'background:radial-gradient(84% 110% at 50% 32%,color-mix(in srgb,var(--c-amber) var(--c-editor-wash),transparent),transparent 68%),var(--dsw-alias-bg-base)',
    '}',
    'html[data-550c][data-550c-tone] [data-composer-card]:focus-within{',
    'background:radial-gradient(84% 110% at 50% 32%,color-mix(in srgb,var(--c-amber) var(--c-editor-focus-wash),transparent),transparent 68%),var(--dsw-alias-bg-base)',
    '}',
    'html[data-550c][data-550c-tone] .c-load{flex:0 1 240px;max-width:240px;margin-right:auto}',
    'html[data-550c][data-550c-tone] .c-load-key{max-width:5.5em;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}',
    /* The desktop caption strip is drawn by the shell at the top of the frame and
       carries the app menu; the skin's "550C // CONSOLE" band was painted there
       too, so the two texts overlapped. The strip belongs to the shell — drop the
       decoration on that platform instead of moving it. */
    'html[data-windows-titlebar][data-550c] .c-panel-frame::after{content:none}',
  ].join('\n')

  /**
   * Install the font bridge stylesheet.
   * @param ctx - the client plugin context.
   */
  function installFontBridge(ctx) {
    ctx.effect(() => {
      if (document.getElementById(FONT_BRIDGE_STYLE_ID) === null) {
        const style = document.createElement('style')
        style.id = FONT_BRIDGE_STYLE_ID
        style.textContent = FONT_BRIDGE_CSS
        document.head.appendChild(style)
      }
      return () => {
        const style = document.getElementById(FONT_BRIDGE_STYLE_ID)
        if (style !== null) style.remove()
      }
    }, 'dsh-550c-fullUI: font bridge')
  }

  /**
   * Install the current-client geometry fixes.
   * @param ctx - the client plugin context.
   */
  function installClientFit(ctx) {
    ctx.effect(() => {
      if (document.getElementById(FIT_STYLE_ID) === null) {
        const style = document.createElement('style')
        style.id = FIT_STYLE_ID
        style.textContent = FIT_CSS
        document.head.appendChild(style)
      }
      return () => {
        const style = document.getElementById(FIT_STYLE_ID)
        if (style !== null) style.remove()
      }
    }, 'dsh-550c-fullUI: client fit')
  }

  /** Scheme id → the label the status line shows. */
  const SCHEME_LABELS = {
    white: '白',
    amber: '琥珀',
    green: '绿',
    cyan: '青',
    paper: '纸白',
  }

  /**
   * Read the live state back from the document.
   *
   * The skin publishes its scheme as the VALUE of `html[data-550c]` and its effect
   * switches as sibling attributes; the boot half keeps its choices in
   * localStorage. Reading both here keeps the status line honest without either
   * half having to expose an event.
   *
   * @returns three `{ key, value }` rows.
   */
  function readStatus() {
    let scheme = '关闭'
    try {
      const live = document.documentElement.getAttribute('data-550c')
      if (live !== null && SCHEME_LABELS[live] !== undefined) scheme = SCHEME_LABELS[live]
    } catch (error) { /* no document yet */ }
    let boot = '简易'
    let login = '关闭'
    try {
      const mode = window.localStorage.getItem(BOOT_KEY_PREFIX + 'mode')
      if (mode === 'off') boot = '关闭'
      else if (mode === 'full') boot = '完整'
      const gate = window.localStorage.getItem(BOOT_KEY_PREFIX + 'login')
      if (gate === 'ueg') login = 'UEG'
    } catch (error) { /* private mode */ }
    return [
      { key: '皮肤', value: scheme },
      { key: '片头', value: boot },
      { key: '授权', value: login },
    ]
  }

  /**
   * Status line state: re-read on every skin attribute change, and on a slow tick
   * for the boot keys (localStorage emits no event in the same page).
   *
   * @returns the current `{ key, value }[]`.
   */
  function useStatus() {
    const [status, setStatus] = React.useState(readStatus)
    React.useEffect(() => {
      const refresh = () => setStatus(readStatus())
      const observer = new MutationObserver(refresh)
      try {
        observer.observe(document.documentElement, {
          attributes: true,
          attributeFilter: ['data-550c', 'data-550c-scan', 'data-550c-panel', 'data-550c-eye'],
        })
      } catch (error) { /* detached document */ }
      const interact = () => window.setTimeout(refresh, 0)
      document.addEventListener('click', interact, true)
      document.addEventListener('keyup', interact, true)
      const tick = window.setInterval(refresh, 2000)
      return () => {
        observer.disconnect()
        document.removeEventListener('click', interact, true)
        document.removeEventListener('keyup', interact, true)
        window.clearInterval(tick)
      }
    }, [])
    return status
  }

  /** One titled group of settings rows. */
  function Group(props) {
    return React.createElement(
      'section',
      { className: 'd550c-group' },
      React.createElement('h3', { className: 'd550c-group-title' }, props.title),
      React.createElement('div', { className: 'd550c-card' }, props.children),
    )
  }

  /** One about row, in the same markup the inherited rows use. */
  function AboutRow(props) {
    return React.createElement(
      'div',
      { className: 'dsh550c-row d550c-about-row' },
      React.createElement(
        'div',
        { className: 'dsh550c-row-text' },
        React.createElement('div', { className: 'dsh550c-row-title' }, props.title),
        props.note === undefined ? null : React.createElement('div', { className: 'dsh550c-row-desc' }, props.note),
      ),
      React.createElement('div', { className: 'dsh550c-row-ctrl' }, props.children),
    )
  }

  /** The 550C settings page. */
  function Panel550c(props) {
    ensurePageStyle()
    const status = useStatus()
    const renderSlot = props.renderSlot
    return React.createElement(
      'div',
      { className: 'd550c-page' },
      React.createElement(
        'div',
        { className: 'd550c-head' },
        React.createElement('h2', { className: 'd550c-title' }, '550C'),
        React.createElement('p', { className: 'd550c-sub' },
          '控制台皮肤、开机片头与 UEG 访问授权。改动即时生效，并随客户端重启保留。'),
        React.createElement(
          'div',
          { className: 'd550c-status' },
          status.map((item) => React.createElement(
            'span',
            { key: item.key, className: 'd550c-status-item' },
            React.createElement('i', { className: 'd550c-status-k' }, item.key),
            React.createElement('b', { className: 'd550c-status-v' }, item.value),
          )),
        ),
      ),
      React.createElement(Group, { title: '外观' }, renderSlot(LOOK_SLOT, {})),
      React.createElement(Group, { title: '开机片头' }, renderSlot(BOOT_SLOT, {})),
      React.createElement(Group, { title: '访问授权' }, renderSlot(UEG_SLOT, {})),
      React.createElement(
        Group,
        { title: '关于' },
        React.createElement(AboutRow, {
          title: '版本',
          note: 'dsh-550c-boot 0.6.0 与 dsh-550c-skin 0.1.0-beta.8 合并为单一插件；旧插件已由本包取代。',
        }, React.createElement('span', { className: 'd550c-status-v' }, '1.0.0 · 本地合并版')),
        React.createElement(AboutRow, {
          title: 'UEG 预览页',
          note: '在独立标签里打开访问终端的完整动画，与片头播放的是同一份素材。',
        }, React.createElement(
          'button',
          {
            type: 'button',
            className: 'dsh550c-preview',
            onClick: () => { window.open('/ueg/', '_blank', 'noopener') },
          },
          '打开预览',
        )),
      ),
    )
  }

  /** The navigation glyph for the 550C section: a CRT with two readout rows. */
  function Icon550c(props) {
    const size = typeof props.size === 'number' && props.size > 0 ? props.size : 16
    return React.createElement(
      'svg',
      { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
      React.createElement('rect', {
        x: 1.75, y: 2.75, width: 12.5, height: 9, rx: 1.6,
        stroke: 'currentColor', strokeWidth: 1.3,
      }),
      React.createElement('path', { d: 'M4.6 5.7h4.2M4.6 8.1h6.8', stroke: 'currentColor', strokeWidth: 1.1, strokeLinecap: 'round' }),
      React.createElement('path', { d: 'M5.4 14h5.2', stroke: 'currentColor', strokeWidth: 1.3, strokeLinecap: 'round' }),
    )
  }

  /**
   * Register the merged page and its navigation glyph.
   *
   * Registration goes through `ctx.slots.inject('settings.section', ...)`, which
   * waits for the settings shell to declare the slot; the child slots travel with
   * the page registration, so the halves' rows have an outlet the moment the page
   * exists.
   *
   * @param ctx - the client plugin context.
   */
  function installSettingsPage(ctx) {
    const releasePage = ctx.slots.inject('settings.section', () =>
      ctx.slots.register({
        name: 'settings.section',
        id: PAGE_ID,
        order: PAGE_ORDER,
        label: () => '550C',
        children: Object.assign({}, PAGE_SLOTS),
      }, Panel550c))
    const releaseIcon = ctx.slots.inject('settings.section.icon', () =>
      ctx.slots.register({ name: 'settings.section.icon', id: PAGE_ID, order: PAGE_ORDER }, Icon550c))
    ctx.effect(() => () => {
      if (typeof releaseIcon === 'function') releaseIcon()
      if (typeof releasePage === 'function') releasePage()
      const style = document.getElementById(PAGE_STYLE_ID)
      if (style !== null) style.remove()
    }, 'dsh-550c-fullUI: settings page')
  }

  /**
   * Mirror the boot half's localStorage keys to the host's durable record.
   *
   * The boot half was written when a browser origin was stable; on DSH Desktop the
   * GUI moves to a new loopback port on every launch, so its keys are gone each
   * time. The host record is seeded back into localStorage before the boot half
   * evaluates (see the factory), and this mirror keeps the record current.
   *
   * @param ctx - the client plugin context.
   */
  function installBootStateSync(ctx) {
    const snapshot = () => {
      const record = {}
      let storage
      try {
        storage = window.localStorage
      } catch (error) {
        return record
      }
      try {
        for (let index = 0; index < storage.length; index += 1) {
          const key = storage.key(index)
          if (typeof key !== 'string') continue
          if (key.indexOf(BOOT_KEY_PREFIX) !== 0 && key !== 'dsh-ueg-off') continue
          const value = storage.getItem(key)
          if (typeof value === 'string') record[key] = value
        }
      } catch (error) { /* private mode */ }
      return record
    }
    let last = JSON.stringify(snapshot())
    const push = () => {
      const record = snapshot()
      const text = JSON.stringify(record)
      if (text === last) return
      last = text
      try {
        void fetch(BOOT_STATE_ROUTE, {
          method: 'PUT',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ boot: record }),
        }).catch(() => {})
      } catch (error) { /* no fetch */ }
    }
    ctx.effect(() => {
      const timer = window.setInterval(push, 1500)
      const flush = () => { push() }
      window.addEventListener('pagehide', flush)
      document.addEventListener('visibilitychange', flush)
      return () => {
        window.clearInterval(timer)
        window.removeEventListener('pagehide', flush)
        document.removeEventListener('visibilitychange', flush)
        push()
      }
    }, 'dsh-550c-fullUI: boot preferences mirror')
  }

  /** The merged plugin entry point. */
  function apply(ctx) {
    // Page first: the old packages elected an owner, and a late claimant would
    // otherwise decide which shell (and which default tab) the user sees.
    installSettingsPage(ctx)
    installFontBridge(ctx)
    if (skinHalf !== null && typeof skinHalf.apply === 'function') skinHalf.apply(ctx)
    // After the skin: its stylesheet must already be in the document, so the
    // fits above are appended later and win the cascade for equal selectors.
    installClientFit(ctx)
    if (bootHalf !== null && typeof bootHalf.apply === 'function') bootHalf.apply(ctx)
    installBootStateSync(ctx)
  }

  return {
    name: 'dsh-550c-fullUI',
    inject: ['theme', 'slots'],
    apply,
  }

  },
});
