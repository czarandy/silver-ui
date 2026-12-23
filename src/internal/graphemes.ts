const GRAPHEME_SEGMENTER =
  typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(undefined, {granularity: 'grapheme'})
    : undefined;

export function* getGraphemes(value: string): Iterable<string> {
  if (GRAPHEME_SEGMENTER == null) {
    yield* value;
    return;
  }

  for (const {segment} of GRAPHEME_SEGMENTER.segment(value)) {
    yield segment;
  }
}

export function countGraphemes(value: string): number {
  let count = 0;
  for (const _ of getGraphemes(value)) {
    count++;
  }
  return count;
}

export function exceedsGraphemes(value: string, maxLength: number): boolean {
  if (value.length <= maxLength) {
    return false;
  }
  let count = 0;
  for (const _ of getGraphemes(value)) {
    if (++count > maxLength) {
      return true;
    }
  }
  return false;
}

export function truncateGraphemes(value: string, maxLength: number): string {
  if (value.length <= maxLength) {
    return value;
  }
  let count = 0;
  // Keep at most maxLength - 1 graphemes before the three dots.
  let end = 0;
  for (const grapheme of getGraphemes(value)) {
    count++;
    if (count > maxLength) {
      return value.slice(0, end) + '...';
    }
    if (count < maxLength) {
      end += grapheme.length;
    }
  }
  return value;
}
