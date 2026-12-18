import { OAuth2Client } from "google-auth-library";
import { User } from "../models/user.schema.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { UserProfile } from "../models/userProfile.schema.js";
import mongoose from "mongoose";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EmployerEmailVerification } from "../models/employerEmailVerification.schema.js";
import {
  createVerificationToken,
  hashVerificationToken,
  isOrganizationEmail,
  normalizeOrganizationDomain,
  sendEmployerVerificationEmail,
} from "../utils/employerEmailVerification.js";

const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
const emailVerificationLifetimeMs = 15 * 60 * 1000;
const verifiedEmailLifetimeMs = 60 * 60 * 1000;
const emailVerificationCooldownMs = 60 * 1000;
const emailVerificationIpLimit = 5;
const emailVerificationIpWindowMs = 60 * 60 * 1000;
const backendRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);

const getUploadedFilePath = (file) =>
  file
    ? path.relative(backendRoot, path.resolve(file.path)).replace(/\\/g, "/")
    : undefined;

const websiteMatchesOrganizationDomain = (website, organizationDomain) => {
  try {
    const websiteDomain = normalizeOrganizationDomain(new URL(website).hostname);
    return websiteDomain === organizationDomain;
  } catch {
    return false;
  }
};

export const sendEmployerEmailVerification = async (req, res) => {
  const email =
    typeof req.body?.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";
  const domain = normalizeOrganizationDomain(req.body?.domain || "");
  const website =
    typeof req.body?.website === "string" ? req.body.website.trim() : "";
  const organizationName =
    typeof req.body?.organizationName === "string"
      ? req.body.organizationName.trim()
      : "";

  if (
    !email ||
    !domain ||
    !website ||
    !isOrganizationEmail(email, domain) ||
    !websiteMatchesOrganizationDomain(website, domain)
  ) {
    return res.status(400).json({
      success: false,
      message: "Use an organization email and matching organization domain/website.",
    });
  }

  try {
    const now = new Date();
    const requestIp = req.ip || req.socket?.remoteAddress || "";
    if (requestIp) {
      const recentRequests = await EmployerEmailVerification.countDocuments({
        requestIp,
        lastSentAt: {
          $gt: new Date(now.getTime() - emailVerificationIpWindowMs),
        },
      });
      if (recentRequests >= emailVerificationIpLimit) {
        return res.status(429).json({
          success: false,
          message: "Too many verification requests. Try again in an hour.",
        });
      }
    }

    const existingVerification = await EmployerEmailVerification.findOne({
      email,
    });

    if (
      existingVerification?.status === "verified" &&
      existingVerification.domain === domain &&
      existingVerification.expiresAt > now
    ) {
      return res.status(200).json({ success: true, alreadyVerified: true });
    }

    if (
      existingVerification?.status === "pending" &&
      existingVerification.domain === domain &&
      now - existingVerification.lastSentAt < emailVerificationCooldownMs
    ) {
      return res.status(429).json({
        success: false,
        message: "Wait one minute before requesting another verification email.",
      });
    }

    const token = createVerificationToken();
    const tokenHash = hashVerificationToken(token);
    const verification = await EmployerEmailVerification.findOneAndUpdate(
      { email },
      {
        $set: {
          domain,
          requestIp,
          tokenHash,
          status: "pending",
          lastSentAt: now,
          expiresAt: new Date(now.getTime() + emailVerificationLifetimeMs),
        },
        $unset: { verifiedAt: "" },
      },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );

    try {
      await sendEmployerVerificationEmail({ email, organizationName, token });
    } catch (error) {
      await EmployerEmailVerification.deleteOne({
        _id: verification._id,
        tokenHash,
      });
      if (error.code === "EMAIL_VERIFICATION_NOT_CONFIGURED") {
        return res.status(503).json({
          success: false,
          message:
            "Email verification is not configured. Contact support or try again later.",
        });
      }
      console.error("Could not send employer verification email:", error);
      return res.status(502).json({
        success: false,
        message: "Could not send the verification email. Please try again later.",
      });
    }

    return res.status(200).json({ success: true, sent: true });
  } catch (error) {
    console.error("Could not start employer email verification:", error);
    return res.status(500).json({
      success: false,
      message: "Could not start email verification.",
    });
  }
};

