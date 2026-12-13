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
