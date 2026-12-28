import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { checkLogged } from "../../services/redux/modules/user/thunk";
import { selectUser } from "../../services/redux/modules/user/selector";
import { useAppDispatch } from "../../services/redux/tools";
import Text from "../Text";
import s from "./index.module.css";

const REFRESH_MS = 60 * 1000;
const WARN_MS = 8 * 60 * 1000;
const ERROR_MS = 20 * 60 * 1000;

function formatRelative(ms: number): string {
  const diff = Math.max(0, Date.now() - ms);
  if (diff < 45 * 1000) {
    return "just now";
  }
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 60) {
    return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 48) {
    return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  }
  return new Date(ms).toLocaleString();
}

export default function LastCollectorStatus() {
  const user = useSelector(selectUser);
  const dispatch = useAppDispatch();
  const [, setTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => {
      setTick((t) => t + 1);
    }, 30_000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const id = window.setInterval(() => {
      dispatch(checkLogged());
    }, REFRESH_MS);
    return () => window.clearInterval(id);
  }, [dispatch]);

  if (!user?.lastCollectorRunAt) {
    return null;
  }

  const age = Date.now() - user.lastCollectorRunAt;
  const status =
    age >= ERROR_MS ? "error" : age >= WARN_MS ? "warn" : "ok";

  return (
    <div className={s.root} role="status">
      <span className={s.dot} data-status={status} />
      <Text size="normal" className={s.text}>
        Last data collection:{" "}
        <time dateTime={new Date(user.lastCollectorRunAt).toISOString()}>
          {formatRelative(user.lastCollectorRunAt)}
        </time>
        {status === "warn" && " — sync is slower than usual"}
        {status === "error" &&
          " — check Spotify connection or server logs"}
      </Text>
    </div>
  );
}