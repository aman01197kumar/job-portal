import { useSelector } from "react-redux";
import { useNavigate, useParams } from "react-router-dom";

const ViewJobDescription = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const jobFromStore = useSelector(
    (state) => state?.jobDescription?.selectedJob
  );

  const { sentApplicationsIds } = useSelector(
    (state) => state?.sentApplication
  );

  const isApplied = sentApplicationsIds?.some(
    (applicationId) => String(applicationId) === String(id)
  );

  document.title = "Oppmore | Job Description";

  if (!jobFromStore) {
    return (
      <p className="text-center mt-4 text-gray-500">
        Job description not found.
      </p>
    );
  }

  return (
    <div className="max-w-2xl mx-auto mt-10 p-6 bg-white shadow-md rounded-md border border-gray-200">
      <h2 className="text-2xl font-bold text-gray-800 mb-4">
        {jobFromStore.job_profile}
      </h2>
      <p className="text-sm text-gray-500 mb-2">
        at <span className="font-medium">{jobFromStore.organisation_name}</span>
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-gray-700 mb-4">
        <div>
          <strong>Location:</strong> <span>{jobFromStore.job_location}</span>
        </div>
        <div>
          <strong>Job Type:</strong> <span>{jobFromStore.job_type}</span>
        </div>
        <div>
          <strong>CTC:</strong> <span>{jobFromStore.ctc}</span>
        </div>
      </div>

      <div>
        <h3 className="text-lg font-semibold mb-2 text-gray-800">
          Job Description
        </h3>
        <p className="text-gray-600">
          {jobFromStore.job_description || jobFromStore.description}
        </p>
      </div>

      <div className="mt-6">
        <button
          type="button"
          onClick={() => {
            if (!jobFromStore?._id) {
              return;
            }
            navigate(`/job-details/${jobFromStore._id}/apply`, {
              state: { job: jobFromStore },
            });
          }}
          className={`w-full py-2 px-4 rounded text-white font-semibold transition-colors ${
            isApplied
              ? "bg-gray-400 cursor-not-allowed"
              : "bg-blue-600 hover:bg-blue-700"
          }`}
          disabled={isApplied}
        >
          {isApplied ? "Applied" : "Apply Now"}
        </button>
      </div>
    </div>
  );
};

export default ViewJobDescription;
