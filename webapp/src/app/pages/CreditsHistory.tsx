import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { motion } from "motion/react";
import { useCredits, useUserCredits } from "../contexts/CreditsContext";
import { useAuth } from "../contexts/AuthContext";

const REASON_LABELS: Record<string, string> = {
  register_bonus: "注册奖励",
  daily_login: "每日登录",
  referral_reward: "邀请好友奖励",
  referral_reward_from_friend: "使用推荐码奖励",
  copyright_registration: "版权登记奖励",
  first_share: "首次分享奖励",
  create_music: "创作音乐消耗",
};

const formatDateTime = (value: string) =>
  new Date(value).toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

export function CreditsHistory() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { credits, history, historyError, refreshHistory, getCreateMusicCost } = useCredits();
  const { credits: userCredits } = useUserCredits();
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }

    let cancelled = false;
    const load = async () => {
      setIsLoading(true);
      try {
        await refreshHistory(1, 100);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void load();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, navigate, refreshHistory]);

  const totalCredits = credits?.totalCredits ?? userCredits?.totalCredits ?? 0;

  const groupedHistory = useMemo(() => history, [history]);

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      <div className="bg-white px-6 pt-12 pb-4 sticky top-0 z-10 shadow-sm">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate(-1)}
            className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-gray-100 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-gray-900" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-gray-900">灵感值明细</h1>
            <p className="text-sm text-gray-500">查看每一笔获得与消耗记录</p>
          </div>
        </div>
      </div>

      <div className="px-6 py-5">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-100 rounded-2xl px-5 py-4 mb-5"
        >
          <p className="text-sm text-gray-500 mb-1">当前灵感值</p>
          <div className="flex items-end justify-between gap-4">
            <p className="text-4xl font-bold text-gray-900 leading-none">{totalCredits}</p>
            <p className="text-sm text-gray-500">创作音乐消耗 {getCreateMusicCost()} 个灵感值</p>
          </div>
        </motion.div>

        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, index) => (
              <div
                key={`credits-history-skeleton-${index}`}
                className="h-20 rounded-2xl bg-gray-200/70 animate-pulse"
              />
            ))}
          </div>
        ) : historyError ? (
          <div className="bg-white rounded-2xl border border-red-200 px-5 py-10 text-center text-red-600">
            {historyError}
          </div>
        ) : groupedHistory.length > 0 ? (
          <div className="space-y-3">
            {groupedHistory.map((item) => {
              const isEarn = item.changeType === "earn";
              const title = REASON_LABELS[item.reason] ?? item.reason;
              return (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white rounded-2xl p-4 shadow-sm border border-gray-200"
                >
                  <div className="flex items-start gap-4">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center text-lg font-bold ${
                        isEarn
                          ? "bg-emerald-50 text-emerald-600"
                          : "bg-rose-50 text-rose-600"
                      }`}
                    >
                      {isEarn ? "+" : "-"}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-3 mb-1">
                        <h3 className="font-semibold text-gray-900 truncate">{title}</h3>
                        <span
                          className={`text-base font-bold whitespace-nowrap ${
                            isEarn ? "text-emerald-600" : "text-rose-600"
                          }`}
                        >
                          {isEarn ? "+" : "-"}
                          {item.amount}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 break-words">
                        {item.description || "系统记录"}
                      </p>
                      <p className="text-xs text-gray-400 mt-2">
                        {formatDateTime(item.createdAt)}
                      </p>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-gray-200 px-5 py-10 text-center text-gray-500">
            暂无灵感值明细
          </div>
        )}

        <button
          onClick={() => navigate("/credits/tasks")}
          className="mt-5 w-full bg-white rounded-2xl border border-gray-200 px-4 py-4 flex items-center justify-between text-gray-800"
        >
          <span>返回灵感值任务</span>
          <ChevronRight className="w-5 h-5 text-gray-400" />
        </button>
      </div>
    </div>
  );
}