export const verifyEmployerEmail = async (req, res) => {
  const token = req.body?.token;
  if (typeof token !== "string" || !/^[a-f0-9]{64}$/i.test(token)) {
    return res.status(400).json({
      success: false,
      message: "Invalid or expired verification link.",
    });
  }

  try {
    const now = new Date();
    const verification = await EmployerEmailVerification.findOneAndUpdate(
      {
        tokenHash: hashVerificationToken(token),
        status: "pending",
        expiresAt: { $gt: now },
      },
      {
        $set: {
          status: "verified",
          verifiedAt: now,
          expiresAt: new Date(now.getTime() + verifiedEmailLifetimeMs),
        },
        $unset: { tokenHash: "" },
      },
      { new: true }
    );

    if (!verification) {
      return res.status(400).json({
        success: false,
        message: "This verification link is invalid or has expired.",
      });
    }

    return res.status(200).json({
      success: true,
      email: verification.email,
      domain: verification.domain,
    });
  } catch (error) {
    console.error("Could not verify employer email:", error);
    return res.status(500).json({
      success: false,
      message: "Could not verify the email address.",
    });
  }
};

export const checkEmployerEmailVerification = async (req, res) => {
  const email =
    typeof req.body?.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";
  const domain = normalizeOrganizationDomain(req.body?.domain || "");

  if (!email || !domain || !isOrganizationEmail(email, domain)) {
    return res.status(400).json({
      success: false,
      message: "Enter an organization email matching the organization domain.",
    });
  }

  try {
    const verification = await EmployerEmailVerification.findOne({
      email,
      domain,
      status: "verified",
      expiresAt: { $gt: new Date() },
    }).select("_id");

    return res.status(200).json({
      success: true,
      verified: Boolean(verification),
    });
  } catch (error) {
    console.error("Could not check employer email verification:", error);
    return res.status(500).json({
      success: false,
      message: "Could not check email verification.",
    });
  }
};

const serializeUserProfile = (user, profile) => {
  const profileData = profile?.toObject?.() ?? profile ?? {};

  return {
    ...user,
    ...profileData,
    userId: user._id,
    username: profileData.username || user.full_name,
    email: profileData.email || user.email,
    feature_selection: user.feature_selection,
  };
};

