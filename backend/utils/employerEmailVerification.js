import { createHash, randomBytes } from "node:crypto";
import nodemailer from "nodemailer";

const freeEmailDomains = new Set([
  "aol.com",
  "gmail.com",
  "gmx.com",
  "googlemail.com",
  "hotmail.com",
  "icloud.com",
  "live.com",
  "me.com",
  "msn.com",
  "outlook.com",
  "proton.me",
  "protonmail.com",
  "rediffmail.com",
  "yahoo.com",
  "yahoo.co.in",
  "yandex.com",
]);

export const normalizeOrganizationDomain = (value = "") => {
  if (typeof value !== "string") return "";
  const rawDomain = value.trim().toLowerCase();
  let candidate;
  try {
    candidate = rawDomain.includes("://")
      ? new URL(rawDomain).hostname
      : rawDomain.split("/")[0];
  } catch {
    return "";
  }
  const domain = candidate.replace(/^www\./, "").replace(/\.$/, "");

  if (
    domain.length > 253 ||
    !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)
  ) {
    return "";
  }

  return domain;
};

export const isOrganizationEmail = (email = "", organizationDomain = "") => {
  const normalizedEmail = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) return false;
  const separator = normalizedEmail.lastIndexOf("@");
  if (separator <= 0 || separator === normalizedEmail.length - 1) return false;

  const emailDomain = normalizeOrganizationDomain(
    normalizedEmail.slice(separator + 1)
  );
  const domain = normalizeOrganizationDomain(organizationDomain);
  if (!emailDomain || !domain || freeEmailDomains.has(emailDomain)) return false;

  return emailDomain === domain || emailDomain.endsWith(`.${domain}`);
};

export const hashVerificationToken = (token) =>
  createHash("sha256").update(token).digest("hex");

export const createVerificationToken = () => randomBytes(32).toString("hex");

export const sendEmployerVerificationEmail = async ({
  email,
  organizationName,
  token,
}) => {
  const {
    SMTP_HOST,
    SMTP_PORT,
    SMTP_USER,
    SMTP_PASS,
    SMTP_FROM,
    FRONTEND_BASE_URL,
  } = process.env;

  if (
    !SMTP_HOST ||
    !SMTP_USER ||
    !SMTP_PASS ||
    !FRONTEND_BASE_URL ||
    !(SMTP_FROM || SMTP_USER)
  ) {
    const configurationError = new Error(
      "Employer email verification is not configured."
    );
    configurationError.code = "EMAIL_VERIFICATION_NOT_CONFIGURED";
    throw configurationError;
  }

  const port = Number(SMTP_PORT || 587);
  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  const verificationUrl = new URL(
    "/verify-employer-email",
    FRONTEND_BASE_URL
  );
  verificationUrl.searchParams.set("token", token);
  const safeOrganizationName = organizationName.replace(/[\r\n]/g, " ").trim();

  await transporter.sendMail({
    from: SMTP_FROM || SMTP_USER,
    to: email,
    subject: "Verify your organization email",
    text: [
      `Hello${safeOrganizationName ? ` ${safeOrganizationName}` : ""},`,
      "",
      "Use the link below to verify that you can access this organization email address.",
      verificationUrl.toString(),
      "",
      "This link expires in 15 minutes. If you did not request it, you can ignore this message.",
    ].join("\n"),
  });
};
