import {
  endOfMonth,
  endOfYear,
  startOfMonth,
  startOfWeek,
  startOfYear,
  subMonths,
  subYears,
} from "date-fns";

import { SpotifyAPI } from "../../tools/apis/spotifyApi";
import { compact } from "../../tools/utils";
import { Timesplit } from "../../tools/types";
import { ArtistModel, InfosModel } from "../Models";
import { User } from "../schemas/user";
import { getBest, ItemType, getSongsPer } from "./stats";
import { basicMatch, getGroupByDateProjection } from "./statsTools";

export interface PeriodSummary {
  plays: number;
  uniqueTracks: number;
  uniqueArtists: number;
  minutesListened: number;
}

export const getPeriodSummary = async (
  user: User,
  start: Date,
  end: Date,
): Promise<PeriodSummary> => {
  const [row] = await InfosModel.aggregate<{
    plays: number;
    uniqueTracks: number;
    uniqueArtists: number;
    totalMs: number;
  }>([
    ...basicMatch(user._id, start, end),
    {
      $group: {
        _id: null,
        plays: { $sum: 1 },
        uniqueTracks: { $addToSet: "$id" },
        uniqueArtists: { $addToSet: "$primaryArtistId" },
        totalMs: { $sum: "$durationMs" },
      },
    },
    {
      $project: {
        plays: 1,
        uniqueTracks: { $size: "$uniqueTracks" },
        uniqueArtists: { $size: "$uniqueArtists" },
        totalMs: 1,
      },
    },
  ]);
  return {
    plays: row?.plays ?? 0,
    uniqueTracks: row?.uniqueTracks ?? 0,
    uniqueArtists: row?.uniqueArtists ?? 0,
    minutesListened: Math.round((row?.totalMs ?? 0) / 60_000),
  };
};

export type CompareMode = "previous_period" | "year_ago";

export const getComparisonRange = (
  start: Date,
  end: Date,
  mode: CompareMode,
): { start: Date; end: Date } => {
  const span = end.getTime() - start.getTime();
  if (mode === "previous_period") {
    return {
      start: new Date(start.getTime() - span),
      end: new Date(start.getTime()),
    };
  }
  return {
    start: subYears(start, 1),
    end: subYears(end, 1),
  };
};

const dayKey = (parts: { year: number; month: number; day: number }) =>
  `${parts.year}-${String(parts.month).padStart(2, "0")}-${String(parts.day).padStart(2, "0")}`;

function streakFromSortedDays(sortedUnique: string[]): {
  current: number;
  longest: number;
} {
  if (sortedUnique.length === 0) {
    return { current: 0, longest: 0 };
  }
  let longest = 1;
  let run = 1;
  for (let i = 1; i < sortedUnique.length; i += 1) {
    const prev = new Date(`${sortedUnique[i - 1]}T12:00:00Z`).getTime();
    const cur = new Date(`${sortedUnique[i]}T12:00:00Z`).getTime();
    const diffDays = Math.round((cur - prev) / 86_400_000);
    if (diffDays === 1) {
      run += 1;
      longest = Math.max(longest, run);
    } else if (diffDays > 1) {
      run = 1;
    }
  }
  const today = new Date();
  const todayKey = dayKey({
    year: today.getUTCFullYear(),
    month: today.getUTCMonth() + 1,
    day: today.getUTCDate(),
  });
  let current = 0;
  if (sortedUnique.includes(todayKey)) {
    current = 1;
    for (let i = sortedUnique.length - 2; i >= 0; i -= 1) {
      const prev = new Date(`${sortedUnique[i]}T12:00:00Z`).getTime();
      const nxt = new Date(`${sortedUnique[i + 1]}T12:00:00Z`).getTime();
      if (Math.round((nxt - prev) / 86_400_000) === 1) {
        current += 1;
      } else {
        break;
      }
    }
  } else {
    const last = sortedUnique[sortedUnique.length - 1]!;
    const yesterday = new Date(today);
    yesterday.setUTCDate(yesterday.getUTCDate() - 1);
    const yKey = dayKey({
      year: yesterday.getUTCFullYear(),
      month: yesterday.getUTCMonth() + 1,
      day: yesterday.getUTCDate(),
    });
    if (last === yKey) {
      current = 1;
      for (let i = sortedUnique.length - 2; i >= 0; i -= 1) {
        const prev = new Date(`${sortedUnique[i]}T12:00:00Z`).getTime();
        const nxt = new Date(`${sortedUnique[i + 1]}T12:00:00Z`).getTime();
        if (Math.round((nxt - prev) / 86_400_000) === 1) {
          current += 1;
        } else {
          break;
        }
      }
    }
  }
  return { current, longest };
}

