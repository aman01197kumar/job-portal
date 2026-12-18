import mongoose from "mongoose";

const appliedJobsSchema = mongoose.Schema({
    userId: {
        type: mongoose.Schema.ObjectId,
        ref: "User",
        required: true,
    },
    jobId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "JobPost",
        required: true
    },
    organisation_name: {
        type: String,
        required: true
    },
    job_profile: {
        type: String,
        required: true
    },
    ctc: {
        type: String,
        required: true
    },
    description: {
        type: String,
        required: true
    },
    job_location: {
        type: String,

    },
    job_type: {
        type: String,

    },
    resume: {
        type: String,
        default: "",
    },
    skills: {
        type: [String],
        default: [],
    },
    aboutApplicant: {
        type: String,
        default: "",
    },
    experienceLevel: {
        type: String,
        default: "",
    },
    currentRole: {
        type: String,
        default: "",
    },
    coverLetter: {
        type: String,
        default: "",
    },
    appliedOn: {
        type: Date,
        default: Date.now
    },
    applicationStatus: {
        type: String,
        enum: ["Applied", "Viewed", "Shortlisted", "Interview", "Offer", "Rejected"],
        default: "Applied",
    },
    statusHistory: [{
        status: {
            type: String,
            enum: ["Applied", "Viewed", "Shortlisted", "Interview", "Offer", "Rejected"],
            required: true,
        },
        changedAt: { type: Date, default: Date.now, required: true },
        changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    }],
    applicationViewedAt: {
        type: Date,
        default: null,
    },
    resumeViewedAt: {
        type: Date,
        default: null,
    }

})

export const APPLIEDJOBS = mongoose.model("APPLIEDJOBS", appliedJobsSchema)