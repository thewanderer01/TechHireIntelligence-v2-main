import {
  HomeIcon,
  DocumentTextIcon,
  AcademicCapIcon,
  ChartBarIcon,
  UserIcon,
} from "@heroicons/react/24/outline";

const navItems = [
  { name: "Dashboard", icon: HomeIcon },
  { name: "Resume", icon: DocumentTextIcon },
  { name: "Roadmap", icon: AcademicCapIcon },
  { name: "Interview Coach", icon: UserIcon },
  { name: "Analytics", icon: ChartBarIcon },
];

export default function Sidebar({ active = "Dashboard" }) {
  return (
    <aside className="w-64 bg-white border-r min-h-screen flex flex-col">
      {/* BRAND */}
      <div className="px-6 py-6 border-b">
        <h1 className="text-2xl font-bold text-blue-600 leading-tight">
          TechHire
          <span className="block text-sm font-medium text-gray-500">
            Intelligence
          </span>
        </h1>
      </div>

      {/* NAVIGATION */}
      <nav className="flex-1 px-4 py-6">
        <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-4">
          Main Menu
        </p>

        <ul className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = active === item.name;

            return (
              <li
                key={item.name}
                className={`flex items-center gap-3 px-4 py-2.5 rounded-lg cursor-pointer transition
                  ${
                    isActive
                      ? "bg-blue-50 text-blue-600 font-semibold"
                      : "text-gray-700 hover:bg-gray-100"
                  }`}
              >
                <Icon
                  className={`h-5 w-5 ${
                    isActive ? "text-blue-600" : "text-gray-400"
                  }`}
                />
                <span>{item.name}</span>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* FOOTER / PROFILE */}
      <div className="px-6 py-4 border-t">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-blue-100 flex items-center justify-center font-bold text-blue-600">
            S
          </div>
          <div>
            <p className="text-sm font-semibold text-gray-800">Student</p>
            <p className="text-xs text-gray-500">Career Dashboard</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