export const getListeningStreaks = async (user: User) => {
  const projection = getGroupByDateProjection(user.settings.timezone);
  const days = await InfosModel.aggregate<{
    _id: { year: number; month: number; day: number };
  }>([
    {
      $match: {
        owner: user._id,
        blacklistedBy: { $exists: 0 },
      },
    },
    { $project: projection },
    {
      $group: {
        _id: { year: "$year", month: "$month", day: "$day" },
      },
    },
  ]);
  const keys = days
    .map((d) => dayKey(d._id))
    .sort((a, b) => a.localeCompare(b));
  const { current, longest } = streakFromSortedDays(keys);

  const weekStart = startOfWeek(new Date(), { weekStartsOn: 1 });
  const weekEnd = new Date();
  const weekSummary = await getPeriodSummary(user, weekStart, weekEnd);

  const goal = user.settings.weeklyMinutesGoal ?? null;

  return {
    currentStreakDays: current,
    longestStreakDays: longest,
    daysWithListening: keys.length,
    thisWeekMinutes: weekSummary.minutesListened,
    weeklyMinutesGoal: goal,
  };
};

export const getDiscoveryMetrics = async (
  user: User,
  start: Date,
  end: Date,
) => {
  const [periodStats] = await InfosModel.aggregate<{
    plays: number;
    artists: string[];
  }>([
    ...basicMatch(user._id, start, end),
    {
      $group: {
        _id: null,
        plays: { $sum: 1 },
        artists: { $push: "$primaryArtistId" },
      },
    },
  ]);

  const plays = periodStats?.plays ?? 0;
  const artistList = periodStats?.artists ?? [];
  const artistCounts = new Map<string, number>();
  for (const a of artistList) {
    artistCounts.set(a, (artistCounts.get(a) ?? 0) + 1);
  }
  let diversity = 0;
  if (plays > 0) {
    let sumSq = 0;
    for (const c of artistCounts.values()) {
      const p = c / plays;
      sumSq += p * p;
    }
    diversity = Math.round((1 - sumSq) * 1000) / 1000;
  }

  const [firstTime] = await InfosModel.aggregate<{ count: number }>([
    { $match: { owner: user._id, blacklistedBy: { $exists: 0 } } },
    { $sort: { played_at: 1 } },
    {
      $group: {
        _id: "$id",
        firstAt: { $first: "$played_at" },
      },
    },
    {
      $match: {
        firstAt: { $gte: start, $lt: end },
      },
    },
    { $count: "count" },
  ]);

  const firstTimeListens = firstTime?.count ?? 0;
  const rediscoveryPercent =
    plays > 0
      ? Math.round(((plays - firstTimeListens) / plays) * 1000) / 10
      : 0;
  const discoveryPercent =
    plays > 0 ? Math.round((firstTimeListens / plays) * 1000) / 10 : 0;

  const [mostReplayed] = await InfosModel.aggregate<{
    _id: string;
    count: number;
    track: { id: string; name: string; album?: { images?: { url: string }[] } }[];
  }>([
    ...basicMatch(user._id, start, end),
    { $group: { _id: "$id", count: { $sum: 1 } } },
    { $sort: { count: -1 } },
    { $limit: 1 },
    {
      $lookup: {
        from: "tracks",
        localField: "_id",
        foreignField: "id",
        as: "track",
      },
    },
  ]);

  const top = mostReplayed;

  return {
    plays,
    uniqueArtists: artistCounts.size,
    artistDiversityIndex: diversity,
    firstTimeListens,
    discoveryPercent,
    rediscoveryPercent,
    mostReplayed: top
      ? {
          trackId: top._id,
          playCount: top.count,
          track: top.track[0] ?? null,
        }
      : null,
  };
};

