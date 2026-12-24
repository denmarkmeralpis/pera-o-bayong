const key = (code: string) => `pob.hostPin.${code}`;

export function getStoredPin(code: string): string | null {
  try {
    return localStorage.getItem(key(code));
  } catch {
    return null;
  }
}

export function storePin(code: string, pin: string | null) {
  try {
    if (pin) localStorage.setItem(key(code), pin);
    else localStorage.removeItem(key(code));
  } catch {
    /* private mode */
  }
}
