export type GeneratedIdentity = {
  serialNo: string;
  qrToken: string;
};

export type ReservedIdentity = GeneratedIdentity;

export type PrintStatusResponse = {
  printedPaperId: string;
  status: 'printed';
  printedAt: string;
};

export function verifyGeneratedIdentity(
  reserved: ReservedIdentity,
  generated: GeneratedIdentity,
): { ok: true } | { ok: false; error: string } {
  if (generated.serialNo !== reserved.serialNo) {
    return { ok: false, error: 'Generated serial does not match the reservation' };
  }
  if (generated.qrToken !== reserved.qrToken) {
    return { ok: false, error: 'Generated QR does not match the reservation' };
  }
  return { ok: true };
}

export async function reportPaperPrinted(
  baseUrl: string,
  bearerToken: string,
  printedPaperId: string,
  reserved: ReservedIdentity,
  generated: GeneratedIdentity,
  fetchImpl: typeof fetch = fetch,
): Promise<PrintStatusResponse> {
  const verification = verifyGeneratedIdentity(reserved, generated);
  if (!verification.ok) throw new Error(verification.error);

  const response = await fetchImpl(
    `${baseUrl}/api/print/papers/${encodeURIComponent(printedPaperId)}/printed`,
    {
      method: 'POST',
      headers: {
        authorization: `Bearer ${bearerToken}`,
        'x-desktop-version': '0.1.0',
        'content-type': 'application/json',
      },
      body: JSON.stringify(generated),
    },
  );
  if (!response.ok) {
    throw new Error(`Print status update failed: ${response.status}`);
  }
  return await response.json() as PrintStatusResponse;
}
