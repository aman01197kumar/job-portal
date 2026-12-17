import { Navigate, Outlet } from "react-router-dom";


const JobSeekerProtectedRoute = () => {
  const token = localStorage.getItem("token");
  if (!token) return <Navigate to="/login" replace />;
  return <Outlet/>;
};

export default JobSeekerProtectedRoute;
