// Type guards for values of unknown shape (stored JSON, imported files).

/** True for any non-null object, whose properties can then be read as unknown values. */
export const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** True for a value that is not undefined; as a filter it drops missing entries. */
export const isDefined = <T>(value: T | undefined): value is T => value !== undefined;

export const isString = (value: unknown): value is string => typeof value === 'string';
