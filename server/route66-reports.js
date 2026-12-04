"use strict";

const { google } = require("googleapis");
const db = require("./db").articleDb;
const { isOAuthConnected, getAuthenticatedClient } = require("./youtube-analytics");
const { getYoutubeClient } = require("./youtube");

const DEFAULT_PLAYLISTS = {
  long: "PLfA2RnLckJA1r576ev5l110UhpDYoKlcC",
  shorts: "PLb-h5mQ-TlOg",
};

const TRAFFIC_SOURCE_LABELS = {
  BROWSE: "Browse / Home",
  SUGGESTED: "Suggested Videos",
  RELATED_VIDEO: "Suggested Videos",
  YT_SEARCH: "YouTube Search",
  SHORTS: "Shorts Feed",
  EXT_URL: "External Websites",
  PLAYLIST: "Playlists",
  SUBSCRIBER: "Subscriptions Feed",
  NO_LINK_OTHER: "Direct / Unknown",
  NOTIFICATION: "Notifications",
  YT_CHANNEL: "Channel Page",
  YT_OTHER_PAGE: "Other YouTube Features",
  END_SCREEN: "End Screens",
  ANNOTATION: "Cards & Annotations",
  ADVERTISING: "YouTube Ads",
};

const DEVICE_LABELS = {
  MOBILE: "Mobile",
  TV: "Connected TV",
  DESKTOP: "Desktop",
  TABLET: "Tablet",
  GAME_CONSOLE: "Game Console",
  UNKNOWN_PLATFORM: "Other",
};

function getSetting(key) {
  try {
    const row = db.prepare("SELECT value FROM app_settings WHERE key = ?").get(key);
    if (row && row.value && row.value.trim()) return row.value.trim();
  } catch (e) {
    console.warn(`Could not read app_setting ${key}:`, e.message);
  }
  return null;
}

function setSetting(key, value) {
  db.prepare(
    "INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value"
  ).run(key, String(value).trim());
}

function extractPlaylistId(input) {
  if (!input) return "";
  const trimmed = String(input).trim();
  try {
    if (trimmed.includes("list=")) {
      const url = new URL(trimmed.startsWith("http") ? trimmed : `https://www.youtube.com/playlist?${trimmed}`);
      const listParam = url.searchParams.get("list");
      if (listParam) return listParam.trim();
    }
  } catch (_) {
    // Fall back to regex if URL parsing fails
    const m = trimmed.match(/[?&]list=([a-zA-Z0-9_-]+)/);
    if (m) return m[1];
  }
  return trimmed;
}

function getConfiguredPlaylistIds() {
  return {
    long: getSetting("route66_playlist_long") || DEFAULT_PLAYLISTS.long,
    shorts: getSetting("route66_playlist_shorts") || DEFAULT_PLAYLISTS.shorts,
  };
}

function updateConfiguredPlaylistId(type, playlistInput) {
  if (type !== "long" && type !== "shorts") {
    throw new Error("Invalid report type. Must be 'long' or 'shorts'.");
  }
  const cleanId = extractPlaylistId(playlistInput);
  if (!cleanId) {
    throw new Error("Playlist ID or URL cannot be empty.");
  }
  setSetting(type === "long" ? "route66_playlist_long" : "route66_playlist_shorts", cleanId);
  return cleanId;
}

function parseDurationSec(durationStr) {
  if (!durationStr) return 0;
  const match = durationStr.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const h = parseInt(match[1] || "0", 10);
  const m = parseInt(match[2] || "0", 10);
  const s = parseInt(match[3] || "0", 10);
  return h * 3600 + m * 60 + s;
}

