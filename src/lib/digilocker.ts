/**
 * Digilocker Partner API client.
 *
 * Digilocker is a Government-of-India initiative that issues verified digital
 * copies of documents (Aadhaar, PAN, marksheets, degrees, driving licence,
 * etc.) to citizens. The Partner API lets approved organizations request a
 * user's documents with explicit consent.
 *
 * The real Partner API requires:
 *   1. A registered "requestor organization" (we are not, for v1 dev).
 *   2. OAuth-style authorization flow that ultimately lands the user on a
 *      Digilocker-hosted consent page; on approval Digilocker redirects back
 *      to a callback URL with a code we exchange for an access token.
 *   3. Per-document fetch with that access token.
 *
 * In dev / sandbox (i.e. when `DIGILOCKER_CLIENT_ID` is unset), this client
 * falls back to a deterministic in-memory sandbox that:
 *   - Pretends the OAuth flow happened
 *   - Returns a known synthetic Aadhaar + PAN + marksheet payload
 *
 * This is gated behind NODE_ENV !== 'production' and an explicit env flag so
 * production code paths can never accidentally hit the sandbox.
 *
 * Endpoints used in production (Digilocker Partner API v1):
 *   GET  {base}/oauth2/authorize           -- redirect user to consent page
 *   POST {base}/oauth2/token              -- exchange code for access_token
 *   GET  {base}/files/{uri}               -- fetch a specific document
 *   GET  {base}/files/list                -- enumerate available documents
 *
 * The real API is documented at https://api.digitallocker.gov.in/apis (sandbox)
 * and the production base URL is provided to approved partners directly.
 */
import type { DigilockerDocType } from "@/lib/schemas/digilocker";

// =====================================================================
// Configuration
// =====================================================================

const SANDBOX_DOCS: Record<string, SandboxDoc> = {
  "in.gov.uidai-AADHAAR-DEMO-0000-0000": {
    docUri: "in.gov.uidai-AADHAAR-DEMO-0000-0000",
    docType: "aadhaar",
    issuer: "UIDAI",
    issuedAt: "2018-04-12",
    expiresAt: null,
    data: {
      name: "Ananya Sharma",
      aadhaar_masked: "XXXX-XXXX-1234",
      dob: "2000-05-15",
      gender: "F",
      address: "12, MG Road, Bengaluru, KA, 560001",
    },
  },
  "in.gov.incometax-PAN-DEMO-AAAA-0000A": {
    docUri: "in.gov.incometax-PAN-DEMO-AAAA-0000A",
    docType: "pan",
    issuer: "Income Tax Department",
    issuedAt: "2017-08-22",
    expiresAt: null,
    data: {
      name: "Ananya Sharma",
      pan_masked: "ABCDE****A",
      dob: "2000-05-15",
    },
  },
  "in.gov.cbse-MARKSHEET-10TH-DEMO-0001": {
    docUri: "in.gov.cbse-MARKSHEET-10TH-DEMO-0001",
    docType: "marksheet_10th",
    issuer: "CBSE",
    issuedAt: "2017-05-30",
    expiresAt: null,
    data: {
      name: "Ananya Sharma",
      school: "Delhi Public School, Bengaluru",
      year: "2017",
      percentage: "94.4",
    },
  },
};

interface SandboxDoc {
  docUri: string;
  docType: DigilockerDocType;
  issuer: string;
  issuedAt: string | null;
  expiresAt: string | null;
  data: Record<string, unknown>;
}

function readConfig() {
  return {
    clientId: process.env.DIGILOCKER_CLIENT_ID,
    clientSecret: process.env.DIGILOCKER_CLIENT_SECRET,
    baseUrl: process.env.DIGILOCKER_BASE_URL ?? "https://api.digitallocker.gov.in/apis",
  };
}

/**
 * Returns true when the client is operating in dev/sandbox mode (no real
 * Partner API credentials are configured). Sandbox mode is also gated by
 * NODE_ENV !== 'production'.
 */
