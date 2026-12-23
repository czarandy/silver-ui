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
