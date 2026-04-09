/**
 * Config Provider
 * Manages presets from backend with fallback support
 * Per ARCHITECTURE_DECISIONS.md three-layer architecture
 */

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  ReactNode,
} from 'react';
import { metaApi, EmotionPreset, MoodScene } from '../services/api';
import {
  FrontendEmotion,
  FrontendScene,
  FrontendStyle,
  FrontendInstrument,
  FrontendTempo,
  FrontendMoodScene,
  adaptEmotionPreset,
  adaptScenePreset,
  adaptStylePreset,
  adaptInstrumentPreset,
  adaptTempoPreset,
  adaptMoodScene,
  fallbackPresets,
} from './adapters';

interface ConfigContextType {
  // Raw backend data
  emotions: FrontendEmotion[];
  scenes: FrontendScene[];
  styles: FrontendStyle[];
  instruments: FrontendInstrument[];
  tempos: FrontendTempo[];
  moodScenes: FrontendMoodScene[];
  isLoading: boolean;
  error: string | null;
  // Actions
  refreshPresets: () => Promise<void>;
  // Find by code
  getEmotionByCode: (code: string) => FrontendEmotion | undefined;
  getSceneByCode: (code: string) => FrontendScene | undefined;
  getStyleByCode: (code: string) => FrontendStyle | undefined;
  getInstrumentByCode: (code: string) => FrontendInstrument | undefined;
  getTempoByCode: (code: string) => FrontendTempo | undefined;
  getMoodSceneByCode: (code: string) => FrontendMoodScene | undefined;
}

const ConfigContext = createContext<ConfigContextType | undefined>(undefined);
const SHOULD_FALLBACK_TO_MOCK_PRESETS =
  import.meta.env.DEV || import.meta.env.VITE_ENABLE_MOCK_PRESETS === "true";

export function ConfigProvider({ children }: { children: ReactNode }) {
  const [emotions, setEmotions] = useState<FrontendEmotion[]>([]);
  const [scenes, setScenes] = useState<FrontendScene[]>([]);
  const [styles, setStyles] = useState<FrontendStyle[]>([]);
  const [instruments, setInstruments] = useState<FrontendInstrument[]>([]);
  const [tempos, setTempos] = useState<FrontendTempo[]>([]);
  const [moodScenes, setMoodScenes] = useState<FrontendMoodScene[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load presets from API
  const refreshPresets = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      // Fetch all presets in parallel
      const [presetsData, moodScenesData] = await Promise.all([
        metaApi.getPresets(),
        metaApi.getMoodScenes(),
      ]);

      // Adapt to frontend format
      const adaptedEmotions = presetsData.emotions.map(adaptEmotionPreset);
      const adaptedScenes = presetsData.scenes.map(adaptScenePreset);
      const adaptedStyles = presetsData.styles.map(adaptStylePreset);
      const adaptedInstruments = presetsData.instruments.map(adaptInstrumentPreset);
      const adaptedTempos = presetsData.tempos.map(adaptTempoPreset);

      // Adapt mood scenes with emotion data for theme
      const adaptedMoodScenes = moodScenesData.items.map((scene: MoodScene) =>
        adaptMoodScene(scene, presetsData.emotions as EmotionPreset[])
      );

      setEmotions(adaptedEmotions);
      setScenes(adaptedScenes);
      setStyles(adaptedStyles);
      setInstruments(adaptedInstruments);
      setTempos(adaptedTempos);
      setMoodScenes(adaptedMoodScenes);
    } catch (err: any) {
      console.error('Failed to load presets:', err);
      const message = 'Failed to load presets from API';
      setError(`${message}${SHOULD_FALLBACK_TO_MOCK_PRESETS ? ', using fallback data' : ''}`);

      if (!SHOULD_FALLBACK_TO_MOCK_PRESETS) {
        // In production, avoid silent fallback to avoid masking backend regressions.
        throw new Error(message);
      }

      // Use fallback presets only in development unless explicitly enabled.
      const fb = await fallbackPresets._load();
      const adaptedFallbackEmotions = fb.emotions.map(adaptEmotionPreset);
      const adaptedFallbackScenes = fb.scenes.map(adaptScenePreset);
      const adaptedFallbackStyles = fb.styles.map(adaptStylePreset);
      const adaptedFallbackInstruments = fb.instruments.map(adaptInstrumentPreset);
      const adaptedFallbackTempos = fb.tempos.map(adaptTempoPreset);
      const adaptedFallbackMoodScenes = fb.moodScenes.map((scene: MoodScene) =>
        adaptMoodScene(scene, fb.emotions as EmotionPreset[])
      );

      setEmotions(adaptedFallbackEmotions);
      setScenes(adaptedFallbackScenes);
      setStyles(adaptedFallbackStyles);
      setInstruments(adaptedFallbackInstruments);
      setTempos(adaptedFallbackTempos);
      setMoodScenes(adaptedFallbackMoodScenes);
    } finally {
      setIsLoading(false);
    }
  }, []);

  // Load on mount
  useEffect(() => {
    void refreshPresets().catch((err: unknown) => {
      console.error("Failed to initialize presets:", err);
    });
  }, [refreshPresets]);

  // Find helpers
  const getEmotionByCode = useCallback((code: string) => {
    return emotions.find(e => e.code === code);
  }, [emotions]);

  const getSceneByCode = useCallback((code: string) => {
    return scenes.find(s => s.code === code);
  }, [scenes]);

  const getStyleByCode = useCallback((code: string) => {
    return styles.find(s => s.code === code);
  }, [styles]);

  const getInstrumentByCode = useCallback((code: string) => {
    return instruments.find(i => i.code === code);
  }, [instruments]);

  const getTempoByCode = useCallback((code: string) => {
    return tempos.find(t => t.code === code);
  }, [tempos]);

  const getMoodSceneByCode = useCallback((code: string) => {
    return moodScenes.find(m => m.code === code);
  }, [moodScenes]);

  return (
    <ConfigContext.Provider value={{
      emotions,
      scenes,
      styles,
      instruments,
      tempos,
      moodScenes,
      isLoading,
      error,
      refreshPresets,
      getEmotionByCode,
      getSceneByCode,
      getStyleByCode,
      getInstrumentByCode,
      getTempoByCode,
      getMoodSceneByCode,
    }}>
      {children}
    </ConfigContext.Provider>
  );
}

export function useConfig() {
  const context = useContext(ConfigContext);
  if (context === undefined) {
    throw new Error('useConfig must be used within a ConfigProvider');
  }
  return context;
}
