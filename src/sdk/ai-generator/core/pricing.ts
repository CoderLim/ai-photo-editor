import type { FieldValue } from './types';

/** Site-supplied customer tariff. Not a provider cost estimate. */
export type PricingRule =
  | { kind: 'fixed'; credits: number }
  | {
      kind: 'matrix';
      fields: readonly string[];
      rows: readonly { values: readonly FieldValue[]; credits: number }[];
    };
export function quoteCredits(
  rule: PricingRule,
  params: Readonly<Record<string, FieldValue>>,
  count = 1
): number {
  if (!Number.isSafeInteger(count) || count < 1)
    throw new Error('Invalid output count');
  let credits: number;
  if (rule.kind === 'fixed') credits = rule.credits;
  else {
    const matches = rule.rows.filter(
      (row) =>
        row.values.length === rule.fields.length &&
        rule.fields.every(
          (name, index) =>
            Object.hasOwn(params, name) && params[name] === row.values[index]
        )
    );
    if (matches.length !== 1) throw new Error('Missing or ambiguous tariff');
    credits = matches[0].credits;
  }
  const total = Math.ceil(credits * count);
  if (!Number.isFinite(credits) || credits <= 0 || !Number.isSafeInteger(total))
    throw new Error('Invalid tariff');
  return total;
}
