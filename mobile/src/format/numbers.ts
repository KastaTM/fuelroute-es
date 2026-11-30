// Display formatting for numbers shown to the user (es-ES decimal comma).
// Rounding is done on the decimal text, half away from zero, so values such
// as "1.005" round as a person would expect and never through binary floats.

export const PRICE_DECIMALS = 3;
export const MONEY_DECIMALS = 2;
export const QUANTITY_MAX_DECIMALS = 2;

const DECIMAL_TEXT = /^(-?)(\d+)(?:\.(\d+))?$/;

function toDecimalText(value: number | string): string | null {
  if (typeof value === 'string') {
    return DECIMAL_TEXT.test(value) ? value : null;
  }
  if (!Number.isFinite(value)) {
    return null;
  }
  const text = String(value);
  if (DECIMAL_TEXT.test(text)) {
    return text;
  }
  // Exponent notation (very small or very large numbers).
  const fixed = value.toFixed(20);
  return DECIMAL_TEXT.test(fixed) ? fixed : null;
}

function incrementDigits(digits: string): string {
  const chars = digits.split('');
  let index = chars.length - 1;
  while (index >= 0) {
    if (chars[index] === '9') {
      chars[index] = '0';
      index -= 1;
    } else {
      chars[index] = String(Number(chars[index]) + 1);
      return chars.join('');
    }
  }
  return '1' + chars.join('');
}

function formatDecimal(
  value: number | string,
  decimals: number,
  keepTrailingZeros: boolean,
): string {
  const text = toDecimalText(value);
  const match = text === null ? null : DECIMAL_TEXT.exec(text);
  if (match === null) {
    return String(value);
  }
  const [, sign, integerPart, fractionPart = ''] = match;
  let digits =
    integerPart + fractionPart.slice(0, decimals).padEnd(decimals, '0');
  if ((fractionPart[decimals] ?? '0') >= '5') {
    digits = incrementDigits(digits);
  }
  const integerDigits = digits
    .slice(0, digits.length - decimals)
    .replace(/^0+(?=\d)/, '');
  let fraction = digits.slice(digits.length - decimals);
  if (!keepTrailingZeros) {
    fraction = fraction.replace(/0+$/, '');
  }
  const isZero = /^0*$/.test(integerDigits + fraction);
  const prefix = sign === '-' && !isZero ? '-' : '';
  const body = fraction ? `${integerDigits},${fraction}` : integerDigits;
  return prefix + body;
}

/** Fuel price per litre, always with 3 decimals: "1,459". */
export function formatPricePerLiter(value: number | string): string {
  return formatDecimal(value, PRICE_DECIMALS, true);
}

/** Money amounts in euros, always with 2 decimals: "12,50". */
export function formatEuros(value: number | string): string {
  return formatDecimal(value, MONEY_DECIMALS, true);
}

/** Distances, litres and consumption, with at most 2 decimals: "3,5". */
export function formatQuantity(value: number | string): string {
  return formatDecimal(value, QUANTITY_MAX_DECIMALS, false);
}
