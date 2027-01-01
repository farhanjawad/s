import type { OutboxRecord } from './outbox.js';

export async function syncOutboxRecord(
  record: OutboxRecord,
  updateStatus: (scanId: string, status: OutboxRecord['status']) => Promise<unknown> | unknown,
  upload: (record: OutboxRecord) => Promise<void>,
  ingest: (record: OutboxRecord) => Promise<void>,
): Promise<void> {
  try {
    await updateStatus(record.scanId, 'uploading');
    await upload(record);
    await updateStatus(record.scanId, 'ingesting');
    await ingest(record);
    await updateStatus(record.scanId, 'synced');
  } catch (error) {
    try {
      await updateStatus(record.scanId, 'pending');
    } catch (statusError) {
      throw new AggregateError(
        [error, statusError],
        'Scan sync failed and the outbox could not be reset to pending',
      );
    }
    throw error;
  }
}
