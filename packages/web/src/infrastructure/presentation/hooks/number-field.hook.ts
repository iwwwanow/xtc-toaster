// A typed number field: the toast takes only a valid value, else the field shows the old one back — set by hand,
// a value that did not change the data would not reach the input by itself.

export const numberField =
  (
    current: () => number,
    parse: (value: number) => number | null,
    apply: (value: number) => void,
  ) =>
  ({ currentTarget }: Event & { currentTarget: HTMLInputElement }) => {
    const value = currentTarget.valueAsNumber;
    const parsed = Number.isFinite(value) ? parse(value) : null;
    currentTarget.value = String(parsed ?? current());
    if (parsed !== null) apply(parsed);
  };

// a whole number from `min` to `max`, both ends included
export const wholeFrom =
  (min: number, max = Infinity) =>
  (value: number) =>
    Number.isInteger(value) && value >= min && value <= max ? value : null;
