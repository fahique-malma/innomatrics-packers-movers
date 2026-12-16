import mongoose from "mongoose";
import multer from "multer";
import ApiError from "../utils/ApiError.js";

const BUCKET_NAME = "enquiry_media";
const MAX_FILE_SIZE = 20 * 1024 * 1024;
const allowedTypes = new Set([
  "image/avif",
  "image/gif",
  "image/heic",
  "image/heif",
  "image/jpeg",
  "image/png",
  "image/webp",
  "video/mp4",
  "video/ogg",
  "video/quicktime",
  "video/webm",
]);

function onceCallback(callback) {
  let called = false;
  return (...args) => {
    if (called) return;
    called = true;
    callback(...args);
  };
}

function getBucket() {
  const database = mongoose.connection.db;
  if (!database) {
    throw new ApiError(503, "Media storage is unavailable.");
  }
  return new mongoose.mongo.GridFSBucket(database, {
    bucketName: BUCKET_NAME,
  });
}

const storage = {
  _handleFile(_request, file, callback) {
    let uploadStream;
    try {
      const filename = file.originalname
        .split(/[\\/]/)
        .pop()
        .replace(/[^\p{L}\d._ -]/gu, "_")
        .slice(0, 200);
      uploadStream = getBucket().openUploadStream(filename, {
        contentType: file.mimetype,
        metadata: { contentType: file.mimetype },
      });
    } catch (error) {
      callback(error);
      return;
    }

    const finish = onceCallback(callback);
    file.stream.on("error", finish);
    uploadStream.on("error", finish);
    uploadStream.on("finish", () => {
      finish(null, { id: uploadStream.id });
    });
    file.stream.pipe(uploadStream);
  },

  _removeFile(_request, file, callback) {
    if (!file.id) {
      callback(null);
      return;
    }
    try {
      getBucket()
        .delete(file.id)
        .then(() => callback(null), callback);
    } catch (error) {
      callback(error);
    }
  },
};

const upload = multer({
  storage,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 10,
    fields: 1,
    parts: 11,
  },
  fileFilter(_request, file, callback) {
    if (!allowedTypes.has(file.mimetype)) {
      callback(new ApiError(400, "Upload a supported image or video file."));
      return;
    }
    callback(null, true);
  },
}).array("files", 10);

async function removeUnlinkedFiles(files) {
  if (!files?.length) return;
  try {
    const bucket = getBucket();
    await Promise.all(files.filter((file) => file.id).map((file) => bucket.delete(file.id)));
  } catch (error) {
    console.error("Unable to remove unlinked enquiry media.", error);
  }
}

export default function uploadEnquiryMedia(request, response, next) {
  upload(request, response, (error) => {
    if (error) {
      const isMulterError = error instanceof multer.MulterError;
      const status = isMulterError
        ? error.code === "LIMIT_FILE_SIZE"
          ? 413
          : 400
        : undefined;
      const message =
        error.code === "LIMIT_FILE_SIZE"
          ? "Each uploaded image or video must be 20 MB or smaller."
          : "The uploaded files could not be accepted.";
      next(
        status
          ? new ApiError(status, message)
          : error
      );
      return;
    }

    const files = request.files || [];
    request.mediaFilesCommitted = false;
    let cleanupStarted = false;
    const cleanupUnlinkedFiles = () => {
      if (request.mediaFilesCommitted || cleanupStarted) return;
      cleanupStarted = true;
      void removeUnlinkedFiles(files);
    };
    response.once("finish", cleanupUnlinkedFiles);
    response.once("close", cleanupUnlinkedFiles);

    if (request.is("multipart/form-data")) {
      try {
        const payload = JSON.parse(request.body?.payload || "");
        if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
          throw new Error("Invalid enquiry payload.");
        }
        request.body = payload;
      } catch {
        next(new ApiError(400, "The enquiry form data is invalid."));
        return;
      }
    }
    next();
  });
}

export function createGridFsReference(file) {
  return `gridfs:${file.id.toString()}|${encodeURIComponent(file.originalname)}|${file.mimetype}`;
}

export function markEnquiryMediaCommitted(request) {
  request.mediaFilesCommitted = true;
}

export async function deleteGridFsMedia(fileReferences) {
  const fileIds = fileReferences
    .map((reference) => /^gridfs:([a-f\d]{24})\|/i.exec(reference)?.[1])
    .filter(Boolean);
  if (fileIds.length === 0) return;

  const bucket = getBucket();
  await Promise.all(
    fileIds.map((id) => bucket.delete(new mongoose.Types.ObjectId(id)))
  );
}

export { getBucket };
