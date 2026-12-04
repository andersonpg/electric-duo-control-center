"use strict";

require("dotenv").config();
const { google } = require("googleapis");
const axios = require("axios");
const db = require("./db").articleDb;
const { getAuthenticatedClient, isOAuthConnected, getOAuthError } = require("./youtube-analytics");
const { fetchRawCaptionsAsSrt, fixCaptionSrt, saveCaptionRecord } = require("./captions");

async function tryAutoDownloadCaptions(videoId) {
  try {
    const { srt } = await fetchRawCaptionsAsSrt(videoId);
    if (srt && srt.trim()) {
      const fixed = fixCaptionSrt(srt);
      saveCaptionRecord(videoId, {
        raw_srt: srt,
        cleaned_srt: fixed.cleaned_srt,
        plain_text: fixed.plain_text,
        status: "fixed",
      });
      console.log(`[Auto-Captions] Successfully retrieved & cleaned captions for ${videoId}`);
    }
  } catch (err) {
    // Non-blocking: captions may still be processing on YouTube
    console.log(`[Auto-Captions] Note for ${videoId}: ${err.message}`);
  }
}

function getYoutubeApiKey() {
  try {
    const row = db.prepare("SELECT value FROM app_settings WHERE key = 'youtube_api_key'").get();
    if (row && row.value && row.value.trim().length > 10) return row.value.trim();
  } catch (e) {
    console.warn("Could not read youtube_api_key from app_settings:", e.message);
  }
  return process.env.YOUTUBE_API_KEY;
}

function getYoutubeChannelId() {
  try {
    const row = db.prepare("SELECT value FROM app_settings WHERE key = 'youtube_channel_id'").get();
    if (row && row.value && row.value.trim().length > 5) return row.value.trim();
  } catch (e) {
    console.warn("Could not read youtube_channel_id from app_settings:", e.message);
  }
  return process.env.YOUTUBE_CHANNEL_ID || "UCuhhyTS-Q66qq-gWrCcTOzg";
}

function getYoutubeClient(preferApiKey = false) {
  // If preferApiKey is false and OAuth2 is connected without an active invalid_grant error, try OAuth client first
  if (!preferApiKey && isOAuthConnected() && !getOAuthError()) {
    try {
      const oauthClient = getAuthenticatedClient();
      if (oauthClient) {
        return google.youtube({ version: "v3", auth: oauthClient });
      }
    } catch (e) {
      console.warn("OAuth client init failed, falling back to API Key:", e.message);
    }
  }

  const apiKey = getYoutubeApiKey();
  if (apiKey) {
    return google.youtube({
      version: "v3",
      auth: apiKey,
    });
  }

  // Fallback to OAuth client if apiKey not found
  if (isOAuthConnected()) {
    const oauthClient = getAuthenticatedClient();
    if (oauthClient) {
      return google.youtube({ version: "v3", auth: oauthClient });
    }
  }

  throw new Error("YouTube API Key is not configured. Please set YOUTUBE_API_KEY or connect via Google OAuth in Admin Settings.");
}

async function getUploadsPlaylistId(channelId) {
  const youtube = getYoutubeClient();
  const res = await youtube.channels.list({
    part: "contentDetails",
    id: channelId,
  });

  const items = res.data.items;
  if (!items || items.length === 0) {
    throw new Error(`YouTube Channel not found for ID: ${channelId}`);
  }

  return items[0].contentDetails.relatedPlaylists.uploads;
}

async function fetchExactPublishDate(vId) {
  try {
    const res = await axios.get(`https://www.youtube.com/watch?v=${vId}`, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
      },
      timeout: 6000,
    });
    const html = res.data;

    const dateTextMatch = html.match(/"dateText":\{"simpleText":"([^"]+)"\}/);
    if (dateTextMatch && dateTextMatch[1]) {
      const d = new Date(dateTextMatch[1]);
      if (!isNaN(d.getTime())) return d.toISOString();
    }

    const publishDateMatch = html.match(/"publishDate":"([^"]+)"/);
    if (publishDateMatch && publishDateMatch[1]) {
      const d = new Date(publishDateMatch[1]);
      if (!isNaN(d.getTime())) return d.toISOString();
    }
    const uploadDateMatch = html.match(/"uploadDate":"([^"]+)"/);
    if (uploadDateMatch && uploadDateMatch[1]) {
      const d = new Date(uploadDateMatch[1]);
      if (!isNaN(d.getTime())) return d.toISOString();
    }
  } catch (e) {
    console.warn(`Could not fetch exact date for ${vId}:`, e.message);
  }
  return null;
}

// Helper to convert seconds to ISO 8601 duration "PT18M34S"
function secondsToIsoDuration(seconds) {
  const total = parseInt(seconds, 10);
  if (isNaN(total) || total <= 0) return null;
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `PT${hrs}H${mins}M${secs}S`;
  }
  return `PT${mins}M${secs}S`;
}

