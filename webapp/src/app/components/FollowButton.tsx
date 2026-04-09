import { useState } from "react";
import { UserPlus, UserCheck } from "lucide-react";
import { useAuth } from "../contexts/AuthContext";
import { useNavigate } from "react-router";
import { LoginRequiredDialog } from "./LoginRequiredDialog";

interface FollowButtonProps {
  userId?: string; // 目标用户ID
  isFollowing?: boolean; // 如果提供了userId则忽略此项
  onToggle?: (newState: boolean) => void;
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

  // 如果是自己，不显示关注按钮
  if (userId === user?.id) {
    return <></>;
  }

  // Use prop or default to false
  const [isFollowing, setIsFollowing] = useState(propIsFollowing || false);

  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation(); // 防止触发父元素的点击事件
    
    // 检查登录状态
    if (!isAuthenticated) {
      setShowLoginDialog(true);
      return;
    }
    
    const newState = !isFollowing;
    setIsFollowing(newState);
    onToggle?.(newState);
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

  if (isFollowing) {
    return (
      <>
        <button
          onClick={handleClick}
          className={`
            ${sizeClasses[size]}
            flex items-center justify-center
            bg-white/90 text-gray-700
            hover:bg-white
            rounded-full font-medium transition-all
            ${variant === "secondary" ? "border border-gray-300" : ""}
          `}
        >
          <UserCheck className={iconSizes[size]} />
          <span>已关注</span>
        </button>
        <LoginRequiredDialog
          open={showLoginDialog}
          onOpenChange={setShowLoginDialog}
          feature="关注用户"
          onConfirm={() => {
            setShowLoginDialog(false);
            navigate("/login");
          }}
        />
      </>
    );
  }

  return (
    <>
      <button
        onClick={handleClick}
        className={`
          ${sizeClasses[size]}
          flex items-center justify-center
          ${
            variant === "primary"
              ? "bg-white/90 hover:bg-white text-indigo-600"
              : "bg-white text-indigo-600 border border-indigo-600 hover:bg-indigo-50"
          }
          rounded-full font-medium transition-all shadow-sm
        `}
      >
        <UserPlus className={iconSizes[size]} />
        <span>关注</span>
      </button>
      <LoginRequiredDialog
        open={showLoginDialog}
        onOpenChange={setShowLoginDialog}
        feature="关注用户"
        onConfirm={() => {
          setShowLoginDialog(false);
          navigate("/login");
        }}
      />
    </>
  );
}
