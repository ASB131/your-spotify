import { useState } from "react";
import {
  FormControl,
  InputLabel,
  MenuItem,
  Select,
  TextField,
  Button,
  Grid,
  LinearProgress,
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

function MetricGrid({
  items,
}: {
  items: { value: number | string; label: string }[];
}) {
  return (
    <div className={s.statGrid}>
      {items.map((item) => (
        <div key={item.label} className={s.statTile}>
          <Text size="huge">{item.value}</Text>
          <Text size="small" greyed>
            {item.label}
          </Text>
        </div>
      ))}
    </div>
  );
}

function PeriodSummaryBlock(props: {
  plays: number;
  uniqueTracks: number;
  uniqueArtists: number;
  minutesListened: number;
}) {
  return (
    <MetricGrid
      items={[
        { value: props.plays, label: "plays" },
        { value: props.minutesListened, label: "minutes" },
        { value: props.uniqueTracks, label: "unique tracks" },
        { value: props.uniqueArtists, label: "artists" },
      ]}
    />
  );
}

function RankedTracks({ items }: { items: any[] }) {
  return (
    <ol className={s.rankList}>
      {items.map((row, index) => (
        <li key={row._id} className={s.rankRow}>
          <Text size="normal" element="span" className={s.rankIndex}>
            #{index + 1}
          </Text>
          <InlineTrack track={row.track} size="normal" />
          <Text size="small" greyed className={s.rankMeta}>
            {row.count} plays · {msToMinutes(row.duration_ms ?? 0)} min
          </Text>
        </li>
      ))}
    </ol>
  );
}

function RankedArtists({ items }: { items: any[] }) {
  return (
    <ol className={s.rankList}>
      {items.map((row, index) => (
        <li key={row._id} className={s.rankRow}>
          <Text size="normal" element="span" className={s.rankIndex}>
            #{index + 1}
          </Text>
          <InlineArtist artist={row.artist} size="normal" />
          <Text size="small" greyed className={s.rankMeta}>
            {row.count} plays
          </Text>
        </li>
      ))}
    </ol>
  );
}

export default function Insights() {
  const { interval } = useSelector(selectRawIntervalDetail);
  const dispatch = useAppDispatch();
  const now = new Date();
  const [reviewYear, setReviewYear] = useState(now.getFullYear());
  const [reviewMonth, setReviewMonth] = useState<number | "all">("all");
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
    reviewMonth === "all" ? undefined : reviewMonth,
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

  const goalPercent =
    streaks?.weeklyMinutesGoal != null && streaks.weeklyMinutesGoal > 0
      ? Math.min(
          100,
          Math.round(
            (streaks.thisWeekMinutes / streaks.weeklyMinutesGoal) * 100,
          ),
        )
      : null;

  const maxGenrePlays =
    genres && genres.length > 0 ? Math.max(...genres.map((g) => g.plays)) : 1;

  return (
    <div>
      <Header
        title="Insights"
        tinyTitle="Insights"
        subtitle="Reviews, comparisons, streaks, genres, and discovery for the period on the right."
      />
      <div className={s.content}>
        <Grid container spacing={2} sx={{ alignItems: "stretch" }}>
          <Grid size={{ xs: 12 }}>
            <TitleCard
              fade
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
                      onChange={(e) => {
                        const v = e.target.value;
                        setReviewMonth(
                          v === "all" ? "all" : Number(v),
                        );
                      }}>
                      <MenuItem value="all">Full year</MenuItem>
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
                  <Text size="big" weight="bold" className={s.reviewLabel}>
                    {review.label}
                  </Text>
                  <PeriodSummaryBlock {...review.summary} />
                  <div className={s.reviewSplit}>
                    <div>
                      <Text size="big" weight="bold" className={s.sectionHead}>
                        Top tracks
                      </Text>
                      <RankedTracks items={review.topSongs} />
                    </div>
                    <div>
                      <Text size="big" weight="bold" className={s.sectionHead}>
                        Top artists
                      </Text>
                      <RankedArtists items={review.topArtists} />
                    </div>
                  </div>
                </>
              )}
            </TitleCard>
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <TitleCard
              fade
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
                  <div className={s.comparePane}>
                    <Text size="normal" weight="bold">
                      Selected period
                    </Text>
                    <PeriodSummaryBlock {...compare.current} />
                  </div>
                  <div className={s.comparePane}>
                    <Text size="normal" weight="bold">
                      {compareMode === "year_ago"
                        ? "Year ago"
                        : "Earlier period"}
                    </Text>
                    <PeriodSummaryBlock {...compare.baseline} />
                  </div>
                </div>
              )}
            </TitleCard>
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <TitleCard fade title="Streaks & weekly goal">
              {!streaks && <Loader />}
              {streaks && (
                <>
                  <MetricGrid
                    items={[
                      {
                        value: streaks.currentStreakDays,
                        label: "current streak (days)",
                      },
                      {
                        value: streaks.longestStreakDays,
                        label: "longest streak",
                      },
                      {
                        value: streaks.thisWeekMinutes,
                        label: "minutes this week",
                      },
                      {
                        value: streaks.daysWithListening,
                        label: "days with listening",
                      },
                    ]}
                  />
                  {(goalPercent != null || streaks.weeklyMinutesGoal != null) && (
                    <div className={s.goalBlock}>
                      <Text size="normal">
                        Weekly goal:{" "}
                        <Text element="strong" size="normal">
                          {streaks.weeklyMinutesGoal} min
                        </Text>
                        {goalPercent != null && ` (${goalPercent}%)`}
                      </Text>
                      {goalPercent != null && (
                        <LinearProgress
                          className={s.goalProgress}
                          variant="determinate"
                          value={goalPercent}
                          color="success"
                        />
                      )}
                    </div>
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
            <TitleCard fade title="Discovery">
              {!discovery && <Loader />}
              {discovery && (
                <>
                  <MetricGrid
                    items={[
                      {
                        value: `${discovery.discoveryPercent}%`,
                        label: "first-time listens",
                      },
                      {
                        value: `${discovery.rediscoveryPercent}%`,
                        label: "replays",
                      },
                      {
                        value: discovery.artistDiversityIndex,
                        label: "artist diversity (0–1)",
                      },
                    ]}
                  />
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
                </>
              )}
            </TitleCard>
          </Grid>

          <Grid size={{ xs: 12, md: 6 }}>
            <TitleCard fade title="Top genres">
              {!genres && <Loader />}
              {genres && genres.length === 0 && (
                <Text size="normal" greyed className={s.emptyHint}>
                  No genre data for this period. Genres are loaded from Spotify
                  for your top artists — try refreshing after sync.
                </Text>
              )}
              {genres && genres.length > 0 && (
                <ol className={s.genreList}>
                  {genres.map((g) => (
                    <li key={g.genre} className={s.genreRow}>
                      <div className={s.genreHeader}>
                        <Text size="normal" weight="bold">
                          {g.genre}
                        </Text>
                        <Text size="small" greyed>
                          {g.plays} plays · {g.minutes} min
                        </Text>
                      </div>
                      <div className={s.genreBarTrack}>
                        <div
                          className={s.genreBarFill}
                          style={{
                            width: `${Math.max(4, (g.plays / maxGenrePlays) * 100)}%`,
                          }}
                        />
                      </div>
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