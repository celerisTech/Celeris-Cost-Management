import React from "react";

export default function LoadingState({
  message = "Loading...",
  subtext = "",
  fullscreen = true,
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center w-full text-white px-4 ${
        fullscreen ? "min-h-screen" : "min-h-[320px] py-12 rounded-xl"
      }`}
    >
      {/* Geometric Gray & White Animated Emblem */}
      <div className="relative flex items-center justify-center w-24 h-24 mb-6">
        {/* Outer rotating ring */}
        <div
          className="absolute inset-0 rounded-full border-2 border-blue-400 border-t-white border-r-gray-400 animate-spin"
          style={{ animationDuration: "1.1s" }}
        />

        {/* Inner counter-rotating ring */}
        <div
          className="absolute inset-2.5 rounded-full border-2 border-blue-400 border-b-white border-l-gray-500 animate-spin"
          style={{ animationDirection: "reverse", animationDuration: "1.6s" }}
        />

        {/* Geometric diagonal-split core */}
        <div className="relative w-12 h-12 overflow-hidden flex items-center justify-center">
          <img
            src="/logo.png"
            alt="Celeris Solutions"
            className="relative z-10 w-7 h-7 object-contain animate-pulse"
          />
        </div>
      </div>

      {/* Company Name in White & Gray */}
      <div className="text-lg sm:text-xl font-semibold tracking-wider mb-2">
        <span className="text-gray-600">Celeris</span>{" "}
        <span className="text-gray-600">Solutions</span>
      </div>

      {/* Loading Message */}
      {message && (
        <p className="text-xs sm:text-sm font-medium tracking-[0.18em] uppercase text-gray-500 text-center">
          {message}
        </p>
      )}

      {/* Optional Subtext */}
      {subtext && (
        <p className="mt-1.5 text-xs text-gray-700 text-center max-w-xs">
          {subtext}
        </p>
      )}

      {/* Animated Gray & White Dot Pulse */}
      <div className="flex items-center space-x-2 mt-5">
        <span
          className="w-2 h-2 bg-[#A64D20] rounded-full animate-bounce"
          style={{ animationDelay: "0s" }}
        />
        <span
          className="w-2 h-2 bg-[#A64D20] rounded-full animate-bounce"
          style={{ animationDelay: "0.18s" }}
        />
        <span
          className="w-2 h-2 bg-[#A64D20] rounded-full animate-bounce"
          style={{ animationDelay: "0.36s" }}
        />
      </div>
    </div>
  );
}
