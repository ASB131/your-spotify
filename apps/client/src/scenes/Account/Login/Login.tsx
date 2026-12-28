import { useEffect, useState } from "react";
import { useSelector } from "react-redux";
import { Checkbox } from "@mui/material";
import clsx from "clsx";
import Text from "../../../components/Text";
import { selectUser } from "../../../services/redux/modules/user/selector";
import { getSpotifyLogUrl } from "../../../services/tools";
import s from "../index.module.css";
import { LocalStorage, REMEMBER_ME_KEY } from "../../../services/storage";
import { useNavigate } from "../../../services/hooks/useNavigate";

export default function Login() {
  const navigate = useNavigate();
  const user = useSelector(selectUser);
  const [rememberMe, setRememberMe] = useState(
    LocalStorage.get(REMEMBER_ME_KEY) === "true",
  );
  const loginParams = new URLSearchParams(window.location.search);
  const loginError = loginParams.get("error");
  const rateLimitMinutes = loginParams.get("minutes");

  useEffect(() => {
    if (user) {
      navigate("/");
    } else if (
      LocalStorage.get(REMEMBER_ME_KEY) === "true" &&
      !new URLSearchParams(window.location.search).has("error")
    ) {
      window.location.href = getSpotifyLogUrl();
    }
  }, [navigate, user]);

  const handleRememberMeClick = async () => {
    const newRememberMe = !rememberMe;
    setRememberMe(newRememberMe);
    if (newRememberMe) {
      LocalStorage.set(REMEMBER_ME_KEY, "true");
    } else {
      LocalStorage.delete(REMEMBER_ME_KEY);
    }
  };

  return (
    <div className={s.root}>
      <Text size="pagetitle" element="h1" className={s.title}>
        Login
      </Text>
      <Text size="big" className={s.welcome}>
        To access your personal dashboard, please login with your account
      </Text>
      {loginError ? (
        <Text size="normal" className={s.welcome}>
          {loginError === "state_mismatch"
            ? "Login expired or was interrupted. Close other login tabs and try again."
            : loginError === "rate_limited"
              ? `Spotify is rate-limiting this app. Wait about ${rateLimitMinutes ?? "60"} minutes, close extra YourSpotify tabs, then try login once.`
              : "Spotify login failed. Wait a moment if rate-limited, then try again."}
        </Text>
      ) : null}
      <div>
        <a className={s.link} href={getSpotifyLogUrl()}>
          Login
        </a>
      </div>
      <div>
        <button
          type="button"
          className={clsx("no-button", s.rememberMe)}
          onClick={handleRememberMeClick}>
          <Checkbox
            checked={rememberMe}
            disableRipple
            disableTouchRipple
            disableFocusRipple
            classes={{ root: s.check }}
          />
          <Text size="normal">Remember me</Text>
        </button>
      </div>
    </div>
  );
}
