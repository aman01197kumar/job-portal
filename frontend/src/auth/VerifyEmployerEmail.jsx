import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import axios from "axios";

const VerifyEmployerEmail = () => {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const [verification, setVerification] = useState({
    loading: true,
    message: "",
    success: false,
  });
  const BASE_URL = import.meta.env.VITE_BASE_URL;

  useEffect(() => {
    let active = true;

    if (!token) {
      setVerification({
        loading: false,
        message: "This verification link is missing its token.",
        success: false,
      });
      return () => {
        active = false;
      };
    }

    axios
      .post(`${BASE_URL}/verify-employer-email`, { token })
      .then((response) => {
        if (!active) return;
        setVerification({
          loading: false,
          message: response.data?.message || "Organization email verified.",
          success: true,
        });
      })
      .catch((error) => {
        if (!active) return;
        setVerification({
          loading: false,
          message:
            error?.response?.data?.message ||
            "Could not verify this email. Request a new verification link.",
          success: false,
        });
      });

    return () => {
      active = false;
    };
  }, [BASE_URL, token]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
      <section className="w-full max-w-lg rounded-2xl bg-white p-8 text-center shadow-xl">
        <h1 className="text-2xl font-bold text-slate-900">
          Verify organization email
        </h1>
        <p
          role="status"
          className={`mt-4 ${
            verification.success ? "text-emerald-700" : "text-slate-600"
          }`}
        >
          {verification.loading
            ? "Verifying your email..."
            : verification.message}
        </p>
        {!verification.loading && verification.success && (
          <p className="mt-3 text-sm text-slate-600">
            Return to the employer signup tab and select “I verified my email”.
          </p>
        )}
        {!verification.loading && !verification.success && (
          <Link
            to="/signup?role=employer"
            className="mt-6 inline-flex rounded-lg bg-indigo-600 px-5 py-3 font-semibold text-white hover:bg-indigo-700"
          >
            Return to employer signup
          </Link>
        )}
      </section>
    </main>
  );
};

export default VerifyEmployerEmail;
