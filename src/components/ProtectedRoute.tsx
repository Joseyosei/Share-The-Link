import { Navigate, useLocation } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { hasAppleProvider } from "@/lib/apple-auth";
import { AppleProfileGate } from "@/components/AppleProfileGate";

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export const ProtectedRoute = ({ children }: ProtectedRouteProps) => {
  const { isLoaded, isSignedIn, user } = useAuth();
  const location = useLocation();

  if (!isLoaded) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isSignedIn) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if(user && user.app_metadata?.provider === "apple" && hasAppleProvider(user)) return <AppleProfileGate key={user.id} userId={user.id}>{children}</AppleProfileGate>;
  return <>{children}</>;
};