// Convert "18:06", "1:24:10", or "0:45" to ISO 8601 duration "PT18M6S"
function formatDurationToIso(timeStr) {
  if (!timeStr || typeof timeStr !== "string") return null;
  if (timeStr.startsWith("PT")) return timeStr;
  const parts = timeStr.trim().split(":").map((p) => parseInt(p, 10));
  if (parts.some((n) => isNaN(n))) return null;

  if (parts.length === 2) {
    const [min, sec] = parts;
    return `PT${min}M${sec}S`;
  } else if (parts.length === 3) {
    const [hr, min, sec] = parts;
    return `PT${hr}H${min}M${sec}S`;
  }
  return null;
}

// Extract exact video duration directly from YouTube watch page without quota usage
async function fetchVideoDurationDirect(vId) {
  try {
    const res = await axios.get(`https://www.youtube.com/watch?v=${vId}`, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        "Accept-Language": "en-US,en;q=0.9",
      },
      timeout: 6000,
    });
    const html = res.data;
    const metaMatch = html.match(/itemprop="duration" content="([^"]+)"/);
    if (metaMatch && metaMatch[1]) {
      return metaMatch[1];
    }
    const lengthSecMatch = html.match(/"lengthSeconds":"(\d+)"/);
    if (lengthSecMatch && lengthSecMatch[1]) {
      return secondsToIsoDuration(lengthSecMatch[1]);
    }
    const approxMatch = html.match(/"approxDurationMs":"(\d+)"/);
    if (approxMatch && approxMatch[1]) {
      return secondsToIsoDuration(Math.round(parseInt(approxMatch[1], 10) / 1000));
    }
    const simpleTextMatch = html.match(/"simpleText":"(\d+:\d+(?::\d+)?)"/);
    if (simpleTextMatch && simpleTextMatch[1]) {
      return formatDurationToIso(simpleTextMatch[1]);
    }
  } catch (e) {
    console.warn(`Could not fetch exact duration for ${vId}:`, e.message);
  }
  return null;
}

// Backfill real exact durations across all videos in the database
async function syncAllVideoDurations() {
  const videos = db.prepare("SELECT youtube_id, title, duration FROM videos").all();
  if (!videos || videos.length === 0) return { updated: 0, total: 0 };

  const updateStmt = db.prepare("UPDATE videos SET duration = ? WHERE youtube_id = ?");
  let updatedCount = 0;
  let apiSuccess = false;

  // 1. Try YouTube Data API (OAuth or API Key)
  try {
    const youtube = getYoutubeClient();
    const videoIds = videos.map((v) => v.youtube_id);

    for (let i = 0; i < videoIds.length; i += 50) {
      const chunk = videoIds.slice(i, i + 50);
      const res = await youtube.videos.list({
        part: "contentDetails,snippet",
        id: chunk.join(","),
      });

      const items = res.data.items || [];
      for (const item of items) {
        const vId = item.id;
        const duration = item.contentDetails?.duration;
        if (duration && duration !== "PT15M00S") {
          updateStmt.run(duration, vId);
          updatedCount++;
        }
      }
    }
    apiSuccess = true;
  } catch (apiErr) {
    console.warn("YouTube API quota exceeded or error, using direct duration parser fallback:", apiErr.message);
  }

  // 2. Run high-accuracy direct page extractor for all remaining default/unresolved videos
  const remaining = db.prepare("SELECT youtube_id, title FROM videos WHERE duration IS NULL OR duration = 'PT15M00S' OR duration = 'PT15M'").all();
  if (remaining.length > 0) {
    for (let i = 0; i < remaining.length; i += 10) {
      const chunk = remaining.slice(i, i + 10);
      await Promise.all(
        chunk.map(async (v) => {
          const exactDuration = await fetchVideoDurationDirect(v.youtube_id);
          if (exactDuration && exactDuration !== "PT15M00S") {
            updateStmt.run(exactDuration, v.youtube_id);
            updatedCount++;
          }
        })
      );
    }
  }

  return { updated: updatedCount, total: videos.length, apiSuccess };
}

// Helper to safely purge a video and its related audit/snapshot records from SQLite
function deleteVideoAndRelated(youtubeId) {
  try {
    db.prepare("DELETE FROM video_audits WHERE youtube_id = ?").run(youtubeId);
  } catch (e) {
    console.warn(`Could not delete video_audits for ${youtubeId}:`, e.message);
  }
  try {
    db.prepare("DELETE FROM video_snapshots WHERE youtube_id = ?").run(youtubeId);
  } catch (e) {
    console.warn(`Could not delete video_snapshots for ${youtubeId}:`, e.message);
  }
  return db.prepare("DELETE FROM videos WHERE youtube_id = ?").run(youtubeId);
}