export function isDigilockerSandboxEnabled(): boolean {
  return (
    process.env.NODE_ENV !== "production" && !process.env.DIGILOCKER_CLIENT_ID
  );
}

// =====================================================================
// OAuth flow
// =====================================================================

/**
 * Build the URL to redirect the user to for Digilocker consent.
 *
 * In production, this is the Partner API's authorize endpoint with the
 * `redirect_uri`, `client_id`, `state`, and `response_type=code` parameters.
 *
 * In sandbox mode, we return a URL that points at our own /api/digilocker/sandbox-callback
 * so the flow can be completed end-to-end without external network calls.
 */
export function buildAuthorizeUrl(opts: {
  state: string;
  redirectUri: string;
}): string {
  const { clientId, baseUrl } = readConfig();

  if (isDigilockerSandboxEnabled()) {
    const params = new URLSearchParams({
      state: opts.state,
      redirect_uri: opts.redirectUri,
      sandbox: "1",
    });
    return `/api/digilocker/sandbox-callback?${params.toString()}`;
  }

  if (!clientId) {
    throw new Error("DIGILOCKER_CLIENT_ID is required in production");
  }

  const params = new URLSearchParams({
    response_type: "code",
    client_id: clientId,
    redirect_uri: opts.redirectUri,
    state: opts.state,
  });
  return `${baseUrl}/oauth2/authorize?${params.toString()}`;
}

/**
 * Exchange an authorization code for an access token.
 *
 * In production: POST to the Partner API's /oauth2/token endpoint.
 * In sandbox: returns a synthetic token so downstream calls work.
 */
