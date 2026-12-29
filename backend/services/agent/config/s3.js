import { S3Client } from "@aws-sdk/client-s3";

const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;

if (Boolean(accessKeyId) !== Boolean(secretAccessKey)) {
  console.warn("Only one AWS credential is configured; S3 will use the default credential chain.");
}

export const s3 = new S3Client({
  region: process.env.AWS_REGION || "us-east-1",
  ...(accessKeyId && secretAccessKey
    ? { credentials: { accessKeyId, secretAccessKey } }
    : {}),
});
