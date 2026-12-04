import { findScannableStyle, isRobust } from '../core/autofix';
import { paletteById, PALETTES } from '../core/palettes';
import { QrCapacityError } from '../core/qr';
import { DEFAULT_STYLE, makeCode, type Built, type ColorMode, type Shape, type Style } from '../core/scene';
import { SPRITES, spriteById, spritePixels } from '../core/sprites';
import { normalizeUrl, type UrlWarning } from '../core/url';
import { verifyScene, type Verification } from '../core/verify';
import { drawScene, totalModules, type Ctx2D } from '../render/canvas';
import { REPO_URL } from '../config';
import { drawShapeGlyph, drawSpriteThumb, heap, radioGroup } from './controls';
import { h, replace, setText } from './dom';
import { download, EXPORT_SIZES, exportDimensions, fileStem, makePng, makeSvg } from './export';
import { readPicture, type Picture } from './picture';
import { browserPlatform } from './platform';

const SAMPLE_URL = 'https://example.com/';
const VERIFY_DELAY_MS = 180;

interface Model {
  input: string;
  style: Style;
  exportTarget: number;
  picture: Picture | null;
}

interface Current {
  url: string;
  host: string;
  built: Built;
  warnings: UrlWarning[];
}

type Status =
  | { kind: 'sample' }
  | { kind: 'invalid'; message: string }
  | { kind: 'too-long'; message: string }
  | { kind: 'checking' }
  | { kind: 'fixing' }
  | { kind: 'verified'; v: Verification }
  | { kind: 'failed'; v: Verification }
  | { kind: 'unavailable'; message: string };

interface Notice {
  tone: 'info' | 'error';
  text: string;
}

type BoardView = 'live' | 'stale' | 'sample';

const formatNumber = (n: number) => n.toLocaleString('en-US');