const userSignup = async (req, res) => {
  try {
    const {
      first_name,
      last_name,
      email: rawEmail,
      password,
      phone_number,
      user,
      profile: rawProfile,
    } = req.body;
    const email =
      typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
    const full_name = `${first_name || ""} ${last_name || ""}`.trim();

    if (!email || !full_name || !phone_number || !password || !user) {
      return res
        .status(401)
        .json({ status: 401, message: "Fill all the fields" });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        status: 400,
        message: "Enter a valid email address.",
      });
    }

    if (!["employer", "job-seeker"].includes(user)) {
      return res.status(400).json({
        status: 400,
        message: "Choose either an employer or job seeker profile.",
      });
    }

    let profileDetails;
    try {
      profileDetails =
        typeof rawProfile === "string" ? JSON.parse(rawProfile) : rawProfile;
    } catch {
      return res.status(400).json({
        status: 400,
        message: "Profile details must be valid JSON.",
      });
    }

    if (
      !profileDetails ||
      typeof profileDetails !== "object" ||
      Array.isArray(profileDetails) ||
      Object.values(profileDetails).some((value) => typeof value !== "string")
    ) {
      return res.status(400).json({
        status: 400,
        message: "Profile details must contain valid text fields.",
      });
    }

    const uploadedFiles = req.files || {};
    if (
      (user === "employer" && uploadedFiles.resume?.length) ||
      (user === "job-seeker" &&
        (uploadedFiles.organizationLogo?.length ||
          uploadedFiles.gstinDocument?.length ||
          uploadedFiles.panDocument?.length ||
          uploadedFiles.patentCertificateDocument?.length))
    ) {
      return res.status(400).json({
        status: 400,
        message: "Uploaded files do not match the selected account type.",
      });
    }

    const resumePath = getUploadedFilePath(uploadedFiles.resume?.[0]);
    const organizationLogoPath = getUploadedFilePath(
      uploadedFiles.organizationLogo?.[0]
    );
    const gstinDocumentPath = getUploadedFilePath(
      uploadedFiles.gstinDocument?.[0]
    );
    const panDocumentPath = getUploadedFilePath(uploadedFiles.panDocument?.[0]);
    const patentCertificateDocumentPath = getUploadedFilePath(
      uploadedFiles.patentCertificateDocument?.[0]
    );
    const organizationDomain = normalizeOrganizationDomain(
      profileDetails.domain || ""
    );
    const addressLine1 = profileDetails.address_line_1?.trim();
    const addressLine2 = profileDetails.address_line_2?.trim();
    const city = profileDetails.city?.trim();
    const state = profileDetails.state?.trim();
    const postalCode = profileDetails.postal_code?.trim();
    const country = profileDetails.country?.trim();
    const organizationAddress = [
      addressLine1,
      addressLine2,
      city,
      state,
      postalCode,
      country,
    ]
      .filter(Boolean)
      .join(", ");
    const officialContactPhone =
      profileDetails.official_contact_phone?.trim();
    const employerDetails = {
      organizationName: profileDetails.organization_name?.trim(),
      domain: organizationDomain,
      gstin: profileDetails.gstin?.trim(),
      gstinDocument: gstinDocumentPath,
      pan: profileDetails.pan?.trim(),
      panDocument: panDocumentPath,
      patentCertificateNumber:
        profileDetails.patent_certificate_number?.trim(),
      patentCertificateUrl: profileDetails.patent_certificate_url?.trim(),
      patentCertificateDocument: patentCertificateDocumentPath,
      industry: profileDetails.industry?.trim(),
      companySize: profileDetails.company_size?.trim(),
      description: profileDetails.organization_description?.trim(),
      address: organizationAddress,
      addressLine1,
      addressLine2,
      city,
      state,
      postalCode,
      country,
      contactDesignation: profileDetails.contact_designation?.trim(),
      officialContactName: full_name,
      officialContactEmail: email,
      officialContactPhone,
      organizationLogo: organizationLogoPath,
      linkedIn: profileDetails.organization_linked_in?.trim(),
    };
    const skills = (profileDetails.skills || "")
      .split(",")
      .map((skill) => skill.trim())
      .filter(Boolean);
    const preferredLocations = (profileDetails.preferred_locations || "")
      .split(",")
      .map((location) => location.trim())
      .filter(Boolean);
    const experienceYears =
      profileDetails.experience_years === "" ||
      profileDetails.experience_years === undefined
        ? undefined
        : Number(profileDetails.experience_years);

    if (
      experienceYears !== undefined &&
      (!Number.isFinite(experienceYears) || experienceYears < 0)
    ) {
      return res.status(400).json({
        status: 400,
        message: "Years of experience must be a non-negative number.",
      });
    }

    if (
      user === "employer" &&
      (!employerDetails.organizationName ||
        !employerDetails.domain ||
        !profileDetails.website?.trim() ||
        !employerDetails.industry ||
        !employerDetails.companySize ||
        !addressLine1 ||
        !city ||
        !state ||
        !postalCode ||
        !country ||
        !employerDetails.contactDesignation ||
        !/^\+?[0-9][0-9\s().-]{6,19}$/.test(officialContactPhone || "") ||
        !websiteMatchesOrganizationDomain(
          profileDetails.website,
          organizationDomain
        ))
    ) {
      return res.status(400).json({
        status: 400,
        message:
          "Complete the required organization address, website, and official contact details.",
      });
    }

    if (user === "employer") {
      if (!isOrganizationEmail(email, organizationDomain)) {
        return res.status(400).json({
          status: 400,
          message:
            "Employers must register with an email address on their organization's domain.",
        });
      }

      const verifiedEmail = await EmployerEmailVerification.findOne({
        email,
        domain: organizationDomain,
        status: "verified",
        expiresAt: { $gt: new Date() },
      }).select("_id");

      if (!verifiedEmail) {
        return res.status(403).json({
          status: 403,
          message:
            "Verify your organization's email address before creating an employer account.",
        });
      }
    }

    if (
      user === "job-seeker" &&
      (!profileDetails.desired_position?.trim() || skills.length === 0)
    ) {
      return res.status(400).json({
        status: 400,
        message: "Provide a desired position and at least one skill.",
      });
    }

    const userData = await User.findOne({
      $or: [{ email }, { phone_number }],
    });

    if (userData) {
      return res.status(409).json({
        status: 409,
        message: "Email or Contact Number already exists.",
      });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    const users = new User({
      full_name,
      email,
      phone_number,
      password: hashedPassword,
      feature_selection: user,
      email_verified: user === "employer",
    });

    await users.save();

    const jobSeekerDetails = {
      academicDetails: {
        degree: profileDetails.degree?.trim(),
        fieldOfStudy: profileDetails.field_of_study?.trim(),
        institution: profileDetails.institution?.trim(),
        graduationYear: profileDetails.graduation_year?.trim(),
      },
      experienceDetails: {
        years: experienceYears,
        summary: profileDetails.experience_details?.trim(),
      },
      skills,
      desiredPosition: profileDetails.desired_position?.trim(),
      preferredLocations,
      expectedSalary: profileDetails.expected_salary?.trim(),
      employmentType: profileDetails.employment_type?.trim(),
      availability: profileDetails.availability?.trim(),
      linkedIn: profileDetails.linkedin?.trim(),
      portfolio: profileDetails.portfolio?.trim(),
    };
    const savedProfile = await UserProfile.create({
      userId: users._id,
      username: users.full_name,
      email: users.email,
      profileType: user,
      ...(user === "employer"
        ? {
            employerDetails,
            company: employerDetails.organizationName,
            website: profileDetails.website.trim(),
            location: organizationAddress,
            jobTitle: employerDetails.contactDesignation,
            bio: employerDetails.description,
            profile_img: organizationLogoPath,
            linkedIn: employerDetails.linkedIn,
          }
        : {
            jobSeekerDetails,
            jobTitle: jobSeekerDetails.desiredPosition,
            location: preferredLocations[0],
            yearsOfExperience: jobSeekerDetails.experienceDetails.years,
            techStack: skills,
            availabilityStatus: jobSeekerDetails.availability,
            resume: resumePath,
          }),
    });

    if (user === "employer") {
      await EmployerEmailVerification.deleteOne({
        email,
        domain: organizationDomain,
        status: "verified",
      });
    }

    const safeUser = users.toObject();
    delete safeUser.password;

    return res.status(200).json({
      status: 200,
      message: "Data saved successfully",
      users: safeUser,
      profile: { profileType: savedProfile.profileType },
    });
  } catch (err) {
    console.error("Signup error:", err);

    return res.status(500).json({
      status: 500,
      message: "Internal server error",
    });
  }
};