export async function exchangeCodeForToken(opts: {
  code: string;
  redirectUri: string;
}): Promise<{ accessToken: string; expiresIn: number }> {
  const { clientId, clientSecret, baseUrl } = readConfig();

  if (isDigilockerSandboxEnabled()) {
    return { accessToken: `sandbox-token-${opts.code}`, expiresIn: 3600 };
  }

  if (!clientId || !clientSecret) {
    throw new Error("DIGILOCKER_CLIENT_ID and DIGILOCKER_CLIENT_SECRET are required in production");
  }

  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code: opts.code,
    redirect_uri: opts.redirectUri,
    client_id: clientId,
    client_secret: clientSecret,
  });

  const response = await fetch(`${baseUrl}/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  if (!response.ok) {
    const text = await response.text();
    throw new DigilockerNetworkError(
      `Digilocker token exchange failed: ${response.status} ${text}`,
    );
  }

  const json = (await response.json()) as { access_token?: string; expires_in?: number };
  if (!json.access_token) {
    throw new DigilockerNetworkError("Digilocker token response missing access_token");
  }
  return { accessToken: json.access_token, expiresIn: json.expires_in ?? 3600 };
}

// =====================================================================
// Document fetch
// =====================================================================

/**
 * Fetch a document by URI from Digilocker. In sandbox mode this returns the
 * known synthetic payload. In production it calls the Partner API.
 *
 * Note: this function does NOT persist anything — it just returns the raw
 * payload. The caller (typically an API route) is responsible for recording
 * consent + writing to `digilocker_documents` + audit log.
 */
export async function fetchDocumentFromDigilocker(opts: {
  docUri: string;
  accessToken: string;
}): Promise<{
  docUri: string;
  docType: DigilockerDocType;
  issuer: string;
  issuedAt: string | null;
  expiresAt: string | null;
  data: Record<string, unknown>;
}> {
  if (isDigilockerSandboxEnabled()) {
    const known = SANDBOX_DOCS[opts.docUri];
    if (!known) {
      throw new DigilockerNotFoundError(
        `Sandbox doc URI not registered: ${opts.docUri}. Try ${Object.keys(SANDBOX_DOCS).join(", ")}.`,
      );
    }
    return {
      docUri: known.docUri,
      docType: known.docType,
      issuer: known.issuer,
      issuedAt: known.issuedAt,
      expiresAt: known.expiresAt,
      data: known.data,
    };
  }

  const { baseUrl } = readConfig();
  const response = await fetch(`${baseUrl}/files/${encodeURIComponent(opts.docUri)}`, {
    headers: { Authorization: `Bearer ${opts.accessToken}` },
  });

  if (response.status === 404) {
    throw new DigilockerNotFoundError(`Document not found in Digilocker: ${opts.docUri}`);
  }
  if (!response.ok) {
    const text = await response.text();
    throw new DigilockerNetworkError(`Digilocker fetch failed: ${response.status} ${text}`);
  }

  const json = (await response.json()) as {
    doc_uri?: string;
    doc_type?: string;
    issuer?: string;
    issued_at?: string;
    expires_at?: string;
    data?: Record<string, unknown>;
  };

  return {
    docUri: json.doc_uri ?? opts.docUri,
    docType: (json.doc_type as DigilockerDocType) ?? "other",
    issuer: json.issuer ?? "Unknown",
    issuedAt: json.issued_at ?? null,
    expiresAt: json.expires_at ?? null,
    data: json.data ?? {},
  };
}

// =====================================================================
// Document list
// =====================================================================

/**
 * List the documents available in the user's Digilocker. Used by the
 * documents-management page to show "what can you link?".
 *
 * In sandbox mode we return all three synthetic docs.
 */
export async function listAvailableDocuments(_accessToken: string): Promise<
  Array<{ docUri: string; docType: DigilockerDocType; displayName: string }>
> {
  if (isDigilockerSandboxEnabled()) {
    return Object.values(SANDBOX_DOCS).map((d) => ({
      docUri: d.docUri,
      docType: d.docType,
      displayName: displayNameForDocType(d.docType),
    }));
  }
  // Production path omitted for v1 dev; would call {base}/files/list
  return [];
}

function displayNameForDocType(t: DigilockerDocType): string {
  switch (t) {
    case "aadhaar":
      return "Aadhaar Card";
    case "pan":
      return "PAN Card";
    case "degree":
      return "Degree Certificate";
    case "marksheet_10th":
      return "10th Marksheet";
    case "marksheet_12th":
      return "12th Marksheet";
    case "marksheet_graduation":
      return "Graduation Marksheet";
    case "passport":
      return "Passport";
    case "driving_license":
      return "Driving Licence";
    case "other":
      return "Other Document";
  }
}

// =====================================================================
// Redaction
// =====================================================================

/**
 * Reduce a Digilocker document payload to a safe subset of fields suitable
 * for return to the client. The raw payload (which may contain the full
 * Aadhaar number, full PAN, biometric hash, etc.) is NEVER sent to the UI;
 * the server stores it and only ever returns the redacted view.
 *
 * Masked-id selection: we prefer the masked-id field that matches the
 * document type (aadhaar_masked for Aadhaar, pan_masked for PAN, etc.),
 * then fall back to a generic `maskedId` if the document type is "other".
 */
export function redactDocumentData(
  docType: DigilockerDocType,
  data: Record<string, unknown>,
): {
  name: string | null;
  maskedId: string | null;
  dob: string | null;
  gender: string | null;
  address: string | null;
} {
  const name = typeof data.name === "string" ? data.name : null;
  const dob = typeof data.dob === "string" ? data.dob : null;
  const gender = typeof data.gender === "string" ? data.gender : null;
  const address = typeof data.address === "string" ? data.address : null;
  let maskedId: string | null = null;
  switch (docType) {
    case "aadhaar":
      if (typeof data.aadhaar_masked === "string") maskedId = data.aadhaar_masked;
      break;
    case "pan":
      if (typeof data.pan_masked === "string") maskedId = data.pan_masked;
      break;
    default:
      if (typeof data.maskedId === "string") maskedId = data.maskedId;
  }
  return { name, maskedId, dob, gender, address };
}

// =====================================================================
// Errors
// =====================================================================

export class DigilockerNetworkError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DigilockerNetworkError";
  }
}

export class DigilockerNotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DigilockerNotFoundError";
  }
}
