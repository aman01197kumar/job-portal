import { JobPost } from "../models/jobPost.schema.js";
import mongoose from "mongoose";
import { APPLIEDJOBS } from "../models/appliedJobs.schema.js";
import { User } from "../models/user.schema.js";
import { UserProfile } from "../models/userProfile.schema.js";
import path from "node:path";
import { existsSync, unlinkSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createNotification, notifyJobPosting } from "../utils/notificationService.js";
import {
  closeRejectedApplicationConversation,
  getOrCreateConversation,
} from "../utils/messagingService.js";

const APPLICATION_STATUSES = [
  "Applied",
  "Viewed",
  "Shortlisted",
  "Interview",
  "Offer",
  "Rejected",
];
const EXPERIENCE_LEVELS = ["Fresher", "1-3 years", "3-5 years", "5+ years"];
const backendRoot = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);
const privateApplicationResumes = path.join(
  backendRoot,
  "private_uploads",
  "application_resumes"
);
const legacyResumesDirectory = path.join(backendRoot, "uploads", "resume");
const discardApplicationResume = (req) => {
  if (req.file?.path && existsSync(req.file.path)) {
    unlinkSync(req.file.path);
  }
};

const rejectApplication = (req, res, status, message) => {
  discardApplicationResume(req);
  return res.status(status).json({ success: false, message });
};

export const createJobPost = async (req, res) => {
  try {
    const { userId } = req.params;
    const { organisation_name, job_profile, ctc, job_location, job_type, job_description } = req.body;

    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ message: "Please login again" });
    }
    if (!organisation_name || !job_profile || !ctc || !job_location || !job_type || !job_description)
      return res.status(400).json({ success: false, message: 'Please fill all the fields' })

    if (organisation_name.length < 4)
      return res.status(400).json({ success: false, message: 'Please add Organisation Name' })

    if (Number(ctc) < 100000)
      return res.status(400).json({ success: false, message: 'CTC cannot be less than 100000' })

    const newJob = new JobPost({
      userId,
      organisation_name,
      job_profile,
      ctc,
      job_location,
      job_type,
      job_description
    })

    await newJob.save()

    try {
      await notifyJobPosting(newJob);
    } catch (notificationError) {
      console.error("Failed to notify users about new job:", notificationError);
    }

    return res.status(200).json({ success: true, message: 'new job generated', newJob })
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};



// Get all Job Posts
export const getAllJobPosts = async (req, res) => {
  try {
    const userId = req.user.userid;

    // Validate userId
    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ message: "Invalid or missing userid" });
    }

    // Get all jobIds user has applied to
    const appliedJobIds = await APPLIEDJOBS.find({ userId }).distinct("jobId");

    let filteredJobs;

    if (appliedJobIds.length === 0) {
      // If user hasn't applied anywhere, show all jobs
      filteredJobs = await JobPost.find();
    } else {
      // Show jobs that are *not* in appliedJobIds → DIFFERENCE
      filteredJobs = await JobPost.find({ _id: { $nin: appliedJobIds } });
    }

    return res.status(200).json({
      success: true,
      totalJobs: filteredJobs.length,
      message:
        appliedJobIds.length === 0
          ? "No jobs applied yet — showing all jobs"
          : "Showing jobs not yet applied",
      data: filteredJobs,
    });
  } catch (error) {
    console.error("❌ Error fetching jobs:", error);
    res.status(500).json({ success: false, message: error.message });
  }
};

//GET ALL JOBS IN EMPLOYER PANEL
export const getJobsEmployerPanel = async (req, res) => {
  try {
    const { userId } = req.params
    if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ message: "Invalid or missing userId. Please login again" });
    }
    const fetchJobs = await JobPost.find({ userId })

    if (!fetchJobs)
      return res.status(404).json({ message: 'No jobs posted yet!!', success: false })

    return res.status(200).json({ message: 'jobs fetched successfully!', data: fetchJobs })
  }
  catch (err) {
    return res.status(500).json({ message: err.message, success: false })
  }
}

