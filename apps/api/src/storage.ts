import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export type StorageConfig = {
  endpoint: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
};

export function createOmrPutUrlSigner(config: StorageConfig): (
  objectKey: string,
  contentType: 'image/webp',
  expiresSeconds: number,
) => Promise<string> {
  const client = new S3Client({
    endpoint: config.endpoint,
    region: config.region,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
    forcePathStyle: true,
  });
  return async (objectKey, contentType, expiresSeconds) => getSignedUrl(
    client,
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: objectKey,
      ContentType: contentType,
    }),
    { expiresIn: expiresSeconds, signableHeaders: new Set(['content-type']) },
  );
}
