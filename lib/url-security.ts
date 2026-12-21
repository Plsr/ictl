import { lookup, type LookupAddress } from "node:dns";
import http from "node:http";
import https from "node:https";
import { isIP } from "node:net";
import {
  createBrotliDecompress,
  createGunzip,
  createInflate,
  createInflateRaw,
  type BrotliDecompress,
  type Gunzip,
  type Inflate,
  type InflateRaw,
} from "node:zlib";

const FETCH_TIMEOUT_MS = 10_000;
const MAX_REDIRECTS = 5;
const MAX_RESPONSE_BYTES = 5 * 1024 * 1024;
const CHARSET_SNIFF_BYTES = 4096;
const HTML_CONTENT_TYPES = new Set(["text/html", "application/xhtml+xml"]);
const REDIRECT_STATUSES = new Set([301, 302, 303, 307, 308]);
const SCHEME_WITH_AUTHORITY = /^[a-zA-Z][a-zA-Z0-9+.-]*:\/\//;
const HOST_WITH_EXPLICIT_PORT = /^[^/?#\s]+:\d+(?:[/?#]|$)/;
const BARE_SCHEME = /^[a-zA-Z][a-zA-Z0-9+.-]*:/;
const DECOMPRESS_OPTIONS = { maxOutputLength: MAX_RESPONSE_BYTES };

type DecompressStream = Gunzip | Inflate | InflateRaw | BrotliDecompress;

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

type ResolvedTarget = {
  href: string;
  url: URL;
  addresses: LookupAddress[];
};

type RawHttpResponse = {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: Buffer;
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

  const candidate = hasUrlScheme(trimmed) ? trimmed : `https://${trimmed}`;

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
  const resolved = await resolvePublicTarget(
    raw,
    Date.now() + FETCH_TIMEOUT_MS
  );
  return resolved.href;
}

export async function fetchSafeArticleHtml(
  rawUrl: unknown
): Promise<SafeArticleFetchResult> {
  const deadline = Date.now() + FETCH_TIMEOUT_MS;
  let current = await resolvePublicTarget(rawUrl, deadline);
  let redirectsFollowed = 0;

  while (true) {
    if (remainingMs(deadline) <= 0) {
      return fetchFailed(current.href, null);
    }

    let response: RawHttpResponse;
    try {
      response = await requestPinned(current, deadline);
    } catch (error) {
      if (error instanceof UrlSecurityError) {
        throw error;
      }
      return fetchFailed(current.href, null);
    }

    if (REDIRECT_STATUSES.has(response.status)) {
      if (redirectsFollowed >= MAX_REDIRECTS) {
        return fetchFailed(current.href, null);
      }

      const location = headerValue(response.headers, "location");
      if (!location) {
        return fetchFailed(current.href, null);
      }

      let nextUrl: URL;
      try {
        nextUrl = new URL(location, current.href);
      } catch {
        throw new UrlSecurityError("This URL redirected to an invalid address.");
      }

      current = await resolvePublicTarget(nextUrl.href, deadline);
      redirectsFollowed += 1;
      continue;
    }

    const contentType = headerValue(response.headers, "content-type");
    const contentEncoding = headerValue(response.headers, "content-encoding");
    const htmlResponse = isHtmlContentType(contentType);
    let html: string | null = null;
    if (htmlResponse && response.body.length > 0) {
      try {
        html = await decodeHtml(
          response.body,
          contentType,
          contentEncoding,
          deadline
        );
      } catch {
        html = null;
      }
    }

    if (response.status < 200 || response.status >= 300 || !htmlResponse || !html) {
      return fetchFailed(current.href, html);
    }

    return {
      ok: true,
      html,
      finalUrl: current.href,
      status: response.status,
    };
  }
}

async function resolvePublicTarget(
  raw: unknown,
  deadline: number
): Promise<ResolvedTarget> {
  const parsed = parseAndNormalizeHttpUrl(raw);
  const hostname = normalizeHostname(parsed.url.hostname);
  const addresses = await resolvePublicAddresses(hostname, deadline);
  return { href: parsed.href, url: parsed.url, addresses };
}

async function resolvePublicAddresses(
  hostname: string,
  deadline: number
): Promise<LookupAddress[]> {
  if (isBlockedHostname(hostname)) {
    throw new UrlSecurityError("That URL is not allowed.");
  }

  const literalFamily = isIP(hostname);
  if (literalFamily !== 0) {
    if (isBlockedIpAddress(hostname)) {
      throw new UrlSecurityError("That URL is not allowed.");
    }
    return [{ address: hostname, family: literalFamily }];
  }

  const remaining = remainingMs(deadline);
  if (remaining <= 0) {
    throw new ArticleFetchError("The request timed out.");
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const pendingLookup = dnsLookupAll(hostname);
  const timedOut = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new ArticleFetchError("The request timed out."));
    }, remaining);
  });
  pendingLookup.catch(() => undefined);
  timedOut.catch(() => undefined);

  try {
    const addresses = await Promise.race([pendingLookup, timedOut]);

    if (addresses.length === 0) {
      throw new ArticleFetchError("Could not resolve that URL.");
    }

    for (const { address } of addresses) {
      if (isBlockedIpAddress(address)) {
        throw new UrlSecurityError("That URL is not allowed.");
      }
    }

    return addresses;
  } catch (error) {
    if (error instanceof UrlSecurityError || error instanceof ArticleFetchError) {
      throw error;
    }
    throw new ArticleFetchError("Could not resolve that URL.");
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

function dnsLookupAll(hostname: string): Promise<LookupAddress[]> {
  return new Promise((resolve, reject) => {
    lookup(hostname, { all: true, verbatim: true }, (error, addresses) => {
      if (error) {
        reject(error);
        return;
      }
      resolve(addresses);
    });
  });
}

function requestPinned(
  target: ResolvedTarget,
  deadline: number
): Promise<RawHttpResponse> {
  const remaining = remainingMs(deadline);
  if (remaining <= 0) {
    return Promise.reject(new ArticleFetchError("The request timed out."));
  }

  const client = target.url.protocol === "https:" ? https : http;
  const signal = AbortSignal.timeout(remaining);
  const servername = normalizeHostname(target.url.hostname);

  return new Promise((resolve, reject) => {
    let settled = false;
    const finish = (error: Error | null, response?: RawHttpResponse) => {
      if (settled) {
        return;
      }
      settled = true;
      if (error) {
        reject(
          signal.aborted || remainingMs(deadline) <= 0
            ? new ArticleFetchError("The request timed out.")
            : error
        );
        return;
      }
      resolve(response!);
    };

    const request = client.request(
      target.url,
      {
        method: "GET",
        headers: {
          Accept: "text/html,application/xhtml+xml;q=0.9,*/*;q=0.8",
          "Accept-Encoding": "gzip, deflate, br",
          "User-Agent":
            "Mozilla/5.0 (compatible; ictl/1.0; +https://github.com/Plsr/ictl)",
          Host: target.url.host,
        },
        servername,
        lookup: pinnedLookup(target.addresses),
        signal,
      },
      (response) => {
        const status = response.statusCode ?? 0;
        const shouldReadBody =
          !REDIRECT_STATUSES.has(status) &&
          isHtmlContentType(headerValue(response.headers, "content-type"));

        if (!shouldReadBody) {
          response.destroy();
          finish(null, { status, headers: response.headers, body: Buffer.alloc(0) });
          return;
        }

        const chunks: Buffer[] = [];
        let totalBytes = 0;

        response.on("data", (chunk: Buffer | string) => {
          if (remainingMs(deadline) <= 0) {
            response.destroy();
            finish(new ArticleFetchError("The request timed out."));
            return;
          }

          const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
          totalBytes += buffer.length;
          if (totalBytes > MAX_RESPONSE_BYTES) {
            response.destroy();
            finish(new ArticleFetchError("The page is too large to save."));
            return;
          }
          chunks.push(buffer);
        });

        response.on("end", () => {
          if (remainingMs(deadline) <= 0) {
            finish(new ArticleFetchError("The request timed out."));
            return;
          }
          finish(null, {
            status,
            headers: response.headers,
            body: Buffer.concat(chunks, totalBytes),
          });
        });

        response.on("error", (error) => finish(error));
      }
    );

    request.on("error", (error) => finish(error));
    request.end();
  });
}

function pinnedLookup(
  addresses: LookupAddress[]
): NonNullable<http.RequestOptions["lookup"]> {
  return (_hostname, options, callback) => {
    if (addresses.length === 0) {
      callback(Object.assign(new Error("No verified address"), { code: "ENOTFOUND" }), "");
      return;
    }

    if (typeof options === "object" && options.all) {
      callback(null, addresses);
      return;
    }

    const first = addresses[0];
    callback(null, first?.address ?? "", first?.family ?? 4);
  };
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

function hasUrlScheme(value: string): boolean {
  if (SCHEME_WITH_AUTHORITY.test(value)) {
    return true;
  }

  if (HOST_WITH_EXPLICIT_PORT.test(value)) {
    return false;
  }

  return BARE_SCHEME.test(value);
}

function remainingMs(deadline: number): number {
  return deadline - Date.now();
}

function fetchFailed(
  finalUrl: string,
  html: string | null
): SafeArticleFetchResult {
  return { ok: false, reason: "fetch_failed", finalUrl, html };
}

function headerValue(
  headers: http.IncomingHttpHeaders,
  name: string
): string | null {
  const value = headers[name];
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }
  return value ?? null;
}

function isHtmlContentType(contentType: string | null): boolean {
  if (!contentType) {
    return false;
  }

  const mediaType = contentType.split(";")[0]?.trim().toLowerCase();
  return mediaType !== undefined && HTML_CONTENT_TYPES.has(mediaType);
}

async function decodeHtml(
  body: Buffer,
  contentType: string | null,
  contentEncoding: string | null,
  deadline: number
): Promise<string> {
  const bytes = await decompressBody(body, contentEncoding, deadline);
  const charset =
    charsetFromContentType(contentType) ?? sniffHtmlCharset(bytes) ?? "utf-8";
  return decodeWithCharset(bytes, charset);
}

function charsetFromContentType(contentType: string | null): string | null {
  if (!contentType) {
    return null;
  }

  const match = contentType.match(/charset\s*=\s*["']?\s*([A-Za-z0-9._:-]+)/i);
  return match?.[1] ?? null;
}

function sniffHtmlCharset(bytes: Buffer): string | null {
  const head = bytes.subarray(0, CHARSET_SNIFF_BYTES).toString("latin1");
  const tags = head.match(/<meta\b[^>]*>/gi) ?? [];

  for (const tag of tags) {
    if (/http-equiv/i.test(tag)) {
      continue;
    }
    const charset = tag.match(/\bcharset\s*=\s*["']?\s*([A-Za-z0-9._:-]+)/i);
    if (charset?.[1]) {
      return charset[1];
    }
  }

  for (const tag of tags) {
    if (!/http-equiv\s*=\s*["']?\s*content-type\b/i.test(tag)) {
      continue;
    }
    const charset = tag.match(/charset\s*=\s*["']?\s*([A-Za-z0-9._:-]+)/i);
    if (charset?.[1]) {
      return charset[1];
    }
  }

  return null;
}

function decodeWithCharset(bytes: Buffer, charset: string): string {
  try {
    return new TextDecoder(charset, { fatal: false }).decode(bytes);
  } catch {
    return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
  }
}

async function decompressBody(
  body: Buffer,
  contentEncoding: string | null,
  deadline: number
): Promise<Buffer> {
  assertDecompressBudget(body.length, deadline);

  const encodings = (contentEncoding ?? "")
    .split(",")
    .map((value) => value.trim().toLowerCase())
    .filter((value) => value.length > 0 && value !== "identity");

  let current = body;
  for (const encoding of encodings.reverse()) {
    current = await decompressOne(current, encoding, deadline);
    assertDecompressBudget(current.length, deadline);
  }

  return current;
}

async function decompressOne(
  body: Buffer,
  encoding: string,
  deadline: number
): Promise<Buffer> {
  if (encoding === "gzip" || encoding === "x-gzip") {
    return decompressLimited(body, () => createGunzip(DECOMPRESS_OPTIONS), deadline);
  }

  if (encoding === "br") {
    return decompressLimited(
      body,
      () => createBrotliDecompress(DECOMPRESS_OPTIONS),
      deadline
    );
  }

  if (encoding === "deflate") {
    try {
      return await decompressLimited(
        body,
        () => createInflate(DECOMPRESS_OPTIONS),
        deadline
      );
    } catch (error) {
      if (error instanceof ArticleFetchError || !isDeflateFormatError(error)) {
        throw error;
      }
      return decompressLimited(
        body,
        () => createInflateRaw(DECOMPRESS_OPTIONS),
        deadline
      );
    }
  }

  throw new ArticleFetchError("Could not read that page.");
}

function decompressLimited(
  body: Buffer,
  createStream: () => DecompressStream,
  deadline: number
): Promise<Buffer> {
  const remaining = remainingMs(deadline);
  if (remaining <= 0) {
    return Promise.reject(new ArticleFetchError("The request timed out."));
  }

  return new Promise((resolve, reject) => {
    const stream = createStream();
    const chunks: Buffer[] = [];
    let totalBytes = 0;
    let settled = false;

    const finish = (error: Error | null, value?: Buffer) => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      if (error) {
        stream.destroy();
        reject(toDecompressError(error));
        return;
      }
      resolve(value ?? Buffer.alloc(0));
    };

    const timer = setTimeout(() => {
      finish(new ArticleFetchError("The request timed out."));
    }, remaining);

    stream.on("data", (chunk: Buffer | string) => {
      if (remainingMs(deadline) <= 0) {
        finish(new ArticleFetchError("The request timed out."));
        return;
      }

      const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      totalBytes += buffer.length;
      if (totalBytes > MAX_RESPONSE_BYTES) {
        finish(new ArticleFetchError("The page is too large to save."));
        return;
      }
      chunks.push(buffer);
    });

    stream.on("error", (error: Error) => finish(error));
    stream.on("end", () => {
      if (totalBytes > MAX_RESPONSE_BYTES) {
        finish(new ArticleFetchError("The page is too large to save."));
        return;
      }
      finish(null, Buffer.concat(chunks, totalBytes));
    });

    stream.end(body);
  });
}

function assertDecompressBudget(byteLength: number, deadline: number): void {
  if (remainingMs(deadline) <= 0) {
    throw new ArticleFetchError("The request timed out.");
  }
  if (byteLength > MAX_RESPONSE_BYTES) {
    throw new ArticleFetchError("The page is too large to save.");
  }
}

function toDecompressError(error: Error): Error {
  if (error instanceof ArticleFetchError) {
    return error;
  }

  const code = "code" in error ? String(error.code) : "";
  if (code === "ERR_BUFFER_TOO_LARGE") {
    return new ArticleFetchError("The page is too large to save.");
  }

  return error;
}

function isDeflateFormatError(error: unknown): boolean {
  return (
    error instanceof Error &&
    "code" in error &&
    (error.code === "Z_DATA_ERROR" || error.code === "ERR_INVALID_ARG_TYPE")
  );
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
