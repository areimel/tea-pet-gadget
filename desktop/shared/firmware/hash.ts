// WebCrypto exists in both Node and the page.

export async function sha256Hex(data: Uint8Array): Promise<string> {
  // The copy gives digest() a plain ArrayBuffer-backed view.
  const digest = await crypto.subtle.digest("SHA-256", new Uint8Array(data));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** True when the bytes are the part that was described: same length and sha256. */
export async function matchesPart(part: { size: number; sha256: string }, data: Uint8Array): Promise<boolean> {
  return data.length === part.size && (await sha256Hex(data)) === part.sha256;
}
