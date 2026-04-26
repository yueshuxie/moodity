import { ArrowLeft, Gift, Sparkles } from "lucide-react";
import { useNavigate } from "react-router";
import { motion } from "motion/react";
import { useEffect, useState } from "react";
import { useUserCredits, useCredits } from "../contexts/CreditsContext";
import { toast } from "sonner";
import {
  FORM_LIMITS,
  normalizeReferralCode,
  sanitizeSingleLineInput,
  validateReferralCode,
} from "../services/formValidation";

export function ReferralInput() {
  const navigate = useNavigate();
  const { credits, applyReferralCode } = useUserCredits();
  const { getRuleAmount } = useCredits();
  const [code, setCode] = useState("");
  const [usedReferralCode, setUsedReferralCode] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isStoredCodeLoading, setIsStoredCodeLoading] = useState(true);
  const resolvedUserId = credits?.userId;

  useEffect(() => {
    if (!resolvedUserId) {
      setUsedReferralCode("");
      setIsStoredCodeLoading(false);
      return;
    }

    const applyRefCode = () => {
      if (credits?.referredByCode) {
        const normalizedReferralCode = validateReferralCode(
          normalizeReferralCode(credits.referredByCode),
        );
        if (!normalizedReferralCode.error) {
          return normalizedReferralCode.value;
        }
      }

      try {
        const savedCode = localStorage.getItem(
          `referral_code_applied_${resolvedUserId}`,
        );
        if (!savedCode) {
          return "";
        }
        const normalizedSavedCode = validateReferralCode(
          normalizeReferralCode(savedCode),
        );
        if (!normalizedSavedCode.error) {
          return normalizedSavedCode.value;
        }
      } catch (error) {
        // ignore storage read errors
      }

      return "";
    };

    setUsedReferralCode(applyRefCode());
    setIsStoredCodeLoading(false);
  }, [resolvedUserId, credits?.referredByCode]);

  const hasUsedReferralCode =
    credits?.tasks?.referralCodeUsed ||
    Boolean(usedReferralCode) ||
    Boolean(credits?.referredByCode);
  const displayUsedReferralCode = usedReferralCode || credits?.referredByCode || "";

  const persistAppliedReferralCode = (value: string) => {
    if (!credits?.userId) return;
    try {
      localStorage.setItem(`referral_code_applied_${credits.userId}`, value);
    } catch (error) {
      // ignore storage write errors
    }
  };

  if (isStoredCodeLoading) {
    return (
      <div className="min-h-screen bg-gray-50 pb-24 flex items-center justify-center px-6">
        <div className="w-10 h-10 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin" />
      </div>
    );
  }

  // 已经使用过推荐码
  if (hasUsedReferralCode) {
    return (
      <div className="min-h-screen bg-gray-50 pb-24 flex items-center justify-center px-6">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center"
        >
          <div className="w-24 h-24 bg-green-100 rounded-3xl flex items-center justify-center mx-auto mb-6">
            <Sparkles className="w-12 h-12 text-green-600" />
          </div>
          <h2 className="text-2xl font-bold text-gray-900 mb-3">
            已使用推荐码
          </h2>
          <p className="text-gray-600 mb-2">
            你已经成功使用推荐码并获得了奖励
          </p>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            当前绑定的推荐码
          </label>
          <input
            type="text"
            disabled
            value={displayUsedReferralCode || "--------"}
            className="w-full px-4 py-3 border border-gray-300 rounded-xl text-center text-2xl font-bold tracking-wider uppercase bg-gray-100 text-gray-600 mb-4"
          />
          {!displayUsedReferralCode && (
            <p className="mt-1 text-xs text-gray-500 text-center">
              推荐码状态已同步，请前往任务页核对后继续
            </p>
          )}
          <p className="text-sm text-gray-500 mb-6">
            推荐码只可使用一次，且无法再次更改
          </p>
          <button
            onClick={() => navigate(-1)}
            className="px-8 py-3 bg-indigo-600 text-white rounded-full font-medium hover:bg-indigo-700 transition-colors"
          >
            返回
          </button>
        </motion.div>
      </div>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) {
      return;
    }

    setError("");

    const validation = validateReferralCode(code);
    if (validation.error) {
      setError(validation.error);
      return;
    }

    // 不能使用自己的推荐码
    if (validation.value === credits?.referralCode) {
      setError("不能使用自己的推荐码");
      setIsSubmitting(false);
      return;
    }

    // 使用推荐码
    setIsSubmitting(true);
    try {
      const result = await applyReferralCode(validation.value);
      if (result.success) {
        setUsedReferralCode(validation.value);
        persistAppliedReferralCode(validation.value);
        setCode("");
        toast.success(result.message || "推荐码使用成功");
        setTimeout(() => {
          navigate("/credits/tasks");
        }, 1500);
      } else {
        setError(result.message || "推荐码无效或已过期");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-500 via-purple-500 to-pink-500 pb-24">
      <div className="px-6 pt-12 pb-8">
        <button
          onClick={() => navigate(-1)}
          className="mb-6 flex items-center gap-2 text-white/90 hover:text-white"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="text-sm">返回</span>
        </button>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-3xl p-8 shadow-2xl"
        >
          {/* Icon */}
          <div className="w-20 h-20 bg-gradient-to-r from-indigo-500 to-purple-500 rounded-3xl flex items-center justify-center mx-auto mb-6">
            <Gift className="w-10 h-10 text-white" />
          </div>

          {/* Title */}
          <h1 className="text-2xl font-bold text-gray-900 text-center mb-2">
            输入推荐码
          </h1>
          <p className="text-gray-600 text-center mb-8">
            输入好友的推荐码，立即获得 <span className="font-bold text-indigo-600">{getRuleAmount("referral_new_user") || 10} 个灵感值</span>
          </p>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                推荐码
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => {
                  setCode(
                    sanitizeSingleLineInput(
                      e.target.value,
                      FORM_LIMITS.referralCodeLength,
                    ).toUpperCase(),
                  );
                  setError("");
                }}
                placeholder="ABCDEFGH"
                maxLength={FORM_LIMITS.referralCodeLength}
                className="w-full px-4 py-3 border border-gray-300 rounded-xl text-center text-2xl font-bold tracking-wider uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
              />
              {error && (
                <motion.p
                  initial={{ opacity: 0, y: -10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-2 text-sm text-red-600 text-center"
                >
                  {error}
                </motion.p>
              )}
            </div>

            {/* Rewards */}
            <div className="bg-gradient-to-r from-indigo-50 to-purple-50 rounded-2xl p-4 border border-indigo-200">
              <p className="text-sm font-medium text-gray-700 mb-3 text-center">
                🎁 使用推荐码你将获得
              </p>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">灵感值奖励</span>
                  <span className="font-bold text-indigo-600">+{getRuleAmount("referral_new_user") || 10}</span>
                </div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-gray-600">推荐人获得</span>
                  <span className="font-bold text-purple-600">+{getRuleAmount("referral_referer") || 5}</span>
                </div>
              </div>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isSubmitting || code.length !== FORM_LIMITS.referralCodeLength}
              className="w-full bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-xl py-4 font-medium hover:from-indigo-700 hover:to-purple-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-lg"
            >
              {isSubmitting ? "提交中..." : "确认使用"}
            </button>

            {/* Skip Button */}
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="w-full text-gray-500 text-sm hover:text-gray-700 transition-colors"
            >
              暂时跳过
            </button>
          </form>
        </motion.div>

        {/* Info */}
        <div className="mt-6 text-center">
          <p className="text-white/80 text-sm">
            推荐码只能使用一次，请谨慎填写
          </p>
        </div>
      </div>
    </div>
  );
}
