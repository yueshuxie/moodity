import { X, Sparkles, Gift, Shield, Share2 } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { useNavigate } from "react-router";
import { useAtom } from "jotai";
import { showInsufficientCreditsAtom, useCredits } from "../contexts/CreditsContext";

export function InsufficientCreditsDialog() {
  const navigate = useNavigate();
  const [showDialog, setShowDialog] = useAtom(showInsufficientCreditsAtom);
  const { getCreateMusicCost, getRuleAmount } = useCredits();
  const dailyLoginReward = getRuleAmount('daily_login') || 3;
  const referralReward = getRuleAmount('referral_new_user') || 10;
  const copyrightReward = getRuleAmount('copyright_registration') || 10;
  const inviteReward = getRuleAmount('referral_referer') || 5;

  const handleClose = () => {
    setShowDialog(false);
  };

  const handleGetCredits = () => {
    setShowDialog(false);
    navigate("/credits/tasks");
  };

  return (
    <AnimatePresence>
      {showDialog && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50"
          />

          {/* Dialog */}
          <motion.div
            initial={{ opacity: 0, scale: 0.9, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.9, y: 20 }}
            className="fixed inset-x-0 top-1/2 -translate-y-1/2 mx-auto max-w-sm z-50 px-6"
          >
            <div className="bg-white rounded-3xl shadow-2xl overflow-hidden">
              {/* Header */}
              <div className="bg-gradient-to-r from-indigo-500 to-purple-500 px-6 py-8 text-center relative">
                <button
                  onClick={handleClose}
                  className="absolute top-4 right-4 w-8 h-8 bg-white/20 rounded-full flex items-center justify-center hover:bg-white/30 transition-colors"
                >
                  <X className="w-5 h-5 text-white" />
                </button>
                <motion.div
                  animate={{ rotate: [0, -10, 10, -10, 0] }}
                  transition={{ duration: 0.5 }}
                  className="w-16 h-16 bg-white rounded-full flex items-center justify-center mx-auto mb-4"
                >
                  <Sparkles className="w-8 h-8 text-indigo-600" />
                </motion.div>
                <h2 className="text-2xl font-bold text-white mb-2">
                  灵感值不足 😢
                </h2>
                <p className="text-white/90 text-sm">
                  创作音乐需要消耗 {getCreateMusicCost()} 个灵感值
                </p>
              </div>

              {/* Content */}
              <div className="p-6">
                <p className="text-sm text-gray-600 mb-4 text-center">
                  通过以下方式获取灵感值：
                </p>

                {/* 获取方式列表 */}
                <div className="space-y-3 mb-6">
                  <div className="flex items-center gap-3 p-3 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border border-indigo-100">
                    <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Sparkles className="w-5 h-5 text-indigo-600" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-900">每日登录</p>
                      <p className="text-xs text-gray-600">明天再来</p>
                    </div>
                    <span className="text-sm font-bold text-indigo-600">+{dailyLoginReward}</span>
                  </div>

                  <div className="flex items-center gap-3 p-3 bg-gradient-to-r from-purple-50 to-pink-50 rounded-xl border border-purple-100">
                    <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Gift className="w-5 h-5 text-purple-600" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-900">输入推荐码</p>
                      <p className="text-xs text-gray-600">首次输入</p>
                    </div>
                    <span className="text-sm font-bold text-purple-600">+{referralReward}</span>
                  </div>

                  <div className="flex items-center gap-3 p-3 bg-gradient-to-r from-green-50 to-emerald-50 rounded-xl border border-green-100">
                    <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Shield className="w-5 h-5 text-green-600" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-900">版权登记</p>
                      <p className="text-xs text-gray-600">首次完成</p>
                    </div>
                    <span className="text-sm font-bold text-green-600">+{copyrightReward}</span>
                  </div>

                  <div className="flex items-center gap-3 p-3 bg-gradient-to-r from-amber-50 to-orange-50 rounded-xl border border-amber-100">
                    <div className="w-10 h-10 bg-amber-100 rounded-lg flex items-center justify-center flex-shrink-0">
                      <Share2 className="w-5 h-5 text-amber-600" />
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-gray-900">邀请好友</p>
                      <p className="text-xs text-gray-600">每邀1人</p>
                    </div>
                    <span className="text-sm font-bold text-amber-600">+{inviteReward}</span>
                  </div>
                </div>

                {/* Actions */}
                <div className="space-y-3">
                  <button
                    onClick={handleGetCredits}
                    className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl py-3 font-medium hover:from-indigo-700 hover:to-purple-700 transition-all shadow-lg"
                  >
                    去获取灵感值
                  </button>
                  <button
                    onClick={handleClose}
                    className="w-full text-gray-600 text-sm hover:text-gray-800 transition-colors"
                  >
                    取消
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
