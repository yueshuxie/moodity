import { useState, useEffect, MouseEvent } from "react";
import { UserPlus, UserCheck } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useNavigate } from "react-router";
import { LoginRequiredDialog } from "./LoginRequiredDialog";

interface FollowButtonProps {
  userId?: string;
  isFollowing?: boolean;
  onToggle?: (newState: boolean) => Promise<void> | void;
  size?: "sm" | "md" | "lg";
  variant?: "primary" | "secondary";
}

export function FollowButton({
  userId,
  isFollowing: propIsFollowing,
  onToggle,
  size = "sm",
  variant = "primary",
}: FollowButtonProps) {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const [showLoginDialog, setShowLoginDialog] = useState(false);
  const [isFollowing, setIsFollowing] = useState(Boolean(propIsFollowing));
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    setIsFollowing(Boolean(propIsFollowing));
  }, [propIsFollowing]);

  if (userId === user?.id) {
    return null;
  }

  const handleClick = async (e: MouseEvent) => {
    e.stopPropagation();

    if (!isAuthenticated) {
      setShowLoginDialog(true);
      return;
    }

    if (isSubmitting) {
      return;
    }

    const newState = !isFollowing;
    setIsFollowing(newState);
    setIsSubmitting(true);

    if (onToggle) {
      try {
        await onToggle(newState);
      } catch {
        setIsFollowing(!newState);
      } finally {
        setIsSubmitting(false);
      }
    } else {
      setIsSubmitting(false);
    }
  };

  const sizeClasses = {
    sm: "px-3 py-1 text-xs gap-1",
    md: "px-4 py-2 text-sm gap-2",
    lg: "px-6 py-3 text-base gap-2",
  };

  const iconSizes = {
    sm: "w-3 h-3",
    md: "w-4 h-4",
    lg: "w-5 h-5",
  };

  return (
    <>
      <LoginRequiredDialog
        open={showLoginDialog}
        onOpenChange={setShowLoginDialog}
        feature="关注用户"
        onConfirm={() => {
          setShowLoginDialog(false);
          navigate("/login");
        }}
      />

      <button
        onClick={handleClick}
        disabled={isSubmitting}
        className={`
          ${sizeClasses[size]}
          flex items-center justify-center
          ${isFollowing
            ? `
              bg-white/90 text-gray-700
              hover:bg-white
              ${variant === "secondary" ? "border border-gray-300" : ""}
            `
            : variant === "primary"
              ? "bg-white/90 hover:bg-white text-indigo-600"
              : "bg-white text-indigo-600 border border-indigo-600 hover:bg-indigo-50"
          }
          rounded-full font-medium transition-all
          ${isFollowing ? "" : "shadow-sm"}
          disabled:opacity-60 disabled:cursor-not-allowed
        `}
      >
        {isFollowing ? (
          <>
            <UserCheck className={iconSizes[size]} />
            <span>已关注</span>
          </>
        ) : (
          <>
            <UserPlus className={iconSizes[size]} />
            <span>关注</span>
          </>
        )}
      </button>
    </>
  );
}
