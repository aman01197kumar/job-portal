import mongoose from "mongoose";

const employerDetailsSchema = new mongoose.Schema(
  {
    organizationName: String,
    domain: String,
    gstin: String,
    gstinDocument: String,
    pan: String,
    panDocument: String,
    patentCertificateNumber: String,
    patentCertificateUrl: String,
    patentCertificateDocument: String,
    industry: String,
    companySize: String,
    description: String,
    address: String,
    addressLine1: String,
    addressLine2: String,
    city: String,
    state: String,
    postalCode: String,
    country: String,
    contactDesignation: String,
    officialContactName: String,
    officialContactEmail: String,
    officialContactPhone: String,
    organizationLogo: String,
    linkedIn: String,
  },
  { _id: false }
);

const jobSeekerDetailsSchema = new mongoose.Schema(
  {
    academicDetails: {
      degree: String,
      fieldOfStudy: String,
      institution: String,
      graduationYear: String,
    },
    experienceDetails: {
      years: Number,
      summary: String,
    },
    skills: [String],
    desiredPosition: String,
    preferredLocations: [String],
    expectedSalary: String,
    employmentType: String,
    availability: String,
    linkedIn: String,
    portfolio: String,
  },
  { _id: false }
);

const userProfile = mongoose.Schema({
  userId: {
    type: mongoose.Types.ObjectId,
    ref: "User",
    required: true,
    index: true,
  },
  username: {
    type: String,
  },
  email: {
    type: String,
  },
  techStack: {
    type: Object,
  },
  resume: {
    type: String,
  },

  profile_img: {
    type: String,
  },
  bio: {
    type: String,
  },
  location: {
    type: String,
  },
  website: {
    type: String,
  },
  github: {
    type: String,
  },
  linkedIn: {
    type: String,
  },
  jobTitle: {
    type: String,
  },
  company: {
    type: String,
  },
  yearsOfExperience: {
    type: Number,
  },
  availabilityStatus: {
    type: String,
  },
  profileType: {
    type: String,
    enum: ["employer", "job-seeker"],
  },
  employerDetails: {
    type: employerDetailsSchema,
  },
  jobSeekerDetails: {
    type: jobSeekerDetailsSchema,
  },
});

export const UserProfile = mongoose.model("UserProfile", userProfile);
