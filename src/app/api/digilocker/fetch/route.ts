/**
 * POST /api/digilocker/fetch
 *
 * Body: { docUri, docType, purpose, policyVersion }
 *
 * Auth: requires a valid session cookie.
 *
 * Fetches a document from Digilocker (sandbox in dev, Partner API in prod),
 * records consent, persists the document, and returns a redacted view.
 */
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { fetchDigilockerDocSchema } from "@/lib/schemas/digilocker";
import {
  SESSION_COOKIE_NAME,
  verifySessionCookie,
  AuthError,
} from "@/lib/auth";
import {
  fetchDocumentFromDigilocker,
  exchangeCodeForToken,
  isDigilockerSandboxEnabled,
  DigilockerNetworkError,
  DigilockerNotFoundError,
} from "@/lib/digilocker";
import { persistDigilockerDocument, DigilockerStoreError } from "@/lib/digilocker-store";
import { getRequestMeta } from "@/lib/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request): Promise<NextResponse> {
  const session = verifySessionCookie(cookies().get(SESSION_COOKIE_NAME)?.value);
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }
  const parsed = fetchDigilockerDocSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const meta = getRequestMeta();
  try {
    // In sandbox mode the access token is synthetic; in production it
    // would have been minted by the OAuth callback and stored on the
    // user's session. For WP-4 we mint a fresh sandbox token inline.
    const accessToken = isDigilockerSandboxEnabled()
      ? "sandbox-direct"
      : (
          await exchangeCodeForToken({
            code: "TODO-pending-wp-5-session-bridge",
            redirectUri: `${process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"}/api/digilocker/callback`,
          })
        ).accessToken;

    const fetched = await fetchDocumentFromDigilocker({
      docUri: parsed.data.docUri,
      accessToken,
    });

    const result = await persistDigilockerDocument({
      userId: session.userId,
      docUri: fetched.docUri,
      docType: fetched.docType,
      issuer: fetched.issuer,
      issuedAt: fetched.issuedAt,
      expiresAt: fetched.expiresAt,
      documentData: fetched.data,
      purpose: parsed.data.purpose,
      policyVersion: parsed.data.policyVersion,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return NextResponse.json(
      {
        documentId: result.documentId,
        consentId: result.consentId,
        docType: fetched.docType,
        issuer: fetched.issuer,
        issuedAt: fetched.issuedAt,
        expiresAt: fetched.expiresAt,
        redacted: result.redacted,
      },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof DigilockerNotFoundError) {
      return NextResponse.json({ error: err.message }, { status: 404 });
    }
    if (err instanceof DigilockerNetworkError) {
      return NextResponse.json({ error: err.message }, { status: 502 });
    }
    if (err instanceof DigilockerStoreError) {
      return NextResponse.json({ error: err.message }, { status: 500 });
    }
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: 401 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Internal error" },
      { status: 500 },
    );
  }
}
