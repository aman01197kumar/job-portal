import { useEffect, useState } from "react";
import axios from "axios";
import { BriefcaseBusiness, Building2, Globe, Mail, MapPin } from "lucide-react";
import EmployerHeader from "../../layouts/EmployerHeader";
import { END_POINTS } from "../../assets/END_POINTS";

const AboutEmployer = ({ token }) => {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const activeToken = token || localStorage.getItem("token");
  const baseUrl = import.meta.env.VITE_BASE_URL;

  useEffect(() => {
    let active = true;

    if (!activeToken) {
      setError("Please sign in to view your employer profile.");
      setLoading(false);
      return undefined;
    }

    axios
      .get(`${baseUrl}/${END_POINTS.GET_USER_PROFILE}`, {
        headers: { Authorization: `Bearer ${activeToken}` },
      })
      .then((response) => {
        const user =
          response?.data?.data?.user ??
          response?.data?.user ??
          response?.data?.data ??
          response?.data;
        if (!user || typeof user !== "object" || Array.isArray(user)) {
          throw new Error("Profile response did not contain user data.");
        }
        if (active) setProfile(user);
      })
      .catch((requestError) => {
        if (active) {
          setError(
            requestError.response?.data?.message ||
              "Unable to load your employer profile."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [activeToken, baseUrl]);

  const companyName =
    profile?.company || profile?.organisation_name || profile?.username || "Your company";
  const websiteHref = profile?.website
    ? /^https?:\/\//i.test(profile.website)
      ? profile.website
      : `https://${profile.website}`
    : "";

  return (
    <>
      <EmployerHeader />
      <main className="min-h-screen bg-slate-50 px-4 py-10 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-5xl">
          <div className="mb-6">
            <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">
              Employer workspace
            </p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900">
              About your company
            </h1>
            <p className="mt-2 text-slate-600">
              Your employer profile and contact information.
            </p>
          </div>

          {error && (
            <p role="alert" className="mb-5 rounded-lg bg-red-50 p-4 text-sm text-red-700">
              {error}
            </p>
          )}

          {loading ? (
            <p className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-slate-600">
              Loading your employer profile…
            </p>
          ) : profile ? (
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="bg-gradient-to-r from-blue-700 to-indigo-700 px-6 py-10 text-white sm:px-10">
                <span className="inline-flex rounded-xl bg-white/15 p-3">
                  <Building2 className="h-8 w-8" />
                </span>
                <h2 className="mt-5 text-2xl font-bold sm:text-3xl">
                  {companyName}
                </h2>
                {profile.jobTitle && (
                  <p className="mt-2 text-blue-100">{profile.jobTitle}</p>
                )}
              </div>

              <div className="grid gap-8 p-6 sm:p-10 md:grid-cols-[1fr_18rem]">
                <section>
                  <h3 className="text-lg font-semibold text-slate-900">
                    About
                  </h3>
                  <p className="mt-3 whitespace-pre-line leading-7 text-slate-600">
                    {profile.bio || "Add a company description to introduce your organization to job seekers."}
                  </p>
                </section>

                <aside className="rounded-xl bg-slate-50 p-5">
                  <h3 className="font-semibold text-slate-900">Contact details</h3>
                  <dl className="mt-4 space-y-4">
                    {profile.email && (
                      <div className="flex items-start gap-3">
                        <Mail className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                        <div className="min-w-0">
                          <dt className="text-xs text-slate-500">Email</dt>
                          <dd className="break-all text-sm text-slate-800">
                            <a className="hover:text-blue-700" href={`mailto:${profile.email}`}>
                              {profile.email}
                            </a>
                          </dd>
                        </div>
                      </div>
                    )}
                    {profile.location && (
                      <div className="flex items-start gap-3">
                        <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                        <div>
                          <dt className="text-xs text-slate-500">Location</dt>
                          <dd className="text-sm text-slate-800">{profile.location}</dd>
                        </div>
                      </div>
                    )}
                    {websiteHref && (
                      <div className="flex items-start gap-3">
                        <Globe className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                        <div className="min-w-0">
                          <dt className="text-xs text-slate-500">Website</dt>
                          <dd className="break-all text-sm text-slate-800">
                            <a
                              className="hover:text-blue-700"
                              href={websiteHref}
                              target="_blank"
                              rel="noopener noreferrer"
                            >
                              {profile.website}
                            </a>
                          </dd>
                        </div>
                      </div>
                    )}
                    {profile.jobTitle && (
                      <div className="flex items-start gap-3">
                        <BriefcaseBusiness className="mt-0.5 h-4 w-4 shrink-0 text-blue-700" />
                        <div>
                          <dt className="text-xs text-slate-500">Role</dt>
                          <dd className="text-sm text-slate-800">{profile.jobTitle}</dd>
                        </div>
                      </div>
                    )}
                    {!profile.email &&
                      !profile.location &&
                      !websiteHref &&
                      !profile.jobTitle && (
                        <p className="text-sm text-slate-500">
                          Contact details have not been added yet.
                        </p>
                      )}
                  </dl>
                </aside>
              </div>
            </div>
          ) : null}
        </div>
      </main>
    </>
  );
};

export default AboutEmployer;