export const googleAuth = async (req, res) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader) {
      return res.status(401).json({ message: "Token missing" });
    }

    const token = authHeader.split(" ")[1];

    const ticket = await client.verifyIdToken({
      idToken: token,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    const { email, name, picture } = payload;

    let user = await User.findOne({ email });

    // 🟡 OAuth success, but onboarding not complete
    if (!user) {
      return res.status(200).json({
        success: true,
        needsOnboarding: true,
        user: {
          email,
          name,
          picture,
        },
      });
    }

    // 🟢 User exists and fully onboarded
    return res.status(200).json({
      success: true,
      needsOnboarding: false,
      user,
    });

  } catch (err) {
    console.error("Google auth error:", err);
    return res.status(401).json({
      success: false,
      message: "Invalid or expired Google token",
    });
  }
};


const userLogin = async (req, res) => {
  try {
    const { email, password } = req.body ?? {};

    if (!email || !password)
      return res
        .status(400)
        .json({ message: "Fill all the details", status: 400 });
    const user = await User.findOne({ email: email.trim().toLowerCase() });

    if (!user)
      return res.status(404).json({ message: "User not found", status: 404 });

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch)
      return res
        .status(401)
        .json({ message: "Incorrect password", status: 401 });

    const token = await jwt.sign(
      { userid: user._id, username: user.full_name, email: user.email },
      process.env.SECRET_KEY
    );

    return res.status(200).json({
      message: "login successful",
      status: 200,
      token: token,
    });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message, status: 500, success: false });
  }
};

