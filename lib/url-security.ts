import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const FETCH_TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 5;
const MAX_RESPONSE_BYTES = 5 * 1024 * 1024;
const HTML_CONTENT_TYPES = new Set(["text/html", "application/xhtml+xml"]);
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);

export class UrlSecurityError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UrlSecurityError";
  }
}

export class ArticleFetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ArticleFetchError";
  }
}

export type SafeArticleFetchResult =
  | {
      ok: true;
      html: string;
      finalUrl: string;
      status: number;
    }
  | {
      ok: false;
      reason: "fetch_failed";
      finalUrl: string;
      html: string | null;
    };

type ParsedHttpUrl = {
  href: string;
  url: URL;
};

const IPV4_BLOCKED_CIDRS: Array<[string, number]> = [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
];

export function parseAndNormalizeHttpUrl(raw: unknown): ParsedHttpUrl {
  if (typeof raw !== "string") {
    throw new UrlSecurityError("Enter a valid http or https URL.");
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    throw new UrlSecurityError("Enter a valid http or https URL.");
  }

  const candidate = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)
    ? trimmed
    : `https://${trimmed}`;

  let url: URL;
  try {
    url = new URL(candidate);
  } catch {
    throw new UrlSecurityError("Enter a valid http or https URL.");
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new UrlSecurityError("Only http and https URLs can be saved.");
  }

  if (url.username || url.password) {
    throw new UrlSecurityError("URLs with embedded credentials are not allowed.");
  }

  const hostname = normalizeHostname(url.hostname);
  if (!hostname) {
    throw new UrlSecurityError("Enter a valid http or https URL.");
  }

  url.hash = "";
  url.hostname = hostname;

  return { href: url.href, url };
}

export async function assertPublicHttpUrl(raw: unknown): Promise<string> {
  const { href, url } = parseAndNormalizeHttpUrl(raw);
  await assertHostnameResolvesPublicly(normalizeHostname(url.hostname));
  return href;
}

export async function fetchSafeArticleHtml(
  rawUrl: unknown
): Promise<SafeArticleFetchResult> {
  const startHref = await assertPublicHttpUrl(rawUrl);
  const timeout = AbortSignal.timeout(FETCH_TIMEOUT_MS);

  let currentHref = startHref;
  let redirectsFollowed = 0;

  while (true) {
    let response: Response;
    try {
      response = await fetch(currentHref, {
        method: "GET",
        redirect: "manual",
        signal: timeout,
        headers: {
          Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
          "User-Agent":
            "Mozilla/5.0 (compatible; ictl/1.0; +https://github.com/Plsr/ictl)",
        },
      });
    } catch {
      return {
        ok: false,
        reason: "fetch_failed",
        finalUrl: currentHref,
        html: null,
      };
    }

    if (REDIRECT_STATUSES.has(response.status)) {
      await discardResponseBody(response);

      if (redirectsFollowed >= MAX_REDIRECTS) {
        return {
          ok: false,
          reason: "fetch_failed",
          finalUrl: currentHref,
          html: null,
        };
      }

      const location = response.headers.get("location");
      if (!location) {
        return {
          ok: false,
          reason: "fetch_failed",
          finalUrl: currentHref,
          html: null,
        };
      }

      let nextUrl: URL;
      try {
        nextUrl = new URL(location, currentHref);
      } catch {
        throw new UrlSecurityError("This URL redirected to an invalid address.");
      }

      currentHref = await assertPublicHttpUrl(nextUrl.href);
      redirectsFollowed += 1;
      continue;
    }

    const contentType = response.headers.get("content-type");
    const htmlResponse = isHtmlContentType(contentType);

    if (!response.ok || !htmlResponse) {
      const html =
        htmlResponse && response.body
          ? await readHtmlBody(response, timeout).catch(() => null)
          : null;
      if (!htmlResponse) {
        await discardResponseBody(response);
      }
      return {
        ok: false,
        reason: "fetch_failed",
        finalUrl: currentHref,
        html,
      };
    }

    try {
      const html = await readHtmlBody(response, timeout);
      return {
        ok: true,
        html,
        finalUrl: currentHref,
        status: response.status,
      };
    } catch {
      return {
        ok: false,
        reason: "fetch_failed",
        finalUrl: currentHref,
        html: null,
      };
    }
  }
}