export function mountApp(root: HTMLElement): void {
  const model: Model = { input: '', style: { ...DEFAULT_STYLE }, exportTarget: 1024, picture: null };
  let status: Status = { kind: 'sample' };
  let current: Current | null = null;
  let lastGood: Current | null = null;
  let shown: Built = makeCode(SAMPLE_URL, model.style);
  let view: BoardView = 'sample';
  let notice: Notice | null = null;
  let saving = false;
  let abort: AbortController | null = null;
  let timer: number | undefined;

  /* ---------- link strip ---------- */

  const linkInput = h('input', {
    id: 'link',
    class: 'link-input',
    type: 'text',
    inputmode: 'url',
    enterkeyhint: 'done',
    autocapitalize: 'off',
    autocomplete: 'off',
    spellcheck: 'false',
    placeholder: 'https://your-site.com',
    'aria-describedby': 'link-help',
    on: {
      input: () => {
        model.input = linkInput.value;
        notice = null;
        refresh();
      },
      keydown: (event) => {
        if (event.key === 'Enter') linkInput.blur();
      },
    },
  });
  const linkHelp = h('div', { id: 'link-help', class: 'link-help', 'aria-live': 'polite' });

  /* ---------- board ---------- */

  const canvas = h('canvas', { class: 'board-canvas', role: 'img' });
  const badge = h('span', { class: 'board-badge' });
  const board = h('div', { class: 'board', 'data-view': 'sample' }, canvas, badge);

  /* ---------- scan check plate ---------- */

  const headline = h('p', { class: 'plate-headline' });
  const detail = h('p', { class: 'plate-detail' });
  const mark = h('span', { class: 'plate-mark', 'aria-hidden': 'true' });
  const statusBox = h('div', { class: 'plate-status', role: 'status', 'data-tone': 'idle' }, mark, h('div', {}, headline, detail));
  const decodedCode = h('code', { class: 'decoded-url' });
  const decodedLine = h('p', { class: 'decoded', hidden: true }, h('span', {}, 'Decoded: '), decodedCode);

  const chipDefs = [
    { key: 'crisp', label: 'Clean' },
    { key: 'small', label: 'Small print' },
    { key: 'blurred', label: 'Soft focus' },
    { key: 'compressed', label: 'Compressed photo' },
  ] as const;
  const chipEls = new Map<string, { li: HTMLLIElement; mark: HTMLElement; sr: HTMLElement }>();
  const chipList = h(
    'ul',
    { class: 'chips', 'aria-label': 'Stress tests', hidden: true },
    ...chipDefs.map(({ key, label }) => {
      const chipMark = h('span', { class: 'chip-mark', 'aria-hidden': 'true' });
      const sr = h('span', { class: 'sr' });
      const li = h('li', { class: 'chip', 'data-state': 'wait' }, chipMark, h('span', {}, label), sr);
      chipEls.set(key, { li, mark: chipMark, sr });
      return li;
    }),
  );

  const advice = h('p', { class: 'advice', hidden: true });
  const fixButton = h('button', { class: 'btn btn-quiet', type: 'button', hidden: true, on: { click: () => void makeItScan() } });
  const pngButton = h('button', { class: 'btn btn-primary', type: 'button', disabled: true, on: { click: () => void save('png') } }, 'Save PNG');
  const svgButton = h('button', { class: 'btn btn-primary', type: 'button', disabled: true, on: { click: () => void save('svg') } }, 'Save SVG');
  const noticeLine = h('p', { class: 'notice', role: 'status', hidden: true });
  const plate = h(
    'section',
    { class: 'plate', 'aria-labelledby': 'plate-title' },
    h('h2', { id: 'plate-title', class: 'plate-title' }, 'Scan check'),
    statusBox,
    h('div', { class: 'actions' }, pngButton, svgButton, fixButton),
    noticeLine,
    chipList,
    decodedLine,
    advice,
    h('p', { class: 'fineprint' }, 'Checked in your browser with a software decoder, not a phone. Test a print before a big run.'),
  );

  /* ---------- tray ---------- */

  const shapeCanvases = new Map<Shape, HTMLCanvasElement>();
  const spriteCanvases = new Map<string, HTMLCanvasElement>();

  const paletteGroup = radioGroup(
    'palette',
    'Palette',
    PALETTES.map((p) => ({ value: p.id, label: p.name, face: heap(p) })),
    (value) => {
      model.style = { ...model.style, paletteId: value };
      notice = null;
      refresh();
    },
    'compartment-wide',
  );

  const shapeGroup = radioGroup<Shape>(
    'shape',
    'Shape',
    (['pixel', 'tile', 'bead'] as const).map((shape) => {
      const glyph = h('canvas', { class: 'glyph', width: 40, height: 40, 'aria-hidden': 'true' });
      shapeCanvases.set(shape, glyph);
      return { value: shape, label: shape === 'pixel' ? 'Pixel' : shape === 'tile' ? 'Tile' : 'Bead', face: glyph };
    }),
    (value) => {
      model.style = { ...model.style, shape: value };
      notice = null;
      refresh();
    },
  );

  const modeGroup = radioGroup<ColorMode>(
    'mode',
    'Pattern',
    [
      { value: 'solid', label: 'One color' },
      { value: 'speckle', label: 'Speckled' },
      { value: 'bands', label: 'Banded' },
      { value: 'image', label: 'Your picture', disabled: true },
    ],
    (value) => {
      model.style = { ...model.style, mode: value };
      notice = null;
      refresh();
    },
  );

  const spriteOptions = [
    { value: 'none', label: 'None', face: null as HTMLElement | null },
    ...SPRITES.map((sprite) => ({ value: sprite.id, label: sprite.name, face: thumb(sprite.id) })),
    { value: 'custom', label: 'Yours', face: thumb('custom') },
  ];
  function thumb(id: string): HTMLCanvasElement {
    const el = h('canvas', { class: 'thumb', width: 9, height: 9, 'aria-hidden': 'true' });
    spriteCanvases.set(id, el);
    return el;
  }
  const spriteGroup = radioGroup(
    'sprite',
    'Center',
    spriteOptions.map((o) => ({ ...o, face: o.face ?? undefined, disabled: o.value === 'custom' })),
    (value) => {
      model.style = { ...model.style, sprite: value };
      notice = null;
      refresh();
    },
    'compartment-wide',
  );

  const fileInput = h('input', {
    class: 'sr',
    type: 'file',
    accept: 'image/png,image/jpeg,image/webp,image/gif',
    on: {
      change: () => {
        const file = fileInput.files?.[0];
        fileInput.value = '';
        if (file) void addPicture(file);
      },
    },
  });
  const pictureName = h('span', { class: 'picture-name' });
  const removeButton = h('button', { class: 'btn btn-small', type: 'button', hidden: true, on: { click: () => removePicture() } }, 'Remove');
  const pictureRow = h(
    'div',
    { class: 'picture-row' },
    h('label', { class: 'btn btn-small btn-file' }, 'Upload a picture', fileInput),
    pictureName,
    removeButton,
  );
  const pictureHelp = h('p', { class: 'help' }, 'Used for the center and the colors. It stays on this device. PNG, JPEG, WebP or GIF, up to 5 MB.');
  spriteGroup.root.append(pictureRow, pictureHelp);

  const sizeGroup = radioGroup(
    'size',
    'Save size',
    EXPORT_SIZES.map((s) => ({ value: String(s.id), label: s.label, note: s.note })),
    (value) => {
      model.exportTarget = Number(value);
      renderPlate();
    },
    'compartment-wide',
  );
  const sizeLine = h('p', { class: 'help size-line' });
  sizeGroup.root.append(sizeLine);

  const tray = h(
    'div',
    { class: 'tray' },
    h('div', { class: 'tray-grid' }, paletteGroup.root, shapeGroup.root, modeGroup.root, spriteGroup.root, sizeGroup.root),
  );

  /* ---------- page ---------- */

  const app = h(
    'div',
    { class: 'app' },
    h(
      'header',
      { class: 'topbar' },
      h('h1', { class: 'wordmark' }, 'Pixelcode'),
      h('p', { class: 'tagline' }, 'Pixel-art codes any phone camera can scan.'),
    ),
    h(
      'main',
      { class: 'bench' },
      h('div', { class: 'linkbar' }, h('label', { class: 'link-label', for: 'link' }, 'Your link'), linkInput, linkHelp),
      h('div', { class: 'stage' }, board, plate),
      tray,
    ),
    h(
      'footer',
      { class: 'footer' },
      h('p', {}, 'Free and open source (MIT). Your link and pictures never leave this device.'),
      h(
        'p',
        {},
        h('a', { href: REPO_URL, rel: 'noopener noreferrer' }, 'Source code'),
        h('span', { 'aria-hidden': 'true' }, ' · '),
        h('a', { href: './THIRD-PARTY-NOTICES.txt' }, 'Licenses'),
      ),
      h('p', {}, 'QR Code is a registered trademark of DENSO WAVE INCORPORATED.'),
    ),
  );
  root.replaceChildren(app);

  /* ---------- rendering ---------- */

  function buildFallback(): Built {
    for (const url of [lastGood?.url, SAMPLE_URL]) {
      if (!url) continue;
      try {
        return makeCode(url, model.style);
      } catch (error) {
        if (!(error instanceof QrCapacityError)) throw error;
      }
    }
    return shown;
  }

  function drawBoard(): void {
    const scene = shown.scene;
    const total = totalModules(scene);
    const cssWidth = canvas.clientWidth || 480;
    const dpr = window.devicePixelRatio || 1;
    const ppm = Math.min(24, Math.max(4, Math.round((cssWidth * dpr) / total)));
    const side = ppm * total;
    canvas.width = side;
    canvas.height = side;
    const ctx = canvas.getContext('2d');
    if (ctx) drawScene(ctx as unknown as Ctx2D, scene, ppm);
  }

  function playSettle(): void {
    canvas.classList.remove('settle');
    void canvas.offsetWidth;
    canvas.classList.add('settle');
  }

  function renderBoard(previous: BoardView): void {
    drawBoard();
    board.dataset['view'] = view;
    setText(badge, view === 'sample' ? 'Example' : view === 'stale' ? 'Last valid link' : '');
    badge.hidden = view === 'live';
    canvas.setAttribute(
      'aria-label',
      view === 'live' && current ? `Pixel code. Scanning it opens ${current.url}` : 'Example pixel code. Paste your link above to make yours.',
    );
    if (view === 'live' && previous !== 'live') playSettle();
  }

  function renderLinkHelp(): void {
    const items: Array<HTMLElement> = [];
    const raw = model.input.trim();
    const invalid = status.kind === 'invalid' || status.kind === 'too-long';
    linkInput.setAttribute('aria-invalid', invalid ? 'true' : 'false');
    if (status.kind === 'sample') {
      items.push(h('p', {}, 'Paste or type the page address. Codes are made on your device.'));
    } else if (status.kind === 'invalid' || status.kind === 'too-long') {
      items.push(h('p', { class: 'problem' }, status.message));
    } else if (current) {
      if (current.url !== raw) items.push(h('p', {}, 'Encoding ', h('code', {}, current.url)));
      for (const warning of current.warnings) items.push(h('p', { class: 'caution' }, warning.message));
    }
    replace(linkHelp, items);
  }

  const markFor = (state: 'pass' | 'warn' | 'wait') => (state === 'pass' ? '✓' : state === 'warn' ? '!' : '…');

  function renderPlate(): void {
    let tone: 'idle' | 'wait' | 'good' | 'warn' | 'bad' = 'idle';
    let title = '';
    let body = '';
    let v: Verification | null = null;

    switch (status.kind) {
      case 'sample':
        title = 'Paste a link to begin';
        body = 'The code on the board is only an example.';
        break;
      case 'invalid':
        tone = 'bad';
        title = 'Fix the link to continue';
        body = 'Nothing can be saved until the link is valid.';
        break;
      case 'too-long':
        tone = 'bad';
        title = "This link doesn't fit";
        body = 'Use a shorter link, or turn off the center picture.';
        break;
      case 'checking':
        tone = 'wait';
        title = 'Checking that it scans…';
        body = 'Reading the code back with a decoder.';
        break;
      case 'fixing':
        tone = 'wait';
        title = 'Looking for a look that scans…';
        body = 'Trying simpler designs one at a time.';
        break;
      case 'verified':
        v = status.v;
        tone = isRobust(v) ? 'good' : 'warn';
        title = isRobust(v) ? 'Scan verified' : 'Scans, with limits';
        body = isRobust(v) ? 'Read back as your exact link, even small, blurred and compressed.' : 'Reads cleanly, but struggles in the cases marked below.';
        break;
      case 'failed':
        v = status.v;
        tone = 'bad';
        title = "This look won't scan";
        body = 'A decoder could not read it, so saving is turned off.';
        break;
      case 'unavailable':
        tone = 'bad';
        title = 'Could not check this code';
        body = status.message;
        break;
    }

    statusBox.dataset['tone'] = tone;
    setText(mark, tone === 'good' ? '✓' : tone === 'bad' ? '!' : tone === 'warn' ? '!' : tone === 'wait' ? '…' : '·');
    setText(headline, title);
    setText(detail, body);

    const decoded = v?.crisp.decoded ?? null;
    decodedLine.hidden = decoded === null;
    if (decoded !== null) setText(decodedCode, decoded);

    chipList.hidden = !(v || status.kind === 'checking' || status.kind === 'fixing');
    for (const { key } of chipDefs) {
      const entry = chipEls.get(key);
      if (!entry) continue;
      const check = v ? v[key] : undefined;
      if (v && check === null) {
        entry.li.hidden = true;
        continue;
      }
      entry.li.hidden = false;
      const state = v && check ? (check.ok ? 'pass' : 'warn') : 'wait';
      entry.li.dataset['state'] = state;
      setText(entry.mark, markFor(state));
      setText(entry.sr, state === 'pass' ? 'passed' : state === 'warn' ? 'failed' : 'checking');
    }

    const tips: string[] = [];
    if (v && v.crisp.ok) {
      if (!v.small.ok) tips.push('Show or print it bigger.');
      if (!v.blurred.ok) tips.push('Soft focus loses it. Try Tile or Pixel, or a shorter link.');
      if (v.compressed && !v.compressed.ok) tips.push('Video and chat compression can break it. Try Pixel or one color.');
    }
    if (current?.warnings.some((w) => w.kind === 'long') && v && !isRobust(v)) tips.push('A shorter link makes a simpler code.');
    advice.hidden = tips.length === 0;
    setText(advice, tips.join(' '));

    const fixable = (status.kind === 'verified' && !isRobust(status.v)) || status.kind === 'failed';
    fixButton.hidden = !fixable;
    setText(fixButton, status.kind === 'failed' ? 'Make it scan' : 'Make it sturdier');
    fixButton.disabled = saving;

    const canSave = status.kind === 'verified' && !saving;
    pngButton.disabled = !canSave;
    svgButton.disabled = !canSave;

    if (current) {
      const { side } = exportDimensions(current.built.scene, model.exportTarget);
      setText(sizeLine, `PNG saves at ${formatNumber(side)} × ${formatNumber(side)} px. SVG scales to any size.`);
    } else {
      setText(sizeLine, 'SVG scales to any size.');
    }

    noticeLine.hidden = notice === null;
    noticeLine.dataset['tone'] = notice?.tone ?? 'info';
    setText(noticeLine, notice?.text ?? '');
  }

  function renderControls(): void {
    const style = model.style;
    const palette = paletteById(style.paletteId);
    paletteGroup.set(style.paletteId);
    shapeGroup.set(style.shape);
    modeGroup.set(style.mode);
    spriteGroup.set(style.sprite);
    sizeGroup.set(String(model.exportTarget));
    modeGroup.setDisabled('image', model.picture === null);
    spriteGroup.setDisabled('custom', model.picture === null);

    for (const [shape, glyph] of shapeCanvases) drawShapeGlyph(glyph, shape, palette);
    for (const [id, el] of spriteCanvases) {
      if (id === 'custom') drawSpriteThumb(el, model.picture?.sprite ?? null, palette.light);
      else drawSpriteThumb(el, spritePixels(spriteById(id), palette), palette.light);
    }

    setText(pictureName, model.picture ? model.picture.name : '');
    removeButton.hidden = model.picture === null;
  }

  /* ---------- behavior ---------- */

  function refresh(): void {
    abort?.abort();
    abort = null;
    window.clearTimeout(timer);
    const previous = view;
    const raw = model.input.trim();
    const parsed = raw === '' ? null : normalizeUrl(raw);

    current = null;
    if (parsed?.ok) {
      try {
        const built = makeCode(parsed.url, model.style);
        current = { url: parsed.url, host: parsed.host, built, warnings: parsed.warnings };
        lastGood = current;
        shown = built;
        view = 'live';
        status = { kind: 'checking' };
        scheduleVerify(current);
      } catch (error) {
        if (!(error instanceof QrCapacityError)) throw error;
        status = { kind: 'too-long', message: error.message };
      }
    } else {
      status = parsed ? { kind: 'invalid', message: parsed.error } : { kind: 'sample' };
    }

    if (!current) {
      shown = buildFallback();
      view = lastGood && raw !== '' ? 'stale' : 'sample';
      if (raw === '') lastGood = null;
    }

    renderControls();
    renderLinkHelp();
    renderBoard(previous);
    renderPlate();
  }

  function scheduleVerify(target: Current): void {
    const controller = new AbortController();
    abort = controller;
    timer = window.setTimeout(() => {
      void (async () => {
        try {
          const v = await verifyScene(target.built.scene, target.url, browserPlatform, controller.signal);
          if (controller.signal.aborted) return;
          status = v.crisp.ok ? { kind: 'verified', v } : { kind: 'failed', v };
        } catch (error) {
          if (controller.signal.aborted) return;
          status = { kind: 'unavailable', message: error instanceof Error ? error.message : 'Unexpected error.' };
        }
        renderPlate();
      })();
    }, VERIFY_DELAY_MS);
  }

  async function makeItScan(): Promise<void> {
    if (!current || (status.kind !== 'failed' && status.kind !== 'verified')) return;
    const { url } = current;
    const prior = status.v;
    abort?.abort();
    const controller = new AbortController();
    abort = controller;
    status = { kind: 'fixing' };
    notice = null;
    renderPlate();
    try {
      const fix = await findScannableStyle(url, model.style, (s) => makeCode(url, s).scene, browserPlatform, controller.signal, prior);
      if (controller.signal.aborted) return;
      if (fix) {
        model.style = fix.style;
        notice = { tone: 'info', text: `Switched to ${fix.changes.join(', then ')}.` };
      } else {
        notice = { tone: 'error', text: 'No simpler look scanned better. A shorter link usually helps.' };
      }
    } catch (error) {
      if (controller.signal.aborted) return;
      notice = { tone: 'error', text: error instanceof Error ? error.message : 'Could not check the alternatives.' };
    }
    refresh();
  }

  async function save(kind: 'png' | 'svg'): Promise<void> {
    if (!current || status.kind !== 'verified' || saving) return;
    const { url, host, built } = current;
    saving = true;
    notice = null;
    renderPlate();
    try {
      const name = `${fileStem(host)}.${kind}`;
      const blob = kind === 'png' ? await makePng(built.scene, url, model.exportTarget) : makeSvg(built.scene, url, model.exportTarget);
      download(blob, name);
      notice = { tone: 'info', text: `Saved ${name}.` };
    } catch (error) {
      notice = { tone: 'error', text: error instanceof Error ? error.message : 'Could not save the file.' };
    } finally {
      saving = false;
      renderPlate();
    }
  }

  async function addPicture(file: File): Promise<void> {
    const result = await readPicture(file);
    if (!result.ok) {
      notice = { tone: 'error', text: result.error };
      renderPlate();
      return;
    }
    model.picture = result.picture;
    model.style = { ...model.style, image: result.picture.source, customSprite: result.picture.sprite, sprite: 'custom', mode: 'image' };
    notice = { tone: 'info', text: 'Picture added. It is used for the center and the colors.' };
    refresh();
  }

  function removePicture(): void {
    model.picture = null;
    model.style = {
      ...model.style,
      image: null,
      customSprite: null,
      sprite: model.style.sprite === 'custom' ? DEFAULT_STYLE.sprite : model.style.sprite,
      mode: model.style.mode === 'image' ? DEFAULT_STYLE.mode : model.style.mode,
    };
    notice = null;
    refresh();
  }

  let frame = 0;
  new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(drawBoard);
  }).observe(canvas);

  refresh();
  playSettle();
}
