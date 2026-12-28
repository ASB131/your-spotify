import { useState } from "react";
import {
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Button,
  Grid,
} from "@mui/material";
import { useSelector } from "react-redux";
import Header from "../../components/Header";
import Loader from "../../components/Loader";
import TitleCard from "../../components/TitleCard";
import Text from "../../components/Text";
import { api } from "../../services/apis/api";
import { useAPI } from "../../services/hooks/hooks";
import { selectRawIntervalDetail } from "../../services/redux/modules/user/selector";
import { msToMinutes } from "../../services/stats";
import InlineTrack from "../../components/InlineTrack";
import InlineArtist from "../../components/InlineArtist";
import { useAppDispatch } from "../../services/redux/tools";
import { checkLogged } from "../../services/redux/modules/user/thunk";
import s from "./index.module.css";

function StatBlock({
  plays,
  uniqueTracks,
  uniqueArtists,
  minutesListened,
}: {
  plays: number;
  uniqueTracks: number;
  uniqueArtists: number;
  minutesListened: number;
}) {
  return (
    <div className={s.summaryGrid}>
      <div>
        <Text size="huge">{plays}</Text>
        <Text size="small" greyed>
          plays
        </Text>
      </div>
      <div>
        <Text size="huge">{minutesListened}</Text>
        <Text size="small" greyed>
          minutes
        </Text>
      </div>
      <div>
        <Text size="huge">{uniqueTracks}</Text>
        <Text size="small" greyed>
          unique tracks
        </Text>
      </div>
      <div>
        <Text size="huge">{uniqueArtists}</Text>
        <Text size="small" greyed>
          artists
        </Text>
      </div>
    </div>
  );
}