async function assertHostnameResolvesPublicly(hostname: string): Promise<void> {
  if (isBlockedHostname(hostname)) {
    throw new UrlSecurityError("That URL is not allowed.");
  }

  if (isIP(hostname) !== 0) {
    if (isBlockedIpAddress(hostname)) {
      throw new UrlSecurityError("That URL is not allowed.");
    }
    return;
  }

  let addresses: Array<{ address: string; family: number }>;
  try {
    addresses = await lookup(hostname, { all: true, verbatim: true });
  } catch {
    throw new ArticleFetchError("Could not resolve that URL.");
  }

  if (addresses.length === 0) {
    throw new ArticleFetchError("Could not resolve that URL.");
  }

  for (const { address } of addresses) {
    if (isBlockedIpAddress(address)) {
      throw new UrlSecurityError("That URL is not allowed.");
    }
  }
}

function normalizeHostname(hostname: string): string {
  const unbracketed =
    hostname.startsWith("[") && hostname.endsWith("]")
      ? hostname.slice(1, -1)
      : hostname;

  return unbracketed.replace(/\.+$/, "").toLowerCase();
}

function isBlockedHostname(hostname: string): boolean {
  return hostname === "localhost" || hostname.endsWith(".localhost");
}

function isHtmlContentType(contentType: string | null): boolean {
  if (!contentType) {
    return false;
  }

  const mediaType = contentType.split(";")[0]?.trim().toLowerCase();
  return mediaType !== undefined && HTML_CONTENT_TYPES.has(mediaType);
}

async function readHtmlBody(
  response: Response,
  timeout: AbortSignal
): Promise<string> {
  if (!response.body) {
    throw new ArticleFetchError("The page returned an empty response.");
  }

  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      if (timeout.aborted) {
        throw new ArticleFetchError("The request timed out.");
      }

      const { done, value } = await reader.read();
      if (done) {
        break;
      }

      totalBytes += value.byteLength;
      if (totalBytes > MAX_RESPONSE_BYTES) {
        await reader.cancel();
        throw new ArticleFetchError("The page is too large to save.");
      }

      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
}

async function discardResponseBody(response: Response): Promise<void> {
  if (!response.body) {
    return;
  }

  try {
    await response.body.cancel();
  } catch {
    // Ignore cancellation errors from already-closed bodies.
  }
}

export function isBlockedIpAddress(address: string): boolean {
  const normalized = address.trim().toLowerCase();
  const version = isIP(normalized);

  if (version === 4) {
    return isBlockedIpv4(normalized);
  }

  if (version === 6) {
    return isBlockedIpv6(normalized);
  }

  return true;
}

function isBlockedIpv4(address: string): boolean {
  const octets = parseIpv4(address);
  if (!octets) {
    return true;
  }

  const value = ipv4ToInt(octets);
  return IPV4_BLOCKED_CIDRS.some(([base, prefix]) =>
    ipv4InCidr(value, base, prefix)
  );
}

function isBlockedIpv6(address: string): boolean {
  const parts = expandIpv6(address);
  if (!parts) {
    return true;
  }

  if (parts.every((part) => part === 0)) {
    return true;
  }

  if (
    parts[0] === 0 &&
    parts[1] === 0 &&
    parts[2] === 0 &&
    parts[3] === 0 &&
    parts[4] === 0 &&
    parts[5] === 0 &&
    parts[6] === 0 &&
    parts[7] === 1
  ) {
    return true;
  }

  const first = parts[0] ?? 0;

  // Unique local fc00::/7
  if ((first & 0xfe00) === 0xfc00) {
    return true;
  }

  // Link-local fe80::/10
  if ((first & 0xffc0) === 0xfe80) {
    return true;
  }

  // Multicast ff00::/8
  if ((first & 0xff00) === 0xff00) {
    return true;
  }

  // Documentation 2001:db8::/32
  if (parts[0] === 0x2001 && parts[1] === 0x0db8) {
    return true;
  }

  // Discard-only 100::/64
  if (
    parts[0] === 0x0100 &&
    parts[1] === 0 &&
    parts[2] === 0 &&
    parts[3] === 0
  ) {
    return true;
  }

  const mappedIpv4 = extractEmbeddedIpv4(parts);
  if (mappedIpv4) {
    return isBlockedIpv4(mappedIpv4);
  }

  return false;
}