function formatDuration(totalSec) {
  const sec = Math.max(0, Math.round(totalSec || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

function getCountryName(code) {
  if (!code) return "Unknown";
  try {
    const regionNames = new Intl.DisplayNames(["en"], { type: "region" });
    return regionNames.of(code) || code;
  } catch (_) {
    return code;
  }
}

function calculateMedian(values) {
  if (!values || values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  }
  return Math.round(sorted[mid]);
}

function chunkArray(arr, size) {
  const chunks = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

function escapeCsvCell(val) {
  if (val === null || val === undefined) return "";
  const str = String(val);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Fetches playlist metadata and all video items from YouTube Data API v3.
 */
async function fetchPlaylistVideos(playlistId) {
  const youtube = getYoutubeClient();

  let playlistMeta = null;
  try {
    const plRes = await youtube.playlists.list({
      part: "snippet,contentDetails",
      id: playlistId,
    });
    const plItem = plRes.data?.items?.[0];
    if (plItem) {
      playlistMeta = {
        id: plItem.id,
        title: plItem.snippet?.title || playlistId,
        description: plItem.snippet?.description || "",
        publishedAt: plItem.snippet?.publishedAt || null,
        channelTitle: plItem.snippet?.channelTitle || "The Electric Duo",
        thumbnailUrl:
          plItem.snippet?.thumbnails?.high?.url ||
          plItem.snippet?.thumbnails?.medium?.url ||
          plItem.snippet?.thumbnails?.default?.url ||
          null,
        itemCount: plItem.contentDetails?.itemCount || 0,
      };
    }
  } catch (err) {
    throw new Error(`Failed to load playlist metadata (${playlistId}): ${err.message}`);
  }

  if (!playlistMeta) {
    throw new Error(
      `YouTube playlist "${playlistId}" was not found or is private. Please verify the playlist ID in the Playlist Settings.`
    );
  }

  // Paginate playlist items
  const rawItems = [];
  let pageToken = null;
  do {
    const itemsRes = await youtube.playlistItems.list({
      part: "snippet,contentDetails",
      playlistId,
      maxResults: 50,
      pageToken: pageToken || undefined,
    });
    const items = itemsRes.data?.items || [];
    for (const item of items) {
      const videoId = item.contentDetails?.videoId || item.snippet?.resourceId?.videoId;
      const title = item.snippet?.title || "";
      if (!videoId || title === "Deleted video" || title === "Private video") continue;
      rawItems.push({
        videoId,
        position: item.snippet?.position ?? rawItems.length,
        addedAt: item.snippet?.publishedAt || null,
      });
    }
    pageToken = itemsRes.data?.nextPageToken || null;
  } while (pageToken);

  const uniqueIds = [...new Set(rawItems.map((i) => i.videoId))];
  const videoDetailsMap = new Map();

  for (const batch of chunkArray(uniqueIds, 50)) {
    const vRes = await youtube.videos.list({
      part: "snippet,contentDetails,statistics",
      id: batch.join(","),
    });
    for (const v of vRes.data?.items || []) {
      const durationIso = v.contentDetails?.duration || "PT0S";
      const durationSec = parseDurationSec(durationIso);
      videoDetailsMap.set(v.id, {
        youtubeId: v.id,
        title: v.snippet?.title || "Untitled",
        publishedAt: v.snippet?.publishedAt || null,
        thumbnailUrl:
          v.snippet?.thumbnails?.medium?.url ||
          v.snippet?.thumbnails?.high?.url ||
          v.snippet?.thumbnails?.default?.url ||
          null,
        durationIso,
        durationSec,
        durationFormatted: formatDuration(durationSec),
        publicViews: parseInt(v.statistics?.viewCount || "0", 10) || 0,
        publicLikes: parseInt(v.statistics?.likeCount || "0", 10) || 0,
        publicComments: parseInt(v.statistics?.commentCount || "0", 10) || 0,
      });
    }
  }

  const videos = rawItems
    .map((item) => {
      const details = videoDetailsMap.get(item.videoId);
      if (!details) return null;
      return { ...details, position: item.position };
    })
    .filter(Boolean);

  return { playlistMeta, videos };
}

/**
 * Safe YouTube Analytics query helper with endDate fallback.
 */
async function queryAnalyticsSafe(ytAnalytics, params, label) {
  const now = new Date();
  const yesterdayStr = new Date(now.getTime() - 86400000).toISOString().split("T")[0];
  const threeDaysAgoStr = new Date(now.getTime() - 3 * 86400000).toISOString().split("T")[0];

  try {
    const res = await ytAnalytics.reports.query({ ...params, endDate: yesterdayStr });
    return res.data || null;
  } catch (err) {
    try {
      const res2 = await ytAnalytics.reports.query({ ...params, endDate: threeDaysAgoStr });
      return res2.data || null;
    } catch (err2) {
      console.warn(`[Route66 Reports] Analytics query failed (${label}):`, err2.message);
      return null;
    }
  }
}

/**
 * Fetches live YouTube Analytics + local Reach metrics for a playlist's videos.
 */
async function generateRoute66Report(type) {
  if (type !== "long" && type !== "shorts") {
    throw new Error("Invalid report type. Must be 'long' or 'shorts'.");
  }

  const configured = getConfiguredPlaylistIds();
  const playlistId = configured[type];
  const { playlistMeta, videos } = await fetchPlaylistVideos(playlistId);

  const videoIds = videos.map((v) => v.youtubeId);

  // 1. Load Reach Data (Impressions & CTR) from local video_reach_daily table
  const reachMap = new Map();
  if (videoIds.length > 0) {
    const placeholders = videoIds.map(() => "?").join(",");
    const reachRows = db
      .prepare(
        `SELECT
          video_id,
          SUM(impressions) AS total_impressions,
          ROUND(SUM(impressions * impressions_ctr) * 100.0 / NULLIF(SUM(impressions), 0), 2) AS weighted_ctr
        FROM video_reach_daily
        WHERE video_id IN (${placeholders})
        GROUP BY video_id`
      )
      .all(...videoIds);

    for (const r of reachRows) {
      reachMap.set(r.video_id, {
        impressions: r.total_impressions || 0,
        ctr: r.weighted_ctr != null ? Number(r.weighted_ctr) : null,
      });
    }
  }

  // 2. Query YouTube Analytics API v2 if OAuth is connected
  const oauthConnected = isOAuthConnected();
  const authClient = oauthConnected ? getAuthenticatedClient() : null;
  const analyticsByVideo = new Map();

  let demographics = {
    ageDistribution: {},
    genderDistribution: { male: null, female: null },
    buyingPower: { primeAgePct: null, coreAgePct: null },
  };
  let topCountries = [];
  let trafficSources = [];
  let deviceTypes = [];
  let monthlyTrend = [];
  let analyticsAvailable = false;

  if (authClient && videoIds.length > 0) {
    const ytAnalytics = google.youtubeAnalytics({ version: "v2", auth: authClient });
    const batches = chunkArray(videoIds, 50);

    // 2a. Per-video core metrics (prefer engagedViews alongside public views)
    for (let i = 0; i < batches.length; i++) {
      const batch = batches[i];
      let hasEngaged = true;
      let coreRes = await queryAnalyticsSafe(
        ytAnalytics,
        {
          ids: "channel==MINE",
          startDate: "2020-01-01",
          dimensions: "video",
          metrics:
            "views,engagedViews,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,likes,comments,shares",
          filters: `video==${batch.join(",")}`,
          maxResults: 200,
        },
        `${type} core batch ${i + 1} (with engagedViews)`
      );

      if (!coreRes) {
        hasEngaged = false;
        coreRes = await queryAnalyticsSafe(
          ytAnalytics,
          {
            ids: "channel==MINE",
            startDate: "2020-01-01",
            dimensions: "video",
            metrics:
              "views,estimatedMinutesWatched,averageViewDuration,averageViewPercentage,likes,comments,shares",
            filters: `video==${batch.join(",")}`,
            maxResults: 200,
          },
          `${type} core batch ${i + 1}`
        );
      }

      if (coreRes?.rows) {
        analyticsAvailable = true;
        const offset = hasEngaged ? 1 : 0;
        for (const r of coreRes.rows) {
          analyticsByVideo.set(r[0], {
            views: r[1] || 0,
            engagedViews: hasEngaged && r[2] != null ? r[2] : null,
            watchMinutes: r[2 + offset] || 0,
            avgViewDurationSec: Math.round(r[3 + offset] || 0),
            avgViewPercentage: Number((r[4 + offset] || 0).toFixed(1)),
            likes: r[5 + offset] || 0,
            comments: r[6 + offset] || 0,
            shares: r[7 + offset] || 0,
          });
        }
      }
    }

    // Helper for batch-weighted aggregation of dimensional reports
    const countryTotals = new Map();
    const trafficTotals = new Map();
    const deviceTotals = new Map();
    const monthTotals = new Map();
    const ageGenderWeighted = new Map();
    let totalAgeGenderWeight = 0;

    for (let i = 0; i < batches.length; i++) {
      const batch = batches[i];
      const filterStr = `video==${batch.join(",")}`;
      const batchViewsWeight = batch.reduce(
        (sum, id) => sum + (analyticsByVideo.get(id)?.views || 0),
        0
      );

      // 2b. Geography (Country)
      const countryRes = await queryAnalyticsSafe(
        ytAnalytics,
        {
          ids: "channel==MINE",
          startDate: "2020-01-01",
          dimensions: "country",
          metrics: "views,estimatedMinutesWatched",
          filters: filterStr,
          sort: "-views",
          maxResults: 50,
        },
        `${type} country batch ${i + 1}`
      );
      if (countryRes?.rows) {
        for (const [code, views, minutes] of countryRes.rows) {
          const prev = countryTotals.get(code) || { views: 0, minutes: 0 };
          countryTotals.set(code, {
            views: prev.views + (views || 0),
            minutes: prev.minutes + (minutes || 0),
          });
        }
      }

      // 2c. Age & Gender
      const ageRes = await queryAnalyticsSafe(
        ytAnalytics,
        {
          ids: "channel==MINE",
          startDate: "2020-01-01",
          dimensions: "ageGroup,gender",
          metrics: "viewerPercentage",
          filters: filterStr,
        },
        `${type} ageGender batch ${i + 1}`
      );
      if (ageRes?.rows && ageRes.rows.length > 0) {
        const w = batchViewsWeight > 0 ? batchViewsWeight : 1;
        totalAgeGenderWeight += w;
        for (const [ageGroup, gender, pct] of ageRes.rows) {
          const key = `${ageGroup}|${gender}`;
          ageGenderWeighted.set(key, (ageGenderWeighted.get(key) || 0) + (parseFloat(pct) || 0) * w);
        }
      }

      // 2d. Traffic Sources
      const trafficRes = await queryAnalyticsSafe(
        ytAnalytics,
        {
          ids: "channel==MINE",
          startDate: "2020-01-01",
          dimensions: "insightTrafficSourceType",
          metrics: "views,estimatedMinutesWatched",
          filters: filterStr,
        },
        `${type} traffic batch ${i + 1}`
      );
      if (trafficRes?.rows) {
        for (const [source, views, minutes] of trafficRes.rows) {
          const label = TRAFFIC_SOURCE_LABELS[source] || source;
          const prev = trafficTotals.get(label) || { views: 0, minutes: 0 };
          trafficTotals.set(label, {
            views: prev.views + (views || 0),
            minutes: prev.minutes + (minutes || 0),
          });
        }
      }

      // 2e. Device Types
      const deviceRes = await queryAnalyticsSafe(
        ytAnalytics,
        {
          ids: "channel==MINE",
          startDate: "2020-01-01",
          dimensions: "deviceType",
          metrics: "views,estimatedMinutesWatched",
          filters: filterStr,
        },
        `${type} device batch ${i + 1}`
      );
      if (deviceRes?.rows) {
        for (const [dev, views, minutes] of deviceRes.rows) {
          const label = DEVICE_LABELS[dev] || dev;
          const prev = deviceTotals.get(label) || { views: 0, minutes: 0 };
          deviceTotals.set(label, {
            views: prev.views + (views || 0),
            minutes: prev.minutes + (minutes || 0),
          });
        }
      }

      // 2f. Monthly Trend
      const monthRes = await queryAnalyticsSafe(
        ytAnalytics,
        {
          ids: "channel==MINE",
          startDate: "2020-01-01",
          dimensions: "month",
          metrics: "views,estimatedMinutesWatched",
          filters: filterStr,
          sort: "month",
        },
        `${type} month batch ${i + 1}`
      );
      if (monthRes?.rows) {
        for (const [month, views, minutes] of monthRes.rows) {
          const prev = monthTotals.get(month) || { views: 0, minutes: 0 };
          monthTotals.set(month, {
            views: prev.views + (views || 0),
            minutes: prev.minutes + (minutes || 0),
          });
        }
      }
    }

    // Finalize Demographics
    if (totalAgeGenderWeight > 0) {
      let malePct = 0;
      let femalePct = 0;
      const ageDist = {};

      for (const [key, weightedVal] of ageGenderWeighted.entries()) {
        const [rawAge, gender] = key.split("|");
        const ageLabel = rawAge.replace("age", "");
        const pct = weightedVal / totalAgeGenderWeight;
        ageDist[ageLabel] = (ageDist[ageLabel] || 0) + pct;
        if (gender === "male") malePct += pct;
        if (gender === "female") femalePct += pct;
      }

      const ageOrder = ["13-17", "18-24", "25-34", "35-44", "45-54", "55-64", "65-"];
      const orderedAgeDist = {};
      for (const bracket of ageOrder) {
        if (ageDist[bracket] !== undefined) {
          const displayKey = bracket === "65-" ? "65+" : bracket;
          orderedAgeDist[displayKey] = Number(ageDist[bracket].toFixed(1));
        }
      }

      const totalGender = malePct + femalePct;
      demographics = {
        ageDistribution: orderedAgeDist,
        genderDistribution:
          totalGender > 0
            ? {
                male: Number(((malePct / totalGender) * 100).toFixed(1)),
                female: Number(((femalePct / totalGender) * 100).toFixed(1)),
              }
            : { male: null, female: null },
        buyingPower: {
          primeAgePct: Number(
            ((orderedAgeDist["25-34"] || 0) + (orderedAgeDist["35-44"] || 0) + (orderedAgeDist["45-54"] || 0)).toFixed(1)
          ),
          coreAgePct: Number(
            (
              (orderedAgeDist["25-34"] || 0) +
              (orderedAgeDist["35-44"] || 0) +
              (orderedAgeDist["45-54"] || 0) +
              (orderedAgeDist["55-64"] || 0)
            ).toFixed(1)
          ),
        },
      };
    }

    // Finalize Top Countries
    const totalCountryViews = [...countryTotals.values()].reduce((s, c) => s + c.views, 0);
    topCountries = [...countryTotals.entries()]
      .sort((a, b) => b[1].views - a[1].views)
      .slice(0, 10)
      .map(([code, data]) => ({
        countryCode: code,
        countryName: getCountryName(code),
        views: data.views,
        watchHours: Number((data.minutes / 60).toFixed(1)),
        sharePercent: totalCountryViews > 0 ? Number(((data.views / totalCountryViews) * 100).toFixed(1)) : 0,
      }));

    // Finalize Traffic Sources
    const totalTrafficViews = [...trafficTotals.values()].reduce((s, t) => s + t.views, 0);
    trafficSources = [...trafficTotals.entries()]
      .sort((a, b) => b[1].views - a[1].views)
      .map(([label, data]) => ({
        source: label,
        views: data.views,
        watchHours: Number((data.minutes / 60).toFixed(1)),
        sharePercent: totalTrafficViews > 0 ? Number(((data.views / totalTrafficViews) * 100).toFixed(1)) : 0,
      }));

    // Finalize Device Types
    const totalDeviceViews = [...deviceTotals.values()].reduce((s, d) => s + d.views, 0);
    deviceTypes = [...deviceTotals.entries()]
      .sort((a, b) => b[1].views - a[1].views)
      .map(([label, data]) => ({
        device: label,
        views: data.views,
        watchHours: Number((data.minutes / 60).toFixed(1)),
        sharePercent: totalDeviceViews > 0 ? Number(((data.views / totalDeviceViews) * 100).toFixed(1)) : 0,
      }));

    // Finalize Monthly Trend
    monthlyTrend = [...monthTotals.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([month, data]) => ({
        month,
        views: data.views,
        watchHours: Number((data.minutes / 60).toFixed(1)),
      }));
  }

  // 3. Merge per-video metrics & compute playlist aggregates
  let totalViews = 0;
  let totalEngagedViews = 0;
  let totalWatchMinutes = 0;
  let totalImpressions = 0;
  let weightedCtrNumerator = 0;
  let videosWithReachCount = 0;
  let weightedAvdNumerator = 0;
  let weightedRetentionNumerator = 0;
  let analyticsViewsSum = 0;
  let totalLikes = 0;
  let totalComments = 0;
  let totalShares = 0;
  let totalDurationSec = 0;

  const enrichedVideos = videos.map((v) => {
    const a = analyticsByVideo.get(v.youtubeId);
    const r = reachMap.get(v.youtubeId);

    const views = a && a.views > 0 ? a.views : v.publicViews;
    const engagedViews = a && a.engagedViews != null && a.engagedViews > 0 ? a.engagedViews : null;
    const intentionalViews = engagedViews ?? views;
    const watchMinutes = a ? a.watchMinutes : 0;
    const watchHours = Number((watchMinutes / 60).toFixed(1));
    const avgViewDurationSec = a ? a.avgViewDurationSec : 0;
    const avgViewPercentage = a ? a.avgViewPercentage : 0;
    const likes = a ? Math.max(a.likes, v.publicLikes) : v.publicLikes;
    const comments = a ? Math.max(a.comments, v.publicComments) : v.publicComments;
    const shares = a ? a.shares : 0;
    const impressions = r ? r.impressions : 0;
    const ctr = r ? r.ctr : null;
    const totalInteractions = likes + comments + shares;
    const engagementRate =
      intentionalViews > 0 ? Number(((totalInteractions / intentionalViews) * 100).toFixed(2)) : 0;

    totalViews += views;
    if (engagedViews != null) totalEngagedViews += engagedViews;
    totalWatchMinutes += watchMinutes;
    totalDurationSec += v.durationSec;
    totalLikes += likes;
    totalComments += comments;
    totalShares += shares;

    if (impressions > 0) {
      totalImpressions += impressions;
      videosWithReachCount++;
      if (ctr !== null) {
        weightedCtrNumerator += impressions * ctr;
      }
    }

    if (a && a.views > 0) {
      const weightViews = engagedViews ?? a.views;
      analyticsViewsSum += weightViews;
      weightedAvdNumerator += weightViews * avgViewDurationSec;
      weightedRetentionNumerator += weightViews * avgViewPercentage;
    }

    return {
      youtubeId: v.youtubeId,
      url: `https://www.youtube.com/watch?v=${v.youtubeId}`,
      title: v.title,
      publishedAt: v.publishedAt,
      thumbnailUrl: v.thumbnailUrl,
      durationSec: v.durationSec,
      durationFormatted: v.durationFormatted,
      position: v.position,
      views,
      engagedViews,
      watchMinutes: Math.round(watchMinutes),
      watchHours,
      impressions,
      ctr,
      avgViewDurationSec,
      avgViewDurationFormatted: formatDuration(avgViewDurationSec),
      avgViewPercentage,
      likes,
      comments,
      shares,
      engagementRate,
    };
  });

  const videoCount = enrichedVideos.length;
  const viewCounts = enrichedVideos.map((v) => v.views);
  const weightedAvgViewDurationSec =
    analyticsViewsSum > 0 ? Math.round(weightedAvdNumerator / analyticsViewsSum) : 0;
  const weightedAvgViewPercentage =
    analyticsViewsSum > 0 ? Number((weightedRetentionNumerator / analyticsViewsSum).toFixed(1)) : 0;
  const weightedCtr =
    totalImpressions > 0 ? Number((weightedCtrNumerator / totalImpressions).toFixed(2)) : null;
  const totalEngagements = totalLikes + totalComments + totalShares;
  const engagementDenom = totalEngagedViews > 0 ? totalEngagedViews : totalViews;
  const overallEngagementRate =
    engagementDenom > 0 ? Number(((totalEngagements / engagementDenom) * 100).toFixed(2)) : 0;
  const likeToViewRatio =
    engagementDenom > 0 ? Number(((totalLikes / engagementDenom) * 100).toFixed(2)) : 0;

  const topVideo =
    enrichedVideos.length > 0
      ? [...enrichedVideos].sort((a, b) => b.views - a.views)[0]
      : null;

  const summary = {
    videoCount,
    totalDurationSec,
    totalDurationFormatted: formatDuration(totalDurationSec),
    totalViews,
    totalEngagedViews: totalEngagedViews > 0 ? totalEngagedViews : null,
    engagementBasis: totalEngagedViews > 0 ? "engaged_views" : "views",
    avgViewsPerVideo: videoCount > 0 ? Math.round(totalViews / videoCount) : 0,
    medianViewsPerVideo: calculateMedian(viewCounts),
    totalWatchMinutes: Math.round(totalWatchMinutes),
    totalWatchHours: Number((totalWatchMinutes / 60).toFixed(1)),
    totalImpressions,
    weightedCtr,
    videosWithReachCount,
    weightedAvgViewDurationSec,
    weightedAvgViewDurationFormatted: formatDuration(weightedAvgViewDurationSec),
    weightedAvgViewPercentage,
    totalLikes,
    totalComments,
    totalShares,
    totalEngagements,
    overallEngagementRate,
    likeToViewRatio,
    topVideo: topVideo
      ? { youtubeId: topVideo.youtubeId, title: topVideo.title, views: topVideo.views }
      : null,
  };

  const generatedAt = new Date().toISOString();
  const report = {
    reportType: type,
    reportLabel: type === "long" ? "Route 66 Recharged — Long-Form Series" : "Route 66 Recharged — Shorts Series",
    playlist: playlistMeta,
    playlistUrl: `https://www.youtube.com/playlist?list=${playlistId}`,
    analyticsAvailable,
    oauthConnected,
    generatedAt,
    summary,
    demographics,
    topCountries,
    trafficSources,
    deviceTypes,
    monthlyTrend,
    videos: enrichedVideos,
  };

  // Persist snapshot
  db.prepare(
    `INSERT INTO route66_reports (report_type, playlist_id, playlist_title, report_json, generated_at)
     VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(report_type) DO UPDATE SET
       playlist_id = excluded.playlist_id,
       playlist_title = excluded.playlist_title,
       report_json = excluded.report_json,
       generated_at = excluded.generated_at`
  ).run(type, playlistId, playlistMeta.title, JSON.stringify(report), generatedAt);

  return report;
}

function getCachedReport(type) {
  const row = db
    .prepare("SELECT report_json, generated_at FROM route66_reports WHERE report_type = ?")
    .get(type);
  if (!row) return null;
  try {
    return JSON.parse(row.report_json);
  } catch (_) {
    return null;
  }
}

async function getOrGenerateReport(type, forceRefresh = false) {
  if (!forceRefresh) {
    const cached = getCachedReport(type);
    const configured = getConfiguredPlaylistIds();
    if (cached && cached.playlist?.id === configured[type]) {
      return cached;
    }
  }
  return generateRoute66Report(type);
}

/**
 * Generates a sponsor-ready CSV containing Playlist Summary, Demographics, and Individual Video rows.
 */
function buildReportCsv(report) {
  const lines = [];
  const pushRow = (cols) => lines.push(cols.map(escapeCsvCell).join(","));

  const s = report.summary || {};
  pushRow([report.reportLabel]);
  pushRow(["Playlist Title", report.playlist?.title || ""]);
  pushRow(["Playlist ID", report.playlist?.id || ""]);
  pushRow(["Playlist URL", report.playlistUrl || ""]);
  pushRow(["Generated At (UTC)", report.generatedAt || ""]);
  pushRow([]);

  pushRow(["PLAYLIST SUMMARY METRICS", "Value"]);
  pushRow(["Total Videos", s.videoCount ?? 0]);
  pushRow(["Total Series Runtime", s.totalDurationFormatted || "0:00"]);
  pushRow(["Total Views", s.totalViews ?? 0]);
  if (s.totalEngagedViews != null) {
    pushRow(["Total Engaged Views", s.totalEngagedViews]);
  }
  pushRow(["Average Views per Video", s.avgViewsPerVideo ?? 0]);
  pushRow(["Median Views per Video", s.medianViewsPerVideo ?? 0]);
  pushRow(["Total Watch Time (Hours)", s.totalWatchHours ?? 0]);
  pushRow(["Total Impressions", s.totalImpressions ?? 0]);
  pushRow(["Weighted CTR (%)", s.weightedCtr != null ? `${s.weightedCtr}%` : "N/A"]);
  pushRow(["Avg View Duration", s.weightedAvgViewDurationFormatted || "0:00"]);
  pushRow(["Avg Retention Rate (%)", `${s.weightedAvgViewPercentage ?? 0}%`]);
  pushRow(["Total Likes", s.totalLikes ?? 0]);
  pushRow(["Total Comments", s.totalComments ?? 0]);
  pushRow(["Total Shares", s.totalShares ?? 0]);
  pushRow(["Overall Engagement Rate (%)", `${s.overallEngagementRate ?? 0}%`]);
  pushRow(["Like-to-View Ratio (%)", `${s.likeToViewRatio ?? 0}%`]);
  pushRow([]);

  // Demographics
  const d = report.demographics || {};
  pushRow(["AUDIENCE DEMOGRAPHICS", "Share (%)"]);
  if (d.genderDistribution?.male != null) {
    pushRow(["Gender - Male", `${d.genderDistribution.male}%`]);
    pushRow(["Gender - Female", `${d.genderDistribution.female}%`]);
  }
  if (d.buyingPower?.primeAgePct != null) {
    pushRow(["Prime Buying Power (Ages 25-54)", `${d.buyingPower.primeAgePct}%`]);
    pushRow(["Core Adult Audience (Ages 25-64)", `${d.buyingPower.coreAgePct}%`]);
  }
  for (const [bracket, pct] of Object.entries(d.ageDistribution || {})) {
    pushRow([`Age ${bracket}`, `${pct}%`]);
  }
  pushRow([]);

  // Top Countries
  if (report.topCountries?.length > 0) {
    pushRow(["TOP GEOGRAPHIES", "Views", "Watch Hours", "Share (%)"]);
    for (const c of report.topCountries) {
      pushRow([c.countryName, c.views, c.watchHours, `${c.sharePercent}%`]);
    }
    pushRow([]);
  }

  // Traffic Sources
  if (report.trafficSources?.length > 0) {
    pushRow(["TRAFFIC SOURCES", "Views", "Watch Hours", "Share (%)"]);
    for (const t of report.trafficSources) {
      pushRow([t.source, t.views, t.watchHours, `${t.sharePercent}%`]);
    }
    pushRow([]);
  }

  // Device Types
  if (report.deviceTypes?.length > 0) {
    pushRow(["DEVICE TYPES", "Views", "Watch Hours", "Share (%)"]);
    for (const dev of report.deviceTypes) {
      pushRow([dev.device, dev.views, dev.watchHours, `${dev.sharePercent}%`]);
    }
    pushRow([]);
  }

  // Individual Videos
  pushRow(["INDIVIDUAL VIDEO PERFORMANCE"]);
  pushRow([
    "Title",
    "YouTube ID",
    "URL",
    "Published Date",
    "Duration",
    "Views",
    "Watch Time (Hours)",
    "Impressions",
    "CTR (%)",
    "Avg View Duration",
    "Avg Retention (%)",
    "Likes",
    "Comments",
    "Shares",
    "Engagement Rate (%)",
  ]);

  for (const v of report.videos || []) {
    pushRow([
      v.title,
      v.youtubeId,
      v.url,
      v.publishedAt ? v.publishedAt.split("T")[0] : "",
      v.durationFormatted,
      v.views,
      v.watchHours,
      v.impressions || 0,
      v.ctr != null ? `${v.ctr}%` : "N/A",
      v.avgViewDurationFormatted,
      `${v.avgViewPercentage}%`,
      v.likes,
      v.comments,
      v.shares,
      `${v.engagementRate}%`,
    ]);
  }

  return "\uFEFF" + lines.join("\r\n");
}

module.exports = {
  DEFAULT_PLAYLISTS,
  getConfiguredPlaylistIds,
  updateConfiguredPlaylistId,
  generateRoute66Report,
  getCachedReport,
  getOrGenerateReport,
  buildReportCsv,
};
