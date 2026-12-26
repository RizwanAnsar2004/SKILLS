import { ApiException } from "../middlewares/api-exception";

export type Parser<T> = (value: unknown, path: string) => T;
export type Infer<P> = P extends Parser<infer T> ? T : never;

const fail = (path: string, message: string): never => {
  throw ApiException.create(400, `${path} ${message}`);
};

const isBlank = (value: unknown) => value === undefined || value === null || (typeof value === "string" && value.trim() === "");

interface StringRules {
  min?: number;
  max?: number;
  email?: boolean;
  pattern?: RegExp;
  patternMessage?: string;
  oneOf?: readonly string[];
}

function string(rules: StringRules = {}): Parser<string> {
  return (value, path) => {
    if (isBlank(value)) return fail(path, "is required.");
    if (typeof value !== "string" && typeof value !== "number") return fail(path, "must be text.");
    const text = String(value).trim();
    if (rules.min !== undefined && text.length < rules.min) fail(path, `must be at least ${rules.min} characters.`);
    if (rules.max !== undefined && text.length > rules.max) fail(path, `must be at most ${rules.max} characters.`);
    if (rules.email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(text)) fail(path, "must be a valid email.");
    if (rules.pattern && !rules.pattern.test(text)) fail(path, rules.patternMessage ?? "has an invalid format.");
    if (rules.oneOf && !rules.oneOf.includes(text)) fail(path, `must be one of: ${rules.oneOf.join(", ")}.`);
    return text;
  };
}

interface NumberRules {
  min?: number;
  max?: number;
  int?: boolean;
}

function number(rules: NumberRules = {}): Parser<number> {
  return (value, path) => {
    if (isBlank(value)) return fail(path, "is required.");
    const num = typeof value === "number" ? value : Number(value);
    if (!Number.isFinite(num)) return fail(path, "must be a number.");
    if (rules.int && !Number.isInteger(num)) fail(path, "must be a whole number.");
    if (rules.min !== undefined && num < rules.min) fail(path, `must be at least ${rules.min}.`);
    if (rules.max !== undefined && num > rules.max) fail(path, `must be at most ${rules.max}.`);
    return num;
  };
}

function boolean(): Parser<boolean> {
  return (value, path) => {
    if (typeof value === "boolean") return value;
    if (value === "true" || value === 1 || value === "1") return true;
    if (value === "false" || value === 0 || value === "0") return false;
    return fail(path, "must be true or false.");
  };
}

function enumInt<E extends Record<string, string | number>>(enumObject: E): Parser<E[keyof E]> {
  const values = Object.values(enumObject).filter((v): v is number => typeof v === "number");
  return (value, path) => {
    const num = Number(value);
    if (isBlank(value) || !values.includes(num)) return fail(path, `must be one of: ${values.join(", ")}.`);
    return num as E[keyof E];
  };
}

function optional<T>(parser: Parser<T>): Parser<T | null> {
  return (value, path) => (isBlank(value) ? null : parser(value, path));
}

function withDefault<T>(parser: Parser<T>, fallback: T): Parser<T> {
  return (value, path) => (isBlank(value) ? fallback : parser(value, path));
}

function array<T>(item: Parser<T>, rules: { min?: number; max?: number } = {}): Parser<T[]> {
  return (value, path) => {
    if (!Array.isArray(value)) return fail(path, "must be a list.");
    if (rules.min !== undefined && value.length < rules.min) fail(path, `must have at least ${rules.min} item(s).`);
    if (rules.max !== undefined && value.length > rules.max) fail(path, `must have at most ${rules.max} item(s).`);
    return value.map((v, i) => item(v, `${path}[${i}]`));
  };
}

function object<S extends Record<string, Parser<unknown>>>(shape: S): Parser<{ [K in keyof S]: Infer<S[K]> }> {
  return (value, path) => {
    if (typeof value !== "object" || value === null || Array.isArray(value)) return fail(path, "must be an object.");
    const source = value as Record<string, unknown>;
    const out = {} as { [K in keyof S]: Infer<S[K]> };
    for (const key of Object.keys(shape) as (keyof S)[]) {
      out[key] = shape[key](source[key as string], path ? `${path}.${String(key)}` : String(key)) as Infer<S[typeof key]>;
    }
    return out;
  };
}

function json(): Parser<unknown> {
  return (value, path) => {
    if (typeof value !== "string") return value;
    try {
      return JSON.parse(value);
    } catch {
      return fail(path, "must be valid JSON.");
    }
  };
}

export const v = { string, number, boolean, enumInt, optional, withDefault, array, object, json };

export function parseWith<T>(parser: Parser<T>, input: unknown): T {
  return parser(input, "");
}

