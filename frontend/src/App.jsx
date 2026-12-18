import { BrowserRouter, Route, Routes, Navigate } from "react-router-dom";
import DashboardAccess from "./dashboards/DashboardAccess";
import JobPosting from "./Employer/screens/JobPosting";
import ViewJobDescription from "./User/screens/ViewJobDescription";
import JobApplicationForm from "./User/screens/JobApplicationForm";
import JobPosted from "./Employer/screens/JobPosted";
import AboutEmployer from "./Employer/screens/AboutEmployer";
import JobApplicants from "./Employer/screens/JobApplicants";
import { ProfilePage } from "./screens/Profile";
import ApplicationSent from "./User/screens/ApplicationSent";
import CareerAdvice from "./utilities/components/CareerAdvice";
import ProtectedRoute from "./utilities/components/ProtectedRoute";
import AdminProtectedRoute from "./protectedRoutes/AdminProjectedRoute";
import JobSeekerProtectedRoute from "./protectedRoutes/JobseekerProtectedRoutes";
import FeatureSelection from "./features/FeatureSelection";
import Signup from "./auth/Signup";
import VerifyEmployerEmail from "./auth/VerifyEmployerEmail";
import UserLogin from "./auth/UserLogin";
import JobSeekerForm from "./forms/JobSeekerForm";
import { useSelector } from "react-redux";
import MessagesPage from "./screens/MessagesPage";
import NotificationsPage from "./screens/NotificationsPage";

const App = () => {
  const { user_token } = useSelector(state => state.userInfo);
  // Derive token immediately from redux (preferred) or localStorage (fallback).
  const token = user_token || localStorage.getItem("token");
  
  return (
    <BrowserRouter>
      <Routes>

        {/* Default Route */}
        <Route
          path="/"
          element={
            token ? (
              <Navigate to="/dashboard" replace />
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />
        {/* <Route path="/" element = {<Dashboard/>}/> */}
        {/* Public Routes */}
        <Route
          path="/login"
          element={token ? <Navigate to="/dashboard" /> : <UserLogin />}
        />

        <Route
          path="/signup"
          element={token ? <Navigate to="/dashboard" /> : <Signup />}
        />
        <Route
          path="/verify-employer-email"
          element={<VerifyEmployerEmail />}
        />
        <Route path="/feature-selection" element={<FeatureSelection />} />

        {/* Protected Routes */}
        <Route element={<ProtectedRoute />}>

          <Route path="/dashboard" element={<DashboardAccess token={token} />} />
          <Route path="/messages" element={<MessagesPage token={token} />} />
          <Route path="/notifications" element={<NotificationsPage token={token} />} />
          <Route path="/career-advice" element={<CareerAdvice />} />
          <Route path="/jobseeker" element={<JobSeekerForm />} />
          <Route path="/user-profile/:username" element={<ProfilePage token={token} />} />

          {/* Admin Only */}
          <Route element={<AdminProtectedRoute />}>
            <Route path="/admin/job-posting" element={<JobPosting token={token} />} />
            <Route path="/admin/job-posted" element={<JobPosted token={token} />} />
            <Route
              path="/admin/job-applicants"
              element={<JobApplicants token={token} />}
            />
            <Route
              path="/admin/job-posted/:jobId/applicants"
              element={<JobApplicants token={token} />}
            />
            <Route path="/admin/stats" element={<JobPosted token={token} />} />
            <Route path="/recruiter/dashboard" element={<JobPosted token={token} />} />
            <Route path="/about-employer" element={<AboutEmployer token={token} />} />
          </Route>

          {/* Job Seeker Only */}
          <Route element={<JobSeekerProtectedRoute />}>
            <Route path="/application-sent" element={<ApplicationSent />} />
            <Route path="/job-details/:id" element={<ViewJobDescription token={token} />} />
            <Route
              path="/job-details/:id/apply"
              element={<JobApplicationForm token={token} />}
            />
          </Route>

        </Route>
        <Route path="*" element={<Navigate to={token ? "/dashboard" : "/login"} replace />} />

      </Routes>
    </BrowserRouter>
  );
};

export default App;
