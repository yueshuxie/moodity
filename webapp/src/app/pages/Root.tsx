import { Outlet } from "react-router";
import { BottomNav } from "../components/BottomNav";
import { InsufficientCreditsDialog } from "../components/InsufficientCreditsDialog";

export function Root() {
  return (
    <div className="min-h-dvh bg-gray-50 overflow-x-hidden">
      {/* Mobile container */}
      <div className="max-w-md mx-auto bg-transparent min-h-dvh relative overflow-x-hidden">
        {/* Main content */}
        <div className="min-h-dvh">
          <Outlet />
        </div>
        
        {/* Bottom navigation */}
        <BottomNav />
      </div>
      
      {/* Global Dialogs */}
      <InsufficientCreditsDialog />
    </div>
  );
}
