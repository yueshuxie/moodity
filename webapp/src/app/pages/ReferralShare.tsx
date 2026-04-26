import { ArrowLeft, Copy, Share2, QrCode, CheckCircle, Users } from "lucide-react";
import { useNavigate } from "react-router";
import { motion } from "motion/react";
import { useState } from "react";
import { useCredits, useUserCredits } from "../contexts/CreditsContext";
import { toast } from "sonner";
import { buildPublicUrl } from "../services/share";

export function ReferralShare() {
  const navigate = useNavigate();
  const { credits } = useUserCredits();
  const { referralStats, getRuleAmount, getReferralCodeExpiryDays } = useCredits();
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const inviteeReward = referralStats?.inviteeReward ?? (getRuleAmount('referral_new_user') || 10);
  const inviterReward = referralStats?.inviterReward ?? (getRuleAmount('referral_referer') || 5);
  const expiryDays = getReferralCodeExpiryDays();

  const shareLink = buildPublicUrl(`/invite/${credits.referralCode}`);
  const shareText = `加入我的音乐创作之旅！使用推荐码 ${credits.referralCode} 注册，立即获得 ${inviteeReward} 个灵感值，开始创作专属音乐！🎵`;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(credits.referralCode);
      setCopiedCode(true);
      toast.success("推荐码已复制");
      setTimeout(() => setCopiedCode(false), 2000);
    } catch (err) {
      // 降级方案
      try {
        const textarea = document.createElement('textarea');
        textarea.value = credits.referralCode;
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
        toast.error(`复制失败，推荐码：${credits.referralCode}`);
      }
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareLink);
      setCopiedLink(true);
      toast.success("分享链接已复制");
      setTimeout(() => setCopiedLink(false), 2000);
    } catch (err) {
      // 降级方案
      try {
        const textarea = document.createElement('textarea');
        textarea.value = shareLink;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        const success = document.execCommand('copy');
        document.body.removeChild(textarea);
        
        if (success) {
          setCopiedLink(true);
          toast.success("分享链接已复制");
          setTimeout(() => setCopiedLink(false), 2000);
        } else {
          throw new Error('Copy failed');
        }
      } catch (fallbackErr) {
        toast.error(`复制失败，链接：${shareLink}`);
      }
    }
  };

  const handleShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: "邀请你一起创作音乐",
          text: shareText,
          url: shareLink,
        });
      } catch (err) {
        // 用户取消分享，不显示错误
      }
    } else {
      // 浏览器不支持Web Share API，复制文本
      try {
        await navigator.clipboard.writeText(`${shareText}\n${shareLink}`);
        toast.success("分享内容已复制到剪贴板");
      } catch (err) {
        // 降级方案
        try {
          const textarea = document.createElement('textarea');
          textarea.value = `${shareText}\n${shareLink}`;
          textarea.style.position = 'fixed';
          textarea.style.opacity = '0';
          document.body.appendChild(textarea);
          textarea.select();
          const success = document.execCommand('copy');
          document.body.removeChild(textarea);
          
          if (success) {
            toast.success("分享内容已复制到剪贴板");
          } else {
            throw new Error('Copy failed');
          }
        } catch (fallbackErr) {
          toast.error("复制失败，请手动分享");
        }
      }
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 pb-24">
      {/* Header */}
      <div className="bg-gradient-to-r from-amber-500 to-orange-500 px-6 pt-12 pb-8 relative">
        <button
          onClick={() => navigate(-1)}
          className="mb-6 flex items-center gap-2 text-white/90 hover:text-white relative z-50 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="text-sm">返回</span>
        </button>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center"
        >
          <Users className="w-12 h-12 text-white mx-auto mb-3" />
          <h1 className="text-2xl font-bold text-white mb-2">邀请好友</h1>
          <p className="text-white/90 text-sm">
            分享推荐码，双方都能获得灵感值奖励
          </p>
        </motion.div>
      </div>

      {/* Content */}
      <div className="px-6 py-6 space-y-6">
        {/* 推荐码卡片 */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200"
        >
          <p className="text-sm text-gray-600 mb-3 text-center">我的推荐码</p>
          <div className="bg-gradient-to-r from-amber-50 to-orange-50 rounded-xl p-6 mb-4 border border-amber-200">
            <code className="block text-4xl font-bold text-center text-amber-600 tracking-widest">
              {credits.referralCode}
            </code>
          </div>
          <button
            onClick={handleCopyCode}
            className="w-full bg-amber-600 text-white rounded-xl py-3 font-medium hover:bg-amber-700 transition-colors flex items-center justify-center gap-2"
          >
            {copiedCode ? (
              <>
                <CheckCircle className="w-5 h-5" />
                已复制
              </>
            ) : (
              <>
                <Copy className="w-5 h-5" />
                复制推荐码
              </>
            )}
          </button>
        </motion.div>

        {/* 邀请统计 */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200"
        >
          <h3 className="text-sm font-semibold text-gray-700 mb-4">邀请统计</h3>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-indigo-50 rounded-xl p-4 text-center">
              <p className="text-3xl font-bold text-indigo-600 mb-1">
                {credits.referredUsers.length}
              </p>
              <p className="text-xs text-gray-600">已邀请人数</p>
            </div>
            <div className="bg-green-50 rounded-xl p-4 text-center">
              <p className="text-3xl font-bold text-green-600 mb-1">
                {credits.referredUsers.length * inviterReward}
              </p>
              <p className="text-xs text-gray-600">获得灵感值</p>
            </div>
          </div>
        </motion.div>

        {/* 分享方式 */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200"
        >
          <h3 className="text-sm font-semibold text-gray-700 mb-4">分享方式</h3>
          <div className="space-y-3">
            {/* 分享链接 */}
            <button
              onClick={handleCopyLink}
              className="w-full flex items-center justify-between p-4 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center">
                  <Copy className="w-5 h-5 text-indigo-600" />
                </div>
                <div className="text-left">
                  <p className="font-medium text-gray-900">复制分享链接</p>
                  <p className="text-xs text-gray-500">分享给微信、QQ好友</p>
                </div>
              </div>
              {copiedLink && (
                <CheckCircle className="w-5 h-5 text-green-600" />
              )}
            </button>

            {/* 系统分享 */}
            <button
              onClick={handleShare}
              className="w-full flex items-center justify-between p-4 bg-gray-50 rounded-xl hover:bg-gray-100 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                  <Share2 className="w-5 h-5 text-purple-600" />
                </div>
                <div className="text-left">
                  <p className="font-medium text-gray-900">分享到...</p>
                  <p className="text-xs text-gray-500">选择应用分享</p>
                </div>
              </div>
            </button>

            {/* 二维码（未来功能） */}
            <button
              disabled
              className="w-full flex items-center justify-between p-4 bg-gray-50 rounded-xl opacity-50 cursor-not-allowed"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-gray-200 rounded-lg flex items-center justify-center">
                  <QrCode className="w-5 h-5 text-gray-400" />
                </div>
                <div className="text-left">
                  <p className="font-medium text-gray-900">生成二维码</p>
                  <p className="text-xs text-gray-500">即将上线</p>
                </div>
              </div>
            </button>
          </div>
        </motion.div>

        {/* 奖励说明 */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-200 rounded-2xl p-5"
        >
          <h3 className="text-sm font-semibold text-amber-900 mb-3">🎁 邀请奖励规则</h3>
          <ul className="text-sm text-amber-800 space-y-2">
            <li className="flex items-start gap-2">
              <span className="text-amber-600 flex-shrink-0">•</span>
              <span>好友使用你的推荐码注册，立即获得 <strong>{inviteeReward} 个灵感值</strong></span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-amber-600 flex-shrink-0">•</span>
              <span>好友完成首次创作后，你获得 <strong>{inviterReward} 个灵感值</strong></span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-amber-600 flex-shrink-0">•</span>
              <span>邀请人数无上限，多邀多得</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="text-amber-600 flex-shrink-0">•</span>
              <span>推荐码有效期 {expiryDays} 天</span>
            </li>
          </ul>
        </motion.div>

        {/* 分享链接预览 */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.4 }}
          className="bg-gray-100 rounded-2xl p-4"
        >
          <p className="text-xs text-gray-600 mb-2">分享内容预览</p>
          <div className="bg-white rounded-xl p-4 border border-gray-200">
            <p className="text-sm text-gray-800 mb-2">{shareText}</p>
            <p className="text-xs text-indigo-600 break-all">{shareLink}</p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
