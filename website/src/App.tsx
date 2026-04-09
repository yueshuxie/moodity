import { useState, useEffect } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import {
  Music,
  Sparkles,
  Shield,
  Heart,
  Zap,
  Users,
  Download,
  ChevronRight,
  Play,
  Check,
  Github,
  Twitter,
  Mail
} from 'lucide-react';
import { LanguageProvider, useLanguage } from './i18n';
import { Header } from './components/Header';

// 粒子背景组件
function ParticleBackground() {
  return (
    <div className="absolute inset-0 overflow-hidden opacity-30">
      {[...Array(30)].map((_, i) => (
        <motion.div
          key={i}
          className="absolute w-1 h-1 bg-white rounded-full"
          initial={{
            x: Math.random() * window.innerWidth,
            y: Math.random() * window.innerHeight,
          }}
          animate={{
            y: [null, Math.random() * window.innerHeight],
            opacity: [0, 1, 0],
          }}
          transition={{
            duration: Math.random() * 10 + 10,
            repeat: Infinity,
            ease: "linear",
          }}
        />
      ))}
    </div>
  );
}

function AppContent() {
  const { t, language } = useLanguage();
  const { scrollYProgress } = useScroll();
  const backgroundY = useTransform(scrollYProgress, [0, 1], ['0%', '50%']);
  const [activeDemo, setActiveDemo] = useState(0);

  // 演示数据
  const demoExamples = [
    {
      input: t.demo.example1Input,
      emotion: t.demo.example1Emotion,
      color: "from-indigo-900 via-purple-900 to-blue-900",
    },
    {
      input: t.demo.example2Input,
      emotion: t.demo.example2Emotion,
      color: "from-orange-400 via-yellow-400 to-amber-400",
    },
    {
      input: t.demo.example3Input,
      emotion: t.demo.example3Emotion,
      color: "from-gray-600 via-slate-600 to-zinc-600",
    },
  ];

  // 社区展示数据
  const communityItems = [
    {
      title: t.community.music1Title,
      description: t.community.music1Desc,
      author: t.community.music1Author,
      resonance: 2847,
      color: 'from-indigo-900 to-purple-900',
    },
    {
      title: t.community.music2Title,
      description: t.community.music2Desc,
      author: t.community.music2Author,
      resonance: 3621,
      color: 'from-orange-400 to-yellow-400',
    },
    {
      title: t.community.music3Title,
      description: t.community.music3Desc,
      author: t.community.music3Author,
      resonance: 1892,
      color: 'from-gray-600 to-slate-600',
    },
  ];

  // 使用步骤
  const steps = [
    {
      step: '01',
      title: t.howItWorks.step1Title,
      description: t.howItWorks.step1Desc,
      icon: <Sparkles className="w-6 h-6" />,
    },
    {
      step: '02',
      title: t.howItWorks.step2Title,
      description: t.howItWorks.step2Desc,
      icon: <Zap className="w-6 h-6" />,
    },
    {
      step: '03',
      title: t.howItWorks.step3Title,
      description: t.howItWorks.step3Desc,
      icon: <Shield className="w-6 h-6" />,
    },
    {
      step: '04',
      title: t.howItWorks.step4Title,
      description: t.howItWorks.step4Desc,
      icon: <Heart className="w-6 h-6" />,
    },
  ];

  // 功能特性
  const features = [
    {
      icon: <Sparkles className="w-8 h-8" />,
      title: t.features.emotionTitle,
      description: t.features.emotionDesc,
      color: 'from-indigo-500 to-purple-500',
    },
    {
      icon: <Heart className="w-8 h-8" />,
      title: t.features.resonanceTitle,
      description: t.features.resonanceDesc,
      color: 'from-purple-500 to-pink-500',
    },
    {
      icon: <Shield className="w-8 h-8" />,
      title: t.features.copyrightTitle,
      description: t.features.copyrightDesc,
      color: 'from-pink-500 to-rose-500',
    },
  ];

  // 下载功能列表
  const downloadFeatures = [
    t.download.feature1,
    t.download.feature2,
    t.download.feature3,
    t.download.feature4,
    t.download.feature5,
    t.download.feature6,
  ];

  // 自动切换演示
  useEffect(() => {
    const interval = setInterval(() => {
      setActiveDemo((prev) => (prev + 1) % demoExamples.length);
    }, 4000);
    return () => clearInterval(interval);
  }, [demoExamples.length]);

  return (
    <div className="min-h-screen bg-black text-white overflow-x-hidden">
      {/* Header */}
      <Header />

      {/* Hero Section */}
      <section id="home" className="relative min-h-screen flex items-center justify-center overflow-hidden pt-16">
        {/* 动态背景 */}
        <motion.div
          className="absolute inset-0 bg-gradient-to-br from-indigo-950 via-purple-950 to-pink-950"
          style={{ y: backgroundY }}
        />
        <ParticleBackground />

        {/* 内容 */}
        <div className="relative z-10 max-w-6xl mx-auto px-6 text-center">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            {/* Logo/Icon */}
            <motion.div
              className="mb-8 inline-block"
              animate={{
                scale: [1, 1.1, 1],
              }}
              transition={{
                duration: 3,
                repeat: Infinity,
                ease: "easeInOut",
              }}
            >
              <div className="w-24 h-24 mx-auto bg-gradient-to-br from-indigo-500 to-pink-500 rounded-3xl flex items-center justify-center shadow-2xl">
                <Music className="w-12 h-12 text-white" />
              </div>
            </motion.div>

            {/* 主标题 */}
            <h1 className="text-5xl md:text-7xl font-bold mb-6 bg-gradient-to-r from-indigo-400 via-purple-400 to-pink-400 bg-clip-text text-transparent">
              {t.hero.title1}
              <br />
              {t.hero.title2}
            </h1>

            {/* 副标题 */}
            <p className="text-xl md:text-2xl text-gray-300 mb-12 max-w-3xl mx-auto">
              {t.hero.subtitle1}
              <br />
              <span className="text-indigo-400">{t.hero.subtitle2}</span>
            </p>

            {/* CTA按钮 */}
            <div className="flex flex-col sm:flex-row gap-4 justify-center mb-16">
              <motion.a
                href="#download"
                className="px-8 py-4 bg-gradient-to-r from-indigo-600 to-purple-600 rounded-full font-semibold text-lg shadow-xl hover:shadow-2xl transition-all flex items-center justify-center gap-2"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <Download className="w-5 h-5" />
                {t.hero.ctaExperience}
              </motion.a>
              <motion.a
                href="#demo"
                className="px-8 py-4 bg-white/10 backdrop-blur-md border border-white/20 rounded-full font-semibold text-lg hover:bg-white/20 transition-all flex items-center justify-center gap-2"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
              >
                <Play className="w-5 h-5" />
                {t.hero.ctaDemo}
              </motion.a>
            </div>

            {/* 数据亮点 */}
            <div className="grid grid-cols-3 gap-8 max-w-2xl mx-auto">
              {[
                { number: '15-60s', label: t.hero.statGeneration },
                { number: '3-5s', label: t.hero.statCopyright },
                { number: '10+', label: t.hero.statScenes },
              ].map((stat, index) => (
                <motion.div
                  key={index}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 + index * 0.1 }}
                  className="text-center"
                >
                  <div className="text-3xl font-bold text-indigo-400 mb-1">
                    {stat.number}
                  </div>
                  <div className="text-sm text-gray-400">{stat.label}</div>
                </motion.div>
              ))}
            </div>
          </motion.div>
        </div>

        {/* 滚动提示 */}
        <motion.div
          className="absolute bottom-8 left-1/2 transform -translate-x-1/2"
          animate={{ y: [0, 10, 0] }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          <div className="w-6 h-10 border-2 border-white/30 rounded-full flex justify-center pt-2">
            <div className="w-1 h-2 bg-white/50 rounded-full" />
          </div>
        </motion.div>
      </section>

      {/* Demo Section */}
      <section id="demo" className="py-24 px-6 bg-gradient-to-b from-black to-indigo-950/30">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl md:text-5xl font-bold mb-4">
              {t.demo.title}
            </h2>
            <p className="text-xl text-gray-400">
              {t.demo.subtitle}
            </p>
          </motion.div>

          {/* 交互式演示 */}
          <motion.div
            className={`relative max-w-3xl mx-auto rounded-3xl overflow-hidden bg-gradient-to-br ${demoExamples[activeDemo].color} p-1`}
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            viewport={{ once: true }}
          >
            <div className="bg-black/80 backdrop-blur-xl rounded-3xl p-8 md:p-12">
              {/* 输入示例 */}
              <div className="mb-8">
                <div className="text-sm text-gray-400 mb-3 flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  {t.demo.inputLabel}
                </div>
                <div className="bg-white/5 backdrop-blur-sm border border-white/10 rounded-2xl p-4">
                  <p className="text-lg">"{demoExamples[activeDemo].input}"</p>
                </div>
              </div>

              {/* 生成过程动画 */}
              <div className="mb-8 flex items-center justify-center gap-2">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 2, repeat: Infinity, ease: "linear" }}
                >
                  <Zap className="w-6 h-6 text-indigo-400" />
                </motion.div>
                <span className="text-indigo-400">{t.demo.processing}</span>
              </div>

              {/* 输出示例 */}
              <div>
                <div className="text-sm text-gray-400 mb-3 flex items-center gap-2">
                  <Music className="w-4 h-4" />
                  {t.demo.outputLabel}
                </div>
                <div className={`bg-gradient-to-r ${demoExamples[activeDemo].color} rounded-2xl p-6`}>
                  <div className="flex items-center justify-between mb-4">
                    <div>
                      <div className="text-lg font-bold mb-1">
                        {demoExamples[activeDemo].emotion}
                      </div>
                      <div className="text-sm opacity-80">
                        30s · {t.demo.generated}
                      </div>
                    </div>
                    <motion.button
                      className="w-14 h-14 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center hover:bg-white/30 transition-all"
                      whileHover={{ scale: 1.1 }}
                      whileTap={{ scale: 0.9 }}
                    >
                      <Play className="w-6 h-6" />
                    </motion.button>
                  </div>
                  {/* 波形动画 */}
                  <div className="flex items-center gap-1 h-12">
                    {[...Array(40)].map((_, i) => (
                      <motion.div
                        key={i}
                        className="flex-1 bg-white/80 rounded-full"
                        animate={{
                          height: [
                            Math.random() * 48,
                            Math.random() * 48,
                          ],
                        }}
                        transition={{
                          duration: 0.5,
                          repeat: Infinity,
                          repeatType: "reverse",
                        }}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </motion.div>

          {/* 切换指示器 */}
          <div className="flex justify-center gap-2 mt-8">
            {demoExamples.map((_, index) => (
              <button
                key={index}
                onClick={() => setActiveDemo(index)}
                className={`w-2 h-2 rounded-full transition-all ${
                  index === activeDemo ? 'bg-indigo-400 w-8' : 'bg-gray-600'
                }`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-24 px-6 bg-gradient-to-b from-indigo-950/30 to-purple-950/30">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl md:text-5xl font-bold mb-4">
              {t.features.title}
            </h2>
            <p className="text-xl text-gray-400">
              {t.features.subtitle}
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8">
            {features.map((feature, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.2 }}
                className="relative group"
              >
                <div className="absolute inset-0 bg-gradient-to-br opacity-0 group-hover:opacity-100 transition-opacity rounded-3xl blur-xl -z-10 from-indigo-500/50 to-purple-500/50" />
                <div className="bg-white/5 backdrop-blur-md border border-white/10 rounded-3xl p-8 hover:bg-white/10 transition-all h-full">
                  <div className={`w-16 h-16 bg-gradient-to-br ${feature.color} rounded-2xl flex items-center justify-center mb-6`}>
                    {feature.icon}
                  </div>
                  <h3 className="text-2xl font-bold mb-4">{feature.title}</h3>
                  <p className="text-gray-400 leading-relaxed">
                    {feature.description}
                  </p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How it Works */}
      <section id="how-it-works" className="py-24 px-6 bg-gradient-to-b from-purple-950/30 to-black">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl md:text-5xl font-bold mb-4">
              {t.howItWorks.title}
            </h2>
            <p className="text-xl text-gray-400">
              {t.howItWorks.subtitle}
            </p>
          </motion.div>

          <div className="space-y-8">
            {steps.map((item, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, x: -30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                className="flex gap-6 items-start group"
              >
                <div className="flex-shrink-0">
                  <div className="w-20 h-20 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-2xl flex items-center justify-center text-2xl font-bold group-hover:scale-110 transition-transform">
                    {item.step}
                  </div>
                </div>
                <div className="flex-1 bg-white/5 backdrop-blur-md border border-white/10 rounded-2xl p-6 group-hover:bg-white/10 transition-all">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-lg flex items-center justify-center">
                      {item.icon}
                    </div>
                    <h3 className="text-xl font-bold">{item.title}</h3>
                  </div>
                  <p className="text-gray-400">{item.description}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Community Showcase */}
      <section id="community" className="py-24 px-6 bg-gradient-to-b from-black to-indigo-950/30">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl md:text-5xl font-bold mb-4">
              {t.community.title}
            </h2>
            <p className="text-xl text-gray-400">
              {t.community.subtitle}
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-6">
            {communityItems.map((music, index) => (
              <motion.div
                key={index}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: index * 0.1 }}
                className="group cursor-pointer"
              >
                <div className={`relative bg-gradient-to-br ${music.color} rounded-3xl p-6 group-hover:scale-105 transition-transform`}>
                  <div className="absolute top-4 right-4">
                    <div className="w-10 h-10 bg-white/20 backdrop-blur-md rounded-full flex items-center justify-center group-hover:bg-white/30 transition-all">
                      <Play className="w-5 h-5" />
                    </div>
                  </div>
                  <div className="mb-4">
                    <h3 className="text-xl font-bold mb-2">{music.title}</h3>
                    <p className="text-white/80 text-sm line-clamp-2">
                      "{music.description}"
                    </p>
                  </div>
                  <div className="flex items-center justify-between pt-4 border-t border-white/20">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 bg-white/30 rounded-full" />
                      <span className="text-sm">{music.author}</span>
                    </div>
                    <div className="flex items-center gap-1 text-sm">
                      <Heart className="w-4 h-4" />
                      <span>{music.resonance}</span>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))}
          </div>

          <div className="text-center mt-12">
            <motion.a
              href="#download"
              className="inline-flex items-center gap-2 px-6 py-3 bg-white/10 backdrop-blur-md border border-white/20 rounded-full hover:bg-white/20 transition-all"
              whileHover={{ scale: 1.05 }}
            >
              <Users className="w-5 h-5" />
              {t.community.joinCommunity}
              <ChevronRight className="w-4 h-4" />
            </motion.a>
          </div>
        </div>
      </section>

      {/* Pricing/Download Section */}
      <section id="download" className="py-24 px-6 bg-gradient-to-b from-indigo-950/30 to-black">
        <div className="max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
          >
            <h2 className="text-4xl md:text-5xl font-bold mb-4">
              {t.download.title}
            </h2>
            <p className="text-xl text-gray-400 mb-12">
              {t.download.subtitle}
            </p>

            {/* 定价卡片 */}
            <div className="bg-gradient-to-br from-indigo-600 to-purple-600 rounded-3xl p-1 mb-12">
              <div className="bg-black/80 backdrop-blur-xl rounded-3xl p-8 md:p-12">
                <div className="mb-8">
                  <div className="text-5xl font-bold mb-2">{t.download.price}</div>
                  <div className="text-gray-400">{t.download.priceDesc}</div>
                </div>

                <div className="grid md:grid-cols-2 gap-4 mb-8 text-left">
                  {downloadFeatures.map((feature, index) => (
                    <div key={index} className="flex items-center gap-3">
                      <div className="w-6 h-6 bg-indigo-500/20 rounded-full flex items-center justify-center flex-shrink-0">
                        <Check className="w-4 h-4 text-indigo-400" />
                      </div>
                      <span>{feature}</span>
                    </div>
                  ))}
                </div>

                <div className="flex flex-col sm:flex-row gap-4 justify-center">
                  <motion.button
                    className="px-8 py-4 bg-white text-black rounded-full font-semibold text-lg hover:bg-gray-100 transition-all flex items-center justify-center gap-2"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    <Download className="w-5 h-5" />
                    {t.download.iosDownload}
                  </motion.button>
                  <motion.button
                    className="px-8 py-4 bg-white/10 backdrop-blur-md border border-white/20 rounded-full font-semibold text-lg hover:bg-white/20 transition-all flex items-center justify-center gap-2"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                  >
                    <Download className="w-5 h-5" />
                    {t.download.androidDownload}
                  </motion.button>
                </div>
              </div>
            </div>

            <p className="text-sm text-gray-500">
              {t.download.disclaimer}
            </p>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-12 px-6 border-t border-white/10 bg-black">
        <div className="max-w-6xl mx-auto">
          <div className="grid md:grid-cols-4 gap-8 mb-8">
            {/* 品牌 */}
            <div className="md:col-span-2">
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-purple-500 rounded-xl flex items-center justify-center">
                  <Music className="w-6 h-6" />
                </div>
                <span className="text-xl font-bold">
                  {language === 'zh' ? 'GM·共鸣' : 'Moodity'}
                </span>
              </div>
              <p className="text-gray-400 mb-4 max-w-sm">
                {t.footer.tagline}
              </p>
              <div className="flex gap-4">
                <a href="#" className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center hover:bg-white/20 transition-all">
                  <Twitter className="w-5 h-5" />
                </a>
                <a href="#" className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center hover:bg-white/20 transition-all">
                  <Github className="w-5 h-5" />
                </a>
                <a href="#" className="w-10 h-10 bg-white/10 rounded-full flex items-center justify-center hover:bg-white/20 transition-all">
                  <Mail className="w-5 h-5" />
                </a>
              </div>
            </div>

            {/* 产品 */}
            <div>
              <h4 className="font-semibold mb-4">{t.footer.product}</h4>
              <ul className="space-y-2 text-gray-400">
                <li><a href="#features" className="hover:text-white transition-colors">{t.footer.productFeatures}</a></li>
                <li><a href="#how-it-works" className="hover:text-white transition-colors">{t.footer.productGuide}</a></li>
                <li><a href="#" className="hover:text-white transition-colors">{t.footer.productCopyright}</a></li>
                <li><a href="#" className="hover:text-white transition-colors">{t.footer.productChangelog}</a></li>
              </ul>
            </div>

            {/* 公司 */}
            <div>
              <h4 className="font-semibold mb-4">{t.footer.company}</h4>
              <ul className="space-y-2 text-gray-400">
                <li><a href="#" className="hover:text-white transition-colors">{t.footer.companyAbout}</a></li>
                <li><a href="#" className="hover:text-white transition-colors">{t.footer.companyPrivacy}</a></li>
                <li><a href="#" className="hover:text-white transition-colors">{t.footer.companyTerms}</a></li>
                <li><a href="#" className="hover:text-white transition-colors">{t.footer.companyContact}</a></li>
              </ul>
            </div>
          </div>

          {/* 版权 */}
          <div className="pt-8 border-t border-white/10 text-center text-sm text-gray-500">
            <p>{t.footer.copyright}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function App() {
  return (
    <LanguageProvider>
      <AppContent />
    </LanguageProvider>
  );
}

export default App;
