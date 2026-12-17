import { useState, useEffect } from "react";
import axios from "axios";
import { END_POINTS } from "../assets/END_POINTS";
import { FileText } from "lucide-react";
import { JobSeekerHeader } from "../layouts/JobSeekerHeader";
import StatusCards from "../utilities/components/StatusCards";
import toast, { Toaster } from "react-hot-toast";
import SavedJobs from "../utilities/components/SavedJobs";
import Notifications from "../utilities/components/Notifications";
import JobCards from "../utilities/components/JobCards";
import { useNavigate } from "react-router-dom";
import { useCallback } from "react";
import { jwtDecode } from "jwt-decode";
import { useDispatch, useSelector } from "react-redux";
import {
  applyToJob,
  getMyJobApplications,
  notifyUnreadCountsChanged,
} from "../services/api";
import { setSentApplicationsIds } from "../redux/sentApplications";

const JobSeekerDashboard
  = ({ token }) => {
    const [dashboardJobPosted, setDashboardJobPosted] = useState([])
    const [allJobs, setAllJobs] = useState([])
    const [loading, setLoading] = useState(true);
    const [buttonLoadingId, setButtonLoadingId] = useState("");
    const navigate = useNavigate();
    const dispatch = useDispatch();
    const sentApplicationsIds = useSelector(
      (state) => state.sentApplication?.sentApplicationsIds || []
    );
    let userId;
    try {
      userId = jwtDecode(token).userid;
    } catch (error) {
      console.error("Could not read the current user from the session:", error);
    }


    const BASE_URL = import.meta.env.VITE_BASE_URL;


    const fetchJobs = useCallback(async () => {
      setLoading(true);
      try {
        const response = await axios.post(
          `${BASE_URL}/${END_POINTS.JOBS}`,{},
          {
            headers: {

              Authorization: `Bearer ${token}`,
              "content-type": "application/json",
            }
          }
        );
        setDashboardJobPosted(response?.data?.data);
        setAllJobs(response?.data?.data);
      } catch (err) {
        console.error(err?.response?.data?.message);
      } finally {
        setLoading(false);
      }
    }, [BASE_URL, token]);

    useEffect(() => {
      fetchJobs()
      document.title = "Oppmore | Home";
    }, [fetchJobs]);

    useEffect(() => {
      if (!token) return undefined;
      let active = true;
      getMyJobApplications(token)
        .then((response) => {
          if (!active) return;
          const applications = Array.isArray(response?.data?.data)
            ? response.data.data
            : [];
          dispatch(
            setSentApplicationsIds(
              (Array.isArray(applications) ? applications : [])
                .map((application) => {
                  const jobId =
                    application.jobId ?? application.job?._id ?? application._id;
                  return typeof jobId === "object" ? jobId?._id : jobId;
                })
                .filter(Boolean)
                .map(String)
            )
          );
        })
        .catch((error) => {
          console.error(
            "Could not load existing job applications:",
            error.response?.data?.message || error
          );
        });

      return () => {
        active = false;
      };
    }, [dispatch, token]);

    const jobAppliedHandler = async (application) => {
      if (!token) {
        toast.error("Please sign in to apply for this job.");
        navigate("/login");
        return;
      }
      if (!application?._id) {
        toast.error("This job is missing its ID. Please refresh and try again.");
        return;
      }
      if (sentApplicationsIds.some((id) => String(id) === String(application._id))) {
        toast("You have already applied for this job.");
        return;
      }

      setButtonLoadingId(String(application._id));
      try {
        const response = await applyToJob(token, application);
        dispatch(
          setSentApplicationsIds([
            ...sentApplicationsIds.map(String),
            String(application._id),
          ])
        );
        notifyUnreadCountsChanged();
        toast.success(
          response.data?.message || "Application submitted successfully."
        );
      } catch (err) {
        toast.error(
          err.response?.data?.message ||
            err.message ||
            "Could not submit your application. Please try again."
        );
      } finally {
        setButtonLoadingId("");
      }
    };

    return (
      <>
        <JobSeekerHeader setDashboardJobPosted={setDashboardJobPosted} allJobs={allJobs} />
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="space-y-8">
            <StatusCards userId={userId} token={token} />

            {/* Main Content Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Recent Applications */}
              <div className="lg:col-span-2">
                <div className="bg-white rounded-xl shadow-lg border border-gray-100">
                  <div className="p-6 border-b border-gray-200">
                    <div className="flex items-center justify-between">
                      <h2 className="text-xl font-semibold text-gray-900 flex items-center">
                        <FileText className="h-5 w-5 mr-2 text-blue-600" />
                        Recent Applications
                      </h2>
                    </div>
                  </div>
                  <JobCards
                    dashboardJobPosted={dashboardJobPosted}
                    loading={loading}
                    jobAppliedHandler={jobAppliedHandler}
                    buttonLoadingId={buttonLoadingId}
                    sentApplicationsIds={sentApplicationsIds}
                  />
                </div>
              </div>

              {/* Sidebar */}
              <div className="space-y-6">
                <SavedJobs />
                <Notifications token={token} />
              </div>
            </div>
          </div>
        </div>
        <Toaster />
      </>
    );
  };

export default JobSeekerDashboard
  ;