export const getMyEmployerJobs = async (req, res) => {
  try {
    const jobs = await JobPost.find({ userId: req.user.userid })
      .sort({ createdAt: -1 })
      .lean();
    const data = await Promise.all(
      jobs.map(async (job) => ({
        ...job,
        applicationsCount: await APPLIEDJOBS.countDocuments({ jobId: job._id }),
      }))
    );
    return res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Could not load employer jobs:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Get Job Applications by a candidate
export const getAppliedJobsByCandidate = async (req, res) => {
  try {
    const { userId } = req.params;

    const jobPosts = await APPLIEDJOBS.find({ userId })
      .select("-resume -skills -aboutApplicant -experienceLevel -currentRole -coverLetter")
      .populate("userId", "full_name email");

    if (!jobPosts) {
      return res.status(404).json({
        success: false,
        message: "No applications found for this user.",
      });
    }
    res.status(200).json({ success: true, data: jobPosts });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

// Delete a Job Post (optional)
// export const deleteJobPost = async (req, res) => {
//   try {
//     const { jobPostId } = req.params;
//     const { jobIndex } = req.body;

//     const jobPost = await JobApplication.findById(jobPostId);

//     if (!jobPost) {
//       return res
//         .status(404)
//         .json({ success: false, message: "Job post not found" });
//     }

//     if (jobIndex < 0 || jobIndex >= jobPost.jobs.length) {
//       return res
//         .status(400)
//         .json({ success: false, message: "Invalid job index" });
//     }

//     // Remove the job at the specific index
//     jobPost.jobs.splice(jobIndex, 1);
//     await jobPost.save();

//     res
//       .status(200)
//       .json({ success: true, message: "Job deleted successfully" });
//   } catch (error) {
//     res.status(500).json({ success: false, message: error.message });
//   }
// }
export const sentJobApplicationController = async (req, res) => {
  try {
    const userId = req.user?.userid;
    const {
      jobId,
      skills: submittedSkills,
      aboutApplicant: submittedAbout = "",
      experienceLevel: submittedExperienceLevel = "",
      currentRole: submittedCurrentRole = "",
      coverLetter: submittedCoverLetter = "",
    } = req.body ?? {};

    // 🧩 Validate userId
    if (!userId) {
      return rejectApplication(req, res, 401, "Unauthorized. Please login again.");
    }

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return rejectApplication(req, res, 400, "Invalid userId. Please login again.");
    }

    const applicant = await User.findById(userId).select("feature_selection");
    if (!applicant) {
      return rejectApplication(req, res, 404, "Applicant account not found.");
    }
    if (!["job-seeker", "job seeker"].includes(applicant.feature_selection?.toLowerCase())) {
      return rejectApplication(req, res, 403, "Only job seekers can apply to jobs.");
    }

    // 🧩 Validate jobId
    if (!jobId || !mongoose.Types.ObjectId.isValid(jobId)) {
      return rejectApplication(req, res, 400, "Invalid or missing jobId.");
    }

    // 🧩 Check if the job exists in JobPost collection
    const jobExists = await JobPost.findById(jobId);
    if (!jobExists) {
      return rejectApplication(req, res, 404, "Job not found.");
    }

    if (!req.file) {
      return rejectApplication(req, res, 400, "A resume is required to apply.");
    }

    const skills = typeof submittedSkills === "string"
      ? [...new Set(submittedSkills.split(/[,\n]/).map((skill) => skill.trim()).filter(Boolean))]
      : [];
    if (!skills.length || skills.length > 50 || skills.some((skill) => skill.length > 60)) {
      return rejectApplication(req, res, 400, "Enter between 1 and 50 valid skills.");
    }

    if (
      typeof submittedExperienceLevel !== "string" ||
      (submittedExperienceLevel &&
        !EXPERIENCE_LEVELS.includes(submittedExperienceLevel))
    ) {
      return rejectApplication(req, res, 400, "Choose a valid experience level.");
    }

    if (
      typeof submittedAbout !== "string" ||
      typeof submittedCurrentRole !== "string" ||
      typeof submittedCoverLetter !== "string" ||
      submittedAbout.length > 5000 ||
      submittedCurrentRole.length > 120 ||
      submittedCoverLetter.length > 10000
    ) {
      return rejectApplication(
        req,
        res,
        400,
        "One or more application fields are too long or invalid."
      );
    }

    // 🧩 Check if user already applied for this job
    const alreadyApplied = await APPLIEDJOBS.findOne({ userId, jobId });
    if (alreadyApplied) {
      return rejectApplication(
        req,
        res,
        400,
        "You have already applied for this job."
      );
    }

    // 🧩 Create a new applied job record
    const newApplication = new APPLIEDJOBS({
      userId,
      jobId,
      organisation_name: jobExists.organisation_name,
      job_profile: jobExists.job_profile,
      ctc: jobExists.ctc,
      job_location: jobExists.job_location,
      job_type: jobExists.job_type,
      description: jobExists.job_description,
      resume: path.relative(backendRoot, req.file.path).replace(/\\/g, "/"),
      skills,
      aboutApplicant: submittedAbout.trim(),
      experienceLevel: submittedExperienceLevel,
      currentRole: submittedCurrentRole.trim(),
      coverLetter: submittedCoverLetter.trim(),
      applicationStatus: "Applied",
      statusHistory: [{ status: "Applied", changedAt: new Date(), changedBy: userId }],
    });

    await newApplication.save();

    try {
      await createNotification({
        userId: jobExists.userId,
        actorId: userId,
        type: "job_application",
        title: "New job application",
        body: `A candidate applied for ${jobExists.job_profile}`,
        entityId: newApplication._id,
        metadata: { jobId: jobExists._id, applicationId: newApplication._id },
      });
    } catch (notificationError) {
      console.error("Failed to notify employer about job application:", notificationError);
    }

    return res.status(201).json({
      success: true,
      message: "Application sent successfully!",
      data: newApplication,
    });

  } catch (error) {
    discardApplicationResume(req);
    console.error("❌ Error while sending application:", error);
    return res.status(500).json({
      success: false,
      message: "Internal server error: " + error.message,
    });
  }
};

export const getMyJobApplications = async (req, res) => {
  try {
    const applications = await APPLIEDJOBS.find({ userId: req.user.userid })
      .select("-resume")
      .sort({ appliedOn: -1 })
      .lean();
    return res.status(200).json({ success: true, data: applications });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getEmployerJobApplications = async (req, res) => {
  try {
    const { jobId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(jobId)) {
      return res.status(400).json({ success: false, message: "Invalid job ID" });
    }

    const job = await JobPost.findOne({ _id: jobId, userId: req.user.userid }).lean();
    if (!job) {
      return res.status(404).json({ success: false, message: "Job not found" });
    }

    const applications = await APPLIEDJOBS.find({ jobId })
      .populate("userId", "full_name email")
      .sort({ appliedOn: -1 })
      .lean();
    const candidateIds = applications
      .map((application) => application.userId?._id)
      .filter(Boolean);
    const profiles = await UserProfile.find({ userId: { $in: candidateIds } })
      .select("userId bio location jobTitle resume")
      .lean();
    const profileByUserId = new Map(
      profiles.map((profile) => [String(profile.userId), profile])
    );

    const data = applications.map((application) => {
      const candidate = application.userId;
      const profile = profileByUserId.get(String(candidate?._id));
      const { resume, ...applicationDetails } = application;
      return {
        ...applicationDetails,
        applicationStatus: application.applicationStatus || "Applied",
        statusHistory:
          application.statusHistory?.length
            ? application.statusHistory
            : [{ status: "Applied", changedAt: application.appliedOn }],
        candidate: candidate
          ? {
              _id: candidate._id,
              full_name: candidate.full_name,
              email: candidate.email,
              bio: profile?.bio || "",
              location: profile?.location || "",
              jobTitle: profile?.jobTitle || "",
            }
          : null,
        resumeAvailable: Boolean(resume || profile?.resume),
      };
    });

    return res.status(200).json({
      success: true,
      job: {
        _id: job._id,
        job_profile: job.job_profile,
        organisation_name: job.organisation_name,
      },
      data,
    });
  } catch (error) {
    console.error("Could not load employer job applications:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

const getEmployerApplication = async (applicationId, employerId) => {
  if (!mongoose.Types.ObjectId.isValid(applicationId)) {
    return { error: { status: 400, message: "Invalid application ID" } };
  }

  const application = await APPLIEDJOBS.findById(applicationId);
  if (!application) {
    return { error: { status: 404, message: "Application not found" } };
  }

  const job = await JobPost.findOne({
    _id: application.jobId,
    userId: employerId,
  });
  if (!job) {
    return { error: { status: 404, message: "Application not found" } };
  }

  return { application, job };
};

export const markEmployerApplicationViewed = async (req, res) => {
  try {
    const result = await getEmployerApplication(
      req.params.applicationId,
      req.user.userid
    );
    if (result.error) {
      return res
        .status(result.error.status)
        .json({ success: false, message: result.error.message });
    }

    let { application } = result;
    const { job } = result;
    const firstView = await APPLIEDJOBS.findOneAndUpdate(
      { _id: application._id, applicationViewedAt: null },
      { $set: { applicationViewedAt: new Date() } },
      { new: true }
    );
    if (firstView) {
      application = firstView;
      if (!application.applicationStatus || application.applicationStatus === "Applied") {
        const statusUpdate = await APPLIEDJOBS.findOneAndUpdate(
          {
            _id: application._id,
            applicationStatus: { $in: ["Applied", null] },
          },
          {
            $set: { applicationStatus: "Viewed" },
            $push: {
              statusHistory: {
                status: "Viewed",
                changedAt: application.applicationViewedAt,
                changedBy: req.user.userid,
              },
            },
          },
          { new: true }
        );
        if (statusUpdate) application = statusUpdate;
      }

      try {
        await createNotification({
          userId: application.userId,
          actorId: req.user.userid,
          type: "job_application",
          title: "Application viewed",
          body: `${job.organisation_name} viewed your application`,
          entityId: application._id,
        });
      } catch (notificationError) {
        console.error("Failed to notify candidate about application view:", notificationError);
      }
    } else {
      application = await APPLIEDJOBS.findById(application._id);
    }

    const candidate = await UserProfile.findOne({ userId: application.userId })
      .select("resume")
      .lean();
    const { resume, ...applicationData } = application.toObject();
    return res.status(200).json({
      success: true,
      data: {
        ...applicationData,
        resumeAvailable: Boolean(resume || candidate?.resume),
      },
    });
  } catch (error) {
    console.error("Could not record application view:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const getApplicantResume = async (req, res) => {
  try {
    const result = await getEmployerApplication(
      req.params.applicationId,
      req.user.userid
    );
    if (result.error) {
      return res
        .status(result.error.status)
        .json({ success: false, message: result.error.message });
    }

    let { application } = result;
    const { job } = result;
    const profile = await UserProfile.findOne({ userId: application.userId });
    const savedResumePath = application.resume
      ? path.resolve(backendRoot, application.resume)
      : profile?.resume
        ? path.resolve(backendRoot, profile.resume)
        : null;
    const resumeDirectory = application.resume
      ? privateApplicationResumes
      : legacyResumesDirectory;
    if (
      !savedResumePath ||
      path.dirname(savedResumePath) !== resumeDirectory ||
      !existsSync(savedResumePath)
    ) {
      return res.status(404).json({ success: false, message: "Candidate has not uploaded a resume" });
    }

    const firstView = await APPLIEDJOBS.findOneAndUpdate(
      { _id: application._id, resumeViewedAt: null },
      { $set: { resumeViewedAt: new Date() } },
      { new: true }
    );
    if (firstView) {
      application = firstView;
      try {
        await createNotification({
          userId: application.userId,
          actorId: req.user.userid,
          type: "job_application",
          title: "Resume viewed",
          body: `${job.organisation_name} viewed your resume`,
          entityId: application._id,
        });
      } catch (notificationError) {
        console.error("Failed to notify candidate about resume view:", notificationError);
      }
    } else {
      application = await APPLIEDJOBS.findById(application._id);
    }

    res.type(path.extname(savedResumePath));
    return res.download(savedResumePath, path.basename(savedResumePath), (error) => {
      if (error && !res.headersSent) {
        console.error("Could not send applicant resume:", error);
        res.status(500).json({ success: false, message: "Could not download this resume." });
      }
    });
  } catch (error) {
    console.error("Could not record resume view:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

export const updateJobApplicationStatus = async (req, res) => {
  try {
    const status = req.body?.status;
    if (!APPLICATION_STATUSES.includes(status) || status === "Applied") {
      return res.status(400).json({
        success: false,
        message: "Choose a valid application status.",
      });
    }

    const result = await getEmployerApplication(
      req.params.applicationId,
      req.user.userid
    );
    if (result.error) {
      return res
        .status(result.error.status)
        .json({ success: false, message: result.error.message });
    }

    const { application, job } = result;
    if (
      application.applicationStatus === "Rejected" &&
      status !== "Rejected"
    ) {
      return res.status(409).json({
        success: false,
        message: "A rejected application cannot be reopened.",
      });
    }

    if (status === "Rejected" && application.applicationStatus !== "Rejected") {
      await getOrCreateConversation(
        req.user.userid,
        application.userId,
        {
          jobId: job._id,
          jobTitle: application.job_profile || job.job_profile,
          companyName: job.organisation_name,
        },
        true
      );
    }

    if (application.applicationStatus !== status) {
      const changedAt = new Date();
      application.applicationStatus = status;
      application.statusHistory.push({
        status,
        changedAt,
        changedBy: req.user.userid,
      });
      await application.save();

      try {
        await createNotification({
          userId: application.userId,
          actorId: req.user.userid,
          type: "job_application",
          title: "Application status updated",
          body: `${job.organisation_name} updated your application status to ${status}`,
          entityId: application._id,
        });
      } catch (notificationError) {
        console.error("Failed to notify candidate about application status:", notificationError);
      }
    }

    if (status === "Rejected") {
      await closeRejectedApplicationConversation({
        employerId: req.user.userid,
        candidateId: application.userId,
        jobId: job._id,
        applicationId: application._id,
        jobTitle: application.job_profile || job.job_profile,
        companyName: job.organisation_name,
      });
    }

    const applicationData = application.toObject();
    delete applicationData.resume;
    return res.status(200).json({ success: true, data: applicationData });
  } catch (error) {
    console.error("Could not update application status:", error);
    return res.status(500).json({ success: false, message: error.message });
  }
};




export const getSentJobApplication = async (req, res) => {
  const { userId } = req.params;

  if (!userId || !mongoose.Types.ObjectId.isValid(userId)) {
    return res.status(400).json({ message: "Invalid or missing userId" });
  }

  try {
    const userApplications = await APPLIEDJOBS.find({ userId })
      .select("-resume -skills -aboutApplicant -experienceLevel -currentRole -coverLetter")
      .lean();
    if (!userApplications.length) {
      return res.status(200).json({
        success: true,
        status: 200,
        message: "No applications found for this user.",
        data: [],
      });
    }

    res.status(200).json({
      success: true,
      data: userApplications,
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message, status: 500 });
  }
};
