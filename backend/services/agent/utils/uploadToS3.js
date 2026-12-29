import { s3 } from "../config/s3.js";
import { PutObjectCommand } from "@aws-sdk/client-s3";


export const uploadToS3 = async (filename, buffer, contentType) => {
    const bucket = process.env.AWS_BUCKET_NAME;
    if (!bucket) throw new Error("AWS_BUCKET_NAME is not configured.");
    if (!filename || !Buffer.isBuffer(buffer) || !buffer.length) {
        throw new Error("A filename and non-empty image buffer are required for S3 upload.");
    }
    if (!contentType || ![
        "application/pdf",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "image/png",
        "image/jpeg",
        "image/webp",
        "image/gif",
    ].includes(contentType)) {
        throw new Error("S3 upload only accepts PDF, PowerPoint, and supported image content.");
    }

    await s3.send(
        new PutObjectCommand({
            Bucket: bucket,
            Key: filename,
            Body: buffer,
            ContentType: contentType,
            CacheControl: "private, max-age=604800",
        })
    );
    return filename;
};
