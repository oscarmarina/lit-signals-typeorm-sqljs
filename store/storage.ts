export function getItem(key: string, options?: {parse?: boolean; defaultValue?: any}) {
  const value = globalThis.localStorage.getItem(key);
  if (value === null) return options?.defaultValue ?? null;
  return options?.parse ? JSON.parse(value) : value;
}

export function setItem(key: string, value: any, options?: {stringify?: boolean}) {
  if (value === null || value === undefined) {
    globalThis.localStorage.removeItem(key);
    return;
  }

  globalThis.localStorage.setItem(key, options?.stringify ? JSON.stringify(value) : String(value));
}
