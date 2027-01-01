export type OutboxStatus = 'pending' | 'uploading' | 'ingesting' | 'synced';

export type OutboxRecord = {
  scanId: string;
  payload: unknown;
  archiveRef: string;
  status: OutboxStatus;
};

type NativeInvoke = <T>(
  command: string,
  args?: Record<string, unknown>,
) => Promise<T>;

async function invokeNative<T>(
  command: string,
  args?: Record<string, unknown>,
): Promise<T> {
  const { invoke } = await import('@tauri-apps/api/core');
  return invoke<T>(command, args);
}

export class DurableOutbox {
  constructor(private readonly invoke: NativeInvoke = invokeNative) {}

  archive(
    scanId: string,
    grayscaleWebp: Uint8Array,
    payload: unknown,
  ): Promise<OutboxRecord> {
    const payloadJson = JSON.stringify(payload);
    if (!payloadJson) throw new Error('Scan payload must be serializable JSON');
    return this.invoke<OutboxRecord>('archive_omr_scan', {
      scanId,
      grayscaleWebp: Array.from(grayscaleWebp),
      payloadJson,
    });
  }

  updateStatus(scanId: string, status: OutboxStatus): Promise<OutboxRecord> {
    return this.invoke<OutboxRecord>('update_omr_scan_status', { scanId, status });
  }

  pending(): Promise<OutboxRecord[]> {
    return this.invoke<OutboxRecord[]>('list_pending_omr_scans');
  }

  readArchive(scanId: string): Promise<ArrayBuffer> {
    return this.invoke<number[]>('read_omr_scan_archive', { scanId })
      .then(bytes => Uint8Array.from(bytes).buffer);
  }

  get(scanId: string): Promise<OutboxRecord | null> {
    return this.invoke<OutboxRecord | null>('get_omr_scan', { scanId });
  }
}
