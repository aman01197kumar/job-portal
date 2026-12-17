import React, { useState } from "react";
import signup from "../assets/imgs/signup.jpg";
import { useNavigate, useSearchParams } from "react-router-dom";
import axios from "axios";
import VisibilityOutlinedIcon from "@mui/icons-material/VisibilityOutlined";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import toast, { Toaster } from "react-hot-toast";
import { END_POINTS } from "../assets/END_POINTS";

const Signup = () => {
  const [searchParams] = useSearchParams();
  const initialRole = ["employer", "job-seeker"].includes(searchParams.get("role"))
    ? searchParams.get("role")
    : "";
  const initialStep = initialRole ? 1 : 0;
  const [userSignupDetails, setUserSignupDetails] = useState({
    first_name: "",
    last_name: "",
    email: "",
    password: "",
    phone_number: "",
    user: initialRole,
  });
  const [profileDetails, setProfileDetails] = useState({
    organization_name: "",
    domain: "",
    website: "",
    gstin: "",
    pan: "",
    patent_certificate_number: "",
    patent_certificate_url: "",
    industry: "",
    company_size: "",
    organization_description: "",
    organization_address: "",
    contact_designation: "",
    organization_linked_in: "",
    organizationLogo: null,
    gstinDocument: null,
    panDocument: null,
    patentCertificateDocument: null,
    address_line_1: "",
    address_line_2: "",
    city: "",
    state: "",
    postal_code: "",
    country: "",
    official_contact_phone: "",
    degree: "",
    field_of_study: "",
    institution: "",
    graduation_year: "",
    experience_years: "",
    experience_details: "",
    skills: "",
    desired_position: "",
    preferred_locations: "",
    expected_salary: "",
    employment_type: "",
    availability: "",
    linkedin: "",
    portfolio: "",
    resume: null,
  });
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [currentStep, setCurrentStep] = useState(initialStep);
  const [emailVerification, setEmailVerification] = useState({
    status: "idle",
    email: "",
    domain: "",
  });
  const [emailVerificationLoading, setEmailVerificationLoading] =
    useState(false);
  const navigate = useNavigate();
  const BASE_URL = import.meta.env.VITE_BASE_URL;
  const steps = [
    "Profile type",
    userSignupDetails.user === "employer"
      ? "Organization profile"
      : userSignupDetails.user === "job-seeker"
        ? "Job seeker profile"
        : "Profile details",
    "Account details",
    "Review",
  ];
  const isValidWebUrl = (value) => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return url.protocol === "http:" || url.protocol === "https:";
    } catch {
      return false;
    }
  };
  const getOrganizationDomain = () =>
    profileDetails.domain
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .split("/")[0];
  const isCurrentEmployerEmailVerified =
    emailVerification.status === "verified" &&
    emailVerification.email === userSignupDetails.email.trim().toLowerCase() &&
    emailVerification.domain === getOrganizationDomain();
  const profileReviewFields =
    userSignupDetails.user === "employer"
      ? [
          ["Organization", profileDetails.organization_name],
          ["Domain", profileDetails.domain],
          ["Website", profileDetails.website],
          ["Industry", profileDetails.industry],
          ["Organization size", profileDetails.company_size],
          ["Address", [
            profileDetails.address_line_1,
            profileDetails.address_line_2,
            profileDetails.city,
            profileDetails.state,
            profileDetails.postal_code,
            profileDetails.country,
          ].filter(Boolean).join(", ")],
          ["Organization logo", profileDetails.organizationLogo?.name],
          ["Contact role", profileDetails.contact_designation],
          ["Official contact email", userSignupDetails.email],
          ["Official contact phone", profileDetails.official_contact_phone],
          ["Organization LinkedIn", profileDetails.organization_linked_in],
          ["About the organization", profileDetails.organization_description],
          ["GSTIN", profileDetails.gstin],
          ["GSTIN document", profileDetails.gstinDocument?.name],
          ["PAN", profileDetails.pan],
          ["PAN document", profileDetails.panDocument?.name],
          ["Patent certificate number", profileDetails.patent_certificate_number],
          ["Patent certificate reference", profileDetails.patent_certificate_url],
          ["Patent certificate document", profileDetails.patentCertificateDocument?.name],
        ]
      : [
          ["Desired position", profileDetails.desired_position],
          ["Skills", profileDetails.skills],
          ["Education", profileDetails.degree],
          ["Field of study", profileDetails.field_of_study],
          ["Institution", profileDetails.institution],
          ["Experience", profileDetails.experience_years],
          ["Preferred locations", profileDetails.preferred_locations],
          ["Expected salary", profileDetails.expected_salary],
          ["Employment type", profileDetails.employment_type],
          ["Availability", profileDetails.availability],
          ["Experience details", profileDetails.experience_details],
          ["LinkedIn", profileDetails.linkedin],
          ["Portfolio", profileDetails.portfolio],
          ["Resume", profileDetails.resume?.name],
        ];

  const updateProfileDetails = (field, value) => {
    setProfileDetails((previous) => ({ ...previous, [field]: value }));
  };

  const sendEmployerEmailVerification = async () => {
    const email = userSignupDetails.email.trim().toLowerCase();
    const domain = getOrganizationDomain();
    if (!email || !domain) {
      toast.error("Enter your official email and organization domain first.");
      return;
    }

    try {
      setEmailVerificationLoading(true);
      const response = await axios.post(
        `${BASE_URL}/send-employer-email-verification`,
        {
          email,
          domain,
          website: profileDetails.website,
          organizationName: profileDetails.organization_name,
        }
      );
      setEmailVerification({
        status: response.data?.alreadyVerified ? "verified" : "sent",
        email,
        domain,
      });
      toast.success(
        response.data?.alreadyVerified
          ? "This organization email is already verified."
          : "Verification link sent. Check your organization inbox."
      );
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Could not send the verification email."
      );
    } finally {
      setEmailVerificationLoading(false);
    }
  };

  const checkEmployerEmailVerification = async () => {
    const email = userSignupDetails.email.trim().toLowerCase();
    const domain = getOrganizationDomain();
    if (!email || !domain) {
      toast.error("Enter your official email and organization domain first.");
      return;
    }

    try {
      setEmailVerificationLoading(true);
      const response = await axios.post(
        `${BASE_URL}/check-employer-email-verification`,
        { email, domain }
      );
      if (!response.data?.verified) {
        setEmailVerification({ status: "sent", email, domain });
        toast.error("Email not verified yet. Open the link in your inbox first.");
        return;
      }

      setEmailVerification({ status: "verified", email, domain });
      toast.success("Organization email verified.");
    } catch (error) {
      toast.error(
        error?.response?.data?.message || "Could not check email verification."
      );
    } finally {
      setEmailVerificationLoading(false);
    }
  };

  const validateStep = (step) => {
    if (step === 0 && !["employer", "job-seeker"].includes(userSignupDetails.user)) {
      toast.error("Please choose an account type.");
      return false;
    }

    if (step === 2) {
      if (
        !userSignupDetails.first_name.trim() ||
        !userSignupDetails.last_name.trim() ||
        !userSignupDetails.email.trim() ||
        !userSignupDetails.phone_number.trim() ||
        !userSignupDetails.password.trim() ||
        !confirmPassword.trim()
      ) {
        toast.error("Please fill all account details.");
        return false;
      }

      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(userSignupDetails.email.trim())) {
        toast.error("Email is not in proper format.");
        return false;
      }

      if (!/^\d{10}$/.test(userSignupDetails.phone_number.trim())) {
        toast.error("Contact number must be exactly 10 digits.");
        return false;
      }

      if (userSignupDetails.password.trim().length < 8) {
        toast.error("Password must be at least 8 characters long.");
        return false;
      }

      if (userSignupDetails.password !== confirmPassword) {
        toast.error("Passwords do not match.");
        return false;
      }

      if (
        userSignupDetails.user === "employer" &&
        !isCurrentEmployerEmailVerified
      ) {
        toast.error("Verify your organization's email before continuing.");
        return false;
      }

      return true;
    }

    if (step !== 1) return true;

    if (!["employer", "job-seeker"].includes(userSignupDetails.user)) {
      toast.error("Choose an account type before completing profile details.");
      return false;
    }

    if (userSignupDetails.user === "employer") {
      const requiredEmployerFields = [
        profileDetails.organization_name,
        profileDetails.domain,
        profileDetails.website,
        profileDetails.industry,
        profileDetails.company_size,
        profileDetails.address_line_1,
        profileDetails.city,
        profileDetails.state,
        profileDetails.postal_code,
        profileDetails.country,
        profileDetails.contact_designation,
        profileDetails.official_contact_phone,
      ];
      if (requiredEmployerFields.some((value) => !value.trim())) {
        toast.error("Please complete the required organization details.");
        return false;
      }
      if (
        !isValidWebUrl(profileDetails.website) ||
        !isValidWebUrl(profileDetails.patent_certificate_url) ||
        !isValidWebUrl(profileDetails.organization_linked_in)
      ) {
        toast.error("Enter valid organization URLs.");
        return false;
      }
      if (
        !/^\+?[0-9][0-9\s().-]{6,19}$/.test(
          profileDetails.official_contact_phone.trim()
        )
      ) {
        toast.error("Enter a valid official contact phone number.");
        return false;
      }
    } else if (
      !profileDetails.desired_position.trim() ||
      !profileDetails.skills.trim()
    ) {
      toast.error("Please provide your desired position and skills.");
      return false;
    }

    if (
      userSignupDetails.user === "job-seeker" &&
      (!isValidWebUrl(profileDetails.linkedin) ||
        !isValidWebUrl(profileDetails.portfolio))
    ) {
      toast.error("Enter valid LinkedIn and portfolio URLs.");
      return false;
    }

    return true;
  };

  const goToNextStep = () => {
    if (validateStep(currentStep)) {
      setCurrentStep((step) => Math.min(step + 1, steps.length - 1));
    }
  };

  const onSubmitHandler = async (event) => {
    event.preventDefault();
    if (currentStep < steps.length - 1) {
      goToNextStep();
      return;
    }

    for (let step = 0; step < steps.length - 1; step += 1) {
      if (!validateStep(step)) {
        setCurrentStep(step);
        return;
      }
    }

    try {
      const signupFormData = new FormData();
      Object.entries(userSignupDetails).forEach(([key, value]) => {
        signupFormData.append(key, value);
      });

      const {
        resume,
        organizationLogo,
        gstinDocument,
        panDocument,
        patentCertificateDocument,
        ...profile
      } = profileDetails;
      profile.organization_address = [
        profile.address_line_1,
        profile.address_line_2,
        profile.city,
        profile.state,
        profile.postal_code,
        profile.country,
      ]
        .filter(Boolean)
        .join(", ");
      signupFormData.append("profile", JSON.stringify(profile));
      [
        ["resume", resume],
        ["organizationLogo", organizationLogo],
        ["gstinDocument", gstinDocument],
        ["panDocument", panDocument],
        ["patentCertificateDocument", patentCertificateDocument],
      ].forEach(([field, file]) => {
        if (file) signupFormData.append(field, file);
      });

      const response = await axios.post(
        `${BASE_URL}/${END_POINTS.SIGNUP}`,
        signupFormData
      );

      if (response?.data?.status === 401) {
        toast.error(response?.data?.message);
        return;
      } else if (response?.data?.status === 409) {
        toast.error(response?.data?.message);
        return;
      }

      toast.success("Account and profile created. Please sign in.");
      navigate("/login");
    } catch (err) {
      toast.error(err?.response?.data?.message);
    }
  };

  return (
    <div
      className="min-h-screen flex items-center justify-center bg-cover bg-center p-4 sm:p-8"
      style={{ backgroundImage: `url(${signup})` }}
    >
      <form
        onSubmit={onSubmitHandler}
        className="bg-white bg-opacity-95 w-full max-w-5xl rounded-2xl p-6 shadow-2xl sm:p-8"
      >
        <h2 className="text-2xl font-bold text-center mb-6">
          Create an Account
        </h2>

        <div className="mb-8">
          <div
            role="progressbar"
            aria-label="Signup progress"
            aria-valuemin={1}
            aria-valuemax={steps.length}
            aria-valuenow={currentStep + 1}
            className="h-2 rounded-full bg-gray-200 overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-300"
              style={{ width: `${((currentStep + 1) / steps.length) * 100}%` }}
            />
          </div>
          <ol className="mt-4 grid grid-cols-4 gap-2">
            {steps.map((step, index) => (
              <li key={step}>
                <button
                  type="button"
                  aria-current={currentStep === index ? "step" : undefined}
                  onClick={() => setCurrentStep(index)}
                  className={`w-full text-left text-xs sm:text-sm ${
                    currentStep === index
                      ? "font-semibold text-indigo-700"
                      : index < currentStep
                        ? "text-indigo-600"
                        : "text-gray-500"
                  }`}
                >
                  <span
                    className={`mr-1 inline-flex h-6 w-6 items-center justify-center rounded-full ${
                      index <= currentStep
                        ? "bg-indigo-600 text-white"
                        : "bg-gray-200 text-gray-600"
                    }`}
                  >
                    {index + 1}
                  </span>
                  <span className="align-middle">{step}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>

        {currentStep === 0 && (
          <section>
            <h3 className="text-xl font-semibold text-gray-800 mb-4">
              Which profile would you like to create?
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              {[
                {
                  value: "job-seeker",
                  title: "Job Seeker",
                  description: "Showcase your experience and find your next role.",
                  icon: "💼",
                },
                {
                  value: "employer",
                  title: "Employer",
                  description: "Represent your organization and hire great talent.",
                  icon: "🏢",
                },
              ].map((option) => (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={userSignupDetails.user === option.value}
                  onClick={() => {
                    setUserSignupDetails((previous) => ({
                      ...previous,
                      user: option.value,
                    }));
                    setCurrentStep(1);
                  }}
                  className={`rounded-xl border-2 p-5 text-left transition-colors ${
                    userSignupDetails.user === option.value
                      ? "border-indigo-600 bg-indigo-50"
                      : "border-gray-200 hover:border-indigo-300"
                  }`}
                >
                  <span className="text-3xl" aria-hidden="true">{option.icon}</span>
                  <span className="mt-3 block font-semibold text-gray-800">
                    {option.title}
                  </span>
                  <span className="mt-1 block text-sm text-gray-600">
                    {option.description}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}
        {currentStep === 1 && !userSignupDetails.user && (
          <p className="rounded-lg bg-amber-50 p-4 text-amber-800">
            Choose an employer or job seeker profile in step 1 to continue.
          </p>
        )}

        {currentStep === 2 && (
          <section>
            <h3 className="text-xl font-semibold text-gray-800 mb-4">
              Account details
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input
                type="text"
                placeholder="First Name"
                required
                value={userSignupDetails.first_name}
                onChange={(e) =>
                  setUserSignupDetails((previous) => ({
                    ...previous,
                    first_name: e.target.value,
                  }))
                }
                className="input-field"
              />
              <input
                type="text"
                placeholder="Last Name"
                required
                value={userSignupDetails.last_name}
                onChange={(e) =>
                  setUserSignupDetails((previous) => ({
                    ...previous,
                    last_name: e.target.value,
                  }))
                }
                className="input-field"
              />
              <div
                className={
                  userSignupDetails.user === "employer" ? "md:col-span-2" : ""
                }
              >
                <input
                  type="email"
                  placeholder={
                    userSignupDetails.user === "employer"
                      ? "Official organization email *"
                      : "Email"
                  }
                  required
                  value={userSignupDetails.email}
                  onChange={(e) => {
                    setUserSignupDetails((previous) => ({
                      ...previous,
                      email: e.target.value,
                    }));
                    setEmailVerification({
                      status: "idle",
                      email: "",
                      domain: "",
                    });
                  }}
                  className="input-field"
                />
                {userSignupDetails.user === "employer" && (
                  <div className="mt-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-sm text-slate-700">
                      Verify an email on{" "}
                      <strong>{profileDetails.domain || "your organization’s domain"}</strong>.
                      Personal email providers can’t be used for employer accounts.
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-3">
                      {emailVerification.status === "verified" &&
                      isCurrentEmployerEmailVerified ? (
                        <span className="font-semibold text-emerald-700">
                          Organization email verified
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={sendEmployerEmailVerification}
                            disabled={emailVerificationLoading}
                            className="rounded-lg bg-indigo-600 px-4 py-2 font-semibold text-white hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
                          >
                            {emailVerificationLoading
                              ? "Please wait..."
                              : emailVerification.status === "sent"
                                ? "Resend verification link"
                                : "Send verification link"}
                          </button>
                          {emailVerification.status === "sent" && (
                            <button
                              type="button"
                              onClick={checkEmployerEmailVerification}
                              disabled={emailVerificationLoading}
                              className="rounded-lg border border-indigo-300 px-4 py-2 font-semibold text-indigo-700 hover:bg-indigo-50 disabled:opacity-60"
                            >
                              I verified my email
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                )}
              </div>
              <input
                type="tel"
                placeholder="Contact Number"
                required
                value={userSignupDetails.phone_number}
                onChange={(e) =>
                  setUserSignupDetails((previous) => ({
                    ...previous,
                    phone_number: e.target.value,
                  }))
                }
                className="input-field"
              />
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  placeholder="Password"
                  required
                  minLength={8}
                  value={userSignupDetails.password}
                  onChange={(e) =>
                    setUserSignupDetails((previous) => ({
                      ...previous,
                      password: e.target.value,
                    }))
                  }
                  className="input-field pr-10"
                />
                {showPassword ? (
                  <VisibilityOffIcon
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 cursor-pointer"
                    onClick={() => setShowPassword(!showPassword)}
                  />
                ) : (
                  <VisibilityOutlinedIcon
                    className="absolute right-3 top-1/2 transform -translate-y-1/2 text-gray-500 cursor-pointer"
                    onClick={() => setShowPassword(!showPassword)}
                  />
                )}
              </div>
              <input
                type="password"
                placeholder="Confirm Password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="input-field"
              />
            </div>
          </section>
        )}

        {currentStep === 1 && userSignupDetails.user === "employer" && (
          <section className="mt-8 border-t pt-6">
            <h3 className="text-xl font-semibold text-gray-800">Organization profile</h3>
            <p className="text-sm text-gray-500 mt-1 mb-4">
              Required fields are marked with *. GSTIN, PAN, and patent details are optional.
            </p>
            <p className="mb-4 text-sm text-slate-600">
              Your account name and verified organization email will be saved as the official contact.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input
                type="text"
                placeholder="Organization name *"
                value={profileDetails.organization_name}
                onChange={(e) => updateProfileDetails("organization_name", e.target.value)}
                className="input-field"
                required
              />
              <input
                type="text"
                placeholder="Organization domain * (e.g. example.com)"
                value={profileDetails.domain}
                onChange={(e) => {
                  updateProfileDetails("domain", e.target.value);
                  setEmailVerification({
                    status: "idle",
                    email: "",
                    domain: "",
                  });
                }}
                className="input-field"
                required
              />
              <input
                type="url"
                placeholder="Organization website * (https://...)"
                value={profileDetails.website}
                onChange={(e) => updateProfileDetails("website", e.target.value)}
                className="input-field"
                required
              />
              <input
                type="text"
                placeholder="Industry *"
                value={profileDetails.industry}
                onChange={(e) => updateProfileDetails("industry", e.target.value)}
                className="input-field"
                required
              />
              <select
                value={profileDetails.company_size}
                onChange={(e) => updateProfileDetails("company_size", e.target.value)}
                className="input-field"
                required
              >
                <option value="">Organization size *</option>
                <option value="1-10">1–10 employees</option>
                <option value="11-50">11–50 employees</option>
                <option value="51-200">51–200 employees</option>
                <option value="201-500">201–500 employees</option>
                <option value="501+">501+ employees</option>
              </select>
              <label>
                <span className="mb-1 block text-sm font-medium text-slate-700">
                  Organization logo (optional)
                </span>
                <input
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                  onChange={(e) =>
                    updateProfileDetails(
                      "organizationLogo",
                      e.target.files?.[0] || null
                    )
                  }
                  className="input-field"
                />
              </label>
              <input
                type="text"
                placeholder="GSTIN (optional)"
                value={profileDetails.gstin}
                onChange={(e) => updateProfileDetails("gstin", e.target.value)}
                className="input-field"
              />
              <label>
                <span className="mb-1 block text-sm font-medium text-slate-700">
                  GSTIN certificate (optional)
                </span>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  onChange={(e) =>
                    updateProfileDetails(
                      "gstinDocument",
                      e.target.files?.[0] || null
                    )
                  }
                  className="input-field"
                />
              </label>
              <input
                type="text"
                placeholder="Organization PAN (optional)"
                value={profileDetails.pan}
                onChange={(e) => updateProfileDetails("pan", e.target.value)}
                className="input-field"
              />
              <label>
                <span className="mb-1 block text-sm font-medium text-slate-700">
                  PAN document (optional)
                </span>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  onChange={(e) =>
                    updateProfileDetails(
                      "panDocument",
                      e.target.files?.[0] || null
                    )
                  }
                  className="input-field"
                />
              </label>
              <input
                type="text"
                placeholder="Patent certificate number (optional)"
                value={profileDetails.patent_certificate_number}
                onChange={(e) => updateProfileDetails("patent_certificate_number", e.target.value)}
                className="input-field"
              />
              <label>
                <span className="mb-1 block text-sm font-medium text-slate-700">
                  Patent certificate document (optional)
                </span>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                  onChange={(e) =>
                    updateProfileDetails(
                      "patentCertificateDocument",
                      e.target.files?.[0] || null
                    )
                  }
                  className="input-field"
                />
              </label>
              <input
                type="url"
                placeholder="Patent certificate reference URL (optional)"
                value={profileDetails.patent_certificate_url}
                onChange={(e) => updateProfileDetails("patent_certificate_url", e.target.value)}
                className="input-field"
              />
              <input
                type="text"
                placeholder="Official contact's role *"
                value={profileDetails.contact_designation}
                onChange={(e) => updateProfileDetails("contact_designation", e.target.value)}
                className="input-field"
                required
              />
              <input
                type="tel"
                placeholder="Official contact phone *"
                value={profileDetails.official_contact_phone}
                onChange={(e) =>
                  updateProfileDetails("official_contact_phone", e.target.value)
                }
                className="input-field"
                required
              />
              <input
                type="url"
                placeholder="Organization LinkedIn URL"
                value={profileDetails.organization_linked_in}
                onChange={(e) => updateProfileDetails("organization_linked_in", e.target.value)}
                className="input-field"
              />
              <input
                type="text"
                placeholder="Address line 1 *"
                value={profileDetails.address_line_1}
                onChange={(e) => updateProfileDetails("address_line_1", e.target.value)}
                className="input-field"
                required
              />
              <input
                type="text"
                placeholder="Address line 2"
                value={profileDetails.address_line_2}
                onChange={(e) => updateProfileDetails("address_line_2", e.target.value)}
                className="input-field"
              />
              <input
                type="text"
                placeholder="City *"
                value={profileDetails.city}
                onChange={(e) => updateProfileDetails("city", e.target.value)}
                className="input-field"
                required
              />
              <input
                type="text"
                placeholder="State / Province *"
                value={profileDetails.state}
                onChange={(e) => updateProfileDetails("state", e.target.value)}
                className="input-field"
                required
              />
              <input
                type="text"
                placeholder="Postal code *"
                value={profileDetails.postal_code}
                onChange={(e) => updateProfileDetails("postal_code", e.target.value)}
                className="input-field"
                required
              />
              <input
                type="text"
                placeholder="Country *"
                value={profileDetails.country}
                onChange={(e) => updateProfileDetails("country", e.target.value)}
                className="input-field"
                required
              />
              <textarea
                placeholder="About the organization"
                value={profileDetails.organization_description}
                onChange={(e) => updateProfileDetails("organization_description", e.target.value)}
                className="input-field md:col-span-2"
                rows="3"
              />
            </div>
          </section>
        )}

        {currentStep === 1 && userSignupDetails.user === "job-seeker" && (
          <section className="mt-8 border-t pt-6">
            <h3 className="text-xl font-semibold text-gray-800">Job seeker profile</h3>
            <p className="text-sm text-gray-500 mt-1 mb-4">
              Add your education, experience, skills, and job preferences.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <input
                type="text"
                placeholder="Desired position *"
                value={profileDetails.desired_position}
                onChange={(e) => updateProfileDetails("desired_position", e.target.value)}
                className="input-field"
                required
              />
              <input
                type="text"
                placeholder="Skills (comma separated) *"
                value={profileDetails.skills}
                onChange={(e) => updateProfileDetails("skills", e.target.value)}
                className="input-field"
                required
              />
              <input
                type="text"
                placeholder="Degree or qualification"
                value={profileDetails.degree}
                onChange={(e) => updateProfileDetails("degree", e.target.value)}
                className="input-field"
              />
              <input
                type="text"
                placeholder="Field of study"
                value={profileDetails.field_of_study}
                onChange={(e) => updateProfileDetails("field_of_study", e.target.value)}
                className="input-field"
              />
              <input
                type="text"
                placeholder="Institution"
                value={profileDetails.institution}
                onChange={(e) => updateProfileDetails("institution", e.target.value)}
                className="input-field"
              />
              <input
                type="number"
                placeholder="Graduation year"
                min="1950"
                max="2100"
                value={profileDetails.graduation_year}
                onChange={(e) => updateProfileDetails("graduation_year", e.target.value)}
                className="input-field"
              />
              <input
                type="number"
                placeholder="Years of experience"
                min="0"
                step="0.5"
                value={profileDetails.experience_years}
                onChange={(e) => updateProfileDetails("experience_years", e.target.value)}
                className="input-field"
              />
              <select
                value={profileDetails.employment_type}
                onChange={(e) => updateProfileDetails("employment_type", e.target.value)}
                className="input-field"
              >
                <option value="">Preferred employment type</option>
                <option value="Full-time">Full-time</option>
                <option value="Part-time">Part-time</option>
                <option value="Contract">Contract</option>
                <option value="Internship">Internship</option>
                <option value="Freelance">Freelance</option>
              </select>
              <input
                type="text"
                placeholder="Preferred locations (comma separated)"
                value={profileDetails.preferred_locations}
                onChange={(e) => updateProfileDetails("preferred_locations", e.target.value)}
                className="input-field"
              />
              <input
                type="text"
                placeholder="Expected salary (e.g. 8 LPA)"
                value={profileDetails.expected_salary}
                onChange={(e) => updateProfileDetails("expected_salary", e.target.value)}
                className="input-field"
              />
              <select
                value={profileDetails.availability}
                onChange={(e) => updateProfileDetails("availability", e.target.value)}
                className="input-field"
              >
                <option value="">Availability / notice period</option>
                <option value="Immediate">Immediate</option>
                <option value="15 days">15 days</option>
                <option value="30 days">30 days</option>
                <option value="60 days">60 days</option>
                <option value="90 days">90 days</option>
              </select>
              <input
                type="url"
                placeholder="LinkedIn profile"
                value={profileDetails.linkedin}
                onChange={(e) => updateProfileDetails("linkedin", e.target.value)}
                className="input-field"
              />
              <input
                type="url"
                placeholder="Portfolio or personal website"
                value={profileDetails.portfolio}
                onChange={(e) => updateProfileDetails("portfolio", e.target.value)}
                className="input-field"
              />
              <textarea
                placeholder="Experience details (companies, roles, dates)"
                value={profileDetails.experience_details}
                onChange={(e) => updateProfileDetails("experience_details", e.target.value)}
                className="input-field md:col-span-2"
                rows="3"
              />
              <label className="md:col-span-2">
                <span className="block text-sm text-gray-700 mb-1">Resume (PDF, DOC, or DOCX)</span>
                <input
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={(e) => updateProfileDetails("resume", e.target.files?.[0] || null)}
                  className="input-field"
                />
              </label>
            </div>
          </section>
        )}

        {currentStep === 3 && (
          <section className="space-y-5">
            <div>
              <h3 className="text-xl font-semibold text-gray-800">Review your details</h3>
              <p className="mt-1 text-sm text-gray-500">
                Use the steps above to make any changes before creating your account.
              </p>
            </div>
            <div className="rounded-xl border border-gray-200 p-4">
              <h4 className="font-semibold text-gray-800">Profile type</h4>
              <p className="mt-1 text-gray-600">
                {userSignupDetails.user === "employer"
                  ? "Employer"
                  : userSignupDetails.user === "job-seeker"
                    ? "Job Seeker"
                    : "Not selected"}
              </p>
            </div>
            <div className="rounded-xl border border-gray-200 p-4">
              <h4 className="font-semibold text-gray-800">Account details</h4>
              <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                {[
                  ["Name", `${userSignupDetails.first_name} ${userSignupDetails.last_name}`.trim()],
                  ["Email", userSignupDetails.email],
                  ["Phone", userSignupDetails.phone_number],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-sm text-gray-500">{label}</dt>
                    <dd className="break-words font-medium text-gray-800">
                      {value || "Not provided"}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="rounded-xl border border-gray-200 p-4">
              <h4 className="font-semibold text-gray-800">Profile details</h4>
              <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                {profileReviewFields.map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-sm text-gray-500">{label}</dt>
                    <dd className="break-words font-medium text-gray-800">
                      {value || "Not provided"}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          </section>
        )}

        <div className="mt-8 flex items-center justify-between gap-3 border-t pt-5">
          {currentStep > 0 ? (
            <button
              type="button"
              onClick={() => setCurrentStep((step) => Math.max(step - 1, 0))}
              className="rounded-lg border border-gray-300 px-5 py-2 font-medium text-gray-700 hover:bg-gray-50"
            >
              Back
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            className="text-sm text-blue-600 underline"
            onClick={() => navigate("/login")}
          >
            Already have an account? Sign in
          </button>

          {currentStep === 0 ? (
            <span className="text-sm text-gray-500">Choose a profile to continue</span>
          ) : currentStep < steps.length - 1 ? (
            <button
              type="button"
              onClick={goToNextStep}
              className="rounded-lg bg-indigo-600 px-5 py-2 font-semibold text-white hover:bg-indigo-700"
            >
              Continue
            </button>
          ) : (
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-5 py-2 font-semibold text-white hover:bg-blue-700"
            >
              Create account
            </button>
          )}
        </div>

        <Toaster />
      </form>
    </div>
  );
};

export default Signup;
