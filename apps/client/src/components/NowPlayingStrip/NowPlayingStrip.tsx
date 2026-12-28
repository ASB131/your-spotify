import { useEffect, useState } from "react";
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

const POLL_MS = 5000;

export default function NowPlayingStrip() {
  const [data, setData] = useState<NowPlayingPayload | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const { data: res } = await api.nowPlaying();
        if (!cancelled) {
          setData(res.playing as NowPlayingPayload | null);
        }
      } catch {
        if (!cancelled) {
          setData(null);
        }
      }
    };
    load();
    const id = window.setInterval(load, POLL_MS);
    return () => {
      cancelled = true;
      window.clearInterval(id);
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