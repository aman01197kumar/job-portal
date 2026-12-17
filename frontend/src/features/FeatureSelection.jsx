import { Link } from "react-router-dom";

const FeatureSelection = () => {
    const features = [
        {
            title: "I want a job",
            subtitle: "Find your next opportunity",
            description:
                "Create your profile, showcase your skills, and get hired by top companies.",
            icon: "💼",
            to: "/signup?role=job-seeker",
            gradient: "from-indigo-500 to-blue-500",
        },
        {
            title: "I provide jobs",
            subtitle: "Hire the right talent",
            description:
                "Post jobs, review candidates, and hire faster with smart filtering.",
            icon: "🏢",
            to: "/signup?role=employer",
            gradient: "from-emerald-500 to-teal-500",
        },
    ];

    return (
        <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center px-6">
            <div className="max-w-6xl w-full">
                {/* Header */}
                <div className="text-center mb-12">
                    <h1 className="text-4xl md:text-5xl font-bold text-gray-800">
                        How do you want to get started? 🚀
                    </h1>
                    <p className="mt-4 text-gray-500 text-lg">
                        Choose an option that best describes your goal.
                    </p>
                </div>

                {/* Cards */}
                <div className="grid gap-8 md:grid-cols-2">
                    {features.map((item, index) => (
                        <Link
                            key={index}
                            to={item.to}
                            className="group w-full cursor-pointer rounded-2xl bg-white p-8 text-left shadow-lg
                         transition-all duration-300 hover:-translate-y-2 hover:shadow-2xl focus:outline-none focus:ring-4 focus:ring-indigo-200"
                        >
                            {/* Icon */}
                            <div
                                className={`w-16 h-16 flex items-center justify-center text-3xl 
                            rounded-xl bg-gradient-to-r ${item.gradient} text-white mb-6`}
                            >
                                {item.icon}
                            </div>

                            {/* Text */}
                            <h2 className="text-2xl font-semibold text-gray-800 mb-1">
                                {item.title}
                            </h2>
                            <p className="text-sm text-indigo-600 font-medium mb-3">
                                {item.subtitle}
                            </p>
                            <p className="text-gray-500 mb-6">
                                {item.description}
                            </p>

                            {/* CTA */}
                            <span className="inline-flex items-center gap-2 font-semibold text-indigo-600 group-hover:text-indigo-700">
                                Get Started
                                <span className="transition-transform group-hover:translate-x-1">
                                    →
                                </span>
                            </span>
                        </Link>
                    ))}
                </div>
            </div>
        </div>
    );
};

export default FeatureSelection;
