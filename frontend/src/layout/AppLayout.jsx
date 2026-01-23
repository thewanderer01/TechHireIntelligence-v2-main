import { useLocation } from "react-router-dom";
import { Link } from "react-router-dom";

export default function AppLayout({ children, active }) {
  const location = useLocation();

  const isAuthPage =
    location.pathname === "/login" ||
    location.pathname === "/register";

  // 👉 AUTH PAGES: FULL SCREEN
  if (isAuthPage) {
    return (
      <div className="w-screen h-screen overflow-hidden">
        {children}
      </div>
    );
  }

  // Navigation items
  const navItems = [
    { path: "/dashboard", label: "Dashboard", icon: "📊" },
    { path: "/interview-coach", label: "Interview Coach", icon: "🎤" },
    { path: "/profile", label: "Profile", icon: "👤" },
    { path: "/jobs", label: "Jobs", icon: "💼" },
  ];

  // 👉 APP PAGES: CENTERED HEADER + CONTENT
  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header - Centered */}
      <header className="bg-white shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex flex-col items-center space-y-6">
            {/* Logo/Title in center */}
            <div className="text-center">
              <h1 className="text-3xl font-bold bg-gradient-to-r from-blue-600 to-blue-800 bg-clip-text text-transparent">
                TechHire Intelligence
              </h1>
              <p className="text-gray-600 text-sm mt-1">Your Career Growth Platform</p>
            </div>

            {/* Navigation Buttons - Centered */}
            <div className="flex flex-wrap justify-center gap-4">
              {navItems.map((item) => (
                <Link
                  key={item.path}
                  to={item.path}
                  className={`
                    flex items-center gap-2 px-6 py-3 rounded-lg font-medium transition-all duration-200
                    ${active === item.path 
                      ? 'bg-blue-600 text-white shadow-lg shadow-blue-100 transform -translate-y-1' 
                      : 'bg-white text-gray-700 hover:bg-blue-50 hover:text-blue-700 border border-gray-200 hover:border-blue-200 hover:shadow-md'
                    }
                  `}
                >
                  <span className="text-lg">{item.icon}</span>
                  <span>{item.label}</span>
                  {active === item.path && (
                    <span className="ml-2 w-2 h-2 bg-white rounded-full animate-pulse"></span>
                  )}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-6 py-8">
        {children}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-12">
        <div className="max-w-7xl mx-auto px-6 py-6">
          <div className="text-center text-gray-600 text-sm">
            <p>© 2024 TechHire Intelligence. All rights reserved.</p>
            <p className="mt-1">Empowering your career journey with AI-driven insights</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
