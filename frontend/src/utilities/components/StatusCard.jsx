import React from "react";
import { useNavigate } from "react-router-dom";

const StatusCard = (stat) => {
  const navigate = useNavigate();

  return (
    <button
      type="button"
      className="w-full rounded-xl border border-gray-100 bg-white p-6 text-left shadow-lg transition hover:-translate-y-0.5 hover:shadow-xl"
      onClick={() => navigate(stat.url)}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium text-gray-600">{stat.title}</p>
          <p className="text-3xl font-bold text-gray-900 mt-2">{stat.value}</p>
          {stat.change && (
            <p className="text-sm text-green-600 mt-1">{stat.change}</p>
          )}
        </div>
      </div>
    </button>
  );
};

export default React.memo(StatusCard);
