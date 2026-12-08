// Math.min(...values) passes every value as an argument, which overflows the stack on the
// hundreds of thousands of points a big drawing holds; a fold has no such limit.

/**
 * The smallest of the values.
 * @param values - Any number of numbers.
 * @returns The minimum, or Infinity when there are none.
 */
export const minOf = (values: readonly number[]): number =>
  values.reduce((smallest, value) => (value < smallest ? value : smallest), Infinity)

/**
 * The largest of the values.
 * @param values - Any number of numbers.
 * @returns The maximum, or -Infinity when there are none.
 */
export const maxOf = (values: readonly number[]): number =>
  values.reduce((largest, value) => (value > largest ? value : largest), -Infinity)