function extractEmbeddedIpv4(parts: number[]): string | null {
  const isIpv4Mapped =
    parts[0] === 0 &&
    parts[1] === 0 &&
    parts[2] === 0 &&
    parts[3] === 0 &&
    parts[4] === 0 &&
    parts[5] === 0xffff;

  const isIpv4Compatible =
    parts[0] === 0 &&
    parts[1] === 0 &&
    parts[2] === 0 &&
    parts[3] === 0 &&
    parts[4] === 0 &&
    parts[5] === 0 &&
    !((parts[6] ?? 0) === 0 && ((parts[7] ?? 0) === 0 || (parts[7] ?? 0) === 1));

  const isNat64 =
    parts[0] === 0x0064 &&
    parts[1] === 0xff9b &&
    parts[2] === 0 &&
    parts[3] === 0 &&
    parts[4] === 0 &&
    parts[5] === 0;

  if (isIpv4Mapped || isIpv4Compatible || isNat64) {
    return hextetsToIpv4(parts[6] ?? 0, parts[7] ?? 0);
  }

  // 6to4 2002::/16 embeds IPv4 in the next 32 bits.
  if (parts[0] === 0x2002) {
    return hextetsToIpv4(parts[1] ?? 0, parts[2] ?? 0);
  }

  return null;
}

function hextetsToIpv4(high: number, low: number): string {
  return [
    (high >> 8) & 0xff,
    high & 0xff,
    (low >> 8) & 0xff,
    low & 0xff,
  ].join(".");
}

function parseIpv4(address: string): number[] | null {
  const parts = address.split(".");
  if (parts.length !== 4) {
    return null;
  }

  const octets = parts.map((part) => {
    if (!/^\d{1,3}$/.test(part)) {
      return Number.NaN;
    }
    return Number(part);
  });

  if (octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)) {
    return null;
  }

  return octets;
}

function ipv4ToInt(octets: number[]): number {
  return (
    (((octets[0] ?? 0) << 24) >>> 0) +
    ((octets[1] ?? 0) << 16) +
    ((octets[2] ?? 0) << 8) +
    (octets[3] ?? 0)
  );
}

function ipv4InCidr(value: number, base: string, prefix: number): boolean {
  const baseOctets = parseIpv4(base);
  if (!baseOctets) {
    return false;
  }

  const mask = prefix === 0 ? 0 : (~0 << (32 - prefix)) >>> 0;
  return (value & mask) === (ipv4ToInt(baseOctets) & mask);
}

function expandIpv6(address: string): number[] | null {
  let value = address;
  const zoneIndex = value.indexOf("%");
  if (zoneIndex !== -1) {
    value = value.slice(0, zoneIndex);
  }

  if (value.includes(".")) {
    const lastColon = value.lastIndexOf(":");
    if (lastColon === -1) {
      return null;
    }

    const ipv4 = parseIpv4(value.slice(lastColon + 1));
    if (!ipv4) {
      return null;
    }

    const high = (((ipv4[0] ?? 0) << 8) | (ipv4[1] ?? 0)).toString(16);
    const low = (((ipv4[2] ?? 0) << 8) | (ipv4[3] ?? 0)).toString(16);
    value = `${value.slice(0, lastColon)}:${high}:${low}`;
  }

  const halves = value.split("::");
  if (halves.length > 2) {
    return null;
  }

  const head = halves[0] ? halves[0].split(":") : [];
  const tail = halves.length === 2 && halves[1] ? halves[1].split(":") : [];

  if (halves.length === 1 && head.length !== 8) {
    return null;
  }

  const missing = 8 - head.length - tail.length;
  if (missing < 0 || (halves.length === 1 && missing !== 0)) {
    return null;
  }

  const parts = [
    ...head,
    ...Array(halves.length === 2 ? missing : 0).fill("0"),
    ...tail,
  ];

  if (parts.length !== 8) {
    return null;
  }

  const hextets = parts.map((part) => {
    if (!/^[0-9a-f]{1,4}$/i.test(part)) {
      return Number.NaN;
    }
    return Number.parseInt(part, 16);
  });

  if (hextets.some((part) => !Number.isInteger(part) || part < 0 || part > 0xffff)) {
    return null;
  }

  return hextets;
}