export default function Insights() {
  const { interval } = useSelector(selectRawIntervalDetail);
  const dispatch = useAppDispatch();
  const now = new Date();
  const [reviewYear, setReviewYear] = useState(now.getFullYear());
  const [reviewMonth, setReviewMonth] = useState<number | "">("");
  const [compareMode, setCompareMode] = useState<
    "previous_period" | "year_ago"
  >("previous_period");
  const [goalInput, setGoalInput] = useState("");
  const [streakTick, setStreakTick] = useState(0);

  const compare = useAPI(
    api.insightsCompare,
    interval.start,
    interval.end,
    compareMode,
  );
  const streaks = useAPI(api.insightsStreaks, streakTick);
  const discovery = useAPI(
    api.insightsDiscovery,
    interval.start,
    interval.end,
  );
  const genres = useAPI(api.insightsGenres, interval.start, interval.end);
  const review = useAPI(
    api.insightsReview,
    reviewYear,
    reviewMonth === "" ? undefined : reviewMonth,
  );

  const saveGoal = async () => {
    const value = goalInput.trim() === "" ? null : Number(goalInput);
    if (value !== null && Number.isNaN(value)) {
      return;
    }
    await api.setSetting("weeklyMinutesGoal", value);
    setGoalInput("");
    dispatch(checkLogged());
    setStreakTick((t) => t + 1);
  };

  return (
    <div>
      <Header
        title="Insights"
        tinyTitle="Insights"
        subtitle="Reviews, comparisons, streaks, genres, and discovery for the period on the right."
      />
      <div className={s.content}>
        <Grid container spacing={2}>
          <Grid size={{ xs: 12 }}>
            <TitleCard
              title="Your review"
              right={
                <div className={s.reviewControls}>
                  <FormControl size="small" sx={{ minWidth: 100 }}>
                    <InputLabel>Year</InputLabel>
                    <Select
                      label="Year"
                      value={reviewYear}
                      onChange={(e) =>
                        setReviewYear(Number(e.target.value))
                      }>
                      {[0, 1, 2, 3, 4].map((i) => {
                        const y = now.getFullYear() - i;
                        return (
                          <MenuItem key={y} value={y}>
                            {y}
                          </MenuItem>
                        );
                      })}
                    </Select>
                  </FormControl>
                  <FormControl size="small" sx={{ minWidth: 120 }}>
                    <InputLabel>Month</InputLabel>
                    <Select
                      label="Month"
                      value={reviewMonth}
                      onChange={(e) =>
                        setReviewMonth(
                          e.target.value === ""
                            ? ""
                            : Number(e.target.value),
                        )
                      }>
                      <MenuItem value="">Full year</MenuItem>
                      {Array.from({ length: 12 }, (_, i) => (
                        <MenuItem key={i + 1} value={i + 1}>
                          {new Date(2000, i, 1).toLocaleString(undefined, {
                            month: "long",
                          })}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                </div>
              }>
              {!review && <Loader />}
              {review && (
                <>
                  <Text size="normal" greyed className={s.reviewLabel}>
                    {review.label}
                  </Text>
                  <StatBlock {...review.summary} />
                  <Text size="big" weight="bold" className={s.sectionHead}>
                    Top tracks
                  </Text>
                  <ol className={s.list}>
                    {review.topSongs.map((row: any) => (
                      <li key={row._id}>
                        <InlineTrack track={row.track} size="normal" />
                        <Text size="small" greyed>
                          {row.count} plays ·{" "}
                          {msToMinutes(row.duration_ms ?? 0)} min
                        </Text>
                      </li>
                    ))}
                  </ol>
                  <Text size="big" weight="bold" className={s.sectionHead}>
                    Top artists
                  </Text>
                  <ol className={s.list}>
                    {review.topArtists.map((row: any) => (
                      <li key={row._id}>
                        <InlineArtist artist={row.artist} size="normal" />
                        <Text size="small" greyed>
                          {row.count} plays
                        </Text>
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </TitleCard>
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <TitleCard
              title="Period comparison"
              right={
                <FormControl size="small">
                  <Select
                    value={compareMode}
                    onChange={(e) =>
                      setCompareMode(
                        e.target.value as typeof compareMode,
                      )
                    }>
                    <MenuItem value="previous_period">Previous period</MenuItem>
                    <MenuItem value="year_ago">Same period last year</MenuItem>
                  </Select>
                </FormControl>
              }>
              {!compare && <Loader />}
              {compare && (
                <div className={s.compareCols}>
                  <div>
                    <Text size="normal" weight="bold">
                      Selected period
                    </Text>
                    <StatBlock {...compare.current} />
                  </div>
                  <div>
                    <Text size="normal" weight="bold">
                      {compareMode === "year_ago"
                        ? "Year ago"
                        : "Earlier period"}
                    </Text>
                    <StatBlock {...compare.baseline} />
                  </div>
                </div>
              )}
            </TitleCard>
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <TitleCard title="Streaks & weekly goal">
              {!streaks && <Loader />}
              {streaks && (
                <>
                  <div className={s.summaryGrid}>
                    <div>
                      <Text size="huge">{streaks.currentStreakDays}</Text>
                      <Text size="small" greyed>
                        current streak (days)
                      </Text>
                    </div>
                    <div>
                      <Text size="huge">{streaks.longestStreakDays}</Text>
                      <Text size="small" greyed>
                        longest streak
                      </Text>
                    </div>
                    <div>
                      <Text size="huge">{streaks.thisWeekMinutes}</Text>
                      <Text size="small" greyed>
                        minutes this week
                      </Text>
                    </div>
                    <div>
                      <Text size="huge">{streaks.daysWithListening}</Text>
                      <Text size="small" greyed>
                        days with listening
                      </Text>
                    </div>
                  </div>
                  {streaks.weeklyMinutesGoal != null && (
                    <Text size="normal">
                      Weekly goal: {streaks.weeklyMinutesGoal} minutes (
                      {Math.min(
                        100,
                        Math.round(
                          (streaks.thisWeekMinutes /
                            streaks.weeklyMinutesGoal) *
                            100,
                        ),
                      )}
                      %)
                    </Text>
                  )}
                  <div className={s.goalRow}>
                    <TextField
                      size="small"
                      label="Weekly minutes goal"
                      type="number"
                      value={goalInput}
                      onChange={(e) => setGoalInput(e.target.value)}
                      placeholder={
                        streaks.weeklyMinutesGoal != null
                          ? String(streaks.weeklyMinutesGoal)
                          : "e.g. 300"
                      }
                    />
                    <Button variant="contained" onClick={saveGoal}>
                      Save
                    </Button>
                  </div>
                </>
              )}
            </TitleCard>
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <TitleCard title="Discovery">
              {!discovery && <Loader />}
              {discovery && (
                <div className={s.summaryGrid}>
                  <div>
                    <Text size="huge">{discovery.discoveryPercent}%</Text>
                    <Text size="small" greyed>
                      first-time listens
                    </Text>
                  </div>
                  <div>
                    <Text size="huge">{discovery.rediscoveryPercent}%</Text>
                    <Text size="small" greyed>
                      replays
                    </Text>
                  </div>
                  <div>
                    <Text size="huge">{discovery.artistDiversityIndex}</Text>
                    <Text size="small" greyed>
                      artist diversity (0–1)
                    </Text>
                  </div>
                  {discovery.mostReplayed?.track && (
                    <div className={s.replayBlock}>
                      <Text size="small" greyed>
                        Most replayed ({discovery.mostReplayed.playCount}×)
                      </Text>
                      <InlineTrack
                        track={discovery.mostReplayed.track}
                        size="normal"
                      />
                    </div>
                  )}
                </div>
              )}
            </TitleCard>
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <TitleCard title="Top genres">
              {!genres && <Loader />}
              {genres && genres.length === 0 && (
                <Text size="normal" greyed>
                  No genre data yet — artist genres fill in as Spotify provides
                  them.
                </Text>
              )}
              {genres && genres.length > 0 && (
                <ol className={s.list}>
                  {genres.map((g) => (
                    <li key={g.genre} className={s.genreRow}>
                      <Text size="normal">{g.genre}</Text>
                      <Text size="small" greyed>
                        {g.plays} plays · {g.minutes} min
                      </Text>
                    </li>
                  ))}
                </ol>
              )}
            </TitleCard>
          </Grid>
        </Grid>
      </div>
    </div>
  );
}