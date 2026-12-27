export interface GlyphSnapshot {
  fontSize: number;
  entries: Array<{
    left: number;
    top: number;
    afterSpace: boolean;
  }>;
}

/**
 * Captures browser-shaped glyph positions (including OpenType GPOS kerning pairs)
 * from an unsplit text element BEFORE SplitText wraps each letter in its own element.
 */
export function measureUnsplitGlyphPositions(
  el: HTMLElement
): GlyphSnapshot | null {
  const textNode = el.firstChild;
  if (!textNode || textNode.nodeType !== Node.TEXT_NODE) return null;

  const text = textNode.textContent ?? '';
  if (!text) return null;

  const fontSize = parseFloat(window.getComputedStyle(el).fontSize);
  if (!Number.isFinite(fontSize) || fontSize <= 0) return null;

  const range = document.createRange();
  const entries: GlyphSnapshot['entries'] = [];

  for (let i = 0; i < text.length; i++) {
    if (/\s/.test(text[i])) continue;
    range.setStart(textNode, i);
    range.setEnd(textNode, i + 1);
    const rect = range.getBoundingClientRect();
    entries.push({
      left: rect.left,
      top: rect.top,
      afterSpace: i > 0 && /\s/.test(text[i - 1]),
    });
  }

  return { fontSize, entries };
}

/**
 * Re-applies OpenType GPOS kerning offsets (`--kern`) AND aligns shared horizontal
 * text gradients (`--line-w`, `--char-x`) across multiple SplitText-wrapped elements
 * using ONE batched layout read followed by ONE batched style write (zero interleaved reflows).
 */
export function applyBatchedSplitKerningAndGradient(
  items: Array<{
    container: HTMLElement;
    chars: Element[];
    snapshot: GlyphSnapshot | null;
  }>
): void {
  // Phase 1: Single batched layout read across all containers and characters
  const measured = items.map(({ container, chars, snapshot }) => ({
    containerRect: container.getBoundingClientRect(),
    charRects: chars.map((ch) => (ch as HTMLElement).getBoundingClientRect()),
    chars,
    snapshot,
  }));

  // Phase 2: Pure math + batched CSS custom property writes (zero layout reads)
  for (const { containerRect, charRects, chars, snapshot } of measured) {
    if (!chars.length || containerRect.width <= 0) continue;

    const kernPx = new Float64Array(chars.length);
    const kernEm = new Float64Array(chars.length);

    if (snapshot && chars.length === snapshot.entries.length) {
      const { fontSize, entries } = snapshot;
      for (let i = 1; i < chars.length; i++) {
        if (entries[i].afterSpace) continue;
        if (Math.abs(entries[i].top - entries[i - 1].top) > fontSize * 0.5) {
          continue;
        }
        if (
          Math.abs(charRects[i].top - charRects[i - 1].top) >
          fontSize * 0.5
        ) {
          continue;
        }
        const nativeStep = entries[i].left - entries[i - 1].left;
        const splitStep = charRects[i].left - charRects[i - 1].left;
        const deltaPx = nativeStep - splitStep;
        if (Math.abs(deltaPx) > 0.25 && Math.abs(deltaPx) < fontSize * 0.6) {
          kernPx[i] = deltaPx;
          kernEm[i] = deltaPx / fontSize;
        }
      }
    }

    // Compute final glyph left/right after cumulative kerning on each line (no 2nd reflow!)
    const finalLeft = new Float64Array(chars.length);
    let cumulativeShift = 0;
    let minLeft = containerRect.left;
    let maxRight = containerRect.right;

    for (let i = 0; i < chars.length; i++) {
      if (i > 0 && Math.abs(charRects[i].top - charRects[i - 1].top) > 10) {
        cumulativeShift = 0;
      }
      cumulativeShift += kernPx[i];
      const l = charRects[i].left + cumulativeShift;
      const r = charRects[i].right + cumulativeShift;
      finalLeft[i] = l;
      if (l < minLeft) minLeft = l;
      if (r > maxRight) maxRight = r;
    }

    const lineWidthPx = `${Math.ceil(maxRight - minLeft + 4)}px`;

    for (let i = 0; i < chars.length; i++) {
      const el = chars[i] as HTMLElement;
      if (kernEm[i] !== 0) {
        el.style.setProperty('--kern', `${kernEm[i].toFixed(4)}em`);
      }
      el.style.setProperty('--line-w', lineWidthPx);
      el.style.setProperty('--char-x', `${(-(finalLeft[i] - minLeft)).toFixed(2)}px`);
    }
  }
}

/**
 * Re-aligns shared horizontal text gradients after viewport resize in one batched pass.
 */
export function syncBatchedSplitGradients(
  items: Array<{ container: HTMLElement; chars: Element[] }>
): void {
  const measured = items.map(({ container, chars }) => ({
    containerRect: container.getBoundingClientRect(),
    charRects: chars.map((ch) => (ch as HTMLElement).getBoundingClientRect()),
    chars,
  }));

  for (const { containerRect, charRects, chars } of measured) {
    if (!chars.length || containerRect.width <= 0) continue;

    let minLeft = containerRect.left;
    let maxRight = containerRect.right;
    for (const r of charRects) {
      if (r.left < minLeft) minLeft = r.left;
      if (r.right > maxRight) maxRight = r.right;
    }

    const lineWidthPx = `${Math.ceil(maxRight - minLeft + 4)}px`;
    for (let i = 0; i < chars.length; i++) {
      const el = chars[i] as HTMLElement;
      el.style.setProperty('--line-w', lineWidthPx);
      el.style.setProperty(
        '--char-x',
        `${(-(charRects[i].left - minLeft)).toFixed(2)}px`
      );
    }
  }
}
