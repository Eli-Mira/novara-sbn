const localHosts = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

/** Parses the URL instead of substring-matching, so a remote host cannot pass by name. */
export function isLocalDatabaseUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return localHosts.has(url.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export function assertLocalDatabaseUrl(raw: string, purpose: string): void {
  if (!isLocalDatabaseUrl(raw)) throw new Error(purpose + " is restricted to a local database URL.");
}
