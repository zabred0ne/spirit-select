// High-performance alpha WebP binary pack loader with off-main-thread createImageBitmap decoding,
// coarse-to-fine prefetching, and bounded LRU GPU-memory management.

export type FrameDrawable = ImageBitmap | HTMLImageElement;

export interface PackClipSpec {
  name: string;
  count: number; // deduplicated frame count inside this pack
}

const PACK_MAGIC = 0x314b5053; // "SPK1" in little-endian
const CACHE_VERSION = 'v4';

const SUPPORTS_IMAGE_BITMAP =
  typeof window !== 'undefined' && typeof window.createImageBitmap === 'function';

function isDrawableBitmap(d: FrameDrawable): d is ImageBitmap {
  return typeof ImageBitmap !== 'undefined' && d instanceof ImageBitmap;
}

function closeDrawable(d: FrameDrawable) {
  if (isDrawableBitmap(d)) {
    try {
      d.close();
    } catch {
      // Ignore already-closed bitmap
    }
  }
}

async function decodeBlob(blob: Blob): Promise<FrameDrawable> {
  if (SUPPORTS_IMAGE_BITMAP) {
    return createImageBitmap(blob);
  }
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

function parseSpk1Pack(buffer: ArrayBuffer): Blob[] {
  const view = new DataView(buffer);
  if (buffer.byteLength < 8 || view.getUint32(0, true) !== PACK_MAGIC) {
    throw new Error('Invalid SPK1 frame pack header');
  }
  const count = view.getUint32(4, true);
  const bytes = new Uint8Array(buffer);
  const blobs: Blob[] = new Array(count);

  for (let i = 0; i < count; i++) {
    const offset = view.getUint32(8 + i * 8, true);
    const length = view.getUint32(12 + i * 8, true);
    blobs[i] = new Blob([bytes.subarray(offset, offset + length)], {
      type: 'image/webp',
    });
  }
  return blobs;
}

export interface FramePackStoreOptions {
  baseUrl: string;
  tier: 'desktop' | 'mobile';
  clips: PackClipSpec[];
  keyframeIndices: number[];
  maxBitmaps: number;
  decodeConcurrency: number;
  onFrameReady: (frameIdx: number) => void;
}

export class FramePackStore {
  readonly totalFrames: number;
  readonly tier: 'desktop' | 'mobile';

  private readonly baseUrl: string;
  private readonly clips: PackClipSpec[];
  private readonly keyframeIndices: number[];
  private readonly keyframeSet: Set<number>;
  private readonly maxBitmaps: number;
  private readonly decodeConcurrency: number;
  private readonly onFrameReady: (frameIdx: number) => void;

  private readonly blobs: (Blob | null)[];
  private readonly pinnedKeys = new Map<number, FrameDrawable>();
  private readonly lruCache = new Map<number, FrameDrawable>();
  private readonly inFlight = new Set<number>();
  private readonly pendingQueue: number[] = [];
  private readonly abortController = new AbortController();

  private activeDecodes = 0;
  private targetFrame = 0;
  private packsStarted = false;
  private disposed = false;

  constructor(options: FramePackStoreOptions) {
    this.baseUrl = options.baseUrl;
    this.tier = options.tier;
    this.clips = options.clips;
    this.keyframeIndices = options.keyframeIndices;
    this.keyframeSet = new Set(options.keyframeIndices);
    this.maxBitmaps = options.maxBitmaps;
    this.decodeConcurrency = options.decodeConcurrency;
    this.onFrameReady = options.onFrameReady;
    this.totalFrames = options.clips.reduce((sum, c) => sum + c.count, 0);
    this.blobs = new Array(this.totalFrames).fill(null);
  }

  /** Fetch the 4 tiny stage keyframes immediately so stage 0..3 render on frame 1 */
  loadKeyframes() {
    this.keyframeIndices.forEach((frameIdx, keyPos) => {
      const url = `${this.baseUrl}frames/${this.tier}/key_${keyPos}.webp?${CACHE_VERSION}`;
      fetch(url, { signal: this.abortController.signal })
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          return res.blob();
        })
        .then((blob) => {
          if (this.disposed) return null;
          if (!this.blobs[frameIdx]) {
            this.blobs[frameIdx] = blob;
          }
          return decodeBlob(blob);
        })
        .then((drawable) => {
          if (!drawable) return;
          if (this.disposed) {
            closeDrawable(drawable);
            return;
          }
          this.pinnedKeys.set(frameIdx, drawable);
          this.onFrameReady(frameIdx);
        })
        .catch(() => {
          // Aborted or transient network error
        });
    });
  }

  /** Sequentially download the 3 binary SPK1 packs (3 HTTP requests total instead of 217) */
  startPacks() {
    if (this.packsStarted || this.disposed) return;
    this.packsStarted = true;

    void (async () => {
      let globalOffset = 0;
      for (const clip of this.clips) {
        if (this.disposed) return;
        const startIdx = globalOffset;
        globalOffset += clip.count;

        try {
          const url = `${this.baseUrl}frames/${this.tier}/${clip.name}.pack?${CACHE_VERSION}`;
          const res = await fetch(url, { signal: this.abortController.signal });
          if (!res.ok || this.disposed) continue;
          const buffer = await res.arrayBuffer();
          if (this.disposed) return;

          const clipBlobs = parseSpk1Pack(buffer);
          for (let i = 0; i < clipBlobs.length; i++) {
            const gIdx = startIdx + i;
            if (gIdx < this.totalFrames) {
              this.blobs[gIdx] = clipBlobs[i];
            }
          }

          // Coarse-to-fine warm-up: prioritize target window first, then every 4th frame of this clip
          this.enqueueAroundTarget();
          for (let i = 0; i < clipBlobs.length; i += 4) {
            this.enqueue(startIdx + i, false);
          }
          this.pumpDecodes();
        } catch {
          // Aborted on unmount or offline
        }
      }
    })();
  }

  /** Request a frame for drawing; returns exact or nearest already-decoded drawable immediately */
  requestFrame(frameIdx: number): {
    drawable: FrameDrawable | null;
    resolvedIdx: number;
    exact: boolean;
  } {
    const clamped = Math.max(0, Math.min(this.totalFrames - 1, frameIdx));
    this.targetFrame = clamped;

    const exact = this.touch(clamped);
    this.enqueueAroundTarget();
    this.pumpDecodes();

    if (exact) {
      return { drawable: exact, resolvedIdx: clamped, exact: true };
    }

    // Fallback to nearest decoded frame within ±24 frames so fast scrubbing never stalls
    for (let offset = 1; offset <= 24; offset++) {
      const before = clamped - offset;
      if (before >= 0) {
        const d = this.peek(before);
        if (d) return { drawable: d, resolvedIdx: before, exact: false };
      }
      const after = clamped + offset;
      if (after < this.totalFrames) {
        const d = this.peek(after);
        if (d) return { drawable: d, resolvedIdx: after, exact: false };
      }
    }

    // Final fallback: nearest pinned stage keyframe
    let bestKeyIdx = -1;
    let bestDist = Infinity;
    for (const [kIdx] of this.pinnedKeys) {
      const dist = Math.abs(kIdx - clamped);
      if (dist < bestDist) {
        bestDist = dist;
        bestKeyIdx = kIdx;
      }
    }
    if (bestKeyIdx !== -1) {
      return {
        drawable: this.pinnedKeys.get(bestKeyIdx) ?? null,
        resolvedIdx: bestKeyIdx,
        exact: false,
      };
    }

    return { drawable: null, resolvedIdx: -1, exact: false };
  }

  dispose() {
    this.disposed = true;
    this.abortController.abort();
    this.pendingQueue.length = 0;
    this.inFlight.clear();
    this.pinnedKeys.forEach((d) => closeDrawable(d));
    this.pinnedKeys.clear();
    this.lruCache.forEach((d) => closeDrawable(d));
    this.lruCache.clear();
    this.blobs.fill(null);
  }

  private peek(idx: number): FrameDrawable | null {
    return this.pinnedKeys.get(idx) ?? this.lruCache.get(idx) ?? null;
  }

  private touch(idx: number): FrameDrawable | null {
    const pinned = this.pinnedKeys.get(idx);
    if (pinned) return pinned;
    const cached = this.lruCache.get(idx);
    if (!cached) return null;
    // Refresh recency in Map insertion order
    this.lruCache.delete(idx);
    this.lruCache.set(idx, cached);
    return cached;
  }

  private enqueueAroundTarget() {
    const center = this.targetFrame;
    this.enqueue(center, true);
    // Keep a tight prefetch window expanding outward from current playhead
    const radius = this.tier === 'mobile' ? 10 : 16;
    for (let d = 1; d <= radius; d++) {
      if (center + d < this.totalFrames) this.enqueue(center + d, true);
      if (center - d >= 0) this.enqueue(center - d, true);
    }
  }

  private enqueue(idx: number, highPriority: boolean) {
    if (
      this.disposed ||
      idx < 0 ||
      idx >= this.totalFrames ||
      !this.blobs[idx] ||
      this.pinnedKeys.has(idx) ||
      this.lruCache.has(idx) ||
      this.inFlight.has(idx)
    ) {
      return;
    }

    const existingPos = this.pendingQueue.indexOf(idx);
    if (existingPos !== -1) {
      if (highPriority && existingPos > 0) {
        this.pendingQueue.splice(existingPos, 1);
        this.pendingQueue.unshift(idx);
      }
      return;
    }

    if (highPriority) {
      this.pendingQueue.unshift(idx);
    } else {
      this.pendingQueue.push(idx);
    }

    // Cap backlog so rapid scrubbing always decodes frames near the current playhead first
    const maxQueue = this.maxBitmaps;
    if (this.pendingQueue.length > maxQueue) {
      this.pendingQueue.length = maxQueue;
    }
  }

  private pumpDecodes() {
    while (
      !this.disposed &&
      this.activeDecodes < this.decodeConcurrency &&
      this.pendingQueue.length > 0
    ) {
      // Always pick the queued frame closest to current targetFrame
      let bestPos = 0;
      let bestDist = Math.abs(this.pendingQueue[0] - this.targetFrame);
      for (let i = 1; i < this.pendingQueue.length; i++) {
        const dist = Math.abs(this.pendingQueue[i] - this.targetFrame);
        if (dist < bestDist) {
          bestDist = dist;
          bestPos = i;
          if (dist === 0) break;
        }
      }

      const nextIdx = this.pendingQueue.splice(bestPos, 1)[0];
      const blob = this.blobs[nextIdx];
      if (!blob || this.lruCache.has(nextIdx) || this.inFlight.has(nextIdx)) {
        continue;
      }

      this.inFlight.add(nextIdx);
      this.activeDecodes++;

      decodeBlob(blob)
        .then((drawable) => {
          this.inFlight.delete(nextIdx);
          this.activeDecodes--;

          if (this.disposed) {
            closeDrawable(drawable);
            return;
          }

          if (this.keyframeSet.has(nextIdx)) {
            const prev = this.pinnedKeys.get(nextIdx);
            if (prev) closeDrawable(prev);
            this.pinnedKeys.set(nextIdx, drawable);
          } else {
            this.lruCache.set(nextIdx, drawable);
            this.evictIfNeeded();
          }

          if (
            nextIdx === this.targetFrame ||
            Math.abs(nextIdx - this.targetFrame) <= 2
          ) {
            this.onFrameReady(nextIdx);
          }

          this.pumpDecodes();
        })
        .catch(() => {
          this.inFlight.delete(nextIdx);
          this.activeDecodes--;
          this.pumpDecodes();
        });
    }
  }

  private evictIfNeeded() {
    while (this.lruCache.size > this.maxBitmaps) {
      // Evict the oldest cached frame that is furthest from the current playhead
      let victimKey: number | null = null;
      let maxDist = -1;
      let checked = 0;

      for (const key of this.lruCache.keys()) {
        const dist = Math.abs(key - this.targetFrame);
        if (dist > maxDist) {
          maxDist = dist;
          victimKey = key;
        }
        if (++checked >= 12) break;
      }

      if (victimKey === null) break;
      const victim = this.lruCache.get(victimKey);
      this.lruCache.delete(victimKey);
      if (victim) closeDrawable(victim);
    }
  }
}
