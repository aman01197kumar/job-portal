import multer from "multer";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const backendRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);
const privateOrganizationDocuments = path.join(
  backendRoot,
  "private_uploads",
  "organization_documents"
);
const privateApplicationResumes = path.join(
  backendRoot,
  "private_uploads",
  "application_resumes"
);
const profileImagesDirectory = path.join(
  backendRoot,
  "uploads",
  "user_profile_imgs"
);
const resumesDirectory = path.join(backendRoot, "uploads", "resume");

mkdirSync(privateOrganizationDocuments, { recursive: true });
mkdirSync(privateApplicationResumes, { recursive: true });
mkdirSync(profileImagesDirectory, { recursive: true });
mkdirSync(resumesDirectory, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === "image") {
      cb(null, profileImagesDirectory);
    } else if (file.fieldname === "resume") {
      cb(null, resumesDirectory);
    } else {
      cb(new Error("Unexpected field"));
    }
  },
  filename: (req, file, cb) => {
    cb(null, `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`);
  },
});

const signupStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === "organizationLogo") {
      cb(null, profileImagesDirectory);
    } else if (file.fieldname === "resume") {
      cb(null, resumesDirectory);
    } else {
      cb(null, privateOrganizationDocuments);
    }
  },
  filename: (req, file, cb) => {
    cb(null, `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`);
  },
});

const allowedFileTypes = {
  image: {
    extensions: [".jpg", ".jpeg", ".png", ".webp"],
    mimeTypes: ["image/jpeg", "image/png", "image/webp"],
  },
  organizationLogo: {
    extensions: [".jpg", ".jpeg", ".png", ".webp"],
    mimeTypes: ["image/jpeg", "image/png", "image/webp"],
  },
  resume: {
    extensions: [".pdf", ".doc", ".docx"],
    mimeTypes: [
      "application/pdf",
      "application/msword",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ],
  },
  gstinDocument: {
    extensions: [".pdf", ".jpg", ".jpeg", ".png"],
    mimeTypes: ["application/pdf", "image/jpeg", "image/png"],
  },
  panDocument: {
    extensions: [".pdf", ".jpg", ".jpeg", ".png"],
    mimeTypes: ["application/pdf", "image/jpeg", "image/png"],
  },
  patentCertificateDocument: {
    extensions: [".pdf", ".jpg", ".jpeg", ".png"],
    mimeTypes: ["application/pdf", "image/jpeg", "image/png"],
  },
};

const profileFileFilter = (req, file, cb) => {
  const allowedTypes = allowedFileTypes[file.fieldname];
  const extension = path.extname(file.originalname).toLowerCase();

  if (
    allowedTypes &&
    allowedTypes.extensions.includes(extension) &&
    allowedTypes.mimeTypes.includes(file.mimetype)
  ) {
    return cb(null, true);
  }

  return cb(new Error(`Unsupported file type for ${file.fieldname}.`));
};

export const upload = multer({
  storage,
  fileFilter: profileFileFilter,
  limits: { fileSize: 10 * 1024 * 1024, files: 2 },
});

const signupFileFilter = (req, file, cb) => {
  const allowedTypes = allowedFileTypes[file.fieldname];
  const extension = path.extname(file.originalname).toLowerCase();

  if (
    allowedTypes &&
    allowedTypes.extensions.includes(extension) &&
    allowedTypes.mimeTypes.includes(file.mimetype)
  ) {
    return cb(null, true);
  }

  return cb(new Error(`Unsupported file type for ${file.fieldname}.`));
};

export const signupUpload = multer({
  storage: signupStorage,
  fileFilter: signupFileFilter,
  limits: { fileSize: 10 * 1024 * 1024, files: 5 },
});

const applicationResumeStorage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, privateApplicationResumes),
  filename: (req, file, cb) => {
    cb(null, `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`);
  },
});

export const applicationResumeUpload = multer({
  storage: applicationResumeStorage,
  fileFilter: (req, file, cb) => signupFileFilter(req, file, cb),
  limits: { fileSize: 10 * 1024 * 1024, files: 1 },
});
