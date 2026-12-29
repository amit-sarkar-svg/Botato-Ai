import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { s3 } from "../config/s3.js";

const MAX_SIGNED_URL_SECONDS = 7 * 24 * 60 * 60;

export const getFromS3 = async (filename, expireIn = 60 * 60) => {
  const bucket = process.env.AWS_BUCKET_NAME;
  if (!bucket) throw new Error("AWS_BUCKET_NAME is not configured.");
  if (!filename) throw new Error("An S3 object key is required.");

  const expiresIn = Math.max(
    60,
    Math.min(Number(expireIn) || 60 * 60, MAX_SIGNED_URL_SECONDS),
  );
  return getSignedUrl(
    s3,
    new GetObjectCommand({ Bucket: bucket, Key: filename }),
    { expiresIn },
  );
};
