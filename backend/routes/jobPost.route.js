import express from "express";
import {
  createJobPost,
  // deleteJobPost,
  getAllJobPosts,
  getApplicantResume,
  getAppliedJobsByCandidate,
  getEmployerJobApplications,
  getJobsEmployerPanel,
  getMyEmployerJobs,
  getMyJobApplications,
  getSentJobApplication,
  markEmployerApplicationViewed,
  sentJobApplicationController,
  updateJobApplicationStatus,
} from "../controllers/jobPost.controller.js";
import { auth } from "../middlewares/auth.middleware.js";
import { applicationResumeUpload } from "../middlewares/fileUpload.multer.js";

const router = express.Router();

// router.use(auth)

// POST create job post
router.post("/create-jobs/:userId", createJobPost);
router.get("/admin/job/posted", auth, getMyEmployerJobs)
//GET job posted by employer in employer paner
router.get('/admin/job/posted/:userId', getJobsEmployerPanel)


// DELETE job post
// router.delete("/jobs/:jobPostId", deleteJobPost);

//Job Seeker
//POST sent job application
const handleApplicationResume = (req, res, next) => {
  applicationResumeUpload.single("resume")(req, res, (error) => {
    if (error) {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }
    return next();
  });
};

router.post('/job-applications', auth, handleApplicationResume, sentJobApplicationController)
router.get('/job-applications/mine', auth, getMyJobApplications)
router.get('/job-applications/jobs/:jobId', auth, getEmployerJobApplications)
router.post('/job-applications/:applicationId/view', auth, markEmployerApplicationViewed)
router.get('/job-applications/:applicationId/resume', auth, getApplicantResume)
router.patch('/job-applications/:applicationId/status', auth, updateJobApplicationStatus)

// GET all job posts
router.post("/jobs", auth,getAllJobPosts);

// GET jobs by userId
router.get("/jobs/user/:userId", getAppliedJobsByCandidate);

//GET all sent jobs application
router.get('/get-job-applications/:userId', getSentJobApplication)


export default router;
