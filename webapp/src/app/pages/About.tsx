import { motion } from "motion/react";
import { ArrowLeft, BookOpenText, Sparkles, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router";

const aboutItems = [
  {
    icon: <Sparkles className="w-5 h-5 text-indigo-600" />,
    title: "产品说明",
    description: "Emotion Music 是一款 AI 音乐创作与分享平台，支持通过场景、情绪与风格生成个性化音乐作品。",
  },
  {
    icon: <ShieldCheck className="w-5 h-5 text-emerald-600" />,
    title: "版权与权属",
    description: "平台支持作品上链与版权声明流程，创作者可在“版权管理”内查看证书与链上提交记录。",
  },
  {
    icon: <BookOpenText className="w-5 h-5 text-amber-600" />,
    title: "创作与分享",
    description: "支持创作后直接发布到发现广场、生成分享链接，并在分享页查看歌曲详情与音效细节。",
  },
];

export function About() {
  const navigate = useNavigate();

  return (
    <div className="min-h-dvh bg-gray-50 px-4 py-5 pb-24 text-gray-900">
      <div className="max-w-md mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="space-y-5"
        >
          <button
            type="button"
            onClick={() => {
              navigate(-1);
            }}
            className="mb-4 inline-flex items-center gap-2 text-sm text-gray-600"
          >
            <ArrowLeft className="w-4 h-4" />
            返回
          </button>

          <h1 className="text-2xl font-bold mb-2">关于 Emotion Music</h1>
          <p className="text-sm text-gray-600 leading-relaxed">
            本页用于说明平台的基本功能与使用方式，帮助你快速了解创作、发布、播放与版权相关流程。
          </p>

          <div className="mt-5 space-y-3">
            {aboutItems.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-gray-100 bg-gray-50 px-4 py-3 flex items-start gap-3"
              >
                <div className="mt-0.5">{item.icon}</div>
                <div>
                  <p className="text-sm font-semibold text-gray-900">{item.title}</p>
                  <p className="text-xs text-gray-600 leading-relaxed">{item.description}</p>
                </div>
              </div>
            ))}
          </div>

            <p className="text-xs text-gray-500 leading-relaxed">
              版本说明：当前页面为最小可用说明页，用于避免“关于”入口进入空页面。若你有需要，我可以继续补充“服务条款”“隐私说明”等正式内容。
            </p>
          </motion.div>
      </div>
    </div>
  );
}
