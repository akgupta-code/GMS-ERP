if (!Array.prototype.toSorted) {
  Object.defineProperty(Array.prototype, "toSorted", {
    configurable: true,
    value<T>(this: T[], compare?: (a: T, b: T) => number): T[] {
      return Array.from(this).sort(compare);
    },
    writable: true,
  });
}

if (!Array.prototype.toReversed) {
  Object.defineProperty(Array.prototype, "toReversed", {
    configurable: true,
    value<T>(this: T[]): T[] {
      return Array.from(this).reverse();
    },
    writable: true,
  });
}

if (!Array.prototype.at) {
  Object.defineProperty(Array.prototype, "at", {
    configurable: true,
    value<T>(this: T[], index: number): T | undefined {
      const position = Number.isNaN(index) ? 0 : Math.trunc(index);
      return this[position < 0 ? this.length + position : position];
    },
    writable: true,
  });
}

if (!Object.hasOwn) {
  Object.defineProperty(Object, "hasOwn", {
    configurable: true,
    value: (object: object, property: PropertyKey): boolean =>
      // biome-ignore lint/suspicious/noPrototypeBuiltins: Object.hasOwn is unavailable here.
      Object.prototype.hasOwnProperty.call(object, property),
    writable: true,
  });
}