// 1. YouTube Data API v3 Sync Engine (Strictly Public Published Videos Only)
async function syncCatalogViaYouTubeApi(mode = "delta") {
  const channelId = getYoutubeChannelId();
  const youtube = getYoutubeClient();
  const uploadsPlaylistId = await getUploadsPlaylistId(channelId);

  const insertVideoStmt = db.prepare(`
    INSERT INTO videos (youtube_id, title, description, published_at, thumbnail_url, duration, privacy_status, tags_json, view_count, description_is_placeholder)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)
    ON CONFLICT(youtube_id) DO UPDATE SET
      title = excluded.title,
      description = excluded.description,
      thumbnail_url = excluded.thumbnail_url,
      published_at = excluded.published_at,
      duration = excluded.duration,
      privacy_status = excluded.privacy_status,
      tags_json = excluded.tags_json,
      view_count = COALESCE(excluded.view_count, videos.view_count),
      description_is_placeholder = 0,
      last_synced_at = CURRENT_TIMESTAMP
  `);

  const checkExistsStmt = db.prepare("SELECT youtube_id FROM videos WHERE youtube_id = ?");

  let pageToken = null;
  let newCount = 0;
  let totalProcessed = 0;
  let removedCount = 0;
  const newVideosList = [];

  do {
    const playlistRes = await youtube.playlistItems.list({
      part: "snippet,contentDetails,status",
      playlistId: uploadsPlaylistId,
      maxResults: 50,
      pageToken: pageToken || undefined,
    });

    const items = playlistRes.data.items || [];
    if (items.length === 0) break;

    const videoIds = items.map((item) => item.contentDetails.videoId);

    let durationMap = {};
    let realPublishDateMap = {};
    let privacyMap = {};
    // videos.view_count was read in three places but never written, because the
    // sync did not request the statistics part. Without it every view-based
    // ranking fell back to zero.
    let statsMap = {};
    try {
      const videosRes = await youtube.videos.list({
        part: "snippet,contentDetails,status,statistics",
        id: videoIds.join(","),
      });

      (videosRes.data.items || []).forEach((v) => {
        durationMap[v.id] = v.contentDetails?.duration || "";
        privacyMap[v.id] = v.status?.privacyStatus || "public";
        if (v.snippet?.publishedAt) {
          realPublishDateMap[v.id] = v.snippet.publishedAt;
        }
        const st = v.statistics || {};
        statsMap[v.id] = {
          viewCount: st.viewCount != null ? parseInt(st.viewCount, 10) : null,
          likeCount: st.likeCount != null ? parseInt(st.likeCount, 10) : null,
          commentCount: st.commentCount != null ? parseInt(st.commentCount, 10) : null,
        };
      });
    } catch (e) {
      console.warn("Could not fetch detailed video batch in syncCatalogViaYouTubeApi:", e.message);
    }

    let hitExistingInDelta = false;

    for (const item of items) {
      const vId = item.contentDetails.videoId;
      const privacy = privacyMap[vId] || item.status?.privacyStatus || "public";

      // If video is strictly private, do not insert or keep in catalog
      if (privacy === "private") {
        const existed = checkExistsStmt.get(vId);
        if (existed) {
          deleteVideoAndRelated(vId);
          removedCount++;
        }
        continue;
      }

      const privacyStatus = privacy === "unlisted" ? "unlisted" : "public";

      const snippet = item.snippet;
      const title = snippet.title;
      const description = snippet.description;
      const publishedAt = realPublishDateMap[vId] || snippet.publishedAt || item.contentDetails.videoPublishedAt || new Date().toISOString();
      const thumbnailUrl = `https://img.youtube.com/vi/${vId}/maxresdefault.jpg`;
      // A missing duration stays null. Defaulting it to 15 minutes silently
      // pushed unknown-length videos past the long-form filter everywhere.
      const duration = durationMap[vId] || null;
      const tagsJson = Array.isArray(snippet.tags) && snippet.tags.length > 0 ? JSON.stringify(snippet.tags) : null;

      const exists = checkExistsStmt.get(vId);

      const stats = statsMap[vId] || {};
      insertVideoStmt.run(vId, title, description, publishedAt, thumbnailUrl, duration, privacyStatus, tagsJson, stats.viewCount ?? null);

      if (!exists) {
        newCount++;
        newVideosList.push({ id: vId, title });
      } else if (mode === "delta") {
        hitExistingInDelta = true;
      }

      totalProcessed++;
    }

    if (mode === "delta" && hitExistingInDelta && newCount === 0) {
      break;
    }

    pageToken = playlistRes.data.nextPageToken;
  } while (pageToken);

  // Auto-download captions for any newly discovered videos if available
  if (newVideosList.length > 0) {
    for (const newVid of newVideosList) {
      await tryAutoDownloadCaptions(newVid.id);
    }
  }

  return { newCount, totalProcessed, removedCount, newVideos: newVideosList, mode, isScraped: false, success: true };
}

