interface GlyphSnapshot {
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
 * Re-applies real OpenType GPOS kerning pair offsets in responsive `em` units
 * onto SplitText-wrapped character elements via the `--kern` CSS variable.
 */
export function applySplitKerning(
  chars: Element[],
  snapshot: GlyphSnapshot | null
): void {
  if (!snapshot || chars.length !== snapshot.entries.length) return;

  const { fontSize, entries } = snapshot;
  const splitRects = chars.map((ch) =>
    (ch as HTMLElement).getBoundingClientRect()
  );

  for (let i = 1; i < chars.length; i++) {
    if (entries[i].afterSpace) continue;

    // Only kern adjacent glyphs on the same line
    if (Math.abs(entries[i].top - entries[i - 1].top) > fontSize * 0.5) {
      continue;
    }
    if (Math.abs(splitRects[i].top - splitRects[i - 1].top) > fontSize * 0.5) {
      continue;
    }

    const nativeStep = entries[i].left - entries[i - 1].left;
    const splitStep = splitRects[i].left - splitRects[i - 1].left;
    const deltaPx = nativeStep - splitStep;

    if (Math.abs(deltaPx) > 0.25 && Math.abs(deltaPx) < fontSize * 0.6) {
      const kernEm = deltaPx / fontSize;
      (chars[i] as HTMLElement).style.setProperty(
        '--kern',
        `${kernEm.toFixed(4)}em`
      );
    }
  }
}

/**
 * Aligns a shared horizontal text gradient seamlessly across SplitText-wrapped
 * character spans by computing each glyph's offset relative to the full line box.
 */
export function syncSplitGradientSlices(
  containerEl: HTMLElement,
  chars: Element[]
): void {
  if (!chars.length) return;
  const containerRect = containerEl.getBoundingClientRect();
  if (containerRect.width <= 0) return;

  const rects = chars.map((ch) => (ch as HTMLElement).getBoundingClientRect());
  let minLeft = containerRect.left;
  let maxRight = containerRect.right;
  for (const r of rects) {
    if (r.left < minLeft) minLeft = r.left;
    if (r.right > maxRight) maxRight = r.right;
  }

  const lineWidthPx = `${Math.ceil(maxRight - minLeft + 4)}px`;
  chars.forEach((ch, idx) => {
    const el = ch as HTMLElement;
    const offsetX = -(rects[idx].left - minLeft);
    el.style.setProperty('--line-w', lineWidthPx);
    el.style.setProperty('--char-x', `${offsetX.toFixed(2)}px`);
  });
}
