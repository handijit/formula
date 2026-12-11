// "Did you mean": the closest known name to a mistyped one, by edit distance between folded
// names, so that "tutr" finds "tutar" and "GUNEKLE" was never a mistake to begin with.

type Candidate = { readonly key: string; readonly name: string };

/**
 * The Levenshtein distance of two texts when it is at most `limit`, otherwise `limit + 1`. Only
 * the cells at most `limit` off the diagonal are computed (any other is over the limit), and the
 * search stops at a row with none within it, so that a formula full of long unknown names
 * against a host with many variables stays cheap.
 */
const boundedDistance = (
  left: string,
  right: string,
  limit: number
): number => {
  const over = limit + 1;
  if (Math.abs(left.length - right.length) > limit) return over;
  // Two rows of the table; a cell outside the band is missing and reads as `over`. The cell up
  // and to the left is always inside the band of the row above.
  let previous: number[] = [];
  for (let j = 0; j <= Math.min(right.length, limit); j += 1) previous[j] = j;
  for (let i = 1; i <= left.length; i += 1) {
    const current: number[] = [];
    let rowMinimum = over;
    const last = Math.min(right.length, i + limit);
    for (let j = Math.max(0, i - limit); j <= last; j += 1) {
      const value =
        j === 0
          ? i
          : Math.min(
              (previous[j] ?? over) + 1,
              (current[j - 1] ?? over) + 1,
              (previous[j - 1] as number) +
                (left[i - 1] === right[j - 1] ? 0 : 1)
            );
      current[j] = value;
      rowMinimum = Math.min(rowMinimum, value);
    }
    if (rowMinimum > limit) return over;
    previous = current;
  }
  return Math.min(previous[right.length] as number, over);
};

/**
 * The candidate nearest to `key`: at most one edit for a short name, two for a longer one; the
 * first declared wins a tie.
 */
const suggest = (
  key: string,
  candidates: Iterable<Candidate>
): string | undefined => {
  const allowed = key.length <= 4 ? 1 : 2;
  let best: Candidate | undefined;
  let bestDistance = allowed + 1;
  for (const candidate of candidates) {
    // Only a nearer candidate matters, so the distance is computed no further than that.
    const between = boundedDistance(key, candidate.key, bestDistance - 1);
    if (between < bestDistance) {
      best = candidate;
      bestDistance = between;
    }
  }
  return best?.name;
};

export { suggest };