// Helper: Scrape all public video IDs currently visible on the public channel tab
async function scrapeAllPublicChannelVideoIds() {
  const channelUrl = "https://www.youtube.com/@TheElectricDuo/videos";
  const htmlRes = await axios.get(channelUrl, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    },
    timeout: 10000,
  });

  const html = htmlRes.data;
  const apiKeyMatch = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/);
  const apiKey = apiKeyMatch ? apiKeyMatch[1] : null;

  const match = html.match(/var ytInitialData = ({.*?});<\/script>/);
  if (!match) throw new Error("Could not parse YouTube channel initial data.");

  const data = JSON.parse(match[1]);
  const tabs = data.contents?.twoColumnBrowseResultsRenderer?.tabs || [];
  const videosTab = tabs.find((t) => t.tabRenderer?.title === "Videos" || t.tabRenderer?.selected);
  const contents = videosTab?.tabRenderer?.content?.richGridRenderer?.contents || [];

  const videoIds = new Set();

  function extractItems(items) {
    let nextTok = null;
    items.forEach((item) => {
      const str = JSON.stringify(item);
      const matches = str.match(/\/vi\/([a-zA-Z0-9_-]{11})\//g) || [];
      matches.forEach((m) => {
        const id = m.replace("/vi/", "").replace("/", "");
        videoIds.add(id);
      });

      if (item.continuationItemRenderer) {
        nextTok = item.continuationItemRenderer.continuationEndpoint?.continuationCommand?.token;
      }
    });
    return nextTok;
  }

  let token = extractItems(contents);
  let page = 1;

  while (token && page < 40) {
    page++;
    try {
      const contRes = await axios.post(
        `https://www.youtube.com/youtubei/v1/browse?key=${apiKey}`,
        {
          context: {
            client: {
              clientName: "WEB",
              clientVersion: "2.20240101.00.00",
            },
          },
          continuation: token,
        },
        { timeout: 8000 }
      );

      const actions = contRes.data.onResponseReceivedActions || [];
      let newItems = [];
      actions.forEach((act) => {
        const gridCont = act.appendContinuationItemsAction?.continuationItems;
        if (gridCont) newItems = newItems.concat(gridCont);
      });

      token = extractItems(newItems);
    } catch (e) {
      break;
    }
  }

  return Array.from(videoIds);
}

// 2. Full Continuation Scraper Sync Engine Fallback (Guaranteed Public Videos Only)
async function syncRealChannelVideosScraper(mode = "delta") {
  const channelUrl = "https://www.youtube.com/@TheElectricDuo/videos";

  const htmlRes = await axios.get(channelUrl, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    },
    timeout: 10000,
  });

  const html = htmlRes.data;
  const apiKeyMatch = html.match(/"INNERTUBE_API_KEY":"([^"]+)"/);
  const apiKey = apiKeyMatch ? apiKeyMatch[1] : null;

  const match = html.match(/var ytInitialData = ({.*?});<\/script>/);
  if (!match) throw new Error("Could not parse YouTube channel initial data.");

  const data = JSON.parse(match[1]);
  const tabs = data.contents?.twoColumnBrowseResultsRenderer?.tabs || [];
  const videosTab = tabs.find((t) => t.tabRenderer?.title === "Videos" || t.tabRenderer?.selected);
  const contents = videosTab?.tabRenderer?.content?.richGridRenderer?.contents || [];

  const videoIds = new Set();

  function extractItems(items) {
    let nextTok = null;
    items.forEach((item) => {
      const str = JSON.stringify(item);
      const matches = str.match(/\/vi\/([a-zA-Z0-9_-]{11})\//g) || [];
      matches.forEach((m) => {
        const id = m.replace("/vi/", "").replace("/", "");
        videoIds.add(id);
      });

      if (item.continuationItemRenderer) {
        nextTok = item.continuationItemRenderer.continuationEndpoint?.continuationCommand?.token;
      }
    });
    return nextTok;
  }

  let token = extractItems(contents);
  let page = 1;
  const maxPages = mode === "delta" ? 4 : 40;

  while (token && page < maxPages) {
    page++;
    try {
      const contRes = await axios.post(
        `https://www.youtube.com/youtubei/v1/browse?key=${apiKey}`,
        {
          context: {
            client: {
              clientName: "WEB",
              clientVersion: "2.20240101.00.00",
            },
          },
          continuation: token,
        },
        { timeout: 8000 }
      );

      const actions = contRes.data.onResponseReceivedActions || [];
      let newItems = [];
      actions.forEach((act) => {
        const gridCont = act.appendContinuationItemsAction?.continuationItems;
        if (gridCont) newItems = newItems.concat(gridCont);
      });

      token = extractItems(newItems);
    } catch (e) {
      break;
    }
  }

  const allVideoIds = Array.from(videoIds);

  // The scraper cannot see the real description, so it writes a placeholder and
  // flags it. It no longer guesses a category: an unclassified video is queued
  // for the classifier instead of being given a keyword-derived wrong answer.
  const insertVideoStmt = db.prepare(`
    INSERT INTO videos (youtube_id, title, description, published_at, thumbnail_url, duration, privacy_status, description_is_placeholder, category_source)
    VALUES (?, ?, ?, ?, ?, ?, 'public', 1, 'unclassified')
    ON CONFLICT(youtube_id) DO UPDATE SET
      title = excluded.title,
      thumbnail_url = excluded.thumbnail_url,
      published_at = COALESCE(excluded.published_at, videos.published_at),
      privacy_status = COALESCE(videos.privacy_status, 'public'),
      last_synced_at = CURRENT_TIMESTAMP
  `);

  const checkExistsStmt = db.prepare("SELECT youtube_id, published_at FROM videos WHERE youtube_id = ?");

  let newCount = 0;
  let totalProcessed = 0;
  const newVideosList = [];

  for (let i = 0; i < allVideoIds.length; i += 6) {
    const chunk = allVideoIds.slice(i, i + 6);
    await Promise.all(
      chunk.map(async (vId) => {
        try {
          const exists = checkExistsStmt.get(vId);
          if (exists && mode === "delta") {
            totalProcessed++;
            return;
          }

          const oembedUrl = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${vId}&format=json`;
          const oembedRes = await axios.get(oembedUrl, { timeout: 6000 });
          const data = oembedRes.data;

          const title = data.title || "Electric Duo Video";
          const thumbnailUrl = `https://img.youtube.com/vi/${vId}/maxresdefault.jpg`;
          const description = `Watch the official video "${title}" on The Electric Duo YouTube channel.`;

          let publishedAt = exists && exists.published_at ? exists.published_at : null;
          if (!publishedAt) {
            publishedAt = (await fetchExactPublishDate(vId)) || new Date().toISOString();
          }

          // A missing duration stays null rather than defaulting to 15 minutes.
          const duration = (await fetchVideoDurationDirect(vId)) || null;

          insertVideoStmt.run(vId, title, description, publishedAt, thumbnailUrl, duration);

          if (!exists) {
            newCount++;
            newVideosList.push({ id: vId, title });
          }

          totalProcessed++;
        } catch (err) {
          console.warn(`Failed metadata for ${vId}:`, err.message);
        }
      })
    );
  }

  // Auto-download captions for any newly discovered videos if available
  if (newVideosList.length > 0) {
    for (const newVid of newVideosList) {
      await tryAutoDownloadCaptions(newVid.id);
    }
  }

  return { newCount, totalProcessed, newVideos: newVideosList, mode, isScraped: true, success: true };
}

