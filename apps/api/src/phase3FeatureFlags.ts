export type Phase3FeatureFlags = {
  printReservationsEnabled: boolean;
  omrIngestEnabled: boolean;
};

export function readPhase3FeatureFlags(env: Record<string, string | undefined>): Phase3FeatureFlags {
  return {
    printReservationsEnabled: env.PHASE3_PRINT_RESERVATIONS_ENABLED !== 'false',
    omrIngestEnabled: env.PHASE3_OMR_INGEST_ENABLED !== 'false',
  };
}
