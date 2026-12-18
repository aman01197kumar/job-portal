import express from "express";
import {
  getUserDashboard,
  getUserProfile,
  googleAuth,
  checkEmployerEmailVerification,
  sendEmployerEmailVerification,
  updateUserProfile,
  userLogin,
  userSignup,
  verifyEmployerEmail,
} from "../controllers/user.controller.js";
import { signupUpload, upload } from "../middlewares/fileUpload.multer.js";
import { auth } from "../middlewares/auth.middleware.js";

export const user_router = express.Router();

const signupFileFields = signupUpload.fields([
  { name: "resume", maxCount: 1 },
  { name: "organizationLogo", maxCount: 1 },
  { name: "gstinDocument", maxCount: 1 },
  { name: "panDocument", maxCount: 1 },
  { name: "patentCertificateDocument", maxCount: 1 },
]);

const handleSignupFiles = (req, res, next) => {
  signupFileFields(req, res, (error) => {
    if (error) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }
    return next();
  });
};

const profileFileFields = upload.fields([
  { name: "image", maxCount: 1 },
  { name: "resume", maxCount: 1 },
]);

const handleProfileFiles = (req, res, next) => {
  profileFileFields(req, res, (error) => {
    if (error) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }
    return next();
  });
};

const ensureOwnProfile = (req, res, next) => {
  if (String(req.user?.userid) !== String(req.params.userId)) {
    return res.status(403).json({
      success: false,
      message: "You can only update your own profile.",
    });
  }
  return next();
};

user_router.post(
  "/send-employer-email-verification",
  sendEmployerEmailVerification
);
user_router.post("/verify-employer-email", verifyEmployerEmail);
user_router.post(
  "/check-employer-email-verification",
  checkEmployerEmailVerification
);
user_router.post(
  "/signup",
  handleSignupFiles,
  userSignup
);
// user_router.post("/login", userLogin);
user_router.post("/login",userLogin);
user_router.get('/google-auth', googleAuth)


//app level middleware
user_router.use(auth)

user_router.get('/dashboard',getUserDashboard)
user_router.get('/get-user-details', getUserProfile)
user_router.put(
  "/update-user-profile/:userId",
  ensureOwnProfile,
  handleProfileFiles,
  updateUserProfile
);
