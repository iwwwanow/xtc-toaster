import { describe, expect, test } from "bun:test";
import { numberField, wholeFrom } from "./number-field.hook";

describe("a typed number field", () => {
  const input = (value: string) =>
    ({
      value,
      // an empty number input reads as NaN, not 0
      valueAsNumber: value === "" ? Number.NaN : Number(value),
    }) as HTMLInputElement;
  const changed = (field: HTMLInputElement) =>
    ({ currentTarget: field }) as Event & { currentTarget: HTMLInputElement };

  test("a valid value is applied and shown as taken", () => {
    const applied: number[] = [];
    const field = input("12");
    numberField(
      () => 10,
      wholeFrom(0, 20),
      (value) => applied.push(value),
    )(changed(field));
    expect(applied).toEqual([12]);
    expect(field.value).toBe("12");
  });

  test("a refused value puts the old one back and is not applied", () => {
    const applied: number[] = [];
    const field = input("21");
    numberField(
      () => 10,
      wholeFrom(0, 20),
      (value) => applied.push(value),
    )(changed(field));
    expect(applied).toEqual([]);
    expect(field.value).toBe("10");
  });

  test("an empty field is no number — the old one comes back", () => {
    const field = input("");
    numberField(
      () => 7,
      wholeFrom(0),
      () => {
        throw new Error("applied");
      },
    )(changed(field));
    expect(field.value).toBe("7");
  });

  test("wholeFrom: both ends included, no fractions, no infinity", () => {
    expect(wholeFrom(0, 24)(0)).toBe(0);
    expect(wholeFrom(0, 24)(24)).toBe(24);
    expect(wholeFrom(0, 24)(25)).toBeNull();
    expect(wholeFrom(0, 24)(1.5)).toBeNull();
    expect(wholeFrom(3)(3)).toBe(3);
    expect(wholeFrom(3)(2)).toBeNull();
  });
});
