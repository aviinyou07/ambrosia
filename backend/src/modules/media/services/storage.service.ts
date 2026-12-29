import {
  S3Client,
  PutObjectCommand,
  ListObjectsV2Command,
  DeleteObjectCommand,
  CreateBucketCommand,
  HeadBucketCommand,
  PutBucketPolicyCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import fs from 'fs';
import path from 'path';

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/avif',
]);

const ALLOWED_IMAGE_EXTENSIONS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif']);

export const isAllowedImageUpload = (fileName: string, contentType: string): boolean => {
  const mime = String(contentType || '').trim().toLowerCase();
  const ext = path.extname(String(fileName || '').trim().toLowerCase());
  return ALLOWED_IMAGE_MIME_TYPES.has(mime) && ALLOWED_IMAGE_EXTENSIONS.has(ext);
};

export const verifyImageMagicBytes = (buffer: Buffer, contentType: string): boolean => {
  if (!buffer || buffer.length < 12) return false;
  const mime = contentType.toLowerCase();
  if (mime === 'image/png') {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (mime === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mime === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (mime === 'image/avif') {
    return buffer.subarray(4, 8).toString('ascii') === 'ftyp';
  }
  return false;
};

const env = (...names: string[]): string => {
  for (const n of names) {
    const v = process.env[n];
    if (v !== undefined && v !== '') return v.trim();
  }
  return '';
};

const bool = (value: string, fallback: boolean): boolean => {
  if (value === '') return fallback;
  return ['1', 'true', 'yes', 'on'].includes(value.toLowerCase());
};

const stripTrailingSlash = (s: string) => s.replace(/\/+$/, '');

const accessKeyId = env('R2_ACCESS_KEY_ID', 'S3_ACCESS_KEY_ID');
const secretAccessKey = env('R2_SECRET_ACCESS_KEY', 'S3_SECRET_ACCESS_KEY');
const bucketName = env('R2_BUCKET_NAME', 'S3_BUCKET', 'S3_BUCKET_NAME');
const r2AccountId = env('R2_ACCOUNT_ID');
const endpoint =
  stripTrailingSlash(env('R2_ENDPOINT', 'S3_ENDPOINT')) ||
  (r2AccountId ? `https://${r2AccountId}.r2.cloudflarestorage.com` : '');
const isR2Endpoint = endpoint.includes('r2.cloudflarestorage.com');
const region = env('R2_REGION', 'S3_REGION') || (isR2Endpoint ? 'auto' : 'us-east-1');
const forcePathStyle = bool(env('S3_FORCE_PATH_STYLE'), true);
const publicRead = bool(env('S3_PUBLIC_READ'), !isR2Endpoint);
const forcePolicyOnBoot = bool(env('S3_FORCE_POLICY'), false);

const configuredPublicUrl = stripTrailingSlash(env('R2_PUBLIC_URL', 'S3_PUBLIC_URL'));
const publicUrl = (() => {
  if (configuredPublicUrl) return configuredPublicUrl;
  if (!endpoint) return '';
  if (forcePathStyle) return `${endpoint}/${bucketName}`;
  try {
    const u = new URL(endpoint);
    return `${u.protocol}//${bucketName}.${u.host}`;
  } catch {
    return endpoint;
  }
})();

export const isStorageConfigured = Boolean(endpoint && bucketName && accessKeyId && secretAccessKey);

const s3Client: S3Client | null = isStorageConfigured
  ? new S3Client({
      region,
      endpoint,
      forcePathStyle,
      credentials: { accessKeyId, secretAccessKey },
    })
  : null;

export const storageInfo = () => ({
  configured: isStorageConfigured,
  endpoint: endpoint || null,
  bucket: bucketName,
  region,
  forcePathStyle,
  publicUrl: publicUrl || null,
  mode: isStorageConfigured ? (isR2Endpoint ? 'r2' : 's3') : 'local-fallback',
});

const sanitize = (fileName: string): string => {
  const ext = path.extname(fileName).toLowerCase().replace(/[^a-z0-9.]/g, '');
  const base = path
    .basename(fileName, path.extname(fileName))
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9._-]/g, '')
    .slice(-100);
  const safeBase = base || 'image';
  return `${Date.now()}-${safeBase}${ext}`;
};

