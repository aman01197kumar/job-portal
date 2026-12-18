import { useCallback, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BriefcaseBusiness,
  FileText,
  LoaderCircle,
  MessageSquare,
  UserRound,
} from "lucide-react";
import EmployerHeader from "../../layouts/EmployerHeader";
import {
  getApplicantResume,
  getEmployerJobApplications,
  getEmployerJobs,
  markApplicationViewed,
  updateJobApplicationStatus,
} from "../../services/api";

const APPLICATION_STATUSES = [
  "Viewed",
  "Shortlisted",
  "Interview",
  "Offer",
  "Rejected",
];

const EmployerApplicantsOverview = ({ token }) => {
  const navigate = useNavigate();
  const activeToken = token || localStorage.getItem("token");
  const [jobGroups, setJobGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const jobsResponse = await getEmployerJobs(activeToken);
        const jobs = jobsResponse.data.data;
        if (!Array.isArray(jobs)) {
          throw new Error("The jobs response did not contain a list.");
        }
        const groups = await Promise.all(
          jobs.map(async (job) => {
            const applicationsResponse = await getEmployerJobApplications(
              activeToken,
              job._id
            );
            return {
              ...job,
              applicants: applicationsResponse.data.data,
            };
          })
        );
        if (active) setJobGroups(groups);
      } catch (requestError) {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              requestError.message ||
              "Could not load posted jobs and applicants."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    load();
    return () => {
      active = false;
    };
  }, [activeToken]);

  return (
    <>
      <EmployerHeader />
      <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <header className="mb-6">
            <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">
              Employer workspace
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              Applicants by job
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Every job listing and its applicants, grouped together.
            </p>
          </header>

          {error && (
            <p role="alert" className="mb-5 rounded-lg bg-red-50 p-4 text-sm text-red-700">
              {error}
            </p>
          )}
          {loading ? (
            <div className="flex justify-center rounded-xl bg-white p-10 text-slate-500">
              <LoaderCircle className="h-5 w-5 animate-spin" />
            </div>
          ) : jobGroups.length ? (
            <div className="space-y-5">
              {jobGroups.map((job) => (
                <section
                  key={job._id}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
                >
                  <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5">
                    <div className="flex items-start gap-3">
                      <span className="rounded-lg bg-blue-50 p-2 text-blue-700">
                        <BriefcaseBusiness className="h-5 w-5" />
                      </span>
                      <div>
                        <h2 className="font-semibold text-slate-900">
                          {job.job_profile}
                        </h2>
                        <p className="mt-1 text-sm text-slate-600">
                          {job.organisation_name}
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-medium text-slate-700">
                      {job.applicants.length}{" "}
                      {job.applicants.length === 1 ? "applicant" : "applicants"}
                    </span>
                  </header>
                  {job.applicants.length ? (
                    <ul className="divide-y divide-slate-100">
                      {job.applicants.map((application) => (
                        <li
                          key={application._id}
                          className="flex flex-wrap items-center justify-between gap-3 px-5 py-4"
                        >
                          <div>
                            <p className="font-medium text-slate-900">
                              {application.candidate?.full_name || "Applicant"}
                            </p>
                            <p className="mt-1 text-sm text-slate-600">
                              {application.candidate?.email || "Contact details unavailable"}
                            </p>
                            <p className="mt-1 text-xs text-slate-500">
                              Status: {application.applicationStatus || "Applied"}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              navigate(`/admin/job-posted/${job._id}/applicants`)
                            }
                            className="rounded-lg border border-blue-200 px-3 py-2 text-sm font-semibold text-blue-700 hover:bg-blue-50"
                          >
                            Review applicants
                          </button>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="p-5 text-sm text-slate-500">
                      No applicants yet for this job.
                    </p>
                  )}
                </section>
              ))}
            </div>
          ) : (
            <p className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-600">
              No jobs have been posted yet.
            </p>
          )}
        </div>
      </main>
    </>
  );
};

const JobApplicantsForJob = ({ token, jobId }) => {
  const navigate = useNavigate();
  const activeToken = token || localStorage.getItem("token");
  const [job, setJob] = useState(null);
  const [applications, setApplications] = useState([]);
  const [selectedApplicationId, setSelectedApplicationId] = useState("");
  const [resumeUrls, setResumeUrls] = useState({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");

  const loadApplications = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await getEmployerJobApplications(activeToken, jobId);
      setApplications(response.data.data);
      setJob(response.data.job || null);
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Could not load applicants for this job."
      );
    } finally {
      setLoading(false);
    }
  }, [activeToken, jobId]);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  const viewApplication = async (application) => {
    setBusyId(application._id);
    setError("");
    try {
      const response = await markApplicationViewed(activeToken, application._id);
      setApplications((current) =>
        current.map((item) =>
          item._id === application._id
            ? { ...item, ...response.data.data }
            : item
        )
      );
      setSelectedApplicationId((current) =>
        current === application._id ? "" : application._id
      );
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Could not open this application."
      );
    } finally {
      setBusyId("");
    }
  };

  const viewResume = async (application) => {
    const savedUrl = resumeUrls[application._id];
    if (savedUrl) {
      window.open(savedUrl, "_blank", "noopener,noreferrer");
      return;
    }

    const resumeWindow = window.open("about:blank", "_blank");
    setBusyId(`${application._id}-resume`);
    setError("");
    try {
      const response = await getApplicantResume(activeToken, application._id);
      const url = URL.createObjectURL(response.data);
      setResumeUrls((current) => ({ ...current, [application._id]: url }));
      if (resumeWindow) {
        resumeWindow.location.href = url;
      } else {
        setError("Resume access was recorded. Allow pop-ups, then use Open resume.");
      }
    } catch (requestError) {
      resumeWindow?.close();
      let responseMessage = requestError.response?.data?.message;
      if (requestError.response?.data instanceof Blob) {
        try {
          const payload = JSON.parse(await requestError.response.data.text());
          responseMessage = payload.message;
        } catch {
          responseMessage = "";
        }
      }
      setError(
        responseMessage || "Could not open this resume."
      );
    } finally {
      setBusyId("");
    }
  };

  const changeStatus = async (application, status) => {
    setBusyId(application._id);
    setError("");
    try {
      const response = await updateJobApplicationStatus(
        activeToken,
        application._id,
        status
      );
      setApplications((current) =>
        current.map((item) =>
          item._id === application._id
            ? { ...item, ...response.data.data }
            : item
        )
      );
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          "Could not update the application status."
      );
    } finally {
      setBusyId("");
    }
  };

  return (
    <>
      <EmployerHeader />
      <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <button
            type="button"
            onClick={() => navigate("/admin/job-posted")}
            className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-blue-700 hover:text-blue-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to posted jobs
          </button>
          <header className="mb-6">
            <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">
              Applications
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              {job?.job_profile || "Job applicants"}
            </h1>
            {job?.organisation_name && (
              <p className="mt-1 text-sm text-slate-600">{job.organisation_name}</p>
            )}
          </header>

          {error && (
            <p role="alert" className="mb-5 rounded-lg bg-red-50 p-4 text-sm text-red-700">
              {error}
            </p>
          )}

          {loading ? (
            <div className="flex justify-center rounded-xl bg-white p-10 text-slate-500">
              <LoaderCircle className="h-5 w-5 animate-spin" />
            </div>
          ) : applications.length ? (
            <ul className="space-y-4">
              {applications.map((application) => {
                const candidate = application.candidate;
                const isSelected = selectedApplicationId === application._id;
                return (
                  <li
                    key={application._id}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4 p-5">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="rounded-full bg-blue-50 p-3 text-blue-700">
                          <UserRound className="h-5 w-5" />
                        </span>
                        <div className="min-w-0">
                          <h2 className="truncate font-semibold text-slate-900">
                            {candidate?.full_name || "Applicant"}
                          </h2>
                          <p className="truncate text-sm text-slate-600">
                            {candidate?.email || "Contact details unavailable"}
                          </p>
                          <p className="mt-1 text-xs text-slate-500">
                            Applied{" "}
                            {application.appliedOn
                              ? new Date(application.appliedOn).toLocaleDateString()
                              : "recently"}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <label className="sr-only" htmlFor={`status-${application._id}`}>
                          Application status
                        </label>
                        <select
                          id={`status-${application._id}`}
                          value={application.applicationStatus || "Applied"}
                          disabled={
                            busyId === application._id ||
                            application.applicationStatus === "Rejected"
                          }
                          onChange={(event) =>
                            changeStatus(application, event.target.value)
                          }
                          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 disabled:opacity-60"
                        >
                          <option value="Applied" disabled>
                            Applied (initial)
                          </option>
                          {APPLICATION_STATUSES.map((status) => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          onClick={() => viewApplication(application)}
                          disabled={busyId === application._id}
                          className="rounded-lg bg-blue-700 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-60"
                        >
                          {busyId === application._id ? "Opening…" : isSelected ? "Hide details" : "View application"}
                        </button>
                      </div>
                    </div>

                    {isSelected && (
                      <div className="border-t border-slate-100 bg-slate-50 p-5">
                        <div className="grid gap-4 sm:grid-cols-2">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                              Candidate
                            </p>
                            <p className="mt-1 text-sm text-slate-800">
                              {candidate?.jobTitle || "Job title not provided"}
                            </p>
                            <p className="mt-1 text-sm text-slate-600">
                              {candidate?.location || "Location not provided"}
                            </p>
                            {candidate?.bio && (
                              <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-600">
                                {candidate.bio}
                              </p>
                            )}
                          </div>
                          <div className="rounded-lg border border-slate-200 bg-white p-4 sm:col-span-2">
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                              Submitted application
                            </p>
                            <p className="mt-2 text-sm text-slate-800">
                              <span className="font-medium">Experience:</span>{" "}
                              {application.experienceLevel || "Not provided"}
                            </p>
                            <p className="mt-1 text-sm text-slate-800">
                              <span className="font-medium">Current or recent role:</span>{" "}
                              {application.currentRole || "Not provided"}
                            </p>
                            <p className="mt-1 text-sm text-slate-800">
                              <span className="font-medium">Skills:</span>{" "}
                              {application.skills?.length
                                ? application.skills.join(", ")
                                : "Not provided"}
                            </p>
                            {application.aboutApplicant && (
                              <div className="mt-3">
                                <p className="text-sm font-medium text-slate-800">
                                  About the applicant
                                </p>
                                <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-600">
                                  {application.aboutApplicant}
                                </p>
                              </div>
                            )}
                            {application.coverLetter && (
                              <div className="mt-3">
                                <p className="text-sm font-medium text-slate-800">
                                  Cover letter
                                </p>
                                <p className="mt-1 whitespace-pre-line text-sm leading-6 text-slate-600">
                                  {application.coverLetter}
                                </p>
                              </div>
                            )}
                          </div>
                          <div className="flex flex-col items-start gap-3">
                            <button
                              type="button"
                              disabled={!application.resumeAvailable || busyId === `${application._id}-resume`}
                              onClick={() => viewResume(application)}
                              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {busyId === `${application._id}-resume` ? (
                                <LoaderCircle className="h-4 w-4 animate-spin" />
                              ) : (
                                <FileText className="h-4 w-4" />
                              )}
                              {application.resumeAvailable ? "View resume" : "No resume uploaded"}
                            </button>
                            {resumeUrls[application._id] && (
                              <a
                                href={resumeUrls[application._id]}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-sm font-semibold text-blue-700 hover:text-blue-900"
                              >
                                Open resume
                              </a>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                navigate(
                                  `/messages?recipientId=${encodeURIComponent(candidate?._id || "")}&jobId=${encodeURIComponent(jobId)}`
                                )
                              }
                              disabled={
                                !candidate?._id ||
                                application.applicationStatus === "Rejected"
                              }
                              className="inline-flex items-center gap-2 rounded-lg bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-800 hover:bg-blue-100 disabled:opacity-50"
                            >
                              <MessageSquare className="h-4 w-4" />
                              {application.applicationStatus === "Rejected"
                                ? "Conversation closed"
                                : "Message applicant"}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-slate-600">
              No applications yet for this job.
            </p>
          )}
        </div>
      </main>
    </>
  );
};

const JobApplicants = ({ token }) => {
  const { jobId } = useParams();
  return jobId ? (
    <JobApplicantsForJob token={token} jobId={jobId} />
  ) : (
    <EmployerApplicantsOverview token={token} />
  );
};

export default JobApplicants;
