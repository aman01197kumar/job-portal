import { useEffect, useState } from 'react';
import {
  Menu,
  X,
  Search,
  Briefcase,
  BookOpen,
  Users,
  Bell,
  User,
  Settings,
  LogOut,
  ChevronDown,
  Building,
  Heart,
  FileText,
  MessageSquare
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import logo from '../assets/imgs/logo.png'
import useRealtimeCounts from "../hooks/useRealtimeCounts";
import { useDispatch, useSelector } from "react-redux";
import { removeToken } from "../redux/userInfo";
import HeaderActivityPanel from "../utilities/components/HeaderActivityPanel";
import { END_POINTS } from "../assets/END_POINTS";
import useFetchUser from "../hooks/useFetchUser";
import { firstCharacters } from "../utilities/custom_modules/firstCharacter";

const ProfileAvatar = ({ imageUrl, name, size, initialsSize, onImageError }) => (
  imageUrl ? (
    <img
      src={imageUrl}
      alt={`${name || "User"} profile`}
      onError={onImageError}
      className={`${size} shrink-0 rounded-full object-cover`}
    />
  ) : (
    <span
      aria-label={`${name || "User"} initials`}
      className={`${size} ${initialsSize} flex shrink-0 items-center justify-center rounded-full bg-blue-100 font-semibold text-blue-800`}
    >
      {firstCharacters(name) || <User className="h-5 w-5" />}
    </span>
  )
);

const EmployerHeader = ({ setDashboardJobPosted, allJobs }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [jobsDropdownOpen, setJobsDropdownOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const [openActivity, setOpenActivity] = useState(null);

  const navigate = useNavigate()
  const { user_token, username: storedUsername, profileImage: storedProfileImage } =
    useSelector((state) => state.userInfo);
  const dispatch = useDispatch();
  const token = user_token || localStorage.getItem("token");
  const unreadCounts = useRealtimeCounts(token);
  const { data: profileResponse } = useFetchUser({
    token,
    END_POINT: END_POINTS.GET_USER_PROFILE,
  });
  const [profileImageFailed, setProfileImageFailed] = useState(false);
  const profile =
    profileResponse?.data?.user ??
    profileResponse?.data ??
    profileResponse;
  const displayName =
    profile?.username || profile?.full_name || storedUsername || "";
  const profileImage = profile?.profile_img || storedProfileImage || "";
  const baseUrl = (import.meta.env.VITE_BASE_URL || "").replace(/\/+$/, "");
  const profileImageUrl = profileImage
    ? /^https?:\/\//i.test(profileImage)
      ? profileImage
      : `${baseUrl}/${profileImage.replace(/^\/+/, "")}`
    : "";

  useEffect(() => {
    setProfileImageFailed(false);
  }, [profileImageUrl]);

  const avatarImageUrl = profileImageFailed ? "" : profileImageUrl;
  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('userData');
    dispatch(removeToken());
    navigate('/login', { replace: true });
  };

  const searchJobHandler = (e) => {
    if (!Array.isArray(allJobs) || !setDashboardJobPosted) return;
    const searchValue = e.target.value.trim().toLowerCase();

    if (!searchValue) {
      // Reset to full list
      setDashboardJobPosted(allJobs);
      return;
    }

    const filteredJobs = allJobs.filter((job) =>
      job.job_profile.toLowerCase().includes(searchValue) ||
      job.organisation_name.toLowerCase().includes(searchValue) // Optional: search by company too
    );

    setDashboardJobPosted(filteredJobs);
  };


  return (
    <header className="relative bg-white shadow-lg border-b border-gray-200 sticky top-0 z-50">
      <nav className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo */}
          <div className="flex-shrink-0">
            <img
              src={logo}
              alt="logo"
              className="h-9 w-auto max-w-24 cursor-pointer object-contain"
              onClick={() => navigate('/')}
            />
          </div>

          {/* Desktop Navigation */}
          <div className="hidden lg:flex lg:items-center lg:space-x-8">
            {/* Jobs Dropdown */}
            

            {/* Navigation Links */}
            <button type="button" onClick={() => navigate("/admin/job-posting")} className="cursor-pointer text-gray-700 hover:text-blue-600 px-3 py-2 text-sm font-medium transition-colors duration-200">
              Post Jobs
            </button>
            <button type="button" onClick={() => navigate("/admin/job-posted")} className="cursor-pointer text-gray-700 hover:text-blue-600 px-3 py-2 text-sm font-medium transition-colors duration-200">
              Statistics
            </button>
            <button type="button" onClick={() => navigate("/admin/job-applicants")} className="cursor-pointer text-gray-700 hover:text-blue-600 px-3 py-2 text-sm font-medium transition-colors duration-200">
              Applicants
            </button>
            <button type="button" onClick={() => navigate("/about-employer")} className="cursor-pointer text-gray-700 hover:text-blue-600 px-3 py-2 text-sm font-medium transition-colors duration-200">
              About Employer
            </button>
          </div>

          <div className="hidden lg:flex lg:items-center lg:space-x-4">
            <button
              type="button"
              onClick={() => {
                setProfileDropdownOpen(false);
                setOpenActivity((current) =>
                  current === "messages" ? null : "messages"
                );
              }}
              aria-label={`Messages, ${unreadCounts.messages} unread`}
              className="relative p-2 text-gray-600 hover:text-blue-600 hover:bg-gray-100 rounded-lg transition-all duration-200"
            >
              <MessageSquare className="h-5 w-5" />
              {unreadCounts.messages > 0 && (
                <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                  {unreadCounts.messages > 99 ? "99+" : unreadCounts.messages}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => {
                setProfileDropdownOpen(false);
                setOpenActivity((current) =>
                  current === "notifications" ? null : "notifications"
                );
              }}
              aria-label={`Notifications, ${unreadCounts.notifications} unread`}
              className="relative p-2 text-gray-600 hover:text-blue-600 hover:bg-gray-100 rounded-lg transition-all duration-200"
            >
              <Bell className="h-5 w-5" />
              {unreadCounts.notifications > 0 && (
                <span className="absolute -top-1 -right-1 min-w-4 h-4 px-1 bg-red-500 text-white text-xs rounded-full flex items-center justify-center">
                  {unreadCounts.notifications > 99 ? "99+" : unreadCounts.notifications}
                </span>
              )}
            </button>

            <div className="relative">
              <button
                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                className="flex items-center space-x-2 p-2 rounded-lg hover:bg-gray-100 transition-colors duration-200"
              >
                <ProfileAvatar
                  imageUrl={avatarImageUrl}
                  name={displayName}
                  size="h-8 w-8"
                  initialsSize="text-xs"
                  onImageError={() => setProfileImageFailed(true)}
                />
                <ChevronDown className={`h-4 w-4 text-gray-500 transition-transform duration-200 ${profileDropdownOpen ? 'rotate-180' : ''}`} />
              </button>

              {profileDropdownOpen && (
                <div className="absolute right-0 top-full mt-2 w-64 bg-white rounded-lg shadow-xl border border-gray-200 z-50">
                  <div className="p-4 border-b border-gray-200">
                    <div className="flex items-center space-x-3">
                      <ProfileAvatar
                        imageUrl={avatarImageUrl}
                        name={displayName}
                        size="h-12 w-12"
                        initialsSize="text-lg"
                        onImageError={() => setProfileImageFailed(true)}
                      />
                      <div>
                        <p className="text-sm font-medium text-gray-900">
                          {displayName || "Your account"}
                        </p>
                        <p className="text-xs text-gray-500">
                          {profile?.email || "Employer account"}
                        </p>
                      </div>
                    </div>
                  </div>


                  <div className="border-t border-gray-200 py-2">
                    <button
                      onClick={handleLogout}
                      className="flex items-center w-full px-4 py-2 text-sm text-red-600 hover:bg-red-50 transition-colors duration-200"
                    >
                      <LogOut className="h-4 w-4 mr-3" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Mobile menu button */}
          <div className="lg:hidden">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-md text-gray-600 hover:text-gray-900 hover:bg-gray-100 transition-colors duration-200"
            >
              {mobileMenuOpen ? (
                <X className="h-6 w-6" />
              ) : (
                <Menu className="h-6 w-6" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Search Bar */}
        <div className="md:hidden pb-4">
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search className="h-5 w-5 text-gray-400" />
            </div>
            <input
              type="text"
              placeholder="Search jobs..."
              onChange={searchJobHandler}
              className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg leading-5 bg-white placeholder-gray-500 focus:outline-none focus:placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 text-sm"
            />
          </div>
        </div>
      </nav>

      {/* Mobile Menu */}
      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-t border-gray-200">
          <div className="px-4 pt-4 pb-6 space-y-4">
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setOpenActivity("messages");
                }}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-700"
              >
                <MessageSquare className="h-4 w-4" />
                Messages ({unreadCounts.messages})
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setOpenActivity("notifications");
                }}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-700"
              >
                <Bell className="h-4 w-4" />
                Alerts ({unreadCounts.notifications})
              </button>
            </div>
            {/* Profile Section */}
            <div className="flex items-center space-x-3 pb-4 border-b border-gray-200">
              <ProfileAvatar
                imageUrl={avatarImageUrl}
                name={displayName}
                size="h-10 w-10"
                initialsSize="text-sm"
                onImageError={() => setProfileImageFailed(true)}
              />
              <div>
                <p className="text-sm font-medium text-gray-900">
                  {displayName || "Your account"}
                </p>
                <p className="text-xs text-gray-500">
                  {profile?.email || "Employer account"}
                </p>
              </div>
            </div>


            {/* Account Actions */}
            <div className="pt-4 border-t border-gray-200 space-y-2">
              <a href="#" className="flex items-center px-3 py-2 text-base font-medium text-gray-700 hover:text-blue-600 hover:bg-gray-50 rounded-lg transition-colors duration-200">
                <Settings className="h-5 w-5 mr-3" />
                Settings
              </a>
              <button
                onClick={handleLogout}
                className="flex items-center w-full px-3 py-2 text-base font-medium text-red-600 hover:bg-red-50 rounded-lg transition-colors duration-200"
              >
                <LogOut className="h-5 w-5 mr-3" />
                Sign Out
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Overlay for dropdowns */}
      {openActivity && (
        <HeaderActivityPanel
          type={openActivity}
          token={token}
          onClose={() => setOpenActivity(null)}
        />
      )}

      {(jobsDropdownOpen || profileDropdownOpen || openActivity) && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => {
            setJobsDropdownOpen(false);
            setProfileDropdownOpen(false);
            setOpenActivity(null);
          }}
        />
      )}
    </header>
  );
};

export default EmployerHeader