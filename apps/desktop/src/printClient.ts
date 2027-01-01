import { printReserveResponseSchema } from '@scientica/contracts';

export type PrintReservation = {
  batchId: string;
  papers: Array<{
    printedPaperId: string;
    serialNo: string;
    shuffleSeed: number;
    qrToken: string;
    orderedExamSetQuestionIds: string[];
  }>;
};

export async function reserveDesktopBatch(
  baseUrl: string,
  bearerToken: string,
  examId: string,
  examSetId: string,
  quantity: number,
  fetchImpl: typeof fetch = fetch,
): Promise<PrintReservation> {
  const response = await fetchImpl(`${baseUrl}/api/print/exams/${encodeURIComponent(examId)}/batches`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${bearerToken}`,
      'x-desktop-version': '0.1.0',
      'content-type': 'application/json',
    },
    body: JSON.stringify({ examId, examSetId, quantity }),
  });
  if (!response.ok) {
    throw new Error(`Print reservation failed: ${response.status}`);
  }
  return printReserveResponseSchema.parse(await response.json());
}

export function requireReservationOrThrow(reservation: PrintReservation | null): PrintReservation {
  if (!reservation || reservation.papers.length === 0) {
    throw new Error('Local generation refused because the API reservation is missing');
  }
  return reservation;
}
