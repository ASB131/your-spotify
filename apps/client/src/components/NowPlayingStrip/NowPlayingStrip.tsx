import { useEffect, useRef, useState } from "react";
import { api } from "../../services/apis/api";
import { Album } from "../../services/types";
import { getImage } from "../../services/tools";
import Text from "../Text";
import s from "./index.module.css";

interface NowPlayingPayload {
  item?: {
    name: string;
    album?: { images?: { url: string }[] };
    artists?: { name: string }[];
  };
  is_playing?: boolean;
}

const POLL_MS = 20_000;

export default function NowPlayingStrip() {
  const [data, setData] = useState<NowPlayingPayload | null>(null);
  const backoffUntilRef = useRef(0);

  useEffect(() => {
    let cancelled = false;
    let timeoutId = 0;

    const schedule = (delayMs: number) => {
      window.clearTimeout(timeoutId);
      timeoutId = window.setTimeout(() => {
        void load();
      }, delayMs);
    };

    const load = async () => {
      if (cancelled) {
        return;
      }
      if (document.visibilityState === "hidden") {
        schedule(POLL_MS);
        return;
      }
      if (Date.now() < backoffUntilRef.current) {
        schedule(backoffUntilRef.current - Date.now());
        return;
      }
      try {
        const { data: res, status } = await api.nowPlaying();
        if (cancelled) {
          return;
        }
        if (status === 429) {
          const retryAfterMs =
            (res as { retryAfterMs?: number }).retryAfterMs ?? POLL_MS * 3;
          backoffUntilRef.current = Date.now() + retryAfterMs;
          schedule(retryAfterMs);
          return;
        }
        setData(res.playing as NowPlayingPayload | null);
        schedule(POLL_MS);
      } catch {
        if (!cancelled) {
          setData(null);
          schedule(POLL_MS);
        }
      }
    };

    void load();
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void load();
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  if (!data?.item) {
    return null;
  }

  const { item, is_playing: isPlaying } = data;
  const artists = item.artists?.map((a) => a.name).join(", ") ?? "";

  return (
    <div className={s.root} role="status" aria-live="polite">
      <div className={s.status}>
        <Text
          size="small"
          element="span"
          className={s.badge}
          data-playing={isPlaying ? "true" : "false"}>
          {isPlaying ? "Live" : "Paused"}
        </Text>
        {isPlaying ? (
          <div className={s.equalizer} aria-hidden>
            <span />
            <span />
            <span />
          </div>
        ) : (
          <span className={s.pausedDot} aria-hidden />
        )}
      </div>
      <img
        className={s.cover}
        src={getImage(item.album as Album | undefined)}
        alt=""
      />
      <div className={s.meta}>
        <Text size="big" element="div" className={s.track}>
          {item.name}
        </Text>
        <Text size="normal" greyed className={s.artists}>
          {artists}
        </Text>
      </div>
    </div>
  );
}