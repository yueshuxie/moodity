import { useEffect, useState } from "react";
import { useNavigate } from "react-router";
import { ArrowLeft, ChevronRight, Music4, Share2, Sparkles } from "lucide-react";
import { motion } from "motion/react";
import { musicApi } from "../services/api";
import { useAuth } from "../contexts/AuthContext";

export function FirstShareGuide() {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const [hasMusic, setHasMusic] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }

    let cancelled = false;

    const checkMyMusic = async () => {
      setIsLoading(true);
      try {
        const result = await musicApi.listMusic({
          type: "my",
          sort: "latest",
          pageSize: 1,
        });

        if (!cancelled) {
          setHasMusic(result.items.length > 0);
        }
      } catch {
        if (!cancelled) {
          setHasMusic(false);
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    void checkMyMusic();

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, navigate]);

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
            <h1 className="text-xl font-bold text-gray-900">首次分享</h1>
            <p className="text-sm text-gray-500">分享一首你的音乐给朋友，即可完成任务</p>
          </div>
        </div>
      </div>

      <div className="px-6 py-6">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 rounded-3xl p-6 text-white shadow-lg mb-5"
        >
          <div className="w-14 h-14 rounded-2xl bg-white/18 flex items-center justify-center mb-4">
            <Share2 className="w-7 h-7" />
          </div>
          <h2 className="text-2xl font-bold mb-2">分享一首你喜欢的作品</h2>
          <p className="text-white/88 text-sm leading-6">
            进入我的创作，选择一首音乐后点击分享，就可以完成首次分享任务并获得奖励。
          </p>
        </motion.div>

        <div className="bg-white rounded-3xl border border-gray-200 shadow-sm p-5 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center flex-shrink-0">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <p className="text-base font-semibold text-gray-900 mb-1">完成方式很简单</p>
              <p className="text-sm text-gray-600 leading-6">
                {hasMusic
                  ? "你已经有可分享的作品了，进入我的创作后，打开任意一首音乐并点击分享即可。"
                  : "如果你还没有作品，也可以先创作一首新音乐，再回来完成首次分享任务。"}
              </p>
            </div>
          </div>

          {isLoading ? (
            <div className="h-24 rounded-2xl bg-gray-100 animate-pulse" />
          ) : (
            <div className="space-y-3 pt-1">
              {hasMusic && (
                <button
                  onClick={() => navigate("/profile/music/created?fromTask=firstShare")}
                  className="w-full h-14 rounded-2xl bg-indigo-600 text-white font-medium flex items-center justify-between px-5 shadow-sm"
                >
                  <span>去我的创作</span>
                  <ChevronRight className="w-5 h-5" />
                </button>
              )}

              <button
                onClick={() => navigate("/create")}
                className="w-full h-14 rounded-2xl bg-gray-100 text-gray-900 font-medium flex items-center justify-between px-5 border border-gray-200"
              >
                <span>开始创作新音乐</span>
                <Music4 className="w-5 h-5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
