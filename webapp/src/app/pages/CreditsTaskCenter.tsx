import { ArrowLeft, Sparkles, CheckCircle, Circle, ChevronRight, Gift, Copy, LoaderCircle } from "lucide-react";
import { useNavigate } from "react-router";
import { motion } from "motion/react";
import { useUserCredits, useCredits } from "../contexts/CreditsContext";
import { useMemo, useState } from "react";
import { CreditTask, Music, MusicCopyrightStatus, UserCredits, musicApi } from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import { toast } from "sonner";

type DisplayTask = CreditTask & {
  key: string;
  title: string;
  icon: string;
};

const EMPTY_CREDITS: UserCredits = {
  userId: "",
  totalCredits: 0,
  usedToday: 0,
  lastLoginDate: "",
  referralCode: "",
  referredUsers: [],
  tasks: {
    dailyLogin: null,
    referralCodeUsed: false,
    copyrightRegistered: false,
    firstShare: false,
  },
};

const TASK_META: Record<string, { title: string; icon: string }> = {
  daily_login: { title: "每日登录", icon: "📅" },
  referral_code: { title: "输入推荐码", icon: "🎟️" },
  referral_new_user: { title: "输入推荐码", icon: "🎟️" },
  first_creation: { title: "首次创作", icon: "🎵" },
  copyright_register: { title: "版权登记", icon: "🛡️" },
  copyright_registration: { title: "版权登记", icon: "🛡️" },
  first_share: { title: "首次分享", icon: "🔗" },
  invite_friend: { title: "邀请好友", icon: "👥" },
};