async function syncCatalog(mode = "delta") {
  try {
    return await syncCatalogViaYouTubeApi(mode);
  } catch (apiErr) {
    console.warn("YouTube Data API call unavailable, attempting fallback scraper:", apiErr.message);
    return await syncRealChannelVideosScraper(mode);
  }
}

// 3. Purge Non-Public (Unlisted, Private, Deleted) Videos Engine
async function purgeNonPublicVideos() {
  const allVideos = db.prepare("SELECT youtube_id, title FROM videos").all();
  if (!allVideos || allVideos.length === 0) {
    return { success: true, checked: 0, removedCount: 0, removedVideos: [], method: "none" };
  }

  let apiSuccess = false;
  const removedVideos = [];

  // Try YouTube Data API first if configured
  try {
    const youtube = getYoutubeClient();
    const videoIds = allVideos.map((v) => v.youtube_id);

    for (let i = 0; i < videoIds.length; i += 50) {
      const chunk = videoIds.slice(i, i + 50);
      const res = await youtube.videos.list({
        part: "status,snippet",
        id: chunk.join(","),
      });

      const foundMap = {};
      (res.data.items || []).forEach((item) => {
        foundMap[item.id] = item;
        const privacy = item.status?.privacyStatus;
        if (privacy === "private") {
          removedVideos.push({
            id: item.id,
            title: item.snippet?.title || "Unknown Title",
            reason: `Private (${privacy})`,
          });
        } else if (privacy === "unlisted") {
          db.prepare("UPDATE videos SET privacy_status = 'unlisted' WHERE youtube_id = ?").run(item.id);
        } else {
          db.prepare("UPDATE videos SET privacy_status = 'public' WHERE youtube_id = ?").run(item.id);
        }
      });

      // Videos in database not returned by YouTube API (deleted or inaccessible)
      chunk.forEach((vId) => {
        if (!foundMap[vId]) {
          const matched = allVideos.find((v) => v.youtube_id === vId);
          removedVideos.push({
            id: vId,
            title: matched?.title || "Deleted/Missing Video",
            reason: "Deleted or inaccessible on YouTube",
          });
        }
      });
    }

    apiSuccess = true;
  } catch (apiErr) {
    console.warn("YouTube Data API unlisted check failed, falling back to public channel scraper:", apiErr.message);
  }

  // Fallback: Check against public channel scraper list
  if (!apiSuccess) {
    try {
      const publicIds = await scrapeAllPublicChannelVideoIds();
      const publicSet = new Set(publicIds);

      for (const video of allVideos) {
        if (!publicSet.has(video.youtube_id)) {
          // Verify with oEmbed to confirm if accessible or not
          let isAccessible = false;
          try {
            const oRes = await axios.get(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${video.youtube_id}&format=json`, { timeout: 4000 });
            if (oRes.status === 200) {
              isAccessible = true;
              db.prepare("UPDATE videos SET privacy_status = 'unlisted' WHERE youtube_id = ?").run(video.youtube_id);
            }
          } catch (oeErr) {
            // Not accessible publicly
          }

          if (!isAccessible) {
            removedVideos.push({
              id: video.youtube_id,
              title: video.title,
              reason: "Not accessible on YouTube (Private or Deleted)",
            });
          }
        }
      }
    } catch (scrapeErr) {
      console.error("Scraper verification failed:", scrapeErr.message);
      throw new Error("Unable to verify video privacy status: " + scrapeErr.message);
    }
  }

  // Execute database purge inside transaction
  if (removedVideos.length > 0) {
    const purgeTx = db.transaction((list) => {
      for (const item of list) {
        deleteVideoAndRelated(item.id);
      }
    });
    purgeTx(removedVideos);
  }

  return {
    success: true,
    checked: allVideos.length,
    removedCount: removedVideos.length,
    removedVideos,
    method: apiSuccess ? "youtube_api" : "channel_scraper",
  };
}

function extractYoutubeId(input) {
  if (!input) return null;
  const str = input.trim();
  const match = str.match(/(?:youtu\.be\/|youtube\.com\/(?:embed\/|v\/|watch\?v=|watch\?.+&v=|shorts\/))([\w-]{11})/);
  if (match && match[1]) return match[1];
  if (/^[\w-]{11}$/.test(str)) return str;
  return null;
}

async function addManualVideo(urlOrId, forcedPrivacy = "unlisted") {
  const vId = extractYoutubeId(urlOrId);
  if (!vId) {
    throw new Error("Invalid YouTube URL or Video ID provided.");
  }

  let title = "Unlisted Video (" + vId + ")";
  let description = "";
  let publishedAt = new Date().toISOString();
  let thumbnailUrl = `https://img.youtube.com/vi/${vId}/maxresdefault.jpg`;
  let duration = null;
  let privacyStatus = forcedPrivacy;

  // 1. Try YouTube Data API if client is available
  try {
    const youtube = getYoutubeClient();
    const res = await youtube.videos.list({
      part: "snippet,contentDetails,status",
      id: vId,
    });
    const item = res.data?.items?.[0];
    if (item) {
      title = item.snippet?.title || title;
      description = item.snippet?.description || "";
      publishedAt = item.snippet?.publishedAt || publishedAt;
      duration = item.contentDetails?.duration || duration;
      const privacy = item.status?.privacyStatus;
      if (privacy) {
        privacyStatus = privacy;
      }
      if (item.snippet?.thumbnails?.maxres?.url) {
        thumbnailUrl = item.snippet.thumbnails.maxres.url;
      } else if (item.snippet?.thumbnails?.high?.url) {
        thumbnailUrl = item.snippet.thumbnails.high.url;
      }
    }
  } catch (apiErr) {
    console.warn("YouTube API details fetch failed for manual add, trying fallback:", apiErr.message);
    // 2. Fallback to oEmbed + scrape
    try {
      const oembedRes = await axios.get(`https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${vId}&format=json`, { timeout: 6000 });
      if (oembedRes.data?.title) {
        title = oembedRes.data.title;
      }
    } catch (e) {
      console.warn("Could not fetch oEmbed metadata for manual video:", e.message);
    }

    try {
      const exactDuration = await fetchVideoDurationDirect(vId);
      if (exactDuration) duration = exactDuration;
    } catch (e) {
      console.warn("Could not fetch fallback duration for manual video:", e.message);
    }

    try {
      const exactDate = await fetchExactPublishDate(vId);
      if (exactDate) publishedAt = exactDate;
    } catch (e) {
      console.warn("Could not fetch fallback publish date for manual video:", e.message);
    }
  }

  // Insert or update video
  db.prepare(`
    INSERT INTO videos (youtube_id, title, description, published_at, thumbnail_url, duration, privacy_status)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(youtube_id) DO UPDATE SET
      title = excluded.title,
      description = excluded.description,
      thumbnail_url = excluded.thumbnail_url,
      published_at = excluded.published_at,
      duration = excluded.duration,
      privacy_status = excluded.privacy_status,
      last_synced_at = CURRENT_TIMESTAMP
  `).run(vId, title, description, publishedAt, thumbnailUrl, duration, privacyStatus);

  const saved = db.prepare("SELECT * FROM videos WHERE youtube_id = ?").get(vId);
  return saved;
}

async function updateYoutubeVideoTitle(videoId, newTitle) {
  const oauthClient = getAuthenticatedClient();
  if (!oauthClient) {
    throw new Error("Google OAuth is not connected. Please connect in Admin Settings.");
  }
  const youtube = google.youtube({ version: "v3", auth: oauthClient });

  const videoRes = await youtube.videos.list({
    part: ["snippet"],
    id: [videoId],
  });

  const item = videoRes.data.items?.[0];
  if (!item || !item.snippet) {
    throw new Error(`Video ${videoId} not found on YouTube.`);
  }

  const existingSnippet = item.snippet;

  const updateRes = await youtube.videos.update({
    part: ["snippet"],
    requestBody: {
      id: videoId,
      snippet: {
        title: newTitle,
        categoryId: existingSnippet.categoryId,
        description: existingSnippet.description || "",
        tags: existingSnippet.tags || [],
        defaultLanguage: existingSnippet.defaultLanguage,
        defaultAudioLanguage: existingSnippet.defaultAudioLanguage,
      },
    },
  });

  return updateRes.data;
}

async function getYoutubeVideoSnippet(videoId) {
  const oauthClient = getAuthenticatedClient();
  if (!oauthClient) {
    throw new Error("Google OAuth is not connected. Please connect in Admin Settings.");
  }
  const youtube = google.youtube({ version: "v3", auth: oauthClient });

  const videoRes = await youtube.videos.list({
    part: ["snippet"],
    id: [videoId],
  });

  const item = videoRes.data.items?.[0];
  if (!item || !item.snippet) {
    throw new Error(`Video ${videoId} not found on YouTube.`);
  }

  return item.snippet;
}

async function updateYoutubeVideoDescription(videoId, newDescription) {
  const oauthClient = getAuthenticatedClient();
  if (!oauthClient) {
    throw new Error("Google OAuth is not connected. Please connect in Admin Settings.");
  }
  const youtube = google.youtube({ version: "v3", auth: oauthClient });

  const videoRes = await youtube.videos.list({
    part: ["snippet"],
    id: [videoId],
  });

  const item = videoRes.data.items?.[0];
  if (!item || !item.snippet) {
    throw new Error(`Video ${videoId} not found on YouTube.`);
  }

  const existingSnippet = item.snippet;

  const updateRes = await youtube.videos.update({
    part: ["snippet"],
    requestBody: {
      id: videoId,
      snippet: {
        title: existingSnippet.title,
        categoryId: existingSnippet.categoryId,
        description: newDescription,
        tags: existingSnippet.tags || [],
        defaultLanguage: existingSnippet.defaultLanguage,
        defaultAudioLanguage: existingSnippet.defaultAudioLanguage,
      },
    },
  });

  return updateRes.data;
}

function parseDurationSec(durationStr) {
  if (!durationStr || typeof durationStr !== "string") return null;
  const match = durationStr.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) {
    const parts = durationStr.split(":").map((p) => parseInt(p, 10));
    if (parts.length === 2 && !parts.some(isNaN)) return parts[0] * 60 + parts[1];
    if (parts.length === 3 && !parts.some(isNaN)) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    return null;
  }
  const h = parseInt(match[1] || "0", 10);
  const m = parseInt(match[2] || "0", 10);
  const s = parseInt(match[3] || "0", 10);
  return h * 3600 + m * 60 + s;
}

function escapeCsvCell(val) {
  if (val === null || val === undefined) return '""';
  const str = String(val).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  return `"${str.replace(/"/g, '""')}"`;
}

// Scrape channel playlists and their videos as fallback
async function scrapePlaylistsMapping() {
  const channelUrl = "https://www.youtube.com/@TheElectricDuo/playlists";
  const res = await axios.get(channelUrl, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    },
    timeout: 10000,
  });
  const match = res.data.match(/var ytInitialData = ({.*?});<\/script>/);
  if (!match) throw new Error("Could not parse YouTube channel playlists page.");
  const data = JSON.parse(match[1]);
  const tabs = data.contents?.twoColumnBrowseResultsRenderer?.tabs || [];
  const plTab = tabs.find((t) => t.tabRenderer?.title === "Playlists");
  const contents = plTab?.tabRenderer?.content?.sectionListRenderer?.contents || [];
  const grid = contents[0]?.itemSectionRenderer?.contents[0]?.gridRenderer;
  const playlists = [];
  if (grid?.items) {
    grid.items.forEach((it) => {
      const vm = it.lockupViewModel;
      if (vm && vm.contentId) {
        const title = vm.metadata?.lockupMetadataViewModel?.title?.content;
        playlists.push({ id: vm.contentId, title: title || "Untitled Playlist" });
      }
    });
  }

  const videoToPlaylists = new Map();
  for (let i = 0; i < playlists.length; i += 6) {
    const chunk = playlists.slice(i, i + 6);
    await Promise.all(
      chunk.map(async (pl) => {
        try {
          const plRes = await axios.get(`https://www.youtube.com/playlist?list=${pl.id}`, {
            headers: {
              "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            },
            timeout: 8000,
          });
          const str = plRes.data;
          const vIds = [...new Set((str.match(/\/watch\?v=([a-zA-Z0-9_-]{11})/g) || []).map((m) => m.split("=")[1]))];
          vIds.forEach((vId) => {
            if (!videoToPlaylists.has(vId)) videoToPlaylists.set(vId, new Set());
            videoToPlaylists.get(vId).add(pl.title);
          });
        } catch (err) {
          console.warn(`[Export CSV] Error scraping playlist ${pl.title}:`, err.message);
        }
      })
    );
  }

  return videoToPlaylists;
}

// Fetch playlists mapping via YouTube Data API
async function fetchPlaylistsMappingViaApi(youtube, channelId) {
  const videoToPlaylists = new Map();
  let playlistPageToken = null;
  const playlists = [];

  do {
    const res = await youtube.playlists.list({
      part: "snippet",
      channelId: channelId,
      maxResults: 50,
      pageToken: playlistPageToken || undefined,
    });
    for (const item of res.data.items || []) {
      playlists.push({
        id: item.id,
        title: item.snippet?.title || "Untitled Playlist",
      });
    }
    playlistPageToken = res.data.nextPageToken;
  } while (playlistPageToken);

  for (const pl of playlists) {
    let itemPageToken = null;
    do {
      const itemRes = await youtube.playlistItems.list({
        part: "snippet,contentDetails",
        playlistId: pl.id,
        maxResults: 50,
        pageToken: itemPageToken || undefined,
      });
      for (const item of itemRes.data.items || []) {
        const vId = item.contentDetails?.videoId || item.snippet?.resourceId?.videoId;
        if (vId) {
          if (!videoToPlaylists.has(vId)) videoToPlaylists.set(vId, new Set());
          videoToPlaylists.get(vId).add(pl.title);
        }
      }
      itemPageToken = itemRes.data.nextPageToken;
    } while (itemPageToken);
  }

  return videoToPlaylists;
}

async function getChannelPlaylistsMapping() {
  const channelId = getYoutubeChannelId();
  try {
    const youtube = getYoutubeClient();
    if (youtube) {
      return await fetchPlaylistsMappingViaApi(youtube, channelId);
    }
  } catch (err) {
    console.warn("[Export CSV] YouTube API unavailable for playlists, falling back to scraper:", err.message);
  }

  try {
    return await scrapePlaylistsMapping();
  } catch (err) {
    console.warn("[Export CSV] Scraper failed for playlists:", err.message);
  }

  return new Map();
}

async function exportLongFormVideosCsv() {
  // 1. Get playlist mapping (videoId -> Set of playlist titles)
  const videoToPlaylists = await getChannelPlaylistsMapping();

  // 2. Retrieve published videos from catalog
  const rows = db.prepare(`
    SELECT youtube_id, title, published_at, view_count, description, duration, privacy_status
    FROM videos
    WHERE (privacy_status IS NULL OR privacy_status = 'public')
    ORDER BY published_at DESC
  `).all();

  // Filter for length over 4 minutes (> 240 seconds)
  const filteredVideos = rows.filter((v) => {
    const sec = parseDurationSec(v.duration);
    return sec !== null && sec > 240;
  });

  // 3. Try to refresh live views and real descriptions from YouTube API if available
  try {
    const youtube = getYoutubeClient();
    if (youtube) {
      const vIds = filteredVideos.map((v) => v.youtube_id);
      for (let i = 0; i < vIds.length; i += 50) {
        const chunk = vIds.slice(i, i + 50);
        const vRes = await youtube.videos.list({
          part: "snippet,statistics",
          id: chunk.join(","),
        });
        for (const item of vRes.data.items || []) {
          const vId = item.id;
          const vObj = filteredVideos.find((v) => v.youtube_id === vId);
          if (vObj) {
            const views = item.statistics?.viewCount != null ? parseInt(item.statistics.viewCount, 10) : null;
            const desc = item.snippet?.description || null;
            if (views !== null) vObj.view_count = views;
            if (desc) vObj.description = desc;
            if (item.snippet?.title) vObj.title = item.snippet.title;
            if (item.snippet?.publishedAt) vObj.published_at = item.snippet.publishedAt;

            if (views !== null && desc) {
              db.prepare("UPDATE videos SET view_count = ?, description = ?, description_is_placeholder = 0 WHERE youtube_id = ?").run(views, desc, vId);
            } else if (views !== null) {
              db.prepare("UPDATE videos SET view_count = ? WHERE youtube_id = ?").run(views, vId);
            } else if (desc) {
              db.prepare("UPDATE videos SET description = ?, description_is_placeholder = 0 WHERE youtube_id = ?").run(desc, vId);
            }
          }
        }
      }
    }
  } catch (err) {
    console.warn("[Export CSV] YouTube API batch stats refresh skipped:", err.message);
  }

  // 4. Construct CSV rows with exact headers:
  // url, title, published date, views, description, playlists
  const headers = ["url", "title", "published date", "views", "description", "playlists"];
  const csvLines = [headers.map(escapeCsvCell).join(",")];

  for (const v of filteredVideos) {
    const url = `https://www.youtube.com/watch?v=${v.youtube_id}`;
    const title = v.title || "";
    const publishedDate = v.published_at
      ? (v.published_at.length >= 10 ? v.published_at.substring(0, 10) : v.published_at)
      : "";
    const views = v.view_count != null ? v.view_count : 0;
    const description = v.description || "";
    const playlists = videoToPlaylists.has(v.youtube_id)
      ? Array.from(videoToPlaylists.get(v.youtube_id)).sort().join(", ")
      : "";

    csvLines.push([
      escapeCsvCell(url),
      escapeCsvCell(title),
      escapeCsvCell(publishedDate),
      escapeCsvCell(views),
      escapeCsvCell(description),
      escapeCsvCell(playlists),
    ].join(","));
  }

  return {
    csv: csvLines.join("\r\n"),
    count: filteredVideos.length,
  };
}

module.exports = {
  syncCatalog,
  purgeNonPublicVideos,
  syncAllVideoDurations,
  addManualVideo,
  extractYoutubeId,
  getYoutubeApiKey,
  getYoutubeChannelId,
  getYoutubeClient,
  fetchExactPublishDate,
  updateYoutubeVideoTitle,
  getYoutubeVideoSnippet,
  updateYoutubeVideoDescription,
  exportLongFormVideosCsv,
};