const localUploadsDir = () => path.resolve(process.cwd(), 'uploads');

const localPublicBase = () =>
  stripTrailingSlash(env('PUBLIC_API_URL')) || `http://localhost:${process.env.PORT || 5000}`;

const applyPublicReadPolicy = async (): Promise<void> => {
  if (!s3Client || !publicRead) return;
  const policy = {
    Version: '2012-10-17',
    Statement: [
      {
        Sid: 'PublicReadGetObject',
        Effect: 'Allow',
        Principal: '*',
        Action: ['s3:GetObject'],
        Resource: [`arn:aws:s3:::${bucketName}/*`],
      },
    ],
  };
  try {
    await s3Client.send(
      new PutBucketPolicyCommand({ Bucket: bucketName, Policy: JSON.stringify(policy) })
    );
    console.log(`[storage] public-read policy applied to "${bucketName}"`);
  } catch (error: any) {
    console.warn(
      `[storage] could not set public-read policy on "${bucketName}": ${error?.message}. ` +
        'Uploaded images may return 403 to browsers.'
    );
  }
};

export const ensureBucket = async (): Promise<void> => {
  if (!s3Client) return;
  try {
    await s3Client.send(new HeadBucketCommand({ Bucket: bucketName }));
    if (forcePolicyOnBoot) {
      await applyPublicReadPolicy();
    }
  } catch {
    try {
      await s3Client.send(new CreateBucketCommand({ Bucket: bucketName }));
      console.log(`[storage] created bucket "${bucketName}"`);
      await applyPublicReadPolicy();
    } catch (error: any) {
      if (!['BucketAlreadyOwnedByYou', 'BucketAlreadyExists'].includes(error?.name)) {
        console.warn(`[storage] could not ensure bucket "${bucketName}":`, error?.message);
      }
    }
  }
};

export const uploadFile = async (
  buffer: Buffer,
  fileName: string,
  contentType: string
): Promise<string> => {
  const key = sanitize(fileName);

  if (s3Client) {
    await s3Client.send(
      new PutObjectCommand({
        Bucket: bucketName,
        Key: key,
        Body: buffer,
        ContentType: contentType,
      })
    );
    return `${publicUrl}/${key}`;
  }

  const dir = localUploadsDir();
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, key), buffer);
  return `${localPublicBase()}/uploads/${key}`;
};

export const getPresignedUploadUrl = async (fileName: string, contentType: string) => {
  if (!s3Client) {
    throw new Error(
      'Cloudflare R2 storage is not configured. Set R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, and R2_SECRET_ACCESS_KEY.'
    );
  }
  if (!isAllowedImageUpload(fileName, contentType)) {
    throw new Error('Only PNG, JPEG, WebP, and AVIF images are allowed');
  }

  const key = sanitize(fileName);
  const uploadUrl = await getSignedUrl(
    s3Client,
    new PutObjectCommand({ Bucket: bucketName, Key: key, ContentType: contentType }),
    { expiresIn: 3600 }
  );

  return { uploadUrl, publicUrl: `${publicUrl}/${key}`, key };
};

export const listFiles = async (continuationToken?: string) => {
  if (s3Client) {
    const response = await s3Client.send(
      new ListObjectsV2Command({
        Bucket: bucketName,
        MaxKeys: 200,
        ...(continuationToken ? { ContinuationToken: continuationToken } : {}),
      })
    );
    return (response.Contents || []).map((item) => ({
      key: item.Key,
      url: `${publicUrl}/${item.Key}`,
      size: item.Size,
      lastModified: item.LastModified,
    }));
  }

  const dir = localUploadsDir();
  if (!fs.existsSync(dir)) return [];
  const base = localPublicBase();
  return fs.readdirSync(dir).map((file) => {
    const stat = fs.statSync(path.join(dir, file));
    return {
      key: file,
      url: `${base}/uploads/${file}`,
      size: stat.size,
      lastModified: stat.mtime,
    };
  });
};

export const deleteFile = async (key: string): Promise<void> => {
  if (s3Client) {
    await s3Client.send(new DeleteObjectCommand({ Bucket: bucketName, Key: key }));
    return;
  }
  const filePath = path.join(localUploadsDir(), path.basename(key));
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
};
