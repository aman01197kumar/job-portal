import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, FileText } from "lucide-react";
import { applyToJob, notifyUnreadCountsChanged } from "../../services/api";
import { setSentApplicationsIds } from "../../redux/sentApplications";

const initialForm = {
  resume: null,
  skills: "",
  aboutApplicant: "",
  experienceLevel: "",
  currentRole: "",
  coverLetter: "",
};

const JobApplicationForm = ({ token }) => {
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const activeToken = token || localStorage.getItem("token");
  const stateJob = useSelector((state) => state?.jobDescription?.selectedJob);
  const routeJob = location.state?.job;
  const candidateJob = routeJob || stateJob;
  const job =
    candidateJob && String(candidateJob._id) === String(id)
      ? candidateJob
      : null;
  const sentApplicationsIds = useSelector(
    (state) => state.sentApplication?.sentApplicationsIds || []
  );
  const isApplied = sentApplicationsIds.some(
    (applicationId) => String(applicationId) === String(id)
  );
  const [form, setForm] = useState(initialForm);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  document.title = "Oppmore | Apply for Job";

  const updateField = (field, value) => {
    setForm((current) => ({ ...current, [field]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");

    if (!job) {
      setError("Job details could not be found. Return to the job list and try again.");
      return;
    }
    if (!form.resume) {
      setError("Please upload your resume.");
      return;
    }
    if (!form.skills.trim()) {
      setError("Please add at least one skill.");
      return;
    }
    setSubmitting(true);
    try {
      const response = await applyToJob(activeToken, job, form);
      dispatch(
        setSentApplicationsIds([
          ...sentApplicationsIds.map(String),
          String(job._id),
        ])
      );
      notifyUnreadCountsChanged();
      navigate("/application-sent", {
        replace: true,
        state: { applicationMessage: response.data?.message },
      });
    } catch (requestError) {
      setError(
        requestError.response?.data?.message ||
          requestError.message ||
          "Could not submit your application. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!job) {
    return (
      <main className="mx-auto mt-10 max-w-2xl rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <p role="alert" className="text-slate-700">
          Job details could not be found. Return to the job list and select a job to apply.
        </p>
        <button
          type="button"
          onClick={() => navigate("/dashboard")}
          className="mt-4 rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800"
        >
          Back to jobs
        </button>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-3xl">
        <button
          type="button"
          onClick={() => navigate(`/job-details/${job._id}`, { state: { job } })}
          className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-blue-700 hover:text-blue-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to job
        </button>

        <header className="mb-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">
            Job application
          </p>
          <h1 className="mt-1 text-2xl font-bold text-slate-900">
            {job.job_profile}
          </h1>
          <p className="mt-1 text-slate-600">{job.organisation_name}</p>
        </header>

        {isApplied ? (
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            You have already applied for this job.
          </p>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
          >
            <p className="text-sm text-slate-600">
              Resume and skills are required. Your application details and resume will be shared with this job&apos;s employer.
            </p>

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
              >
                {error}
              </p>
            )}

            <div>
              <label
                htmlFor="application-resume"
                className="mb-2 block text-sm font-semibold text-slate-800"
              >
                Resume <span className="text-red-600">*</span>
              </label>
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4">
                <input
                  id="application-resume"
                  name="resume"
                  type="file"
                  accept=".pdf,.doc,.docx"
                  required
                  onChange={(event) =>
                    updateField("resume", event.target.files?.[0] || null)
                  }
                  className="block w-full text-sm text-slate-700 file:mr-4 file:rounded-md file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
                />
                <p className="mt-2 text-xs text-slate-500">
                  PDF, DOC or DOCX; maximum file size 10 MB.
                </p>
                {form.resume && (
                  <p className="mt-2 flex items-center gap-2 text-sm text-slate-700">
                    <FileText className="h-4 w-4" />
                    {form.resume.name}
                  </p>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="application-skills"
                className="mb-2 block text-sm font-semibold text-slate-800"
              >
                Skills <span className="text-red-600">*</span>
              </label>
              <input
                id="application-skills"
                name="skills"
                type="text"
                value={form.skills}
                onChange={(event) => updateField("skills", event.target.value)}
                placeholder="e.g. React, JavaScript, SQL"
                required
                maxLength={3050}
                className="w-full rounded-lg border border-slate-300 px-4 py-3 text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
              <p className="mt-1 text-xs text-slate-500">
                Separate skills with commas.
              </p>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="experience-level"
                  className="mb-2 block text-sm font-semibold text-slate-800"
                >
                  Experience level{" "}
                  <span className="font-normal text-slate-500">(optional)</span>
                </label>
                <select
                  id="experience-level"
                  name="experienceLevel"
                  value={form.experienceLevel}
                  onChange={(event) =>
                    updateField("experienceLevel", event.target.value)
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-4 py-3 text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                >
                  <option value="">Select experience level (optional)</option>
                  <option value="Fresher">Fresher</option>
                  <option value="1-3 years">1-3 years</option>
                  <option value="3-5 years">3-5 years</option>
                  <option value="5+ years">5+ years</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="current-role"
                  className="mb-2 block text-sm font-semibold text-slate-800"
                >
                  Current or most recent role
                </label>
                <input
                  id="current-role"
                  name="currentRole"
                  type="text"
                  value={form.currentRole}
                  onChange={(event) =>
                    updateField("currentRole", event.target.value)
                  }
                  maxLength={120}
                  className="w-full rounded-lg border border-slate-300 px-4 py-3 text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="about-applicant"
                className="mb-2 block text-sm font-semibold text-slate-800"
              >
                About you <span className="font-normal text-slate-500">(optional)</span>
              </label>
              <textarea
                id="about-applicant"
                name="aboutApplicant"
                value={form.aboutApplicant}
                onChange={(event) =>
                  updateField("aboutApplicant", event.target.value)
                }
                rows={4}
                maxLength={5000}
                placeholder="Summarize your background and what you can bring to this role."
                className="w-full rounded-lg border border-slate-300 px-4 py-3 text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <div>
              <label
                htmlFor="cover-letter"
                className="mb-2 block text-sm font-semibold text-slate-800"
              >
                Cover letter <span className="font-normal text-slate-500">(optional)</span>
              </label>
              <textarea
                id="cover-letter"
                name="coverLetter"
                value={form.coverLetter}
                onChange={(event) =>
                  updateField("coverLetter", event.target.value)
                }
                rows={5}
                maxLength={10000}
                placeholder="Tell the employer why you are interested in this role."
                className="w-full rounded-lg border border-slate-300 px-4 py-3 text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-blue-700 px-5 py-3 font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-slate-400 sm:w-auto"
            >
              {submitting ? "Submitting application…" : "Submit application"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
};

export default JobApplicationForm;
