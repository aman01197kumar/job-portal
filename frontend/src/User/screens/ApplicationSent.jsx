import {
  Briefcase,
  Building2,
  CalendarDays,
  CheckCircle2,
  Eye,
  IndianRupee,
} from "lucide-react";
import { JobSeekerHeader } from "../../layouts/JobSeekerHeader";
import { useCallback, useEffect, useState } from "react";
import Loader from "../../utilities/components/Loader";
import { useDispatch } from "react-redux";
import { addJobDescription } from "../../redux/jobDescription";
import { useNavigate } from "react-router-dom";
import {
  setSentApplicationsIds,
} from "../../redux/sentApplications";
import { getMyJobApplications } from "../../services/api";

const NoJobsFound = () => {
  return (
    <div className="flex flex-col items-center justify-center h-64 text-gray-500">
      <p className="text-xl font-semibold">No Applications Sent</p>
      <p className="text-sm mt-2">
        Start applying to jobs to view your applications here.
      </p>
    </div>
  );
};
const ApplicationSent = () => {
  const [appliedJobs, setAppliedJobs] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const token = localStorage.getItem("token");
  const fetchAppliedJobs = useCallback(async () => {
    try {
      setIsLoading(true);
      setError("");
      const response = await getMyJobApplications(token);
      const applications = response?.data?.data || [];
      setAppliedJobs(applications);

      const applicationIds = applications
        .map((app) => {
          const jobId = app.jobId ?? app.job?._id ?? app._id;
          return typeof jobId === "object" ? jobId?._id : jobId;
        })
        .filter(Boolean)
        .map(String);
      dispatch(setSentApplicationsIds(applicationIds));
    } catch (err) {
      setError(
        err.response?.data?.message || "Could not load your applications."
      );
    } finally {
      setIsLoading(false);
    }
  }, [dispatch, token]);

  useEffect(() => {
    fetchAppliedJobs();
    document.title = "Oppmore | Sent Applications";
  }, [fetchAppliedJobs]);

  const viewDetailsHandler = (application) => {
    const jobId =
      typeof application.jobId === "object"
        ? application.jobId?._id
        : application.jobId || application._id;
    dispatch(addJobDescription({ ...application, _id: jobId }));
    navigate(`/job-details/${jobId}`);
  };

  const formatStatusTime = (date) =>
    date ? new Date(date).toLocaleString() : "—";
  
  return (
    <>
      <JobSeekerHeader />
      {isLoading ? (
        <Loader width={10} height={10} />
      ) : error ? (
        <p role="alert" className="mx-auto mt-8 max-w-4xl rounded-lg bg-red-50 p-4 text-sm text-red-700">
          {error}
        </p>
      ) : appliedJobs.length === 0 ? (
        <NoJobsFound />
      ) : (
        <div className="p-6 space-y-6 max-w-4xl mx-auto">
          {appliedJobs.map((application) => (
            <div
              key={application?._id}
              className="rounded-xl border bg-white p-5 shadow-md hover:shadow-lg transition duration-300"
            >
              <div className="flex flex-col md:flex-row md:justify-between md:items-center gap-4">
                {/* Left: Job Info */}
                <div className="flex-1">
                  <h2 className="text-lg font-semibold text-gray-800 flex items-center gap-2">
                    <Briefcase className="w-5 h-5 text-blue-600" />
                    {application?.job_profile}
                  </h2>

                  <p className="text-gray-600 text-sm mt-1 flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-gray-400" />
                    {application?.organisation_name}
                  </p>

                  {application?.ctc && (
                    <p className="text-gray-600 text-sm mt-1 flex items-center gap-2">
                      <IndianRupee className="w-4 h-4 text-gray-400" />
                      {application?.ctc}
                    </p>
                  )}

                  {application?.appliedOn && (
                    <p className="text-gray-600 text-sm mt-1 flex items-center gap-2">
                      <CalendarDays className="w-4 h-4 text-gray-400" />
                      Applied on{" "}
                      {new Date(application?.appliedOn).toLocaleDateString()}
                    </p>
                  )}
                  <p className="mt-2 text-sm font-medium text-blue-700">
                    Current status: {application.applicationStatus || "Applied"}
                  </p>
                </div>
              </div>
              <div className="mt-4 border-t border-slate-100 pt-4">
                <h3 className="text-sm font-semibold text-slate-800">
                  Application status history
                </h3>
                <ol className="mt-3 space-y-3">
                  {(application.statusHistory?.length
                    ? application.statusHistory
                    : [{
                        status: application.applicationStatus || "Applied",
                        changedAt: application.appliedOn,
                      }]
                  ).map((event, index) => (
                    <li key={`${event.status}-${event.changedAt || index}`} className="flex items-start gap-3">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                      <div>
                        <p className="text-sm font-medium text-slate-800">
                          {event.status}
                        </p>
                        <time className="text-xs text-slate-500">
                          {formatStatusTime(event.changedAt)}
                        </time>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>
              <button
                type="button"
                className="mt-4 flex items-center justify-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-300"
                onClick={() => viewDetailsHandler(application)}
              >
                <Eye size={16} />
                View Details
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  );
};

export default ApplicationSent;
