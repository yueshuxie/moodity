import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  useCallback,
  ReactNode,
} from "react";
import { FrontendMusic } from "../config/adapters";
import { musicApi } from "../services/api";

const PLAY_REPORT_SESSION_PREFIX = "gm_play_reported_v1";
const PLAY_REPORT_MIN_SECONDS = 5;

function isExpectedPlaybackInterruption(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

function buildPlayReportSessionKey(music: FrontendMusic): string {
  return `${PLAY_REPORT_SESSION_PREFIX}:${music.id}:${music.shareToken || "public"}`;
}

function hasReportedPlayInSession(sessionKey: string): boolean {
  if (typeof window === "undefined") return false;

  try {
    return window.sessionStorage.getItem(sessionKey) === "1";
  } catch {
    return false;
  }
}

function markReportedPlayInSession(sessionKey: string): void {
  if (typeof window === "undefined") return;

  try {
    window.sessionStorage.setItem(sessionKey, "1");
  } catch {
    // ignore storage failures
  }
}

interface PlayerContextType {
  // 当前播放的音乐
  currentFrontendMusic: FrontendMusic | null;
  
  // 播放列表（上下滑动的范围）
  playlist: FrontendMusic[];
  
  // 当前播放索引
  currentIndex: number;
  
  // 播放来源
  playlistSource: 'discover' | 'create' | 'mine' | 'default';
  
  // 播放列表标题
  playlistTitle: string;
  
  // 是否正在播放
  isPlaying: boolean;

  // 播放进度和缓冲进度（0-1）
  playbackProgress: number;
  bufferedProgress: number;
  
  // 方法
  setPlaylist: (
    music: FrontendMusic[], 
    index: number, 
    source: 'discover' | 'create' | 'mine' | 'default',
    title: string,
    autoplay?: boolean
  ) => void;
  
  playNext: () => void;
  playPrevious: () => void;
  setIsPlaying: (playing: boolean) => void;
  togglePlayback: () => void;
  setCurrentIndex: (index: number) => void;
  updateFrontendMusicInPlaylist: (musicId: string, updates: Partial<FrontendMusic>) => void;
}

const PlayerContext = createContext<PlayerContextType | undefined>(undefined);

export function PlayerProvider({ children }: { children: ReactNode }) {
  const [playlist, setPlaylistState] = useState<FrontendMusic[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [playlistSource, setPlaylistSource] = useState<'discover' | 'create' | 'mine' | 'default'>('default');
  const [playlistTitle, setPlaylistTitle] = useState('为你推荐');
  const [isPlaying, setIsPlaying] = useState(true);
  const [playbackProgress, setPlaybackProgress] = useState(0);
  const [bufferedProgress, setBufferedProgress] = useState(0);
  const audioRef = useRef<HTMLAudioElement>(null);
  const loadedAudioUrlRef = useRef<string | null>(null);
  const isPlayingRef = useRef(isPlaying);
  const playReportInFlightRef = useRef<Set<string>>(new Set());
  isPlayingRef.current = isPlaying;

  const currentFrontendMusic = playlist[currentIndex] || null;

  const setPlaylist = useCallback((
    music: FrontendMusic[], 
    index: number, 
    source: 'discover' | 'create' | 'mine' | 'default',
    title: string,
    autoplay = true
  ) => {
    setPlaylistState(music);
    setCurrentIndex(index);
    setPlaylistSource(source);
    setPlaylistTitle(title);
    setIsPlaying(autoplay);
  }, []);

  const playNext = useCallback(() => {
    if (playlist.length === 0) {
      setIsPlaying(false);
      return;
    }
    if (currentIndex < playlist.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setIsPlaying(true);
    } else {
      // 循环播放
      setCurrentIndex(0);
      setIsPlaying(true);
    }
  }, [currentIndex, playlist.length]);

  const playPrevious = useCallback(() => {
    if (playlist.length === 0) {
      setIsPlaying(false);
      return;
    }
    if (currentIndex > 0) {
      setCurrentIndex(currentIndex - 1);
      setIsPlaying(true);
    } else {
      // 循环到最后一首
      setCurrentIndex(playlist.length - 1);
      setIsPlaying(true);
    }
  }, [currentIndex, playlist.length]);

  const updateFrontendMusicInPlaylist = useCallback((musicId: string, updates: Partial<FrontendMusic>) => {
    setPlaylistState(prev =>
      prev.map(music =>
        music.id === musicId ? { ...music, ...updates } : music
      )
    );
  }, []);

  const reportPlayIfEligible = useCallback(async (music: FrontendMusic) => {
    const sessionKey = buildPlayReportSessionKey(music);
    if (hasReportedPlayInSession(sessionKey) || playReportInFlightRef.current.has(sessionKey)) {
      return;
    }

    playReportInFlightRef.current.add(sessionKey);

    try {
      const result = await musicApi.reportPlay(
        music.id,
        music.shareToken ? { shareToken: music.shareToken } : undefined,
      );
      markReportedPlayInSession(sessionKey);
      updateFrontendMusicInPlaylist(music.id, {
        playCount: result.playCount,
      });
    } catch (error) {
      console.error("Failed to report music play:", error);
    } finally {
      playReportInFlightRef.current.delete(sessionKey);
    }
  }, [updateFrontendMusicInPlaylist]);

  const togglePlayback = useCallback(() => {
    if (!currentFrontendMusic?.audioUrl) return;
    setIsPlaying((prev) => !prev);
  }, [currentFrontendMusic?.audioUrl]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (!currentFrontendMusic?.audioUrl) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      loadedAudioUrlRef.current = null;
      setPlaybackProgress(0);
      setBufferedProgress(0);
      if (isPlaying) {
        setIsPlaying(false);
      }
      return;
    }

    audio.loop = playlist.length <= 1;

    if (loadedAudioUrlRef.current !== currentFrontendMusic.audioUrl) {
      audio.src = currentFrontendMusic.audioUrl;
      audio.currentTime = 0;
      audio.load();
      loadedAudioUrlRef.current = currentFrontendMusic.audioUrl;
    }

    audio.volume = 1;
    audio.muted = false;

    if (isPlaying) {
      audio.play().catch((error) => {
        if (isExpectedPlaybackInterruption(error)) {
          return;
        }
        if (error instanceof DOMException && error.name === "NotAllowedError") {
          setIsPlaying(false);
          return;
        }
        console.error("Failed to start audio playback:", error);
        setIsPlaying(false);
      });
    } else {
      audio.pause();
    }
  }, [currentFrontendMusic?.id, currentFrontendMusic?.audioUrl, isPlaying, playlist.length]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const syncDurationFromMetadata = () => {
      if (!currentFrontendMusic?.id) return;
      const actualDuration = audio.duration;

      if (!Number.isFinite(actualDuration) || actualDuration <= 0) {
        return;
      }

      const roundedDuration = Math.max(1, Math.round(actualDuration));
      if (Math.abs((currentFrontendMusic.duration || 0) - roundedDuration) <= 1) {
        return;
      }

      updateFrontendMusicInPlaylist(currentFrontendMusic.id, {
        duration: roundedDuration,
      });
    };

    audio.addEventListener("loadedmetadata", syncDurationFromMetadata);
    audio.addEventListener("durationchange", syncDurationFromMetadata);

    return () => {
      audio.removeEventListener("loadedmetadata", syncDurationFromMetadata);
      audio.removeEventListener("durationchange", syncDurationFromMetadata);
    };
  }, [currentFrontendMusic?.id, currentFrontendMusic?.duration]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const updatePlaybackProgress = () => {
      const duration = audio.duration;
      if (!Number.isFinite(duration) || duration <= 0) {
        setPlaybackProgress(0);
        return;
      }
      setPlaybackProgress(Math.min(1, Math.max(0, audio.currentTime / duration)));
    };

    const updateBufferedProgress = () => {
      const duration = audio.duration;
      if (!Number.isFinite(duration) || duration <= 0 || audio.buffered.length === 0) {
        setBufferedProgress(0);
        return;
      }

      const bufferedEnd = audio.buffered.end(audio.buffered.length - 1);
      setBufferedProgress(Math.min(1, Math.max(0, bufferedEnd / duration)));
    };

    const maybeReportPlayback = () => {
      if (!currentFrontendMusic?.id || !currentFrontendMusic.audioUrl || !isPlayingRef.current) {
        return;
      }

      const duration = Number.isFinite(audio.duration) && audio.duration > 0
        ? audio.duration
        : currentFrontendMusic.duration;
      const thresholdSeconds = duration && duration > 0
        ? Math.min(PLAY_REPORT_MIN_SECONDS, Math.max(1, duration * 0.2))
        : PLAY_REPORT_MIN_SECONDS;

      if (audio.currentTime < thresholdSeconds) {
        return;
      }

      void reportPlayIfEligible(currentFrontendMusic);
    };

    audio.addEventListener("timeupdate", updatePlaybackProgress);
    audio.addEventListener("timeupdate", maybeReportPlayback);
    audio.addEventListener("progress", updateBufferedProgress);
    audio.addEventListener("loadedmetadata", updateBufferedProgress);
    audio.addEventListener("canplay", updateBufferedProgress);
    audio.addEventListener("seeking", updatePlaybackProgress);

    updatePlaybackProgress();
    updateBufferedProgress();

    return () => {
      audio.removeEventListener("timeupdate", updatePlaybackProgress);
      audio.removeEventListener("timeupdate", maybeReportPlayback);
      audio.removeEventListener("progress", updateBufferedProgress);
      audio.removeEventListener("loadedmetadata", updateBufferedProgress);
      audio.removeEventListener("canplay", updateBufferedProgress);
      audio.removeEventListener("seeking", updatePlaybackProgress);
    };
  }, [
    currentFrontendMusic,
    reportPlayIfEligible,
  ]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleEnded = () => {
      // 如果用户已暂停，不自动切歌
      if (!isPlayingRef.current) return;
      if (playlist.length > 1) {
        playNext();
      } else if (playlist.length === 0) {
        setIsPlaying(false);
      }
    };

    const handleError = () => {
      console.error("Audio playback error for track:", currentFrontendMusic?.id);
      setIsPlaying(false);
    };

    audio.addEventListener("ended", handleEnded);
    audio.addEventListener("error", handleError);

    return () => {
      audio.removeEventListener("ended", handleEnded);
      audio.removeEventListener("error", handleError);
    };
  }, [playlist.length, playNext, currentFrontendMusic?.id]);

  return (
    <PlayerContext.Provider
      value={{
        currentFrontendMusic,
        playlist,
        currentIndex,
        playlistSource,
        playlistTitle,
        isPlaying,
        playbackProgress,
        bufferedProgress,
        setPlaylist,
        playNext,
        playPrevious,
        setIsPlaying,
        togglePlayback,
        setCurrentIndex,
        updateFrontendMusicInPlaylist,
      }}
    >
      {children}
      <audio ref={audioRef} preload="metadata" playsInline className="hidden" />
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const context = useContext(PlayerContext);
  if (context === undefined) {
    throw new Error("usePlayer must be used within a PlayerProvider");
  }
  return context;
}
