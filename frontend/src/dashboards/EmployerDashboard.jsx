import { Link } from "react-router-dom";
import { ArrowRight, BriefcaseBusiness, Building2, ChartNoAxesCombined } from "lucide-react";
import EmployerHeader from "../layouts/EmployerHeader";

const EmployerDashboard = ({ userData }) => {
  const cards = [
    {
      title: "Post a Job",
      description: "Create a new opportunity and reach qualified candidates.",
      path: "/admin/job-posting",
      icon: BriefcaseBusiness,
      iconStyle: "bg-blue-100 text-blue-700",
    },
    {
      title: "Posted Jobs & Statistics",
      description: "Review your listings, applicant counts, and job activity.",
      path: "/admin/job-posted",
      icon: ChartNoAxesCombined,
      iconStyle: "bg-emerald-100 text-emerald-700",
    },
    {
      title: "About Employer",
      description: "View your employer profile and company contact details.",
      path: "/about-employer",
      icon: Building2,
      iconStyle: "bg-violet-100 text-violet-700",
    },
  ];

  return (
    <>
      <EmployerHeader />

      <main className="min-h-screen bg-slate-50 px-4 py-12 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-6xl">
          <div className="mb-10">
            <p className="text-sm font-semibold uppercase tracking-wide text-blue-700">
              Employer workspace
            </p>
            <h1 className="mt-2 text-3xl font-bold text-slate-900 sm:text-4xl">
              Welcome{userData?.username ? `, ${userData.username}` : ""}
            </h1>
            <p className="mt-3 max-w-2xl text-slate-600">
              Manage your job listings, track applicants, and keep your employer
              profile up to date.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {cards.map((card) => {
              const Icon = card.icon;
              return (
                <Link
                  key={card.path}
                  to={card.path}
                  className="group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
                >
                  <span className={`inline-flex rounded-xl p-3 ${card.iconStyle}`}>
                    <Icon className="h-6 w-6" />
                  </span>
                  <h2 className="mt-5 text-lg font-semibold text-slate-900">
                    {card.title}
                  </h2>
                  <p className="mt-2 min-h-12 text-sm leading-6 text-slate-600">
                    {card.description}
                  </p>
                  <span className="mt-5 inline-flex items-center gap-2 text-sm font-semibold text-blue-700">
                    Open
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      </main>
    </>
  );
};

export default EmployerDashboard;
