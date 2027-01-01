export type ArchiveAndPruneOptions = {
  exportRows: () => Promise<Buffer>;
  upload: (archive: Buffer) => Promise<void>;
  prune: () => Promise<void>;
};

export async function archiveAndPrune(options: ArchiveAndPruneOptions): Promise<void> {
  const archive = await options.exportRows();
  await options.upload(archive);
  await options.prune();
}
