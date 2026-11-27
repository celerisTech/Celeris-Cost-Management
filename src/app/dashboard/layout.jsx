import React from "react";
import Navbar from "../components/Navbar";
import { Home, Wallet, PieChart, Settings } from "lucide-react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const metadata = {
  title: "Celeris Solutions",
};

export default async function DashboardLayout({ children }) {
  // Server-side auth check: ccms_token is HttpOnly, so check it here
  const cookieStore = await cookies();
  const token = cookieStore.get("ccms_token")?.value;

  if (!token) {
    redirect("/");
  }

  return (
    <div
      className="h-screen text-[#0f2847]"
      style={{
        background: "linear-gradient(180deg, #fffcefff 0%, #fff7faff 48%, #fffcf7ff 100%)",
      }}
    >
      <div className="flex h-screen">
        <Navbar />
        <main className="flex-1 overflow-y-auto min-w-0">
          {/* Page container */}
          <div className="mx-auto ">{children}</div> 
        </main>
      </div>
    </div>
  );
}