export const getUserDashboard = async (req, res) => {

  const user = await User.findById(req.user.userid)

  return res.status(200).json({ feature_selection: user.feature_selection })
}


export const getUserProfile = async (req, res) => {
  try {
    const { userid } = req.user ?? {};
    if (!userid)
      return res.status(401).json({
        success: false,
        message: "Session expired. Please login again",
      });

    const user = await User.findById(userid).select("-password").lean();
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const profile = await UserProfile.findOne({ userId: user._id }).lean();

    return res.status(200).json({
      success: true,
      data: serializeUserProfile(user, profile),
    });
  } catch (err) {
    return res
      .status(500)
      .json({ message: err.message, success: false, status: 500 });
  }
};

export const updateUserProfile = async (req, res) => {
  try {
    const { userId } = req.params;

    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid or missing userId. Please login again.",
      });
    }
    if (String(req.user?.userid) !== String(userId)) {
      return res.status(403).json({
        success: false,
        message: "You can only update your own profile.",
      });
    }

    const findUser = await User.findById(userId).select("-password").lean();

    if (!findUser) {
      return res
        .status(404)
        .json({ success: false, message: "User not found" });
    }

    const {
      techStack,
      bio,
      location,
      website,
      github,
      linkedIn,
      jobTitle,
      company,
      yearsOfExperience,
      availabilityStatus,
    } = req.body;

    let parsedTechStack = [];
    try {
      parsedTechStack = JSON.parse(techStack || "[]");
    } catch {
      return res.status(400).json({
        success: false,
        message: "Tech stack data is invalid.",
      });
    }
    if (
      !Array.isArray(parsedTechStack) ||
      parsedTechStack.some((item) => typeof item !== "string")
    ) {
      return res.status(400).json({
        success: false,
        message: "Tech stack data is invalid.",
      });
    }

    const profile_img = getUploadedFilePath(req.files?.image?.[0]);
    const resume = getUploadedFilePath(req.files?.resume?.[0]);
    const removeProfileImage = req.body.removeProfileImage === "true";

    const updatedProfile = await UserProfile.findOneAndUpdate(
      { userId },
      {
        $set: {
          userId,
          username: findUser.full_name,
          email: findUser.email,
          techStack: parsedTechStack,
          bio: bio ? bio : null,
          location: location ? location : null,
          website: website ? website : null,
          github: github ? github : null,
          linkedIn: linkedIn ? linkedIn : null,
          jobTitle: jobTitle ? jobTitle : null,
          company: company ? company : null,
          yearsOfExperience: yearsOfExperience ? yearsOfExperience : null,
          availabilityStatus: availabilityStatus ? availabilityStatus : null,
          ...(resume && { resume }),
          ...(removeProfileImage
            ? { profile_img: "" }
            : profile_img
              ? { profile_img }
              : {}),
        },
      },
      { new: true, upsert: true, returnDocument: "after" }
    );

    return res.status(200).json({
      success: true,
      message: "User Data updated successfully!",
      data: serializeUserProfile(findUser, updatedProfile),
    });
  } catch (err) {
    return res.status(500).json({ success: false, message: err.message });
  }
};

export { userSignup, userLogin };
