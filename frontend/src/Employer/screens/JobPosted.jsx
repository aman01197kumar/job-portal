import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { jwtDecode } from "jwt-decode";
import { useNavigate } from "react-router-dom";
import { END_POINTS } from "../../assets/END_POINTS";
import AdminHeader from "../../layouts/EmployerHeader";
import JobPostedCard from "../components/JobPostedCard";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer } from "recharts";

const JobPosted = ({ token, userid: providedUserId }) => {
  const [jobDetails, setJobDetails] = useState([]);
  const [analyticsData, setAnalyticsData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const BASE_URL = import.meta.env.VITE_BASE_URL;
  const navigate = useNavigate();
  const activeToken = token || localStorage.getItem("token");
  let userid = providedUserId;

  if (!userid && activeToken) {
    try {
      userid = jwtDecode(activeToken).userid;
    } catch (decodeError) {
      console.error("Could not read the employer ID from the session:", decodeError);
    }
  }

  const fetchJobDetails = useCallback(async () => {
    if (!userid) {
      setError("Could not identify your employer account. Please sign in again.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const response = await axios.get(
        `${BASE_URL}/${END_POINTS.JOB_FETCHED_BY_EMPLOYER}/${encodeURIComponent(userid)}`,
        {
          headers: activeToken
            ? { Authorization: `Bearer ${activeToken}` }
            : {},
        }
      );
      const jobs = response?.data?.data;
      if (!Array.isArray(jobs)) {
        throw new Error("The jobs response did not contain a list.");
      }
      setJobDetails(jobs);

      const chartData = jobs.map((job) => ({
        name: job.job_profile || "Untitled job",
        applicants: Number(job.applicationsCount) || 0,
      }));
      setAnalyticsData(chartData);
    } catch (err) {
      console.error("Unable to fetch posted jobs:", err);
      setError(
        err.response?.data?.message || "Unable to load your posted jobs."
      );
    } finally {
      setLoading(false);
    }
  }, [BASE_URL, activeToken, userid]);

  useEffect(() => {
    fetchJobDetails();
  }, [fetchJobDetails]);

  return (
    <div className="min-h-screen bg-slate-50">
      <AdminHeader />

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <button
              type="button"
              onClick={() => navigate("/dashboard")}
              className="mb-3 text-sm font-medium text-blue-700 hover:text-blue-900"
            >
              ← Back to dashboard
            </button>
            <h1 className="text-2xl font-bold text-slate-900">Posted jobs</h1>
            <p className="mt-1 text-sm text-slate-600">
              Track your listings and applicant activity.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/admin/job-posting")}
            className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
          >
            Post a job
          </button>
        </div>

        {error && (
          <p role="alert" className="mb-5 rounded-lg bg-red-50 p-4 text-sm text-red-700">
            {error}
          </p>
        )}

        {loading ? (
          <p className="rounded-xl bg-white p-8 text-center text-slate-600">
            Loading your posted jobs…
          </p>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-sm text-slate-500">Total jobs posted</p>
                <p className="mt-2 text-2xl font-bold text-slate-900">{jobDetails.length}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-sm text-slate-500">Total applicants</p>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  {jobDetails.reduce(
                    (total, job) => total + (Number(job.applicationsCount) || 0),
                    0
                  )}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-sm text-slate-500">Most popular job</p>
                <p className="mt-2 truncate text-lg font-bold text-slate-900">
                  {analyticsData.length
                    ? analyticsData.reduce((popular, job) =>
                        job.applicants > popular.applicants ? job : popular
                      ).name
                    : "—"}
                </p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white p-5">
                <p className="text-sm text-slate-500">Average CTC offered</p>
                <p className="mt-2 text-2xl font-bold text-slate-900">
                  ₹
                  {jobDetails.length
                    ? Math.round(
                        jobDetails.reduce(
                          (total, job) => total + (Number(job.ctc) || 0),
                          0
                        ) / jobDetails.length
                      )
                    : 0}
                </p>
              </div>
            </div>

            {analyticsData.length > 0 && (
              <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
                <h2 className="mb-4 text-lg font-semibold text-slate-900">
                  Applicants per job
                </h2>
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={analyticsData}>
                    <XAxis dataKey="name" />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="applicants" fill="#2563eb" />
                  </BarChart>
                </ResponsiveContainer>
              </section>
            )}

            <section className="mt-6">
              <h2 className="mb-4 text-lg font-semibold text-slate-900">
                Your listings
              </h2>
              {jobDetails.length > 0 ? (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  {jobDetails.map(({ _id, organisation_name, job_profile }) => (
                    <JobPostedCard
                      key={_id}
                      organisation_name={organisation_name}
                      job_profile={job_profile}
                      jobId={_id}
                    />
                  ))}
                </div>
              ) : (
                <p className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">
                  No jobs posted yet. Create your first job listing to get started.
                </p>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
};

export default JobPosted;