export function CreditsTaskCenter() {
  const navigate = useNavigate();
  const { credits, hasDailyLoginToday } = useUserCredits();
  const { tasks, getCreateMusicCost, getDailySpendLimit, getRuleAmount } = useCredits();
  const { isAuthenticated } = useAuth();
  const [copiedCode, setCopiedCode] = useState(false);
  const [activeTaskKey, setActiveTaskKey] = useState<string | null>(null);
  const safeCredits = useMemo<UserCredits>(() => ({
    ...EMPTY_CREDITS,
    ...(credits ?? {}),
    tasks: {
      ...EMPTY_CREDITS.tasks,
      ...(credits?.tasks ?? {}),
    },
    referredUsers: credits?.referredUsers ?? EMPTY_CREDITS.referredUsers,
  }), [credits]);

  const handleCopyReferralCode = async () => {
    if (!isAuthenticated || !safeCredits.referralCode) {
      navigate("/login");
      return;
    }

    try {
      // 尝试使用现代 Clipboard API
      await navigator.clipboard.writeText(safeCredits.referralCode);
      setCopiedCode(true);
      toast.success("推荐码已复制");
      setTimeout(() => setCopiedCode(false), 2000);
    } catch (err) {
      // 降级方案：使用传统方法
      try {
        const textarea = document.createElement('textarea');
        textarea.value = safeCredits.referralCode;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        const success = document.execCommand('copy');
        document.body.removeChild(textarea);
        
        if (success) {
          setCopiedCode(true);
          toast.success("推荐码已复制");
          setTimeout(() => setCopiedCode(false), 2000);
        } else {
          throw new Error('Copy failed');
        }
      } catch (fallbackErr) {
        // 最终降级：提示用户手动复制
        toast.error(`复制失败，请手动复制：${safeCredits.referralCode}`);
      }
    }
  };

  const getLatestCreatedMusic = async () => {
    const result = await musicApi.listMusic({
      type: "my",
      sort: "latest",
      pageSize: 1,
    });

    return result.items[0] ?? null;
  };

  const getMyMusicChronologically = async (): Promise<Music[]> => {
    const result = await musicApi.listMusic({
      type: "my",
      sort: "latest",
      pageSize: 50,
    });

    return [...result.items].sort(
      (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
    );
  };

  const hasClaimLifecycle = (status?: MusicCopyrightStatus["status"]) =>
    status === "claim_requested" ||
    status === "processing" ||
    status === "claimed" ||
    status === "anchored";

  const findEarliestCopyrightTaskMusic = async () => {
    const musics = await getMyMusicChronologically();

    for (const music of musics) {
      try {
        const status = await musicApi.getCopyrightStatus(music.id);
        if (status.isCertified || hasClaimLifecycle(status.status)) {
          return { music, status };
        }
      } catch {
        // Ignore per-item failures and continue looking for the earliest completed task work.
      }
    }

    return null;
  };

  // 判断任务是否完成
  const isTaskCompleted = (task: DisplayTask): boolean => {
    if (task.completed) {
      return true;
    }

    switch (task.key) {
      case 'daily_login':
        return hasDailyLoginToday();
      case 'referral_code':
      case 'referral_new_user':
        return safeCredits.tasks.referralCodeUsed;
      case 'copyright_register':
      case 'copyright_registration':
        return safeCredits.tasks.copyrightRegistered;
      case 'first_share':
        return safeCredits.tasks.firstShare;
      default:
        return false;
    }
  };

  // 任务数据 - 从API获取
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const allTasks: DisplayTask[] = (safeTasks.length > 0 ? safeTasks : [
    // Fallback tasks when API not available
    { id: 'daily_login', name: '每日登录', description: '每天登录领取灵感值', reward: 3, completed: hasDailyLoginToday(), canClaim: !hasDailyLoginToday() },
    { id: 'referral_code', name: '输入推荐码', description: '首次输入推荐码', reward: 10, completed: false, canClaim: true },
    { id: 'copyright_register', name: '版权登记', description: '首次完成版权登记', reward: 10, completed: false, canClaim: true },
    { id: 'first_share', name: '首次分享', description: '分享音乐给好友', reward: 5, completed: false, canClaim: true },
    { id: 'invite_friend', name: '邀请好友', description: '每邀请一位好友', reward: 5, completed: false, canClaim: true },
  ]).map((task) => {
    const key = task.code || task.id;
    const meta = TASK_META[key] || { title: task.name, icon: "🎁" };
    return {
      ...task,
      key,
      title: task.name || meta.title,
      icon: meta.icon,
    };
  });

  // 每日任务
  const dailyTasks = allTasks.filter(task => task.key === 'daily_login');

  // 新手任务
  const onetimeTasks = allTasks.filter(task => ['referral_code', 'referral_new_user', 'copyright_register', 'copyright_registration', 'first_share'].includes(task.key));

  // 推广任务
  const unlimitedTasks = allTasks.filter(task => ['invite_friend'].includes(task.key));

  const handleCopyrightRegistrationTask = async () => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }

    setActiveTaskKey("copyright_registration");
    try {
      if (safeCredits.tasks.copyrightRegistered) {
        const resolved = await findEarliestCopyrightTaskMusic();
        if (resolved) {
          navigate(`/copyright/${resolved.music.id}`, {
            state: {
              musicTitle: resolved.music.title,
              prefetchedStatus: resolved.status,
            },
          });
          return;
        }
      }

      const latestMusic = await getLatestCreatedMusic();
      if (latestMusic) {
        navigate(`/copyright/${latestMusic.id}`, {
          state: {
            musicTitle: latestMusic.title,
          },
        });
        return;
      }
    } catch (error) {
      console.error("Failed to open copyright registration task:", error);
      toast.error("打开版权登记失败，请稍后重试");
      return;
    } finally {
      setActiveTaskKey(null);
    }

    navigate("/create");
    toast.info("请先创作音乐，再进行版权登记");
  };

  const handleTaskAction = (task: DisplayTask) => {
    if (task.key === 'referral_code' || task.key === 'referral_new_user') {
      navigate('/credits/referral/input');
      return;
    }

    if (task.key === 'copyright_register' || task.key === 'copyright_registration') {
      void handleCopyrightRegistrationTask();
      return;
    }

    if (task.key === 'first_share') {
      navigate('/credits/first-share');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      {/* Header */}
      <div className="bg-gradient-to-r from-indigo-500 to-purple-500 px-6 pt-12 pb-8 relative">
        <button
          onClick={() => navigate(-1)}
          className="mb-6 flex items-center gap-2 text-white/90 hover:text-white relative z-50 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="text-sm">返回</span>
        </button>

        <button
          onClick={() => navigate(isAuthenticated ? "/credits/history" : "/login")}
          className="absolute right-6 top-12 text-sm text-white/85 hover:text-white"
        >
          查看明细
        </button>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center"
        >
          <Sparkles className="w-12 h-12 text-white mx-auto mb-3" />
          <h1 className="text-3xl font-bold text-white mb-2">灵感值</h1>
          <button
            onClick={() => navigate(isAuthenticated ? "/credits/history" : "/login")}
            className="text-5xl font-bold text-white mb-3"
          >
            {safeCredits.totalCredits}
          </button>
          <p className="text-white/80 text-sm">
            创作音乐消耗 {getCreateMusicCost()} 个灵感值 · 今日已用 {safeCredits.usedToday}/{getDailySpendLimit()}
          </p>
        </motion.div>
      </div>

      {/* Tasks Content */}
      <div className="px-6 py-6 space-y-6">
        {/* 每日任务 */}
        <div>
          <h2 className="text-sm font-semibold text-gray-500 mb-3 uppercase tracking-wider">
            每日任务
          </h2>
          <div className="space-y-3">
            {dailyTasks.map((task) => {
              const completed = isTaskCompleted(task);
              return (
                <motion.div
                  key={task.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  className={`bg-white rounded-2xl p-4 shadow-sm border ${
                    completed ? 'border-green-200 bg-green-50/50' : 'border-gray-200'
                  }`}
                >
                  <div className="flex items-center gap-4">
                    <div className="text-3xl">{task.icon}</div>
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold text-gray-900">{task.title}</h3>
                        <span className="text-sm font-bold text-indigo-600">
                          +{task.reward}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600">{task.description}</p>
                    </div>
                    {completed ? (
                      <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0" />
                    ) : (
                      <Circle className="w-6 h-6 text-gray-300 flex-shrink-0" />
                    )}
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>

        {/* 新手任务 */}
        <div>
          <h2 className="text-sm font-semibold text-gray-500 mb-3 uppercase tracking-wider">
            新手任务
          </h2>
          <div className="space-y-3">
            {onetimeTasks.map((task) => {
              const completed = isTaskCompleted(task);
              const isActive = activeTaskKey === task.key || (
                activeTaskKey === "copyright_registration" &&
                (task.key === "copyright_register" || task.key === "copyright_registration")
              );
              return (
                <motion.button
                  key={task.id}
                  initial={{ opacity: 0, x: -20 }}
                  animate={{ opacity: 1, x: 0 }}
                  onClick={() => handleTaskAction(task)}
                  disabled={isActive}
                  className={`w-full bg-white rounded-2xl p-4 shadow-sm border ${
                    completed ? 'border-green-200 bg-green-50/50 hover:border-green-300' : 'border-gray-200 hover:border-indigo-300'
                  } transition-colors ${isActive ? 'opacity-80 cursor-wait' : ''}`}
                >
                  <div className="flex items-center gap-4">
                    <div className="text-3xl">{task.icon}</div>
                    <div className="flex-1 text-left">
                      <div className="flex items-center gap-2 mb-1">
                        <h3 className="font-semibold text-gray-900">{task.title}</h3>
                        <span className="text-sm font-bold text-indigo-600">
                          +{task.reward}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600">{task.description}</p>
                    </div>
                    {isActive ? (
                      <LoaderCircle className="w-6 h-6 text-indigo-500 flex-shrink-0 animate-spin" />
                    ) : completed ? (
                      <CheckCircle className="w-6 h-6 text-green-600 flex-shrink-0" />
                    ) : (
                      <ChevronRight className="w-6 h-6 text-gray-400 flex-shrink-0" />
                    )}
                  </div>
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* 推广任务 */}
        <div>
          <h2 className="text-sm font-semibold text-gray-500 mb-3 uppercase tracking-wider">
            推广任务
          </h2>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-gradient-to-br from-amber-500 to-orange-500 rounded-2xl p-5 shadow-lg"
          >
            <div className="flex items-start gap-4 mb-4">
              <div className="text-3xl">👥</div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="font-semibold text-white">邀请好友</h3>
                  <span className="text-sm font-bold text-white bg-white/20 px-2 py-0.5 rounded-full">
                    +{getRuleAmount('referral_referer') || 5}/人
                  </span>
                </div>
                  <p className="text-sm text-white/90 mb-3">
                    每邀请1人完成首次创作即可获得奖励
                  </p>
                  <div className="bg-white/20 backdrop-blur-sm rounded-xl p-3 mb-3">
                    <p className="text-xs text-white/80 mb-2">我的推荐码</p>
                    <div className="flex items-center justify-between gap-3">
                      <code className="text-2xl font-bold text-white tracking-wider">
                      {isAuthenticated ? safeCredits.referralCode : '登录后可用'}
                      </code>
                      <button
                        onClick={handleCopyReferralCode}
                      className="flex items-center gap-2 px-4 py-2 bg-white text-amber-600 rounded-lg hover:bg-white/90 transition-colors text-sm font-medium"
                    >
                      {copiedCode ? (
                        <>
                          <CheckCircle className="w-4 h-4" />
                          已复制
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          复制
                        </>
                      )}
                    </button>
                  </div>
                  </div>
                  <div className="flex items-center justify-between text-white/90">
                  <span className="text-sm">已邀请：{safeCredits.referredUsers.length} 人</span>
                  <span className="text-sm">获得：{safeCredits.referredUsers.length * (getRuleAmount("referral_referer") || 5)} 灵感值</span>
                </div>
              </div>
            </div>
            <button
              onClick={() => navigate(isAuthenticated ? '/credits/referral/share' : '/login')}
              className="w-full bg-white text-amber-600 rounded-xl py-3 font-medium hover:bg-white/90 transition-colors flex items-center justify-center gap-2"
            >
              <Gift className="w-5 h-5" />
              分享给好友
            </button>
          </motion.div>
        </div>

        {/* 说明 */}
        <div className="bg-blue-50 border border-blue-200 rounded-2xl p-4">
          <p className="text-sm text-blue-900 font-medium mb-2">💡 温馨提示</p>
          <ul className="text-xs text-blue-800 space-y-1">
            <li>• 每日登录可获得 {getRuleAmount('daily_login') || 3} 个灵感值</li>
            <li>• 完成新手任务可一次性获得大量灵感值</li>
            <li>• 邀请好友是持续获得灵感值的最佳方式</li>
            <li>• 每日最多可消耗 {getDailySpendLimit()} 个灵感值</li>
          </ul>
        </div>
        {!isAuthenticated && (
          <div className="bg-white border border-gray-200 rounded-2xl p-4 text-center">
            <p className="text-sm text-gray-700 mb-3">登录后可领取任务奖励、使用推荐码并查看个人灵感值。</p>
            <button
              onClick={() => navigate('/login')}
              className="px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-medium hover:bg-indigo-700 transition-colors"
            >
              去登录
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