export const getTopGenres = async (user: User, start: Date, end: Date) => {
  const artistPlays = await InfosModel.aggregate<{
    _id: string;
    count: number;
    durationMs: number;
  }>([
    ...basicMatch(user._id, start, end),
    {
      $group: {
        _id: "$primaryArtistId",
        count: { $sum: 1 },
        durationMs: { $sum: "$durationMs" },
      },
    },
    { $sort: { count: -1 } },
    { $limit: 80 },
  ]);

  const artistIds = artistPlays.map((row) => row._id).filter(Boolean);
  if (artistIds.length === 0) {
    return [];
  }

  const stored = await ArtistModel.find({ id: { $in: artistIds } }).select({
    id: 1,
    genres: 1,
  });
  const genresByArtistId = new Map(
    stored.map((artist) => [artist.id, artist.genres ?? []]),
  );

  const missingGenreIds = artistIds.filter(
    (id) => (genresByArtistId.get(id)?.length ?? 0) === 0,
  );
  if (missingGenreIds.length > 0) {
    const spotify = new SpotifyAPI(user._id.toString());
    const fetched = compact(
      await spotify.getArtists(missingGenreIds.slice(0, 50)),
    );
    await Promise.all(
      fetched.map((artist) => {
        genresByArtistId.set(artist.id, artist.genres ?? []);
        return ArtistModel.updateOne(
          { id: artist.id },
          { $set: { genres: artist.genres ?? [] } },
        );
      }),
    );
  }

  const totals = new Map<string, { plays: number; minutes: number }>();
  for (const row of artistPlays) {
    const genres = genresByArtistId.get(row._id) ?? [];
    if (genres.length === 0) {
      continue;
    }
    const weight = 1 / genres.length;
    const minutes = row.durationMs / 60_000;
    for (const genre of genres) {
      const prev = totals.get(genre) ?? { plays: 0, minutes: 0 };
      prev.plays += row.count * weight;
      prev.minutes += minutes * weight;
      totals.set(genre, prev);
    }
  }

  return [...totals.entries()]
    .map(([genre, { plays, minutes }]) => ({
      genre,
      plays: Math.round(plays),
      minutes: Math.round(minutes),
    }))
    .sort((a, b) => b.plays - a.plays)
    .slice(0, 15);
};

export const getReview = async (
  user: User,
  year: number,
  month?: number,
) => {
  let start: Date;
  let end: Date;
  let label: string;
  if (month !== undefined && month >= 1 && month <= 12) {
    start = startOfMonth(new Date(year, month - 1, 1));
    end = endOfMonth(start);
    label = `${year}-${String(month).padStart(2, "0")}`;
  } else {
    start = startOfYear(new Date(year, 0, 1));
    end = endOfYear(start);
    label = `${year}`;
  }

  const summary = await getPeriodSummary(user, start, end);
  const topSongs = await getBest(ItemType.track, user, start, end, 10, 0);
  const topArtists = await getBest(ItemType.artist, user, start, end, 10, 0);
  const songsPer = await getSongsPer(user, start, end, Timesplit.day);
  const busiestDay = [...songsPer].sort(
    (a, b) => (b.count ?? 0) - (a.count ?? 0),
  )[0];

  return {
    label,
    start,
    end,
    summary,
    topSongs,
    topArtists,
    busiestDay: busiestDay?._id ?? null,
    busiestDayPlays: busiestDay?.count ?? 0,
  };
};

export const monthReviewPresets = () => {
  const now = new Date();
  return {
    thisMonth: { start: startOfMonth(now), end: now },
    lastMonth: {
      start: startOfMonth(subMonths(now, 1)),
      end: endOfMonth(subMonths(now, 1)),
    },
  };
};