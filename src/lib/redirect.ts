const ORIGIN = "https://novara.invalid";

/** Keep post-auth redirects on this site; absolute or protocol-relative targets fall back. */
export function safeNext(value: string | null | undefined) {
  if (!value) return "/dashboard";
  try {
    const target = new URL(value, ORIGIN);
    if (target.origin !== ORIGIN) return "/dashboard";
    return target.pathname + target.search + target.hash;
  } catch {
    return "/dashboard";
  }
}
