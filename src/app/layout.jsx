import "./globals.css";
import { Toaster } from "react-hot-toast";
import EscNavigationHandler from "./components/EscNavigationHandler";

export const metadata = {
  title: "Celeris Solutions",
  icons: {
    icon: "/logo.svg", 
  },
};


export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="antialiased font-serif">
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 3500,
            style: {
              background: "#fffcf7",
              color: "#0f2847",
              border: "1px solid #cbd5e1",
              borderRadius: "2px",
              fontSize: "12px",
              fontWeight: 600,
              padding: "10px 14px",
              boxShadow: "0 10px 25px -5px rgba(15, 40, 71, 0.14)",
            },
            success: {
              style: {
                borderLeft: "4px solid #059669",
              },
              iconTheme: {
                primary: "#059669",
                secondary: "#ffffff",
              },
            },
            error: {
              style: {
                borderLeft: "4px solid #dc2626",
              },
              iconTheme: {
                primary: "#dc2626",
                secondary: "#ffffff",
              },
            },
            loading: {
              style: {
                borderLeft: "4px solid #A64D20",
              },
            },
          }}
        />
        <EscNavigationHandler />
        {children}
      </body>
    </html>
  );
}

