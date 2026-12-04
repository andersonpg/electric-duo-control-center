import React, { useState, useEffect, useMemo } from "react";
import {
  MapPin,
  RefreshCw,
  Download,
  FileSpreadsheet,
  FileText,
  Eye,
  Clock,
  Users,
  ThumbsUp,
  MessageSquare,
  Share2,
  TrendingUp,
  Globe,
  Monitor,
  Compass,
  Sliders,
  ExternalLink,
  ArrowUpDown,
  AlertCircle,
  CheckCircle2,
  Film,
  Zap,
  Target,
} from "lucide-react";

function formatNumber(n) {
  if (n === null || n === undefined || Number.isNaN(Number(n))) return "—";
  return Number(n).toLocaleString("en-US");
}

function formatDate(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });
  } catch (_) {
    return iso.split("T")[0];
  }
}

export default function Route66Reports({
  currentUser,
  isPrintMode = false,
  printType = "long",
  sponsorFromUrl = "",
}) {
  const [activeTab, setActiveTab] = useState(isPrintMode ? printType : "long");
  const [reports, setReports] = useState({ long: null, shorts: null });
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [error, setError] = useState(null);
  const [sponsorName, setSponsorName] = useState(sponsorFromUrl || "");

  // Playlist config editor
  const [showConfig, setShowConfig] = useState(false);
  const [playlistInputs, setPlaylistInputs] = useState({ long: "", shorts: "" });
  const [savingConfig, setSavingConfig] = useState(false);
  const [configMsg, setConfigMsg] = useState(null);

  // Table sorting, search, & breakdown tab ('long' | 'shorts')
  const [breakdownTab, setBreakdownTab] = useState(isPrintMode ? printType : "long");
  const [breakdownLoading, setBreakdownLoading] = useState(false);
  const [sortField, setSortField] = useState("publishedAt");
  const [sortDir, setSortDir] = useState("desc");
  const [searchQuery, setSearchQuery] = useState("");

  const currentReport = reports[activeTab];
  const breakdownReport = reports[breakdownTab];

  // Load playlist config on mount (interactive mode)
  useEffect(() => {
    if (isPrintMode) return;
    fetch("/api/route66-reports/config", { credentials: "same-origin" })
      .then((r) => r.json())
      .then((data) => {
        if (data?.playlists) {
          setPlaylistInputs(data.playlists);
        }
      })
      .catch(() => {});
  }, [isPrintMode]);

  // Load report when activeTab changes
  useEffect(() => {
    if (reports[activeTab]) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetch(`/api/route66-reports/${activeTab}`, { credentials: "same-origin" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load report.");
        return data;
      })
      .then((data) => {
        if (!cancelled) {
          setReports((prev) => ({ ...prev, [activeTab]: data }));
          setLoading(false);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err.message);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab]);

  // Sync breakdownTab when top activeTab changes
  useEffect(() => {
    setBreakdownTab(activeTab);
  }, [activeTab]);

  // Load breakdownTab report if user switches Individual Video Breakdown tab independently
  useEffect(() => {
    if (isPrintMode || reports[breakdownTab]) return;
    let cancelled = false;
    setBreakdownLoading(true);
    fetch(`/api/route66-reports/${breakdownTab}`, { credentials: "same-origin" })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Failed to load report.");
        return data;
      })
      .then((data) => {
        if (!cancelled) {
          setReports((prev) => ({ ...prev, [breakdownTab]: data }));
          setBreakdownLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setBreakdownLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [breakdownTab, isPrintMode, reports]);

  const handleRefresh = async () => {
    setRefreshing(true);
    setError(null);
    try {
      const res = await fetch(`/api/route66-reports/${activeTab}/refresh`, {
        method: "POST",
        credentials: "same-origin",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to refresh report.");
      setReports((prev) => ({ ...prev, [activeTab]: data }));
    } catch (err) {
      setError(err.message);
    } finally {
      setRefreshing(false);
    }
  };

  const handleSavePlaylistConfig = async (type) => {
    setSavingConfig(true);
    setConfigMsg(null);
    try {
      const res = await fetch("/api/route66-reports/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ type, playlistId: playlistInputs[type] }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to save playlist ID.");
      setPlaylistInputs(data.playlists);
      setConfigMsg(`Saved ${type === "long" ? "Long-Form" : "Shorts"} playlist ID. Refreshing data…`);
      // Clear cached report and trigger refresh
      setReports((prev) => ({ ...prev, [type]: null }));
      if (activeTab === type) {
        setRefreshing(true);
        const r2 = await fetch(`/api/route66-reports/${type}/refresh`, {
          method: "POST",
          credentials: "same-origin",
        });
        const d2 = await r2.json();
        if (!r2.ok) throw new Error(d2.error || "Refresh failed.");
        setReports((prev) => ({ ...prev, [type]: d2 }));
        setError(null);
      }
    } catch (err) {
      setConfigMsg(`Error: ${err.message}`);
    } finally {
      setSavingConfig(false);
      setRefreshing(false);
    }
  };

  const handleDownloadCsv = () => {
    window.location.href = `/api/route66-reports/${activeTab}/csv`;
  };

  const handleExportPdf = async () => {
    setExportingPdf(true);
    setError(null);
    try {
      const res = await fetch("/api/route66-reports/pdf", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ type: activeTab, sponsor: sponsorName }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        if (errData.code === "MISSING_CHROME_DEPS" && errData.printUrl) {
          window.open(errData.printUrl, "_blank", "noopener,noreferrer");
          return;
        }
        throw new Error(errData.error || "PDF export failed.");
      }
      const blob = await res.blob();
      const disposition = res.headers.get("Content-Disposition") || "";
      const match = disposition.match(/filename="([^"]+)"/);
      const filename = match
        ? match[1]
        : `Electric-Duo-Route66-${activeTab === "shorts" ? "Shorts" : "Long-Form"}-Report.pdf`;

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message);
    } finally {
      setExportingPdf(false);
    }
  };

  const toggleSort = (field) => {
    if (sortField === field) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDir("desc");
    }
  };

  const sortedVideos = useMemo(() => {
    const sourceReport = isPrintMode ? currentReport : breakdownReport;
    if (!sourceReport?.videos) return [];
    const q = searchQuery.trim().toLowerCase();
    const filtered = q
      ? sourceReport.videos.filter(
          (v) =>
            v.title.toLowerCase().includes(q) ||
            v.youtubeId.toLowerCase().includes(q)
        )
      : sourceReport.videos;

    return [...filtered].sort((a, b) => {
      let va = a[sortField];
      let vb = b[sortField];
      if (sortField === "title" || sortField === "publishedAt") {
        va = String(va || "");
        vb = String(vb || "");
        return sortDir === "asc" ? va.localeCompare(vb) : vb.localeCompare(va);
      }
      va = Number(va ?? -1);
      vb = Number(vb ?? -1);
      return sortDir === "asc" ? va - vb : vb - va;
    });
  }, [isPrintMode, currentReport, breakdownReport, sortField, sortDir, searchQuery]);

  // ---------------------------------------------------------------------------
  // PRINT / PDF LAYOUT (Light Sponsor-Ready Executive Format)
  // ---------------------------------------------------------------------------
  if (isPrintMode) {
    if (loading || (!currentReport && !error)) {
      return <div className="p-8 text-slate-600 text-sm">Loading Route 66 report…</div>;
    }
    if (error) {
      return (
        <div className="p-8 text-rose-700 text-sm" data-route66-print-ready="true">
          Error loading report: {error}
        </div>
      );
    }

    const s = currentReport.summary || {};
    const d = currentReport.demographics || {};
    const ageEntries = Object.entries(d.ageDistribution || {});
    const maxTrendViews = Math.max(
      1,
      ...(currentReport.monthlyTrend || []).map((m) => m.views || 0)
    );

    return (
      <div
        className="max-w-[880px] mx-auto bg-white text-slate-900 p-6 font-sans"
        data-route66-print-ready="true"
      >
        <style>{`
          .avoid-break { break-inside: avoid; page-break-inside: avoid; }
        `}</style>

        {/* Executive Header */}
        <div className="border-b-2 border-cyan-600 pb-4 mb-5 flex items-start justify-between gap-4">
          <div>
            <div className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-cyan-700 mb-1">
              The Electric Duo &middot; Sponsor Analytics Report
            </div>
            <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              {currentReport.reportLabel}
            </h1>
            <div className="text-xs text-slate-600 mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>
                Playlist: <strong className="text-slate-800">{currentReport.playlist?.title}</strong>
              </span>
              <span>&bull;</span>
              <span>{s.videoCount} Videos ({s.totalDurationFormatted} total runtime)</span>
              <span>&bull;</span>
              <span>Generated {formatDate(currentReport.generatedAt)}</span>
            </div>
          </div>
          {sponsorName && (
            <div className="text-right bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2 shrink-0">
              <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                Prepared For
              </div>
              <div className="text-sm font-extrabold text-slate-900">{sponsorName}</div>
            </div>
          )}
        </div>

        {/* Summary KPI Grid */}
        <div className="grid grid-cols-3 gap-3 mb-5 avoid-break">
          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Total Series Views
            </div>
            <div className="text-xl font-extrabold text-slate-900 mt-0.5">
              {formatNumber(s.totalViews)}
            </div>
            <div className="text-[10px] text-slate-600 mt-0.5">
              Avg {formatNumber(s.avgViewsPerVideo)} / video &middot; Median {formatNumber(s.medianViewsPerVideo)}
              {s.totalEngagedViews != null ? ` · Engaged: ${formatNumber(s.totalEngagedViews)}` : ""}
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Total Watch Time
            </div>
            <div className="text-xl font-extrabold text-slate-900 mt-0.5">
              {formatNumber(s.totalWatchHours)} hrs
            </div>
            <div className="text-[10px] text-slate-600 mt-0.5">
              {formatNumber(s.totalWatchMinutes)} total minutes watched
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Reach (Impressions &amp; CTR)
            </div>
            <div className="text-xl font-extrabold text-slate-900 mt-0.5">
              {s.totalImpressions > 0 ? formatNumber(s.totalImpressions) : "Pending Sync"}
            </div>
            <div className="text-[10px] text-slate-600 mt-0.5">
              {s.weightedCtr != null ? `Weighted CTR: ${s.weightedCtr}%` : "Reach reporting not yet synced"}
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Retention &amp; View Duration
            </div>
            <div className="text-xl font-extrabold text-slate-900 mt-0.5">
              {s.weightedAvgViewDurationFormatted || "0:00"}
            </div>
            <div className="text-[10px] text-slate-600 mt-0.5">
              Avg Retention: <strong>{s.weightedAvgViewPercentage}%</strong>
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Series Content Scope
            </div>
            <div className="text-xl font-extrabold text-slate-900 mt-0.5">
              {formatNumber(s.videoCount)} Videos
            </div>
            <div className="text-[10px] text-slate-600 mt-0.5 truncate">
              Runtime: {s.totalDurationFormatted || "0:00"}{s.topVideo ? ` · Top: ${formatNumber(s.topVideo.views)} views` : ""}
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-3">
            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
              Audience Engagement
            </div>
            <div className="text-xl font-extrabold text-slate-900 mt-0.5">
              {s.overallEngagementRate}%
            </div>
            <div className="text-[10px] text-slate-600 mt-0.5">
              {formatNumber(s.totalLikes)} likes &middot; {formatNumber(s.totalComments)} comments &middot; {formatNumber(s.totalShares)} shares
            </div>
          </div>
        </div>

        {/* Audience & Demographics Grid */}
        <div className="grid grid-cols-2 gap-4 mb-5 avoid-break">
          {/* Demographics */}
          <div className="border border-slate-200 rounded-xl p-3.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2.5">
              Key Audience Demographics
            </h3>
            {d.genderDistribution?.male != null && (
              <div className="mb-3">
                <div className="flex justify-between text-[11px] font-semibold text-slate-700 mb-1">
                  <span>Male: {d.genderDistribution.male}%</span>
                  <span>Female: {d.genderDistribution.female}%</span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 overflow-hidden flex">
                  <div
                    className="bg-cyan-600 h-full"
                    style={{ width: `${d.genderDistribution.male}%` }}
                  />
                  <div
                    className="bg-indigo-500 h-full"
                    style={{ width: `${d.genderDistribution.female}%` }}
                  />
                </div>
              </div>
            )}
            {d.buyingPower?.primeAgePct != null && (
              <div className="bg-cyan-50 border border-cyan-200 rounded-lg px-2.5 py-1.5 mb-2.5 text-[10px] text-cyan-900 flex justify-between">
                <span>Prime Buying Power (25–54): <strong>{d.buyingPower.primeAgePct}%</strong></span>
                <span>Core Adult (25–64): <strong>{d.buyingPower.coreAgePct}%</strong></span>
              </div>
            )}
            <div className="space-y-1.5">
              {ageEntries.map(([bracket, pct]) => (
                <div key={bracket} className="flex items-center gap-2 text-[11px]">
                  <span className="w-12 text-slate-600 font-medium">{bracket}</span>
                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-cyan-600 rounded-full"
                      style={{ width: `${Math.min(100, pct * 2)}%` }}
                    />
                  </div>
                  <span className="w-10 text-right font-bold text-slate-800">{pct}%</span>
                </div>
              ))}
            </div>
          </div>

          {/* Top Geographies */}
          <div className="border border-slate-200 rounded-xl p-3.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2.5">
              Top Geographies (Markets)
            </h3>
            <div className="space-y-1.5">
              {(currentReport.topCountries || []).slice(0, 8).map((c) => (
                <div key={c.countryCode} className="flex items-center gap-2 text-[11px]">
                  <span className="w-28 truncate text-slate-700 font-medium">{c.countryName}</span>
                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full"
                      style={{ width: `${Math.min(100, c.sharePercent)}%` }}
                    />
                  </div>
                  <span className="w-16 text-right text-slate-600">{formatNumber(c.views)}</span>
                  <span className="w-11 text-right font-bold text-slate-800">{c.sharePercent}%</span>
                </div>
              ))}
            </div>
          </div>

          {/* Traffic Sources */}
          <div className="border border-slate-200 rounded-xl p-3.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2.5">
              Traffic Sources
            </h3>
            <div className="space-y-1.5">
              {(currentReport.trafficSources || []).slice(0, 7).map((t) => (
                <div key={t.source} className="flex items-center gap-2 text-[11px]">
                  <span className="w-32 truncate text-slate-700 font-medium">{t.source}</span>
                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full"
                      style={{ width: `${Math.min(100, t.sharePercent)}%` }}
                    />
                  </div>
                  <span className="w-11 text-right font-bold text-slate-800">{t.sharePercent}%</span>
                </div>
              ))}
            </div>
          </div>

          {/* Device Types */}
          <div className="border border-slate-200 rounded-xl p-3.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2.5">
              Viewing Devices
            </h3>
            <div className="space-y-1.5">
              {(currentReport.deviceTypes || []).map((dev) => (
                <div key={dev.device} className="flex items-center gap-2 text-[11px]">
                  <span className="w-28 truncate text-slate-700 font-medium">{dev.device}</span>
                  <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 rounded-full"
                      style={{ width: `${Math.min(100, dev.sharePercent)}%` }}
                    />
                  </div>
                  <span className="w-16 text-right text-slate-600">{formatNumber(dev.views)}</span>
                  <span className="w-11 text-right font-bold text-slate-800">{dev.sharePercent}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Monthly Trend (if available) */}
        {currentReport.monthlyTrend?.length > 1 && (
          <div className="border border-slate-200 rounded-xl p-3.5 mb-5 avoid-break">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-3">
              Monthly Series Views Trend
            </h3>
            <div className="flex items-end gap-1.5 h-24">
              {currentReport.monthlyTrend.slice(-14).map((m) => {
                const pct = Math.max(4, Math.round((m.views / maxTrendViews) * 100));
                return (
                  <div key={m.month} className="flex-1 flex flex-col items-center gap-1">
                    <div className="text-[8px] font-bold text-slate-600">
                      {m.views >= 1000 ? `${(m.views / 1000).toFixed(1)}k` : m.views}
                    </div>
                    <div className="w-full bg-slate-100 rounded-t h-16 flex items-end">
                      <div
                        className="w-full bg-cyan-600 rounded-t"
                        style={{ height: `${pct}%` }}
                      />
                    </div>
                    <div className="text-[8px] text-slate-500">{m.month.slice(2)}</div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Individual Videos Table */}
        <div>
          <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-700 mb-2">
            Individual Video Performance ({currentReport.videos?.length || 0} Videos)
          </h3>
          <table className="w-full text-left border-collapse text-[10px]">
            <thead>
              <tr className="border-b-2 border-slate-300 text-slate-600 uppercase text-[9px]">
                <th className="py-1.5 pr-2">Video Title</th>
                <th className="py-1.5 px-1.5 text-right">Published</th>
                <th className="py-1.5 px-1.5 text-right">Dur</th>
                <th className="py-1.5 px-1.5 text-right">Views</th>
                <th className="py-1.5 px-1.5 text-right">Watch Hrs</th>
                <th className="py-1.5 px-1.5 text-right">Impr</th>
                <th className="py-1.5 px-1.5 text-right">CTR</th>
                <th className="py-1.5 px-1.5 text-right">AVD</th>
                <th className="py-1.5 px-1.5 text-right">Ret %</th>
                <th className="py-1.5 px-1.5 text-right">Likes</th>
                <th className="py-1.5 px-1.5 text-right">Comm</th>
                <th className="py-1.5 px-1.5 text-right">Shares</th>
                <th className="py-1.5 pl-1.5 text-right">Eng %</th>
              </tr>
            </thead>
            <tbody>
              {(currentReport.videos || []).map((v) => (
                <tr key={v.youtubeId} className="border-b border-slate-200 avoid-break">
                  <td className="py-1.5 pr-2 font-semibold text-slate-900 max-w-[210px] truncate">
                    {v.title}
                  </td>
                  <td className="py-1.5 px-1.5 text-right text-slate-600 whitespace-nowrap">
                    {v.publishedAt ? v.publishedAt.split("T")[0] : "—"}
                  </td>
                  <td className="py-1.5 px-1.5 text-right text-slate-600">{v.durationFormatted}</td>
                  <td className="py-1.5 px-1.5 text-right font-bold text-slate-900">
                    {formatNumber(v.views)}
                  </td>
                  <td className="py-1.5 px-1.5 text-right text-slate-700">{formatNumber(v.watchHours)}</td>
                  <td className="py-1.5 px-1.5 text-right text-slate-700">
                    {v.impressions > 0 ? formatNumber(v.impressions) : "—"}
                  </td>
                  <td className="py-1.5 px-1.5 text-right text-slate-700">
                    {v.ctr != null ? `${v.ctr}%` : "—"}
                  </td>
                  <td className="py-1.5 px-1.5 text-right text-slate-700">{v.avgViewDurationFormatted}</td>
                  <td className="py-1.5 px-1.5 text-right text-slate-700">{v.avgViewPercentage}%</td>
                  <td className="py-1.5 px-1.5 text-right text-slate-700">{formatNumber(v.likes)}</td>
                  <td className="py-1.5 px-1.5 text-right text-slate-700">{formatNumber(v.comments)}</td>
                  <td className="py-1.5 px-1.5 text-right text-slate-700">{formatNumber(v.shares)}</td>
                  <td className="py-1.5 pl-1.5 text-right font-semibold text-cyan-700">
                    {v.engagementRate}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------------------
  // INTERACTIVE COMMAND CENTER UI
  // ---------------------------------------------------------------------------
  const s = currentReport?.summary || {};
  const d = currentReport?.demographics || {};
  const ageEntries = Object.entries(d.ageDistribution || {});
  const maxTrendViews = Math.max(
    1,
    ...(currentReport?.monthlyTrend || []).map((m) => m.views || 0)
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">
      {/* Top Header & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-slate-900/70 border border-slate-800 rounded-2xl p-5 backdrop-blur-xl">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center text-slate-950 shadow-lg shadow-cyan-500/20 shrink-0">
            <MapPin className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-slate-100">
              Route 66 Recharged Analytics
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Sponsor-ready series performance, audience demographics, reach &amp; video-by-video metrics
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="text"
            value={sponsorName}
            onChange={(e) => setSponsorName(e.target.value)}
            placeholder="Sponsor name (for PDF header)…"
            className="px-3 py-2 rounded-xl bg-slate-950 border border-slate-700/80 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500 w-52"
          />

          <button
            onClick={handleRefresh}
            disabled={refreshing || loading}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold border border-slate-700 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${refreshing ? "animate-spin" : ""}`} />
            <span>{refreshing ? "Refreshing…" : "Refresh Data"}</span>
          </button>

          <button
            onClick={handleDownloadCsv}
            disabled={!currentReport || loading}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-bold border border-emerald-500/30 transition-colors disabled:opacity-50"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Download CSV</span>
          </button>

          <button
            onClick={handleExportPdf}
            disabled={!currentReport || exportingPdf || loading}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 text-xs font-extrabold shadow-lg shadow-cyan-500/20 transition-all disabled:opacity-50"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>{exportingPdf ? "Generating PDF…" : "Export PDF"}</span>
          </button>

          <button
            onClick={() => setShowConfig(!showConfig)}
            title="Configure Playlist IDs"
            className={`p-2 rounded-xl border transition-colors ${
              showConfig
                ? "bg-cyan-500/20 border-cyan-500/40 text-cyan-300"
                : "bg-slate-800/80 border-slate-700 text-slate-400 hover:text-slate-200"
            }`}
          >
            <Sliders className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Report Switcher Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex bg-slate-900 p-1 rounded-2xl border border-slate-800 gap-1">
          <button
            onClick={() => setActiveTab("long")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === "long"
                ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 shadow-md"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60"
            }`}
          >
            <Film className="w-3.5 h-3.5" />
            <span>Long-Form Route 66 Series</span>
          </button>

          <button
            onClick={() => setActiveTab("shorts")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              activeTab === "shorts"
                ? "bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 shadow-md"
                : "text-slate-400 hover:text-slate-200 hover:bg-slate-800/60"
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Route 66 Recharged Shorts</span>
          </button>
        </div>

        {currentReport && (
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span>
              Playlist:{" "}
              <a
                href={currentReport.playlistUrl}
                target="_blank"
                rel="noreferrer"
                className="text-cyan-400 hover:underline inline-flex items-center gap-1 font-semibold"
              >
                {currentReport.playlist?.title || currentReport.playlist?.id}
                <ExternalLink className="w-3 h-3" />
              </a>
            </span>
            <span>&bull;</span>
            <span>Updated {formatDate(currentReport.generatedAt)}</span>
          </div>
        )}
      </div>

      {/* Playlist Settings Drawer */}
      {showConfig && (
        <div className="bg-slate-900/90 border border-slate-700/80 rounded-2xl p-4 space-y-3">
          <div className="text-xs font-bold text-slate-200">
            Playlist IDs / URLs Configuration
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="flex items-center gap-2">
              <div className="flex-1">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Long-Form Playlist ID or URL
                </label>
                <input
                  type="text"
                  value={playlistInputs.long}
                  onChange={(e) => setPlaylistInputs((p) => ({ ...p, long: e.target.value }))}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200"
                />
              </div>
              <button
                onClick={() => handleSavePlaylistConfig("long")}
                disabled={savingConfig}
                className="mt-5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-slate-950 text-xs font-bold"
              >
                Save
              </button>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex-1">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1">
                  Shorts Playlist ID or URL
                </label>
                <input
                  type="text"
                  value={playlistInputs.shorts}
                  onChange={(e) => setPlaylistInputs((p) => ({ ...p, shorts: e.target.value }))}
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-xs text-slate-200"
                />
              </div>
              <button
                onClick={() => handleSavePlaylistConfig("shorts")}
                disabled={savingConfig}
                className="mt-5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-slate-950 text-xs font-bold"
              >
                Save
              </button>
            </div>
          </div>
          {configMsg && <div className="text-xs text-cyan-300">{configMsg}</div>}
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <div className="flex items-start gap-3 p-4 rounded-2xl bg-rose-950/40 border border-rose-500/40 text-rose-200 text-xs">
          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <div className="font-bold">Could not load playlist report</div>
            <div className="text-rose-300/90">{error}</div>
            <button
              onClick={() => setShowConfig(true)}
              className="text-cyan-400 hover:underline font-semibold"
            >
              Check or update playlist ID in Playlist Settings
            </button>
          </div>
        </div>
      )}

      {/* Loading State */}
      {loading && !currentReport && (
        <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-12 flex flex-col items-center justify-center gap-3 text-slate-400 text-sm">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-cyan-400" />
          <span>Fetching YouTube playlist &amp; analytics data…</span>
        </div>
      )}

      {/* Report Content */}
      {currentReport && (
        <>
          {!currentReport.oauthConnected && (
            <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-amber-950/40 border border-amber-500/30 text-amber-200 text-xs">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                Google OAuth is not connected. Showing public Data API stats only (watch time, retention, demographics, and subscriber gains require YouTube Analytics OAuth in Admin Settings).
              </span>
            </div>
          )}

          {/* Playlist Aggregate KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4">
              <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-2">
                <span>Total Series Views</span>
                <Eye className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="text-2xl font-extrabold text-slate-100">
                {formatNumber(s.totalViews)}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {s.videoCount} videos &middot; Avg {formatNumber(s.avgViewsPerVideo)} &middot; Median{" "}
                {formatNumber(s.medianViewsPerVideo)}
                {s.totalEngagedViews != null ? ` · Engaged: ${formatNumber(s.totalEngagedViews)}` : ""}
              </div>
            </div>

            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4">
              <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-2">
                <span>Total Watch Time</span>
                <Clock className="w-4 h-4 text-blue-400" />
              </div>
              <div className="text-2xl font-extrabold text-slate-100">
                {formatNumber(s.totalWatchHours)} hrs
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {formatNumber(s.totalWatchMinutes)} mins watched &middot; {s.totalDurationFormatted} total runtime
              </div>
            </div>

            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4">
              <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-2">
                <span>Reach (Impressions &amp; CTR)</span>
                <Target className="w-4 h-4 text-indigo-400" />
              </div>
              <div className="text-2xl font-extrabold text-slate-100">
                {s.totalImpressions > 0 ? formatNumber(s.totalImpressions) : "—"}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                {s.weightedCtr != null
                  ? `Weighted CTR: ${s.weightedCtr}% (${s.videosWithReachCount}/${s.videoCount} videos)`
                  : "Sync Reach reports in Channel Health to populate"}
              </div>
            </div>

            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4">
              <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-2">
                <span>View Duration &amp; Retention</span>
                <TrendingUp className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-2xl font-extrabold text-slate-100">
                {s.weightedAvgViewDurationFormatted || "0:00"}
              </div>
              <div className="text-[11px] text-slate-400 mt-1">
                Avg View Percentage: <span className="text-emerald-400 font-bold">{s.weightedAvgViewPercentage}%</span>
              </div>
            </div>

            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4">
              <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-2">
                <span>Series Content Scope</span>
                <Film className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="text-2xl font-extrabold text-slate-100">
                {formatNumber(s.videoCount)} Videos
              </div>
              <div className="text-[11px] text-slate-400 mt-1 truncate">
                {s.totalDurationFormatted || "0:00"} total runtime
                {s.topVideo ? ` · Top: ${formatNumber(s.topVideo.views)} views` : ""}
              </div>
            </div>

            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4">
              <div className="flex items-center justify-between text-slate-400 text-xs font-semibold mb-2">
                <span>Engagement</span>
                <ThumbsUp className="w-4 h-4 text-amber-400" />
              </div>
              <div className="text-2xl font-extrabold text-slate-100">
                {s.overallEngagementRate}%
              </div>
              <div className="text-[11px] text-slate-400 mt-1 flex items-center gap-2.5">
                <span className="inline-flex items-center gap-1">
                  <ThumbsUp className="w-3 h-3 text-slate-500" /> {formatNumber(s.totalLikes)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MessageSquare className="w-3 h-3 text-slate-500" /> {formatNumber(s.totalComments)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Share2 className="w-3 h-3 text-slate-500" /> {formatNumber(s.totalShares)}
                </span>
              </div>
            </div>
          </div>

          {/* Demographics, Geographies, Traffic Sources, Devices */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Key Demographics */}
            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-200 mb-4">
                <Users className="w-4 h-4 text-cyan-400" />
                <span>Key Audience Demographics</span>
              </div>

              {ageEntries.length === 0 ? (
                <div className="text-xs text-slate-500 py-4">
                  Demographic breakdown not available yet for this playlist.
                </div>
              ) : (
                <div className="space-y-4">
                  {d.genderDistribution?.male != null && (
                    <div>
                      <div className="flex justify-between text-xs font-semibold text-slate-300 mb-1.5">
                        <span>Male ({d.genderDistribution.male}%)</span>
                        <span>Female ({d.genderDistribution.female}%)</span>
                      </div>
                      <div className="h-2.5 rounded-full bg-slate-800 overflow-hidden flex">
                        <div
                          className="bg-cyan-500 h-full"
                          style={{ width: `${d.genderDistribution.male}%` }}
                        />
                        <div
                          className="bg-indigo-500 h-full"
                          style={{ width: `${d.genderDistribution.female}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {d.buyingPower?.primeAgePct != null && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="bg-cyan-950/40 border border-cyan-500/20 rounded-xl p-2.5">
                        <div className="text-[10px] font-bold uppercase text-cyan-400">
                          Prime Buying Power (25–54)
                        </div>
                        <div className="text-lg font-extrabold text-slate-100">
                          {d.buyingPower.primeAgePct}%
                        </div>
                      </div>
                      <div className="bg-blue-950/40 border border-blue-500/20 rounded-xl p-2.5">
                        <div className="text-[10px] font-bold uppercase text-blue-400">
                          Core Adult Audience (25–64)
                        </div>
                        <div className="text-lg font-extrabold text-slate-100">
                          {d.buyingPower.coreAgePct}%
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="space-y-2">
                    {ageEntries.map(([bracket, pct]) => (
                      <div key={bracket} className="flex items-center gap-3 text-xs">
                        <span className="w-12 text-slate-400 font-medium">{bracket}</span>
                        <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                          <div
                            className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 rounded-full"
                            style={{ width: `${Math.min(100, pct * 2)}%` }}
                          />
                        </div>
                        <span className="w-12 text-right font-bold text-slate-200">{pct}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Top Geographies */}
            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-200 mb-4">
                <Globe className="w-4 h-4 text-blue-400" />
                <span>Top Geographies</span>
              </div>
              {!currentReport.topCountries?.length ? (
                <div className="text-xs text-slate-500 py-4">
                  Geographic data not available yet for this playlist.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {currentReport.topCountries.map((c) => (
                    <div key={c.countryCode} className="flex items-center gap-3 text-xs">
                      <span className="w-32 truncate text-slate-300 font-medium">
                        {c.countryName}
                      </span>
                      <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-blue-500 rounded-full"
                          style={{ width: `${Math.min(100, c.sharePercent)}%` }}
                        />
                      </div>
                      <span className="w-20 text-right text-slate-400">
                        {formatNumber(c.views)}
                      </span>
                      <span className="w-12 text-right font-bold text-slate-200">
                        {c.sharePercent}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Traffic Sources */}
            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-200 mb-4">
                <Compass className="w-4 h-4 text-emerald-400" />
                <span>Traffic Sources</span>
              </div>
              {!currentReport.trafficSources?.length ? (
                <div className="text-xs text-slate-500 py-4">
                  Traffic source data not available yet for this playlist.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {currentReport.trafficSources.slice(0, 8).map((t) => (
                    <div key={t.source} className="flex items-center gap-3 text-xs">
                      <span className="w-36 truncate text-slate-300 font-medium">{t.source}</span>
                      <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full"
                          style={{ width: `${Math.min(100, t.sharePercent)}%` }}
                        />
                      </div>
                      <span className="w-20 text-right text-slate-400">
                        {formatNumber(t.views)}
                      </span>
                      <span className="w-12 text-right font-bold text-slate-200">
                        {t.sharePercent}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Device Types */}
            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-200 mb-4">
                <Monitor className="w-4 h-4 text-indigo-400" />
                <span>Device Breakdown</span>
              </div>
              {!currentReport.deviceTypes?.length ? (
                <div className="text-xs text-slate-500 py-4">
                  Device breakdown not available yet for this playlist.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {currentReport.deviceTypes.map((dev) => (
                    <div key={dev.device} className="flex items-center gap-3 text-xs">
                      <span className="w-32 truncate text-slate-300 font-medium">
                        {dev.device}
                      </span>
                      <div className="flex-1 h-2 bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-indigo-500 rounded-full"
                          style={{ width: `${Math.min(100, dev.sharePercent)}%` }}
                        />
                      </div>
                      <span className="w-20 text-right text-slate-400">
                        {formatNumber(dev.views)}
                      </span>
                      <span className="w-12 text-right font-bold text-slate-200">
                        {dev.sharePercent}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Monthly Trend */}
          {currentReport.monthlyTrend?.length > 1 && (
            <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-200">
                  <TrendingUp className="w-4 h-4 text-cyan-400" />
                  <span>Monthly Views &amp; Watch Time Trend</span>
                </div>
                <span className="text-[11px] text-slate-400">
                  Last {Math.min(18, currentReport.monthlyTrend.length)} active months
                </span>
              </div>
              <div className="flex items-end gap-2 h-36 pt-4">
                {currentReport.monthlyTrend.slice(-18).map((m) => {
                  const pct = Math.max(5, Math.round((m.views / maxTrendViews) * 100));
                  return (
                    <div
                      key={m.month}
                      className="flex-1 flex flex-col items-center gap-1.5 group relative"
                      title={`${m.month}: ${formatNumber(m.views)} views, ${formatNumber(m.watchHours)} watch hrs`}
                    >
                      <div className="text-[10px] font-bold text-slate-400 group-hover:text-cyan-300">
                        {m.views >= 1000 ? `${(m.views / 1000).toFixed(1)}k` : m.views}
                      </div>
                      <div className="w-full bg-slate-800/70 rounded-t-lg h-24 flex items-end overflow-hidden">
                        <div
                          className="w-full bg-gradient-to-t from-cyan-600 to-blue-400 rounded-t-lg transition-all group-hover:from-cyan-400 group-hover:to-blue-300"
                          style={{ height: `${pct}%` }}
                        />
                      </div>
                      <div className="text-[10px] text-slate-500">{m.month.slice(2)}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Individual Video Breakdown Table */}
          <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-4">
              <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                <div>
                  <h2 className="text-sm font-bold text-slate-200">
                    Individual Video Breakdown ({sortedVideos.length})
                  </h2>
                  <p className="text-[11px] text-slate-400">
                    Click any column header to sort
                  </p>
                </div>

                <div className="inline-flex bg-slate-950 p-1 rounded-xl border border-slate-800 gap-1 self-start">
                  <button
                    onClick={() => setBreakdownTab("long")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      breakdownTab === "long"
                        ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>Long Form Videos</span>
                  </button>
                  <button
                    onClick={() => setBreakdownTab("shorts")}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      breakdownTab === "shorts"
                        ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/30"
                        : "text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    <Zap className="w-3.5 h-3.5" />
                    <span>Shorts</span>
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter videos by title…"
                className="px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-slate-200 placeholder-slate-500 w-full md:w-64 focus:outline-none focus:border-cyan-500"
              />
            </div>

            {breakdownLoading && !breakdownReport ? (
              <div className="py-10 flex items-center justify-center gap-2 text-xs text-slate-400">
                <div className="animate-spin rounded-full h-5 w-5 border-t-2 border-b-2 border-cyan-400" />
                <span>Loading {breakdownTab === "shorts" ? "Shorts" : "Long Form Videos"}…</span>
              </div>
            ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    <th className="py-2.5 pr-3">
                      <button
                        onClick={() => toggleSort("title")}
                        className="inline-flex items-center gap-1 hover:text-slate-200"
                      >
                        <span>Video</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-2 text-right">
                      <button
                        onClick={() => toggleSort("publishedAt")}
                        className="inline-flex items-center gap-1 hover:text-slate-200"
                      >
                        <span>Published</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-2 text-right">
                      <button
                        onClick={() => toggleSort("durationSec")}
                        className="inline-flex items-center gap-1 hover:text-slate-200"
                      >
                        <span>Dur</span>
                      </button>
                    </th>
                    <th className="py-2.5 px-2 text-right">
                      <button
                        onClick={() => toggleSort("views")}
                        className="inline-flex items-center gap-1 hover:text-slate-200"
                      >
                        <span>Views</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-2 text-right">
                      <button
                        onClick={() => toggleSort("watchHours")}
                        className="inline-flex items-center gap-1 hover:text-slate-200"
                      >
                        <span>Watch Hrs</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-2 text-right">
                      <button
                        onClick={() => toggleSort("impressions")}
                        className="inline-flex items-center gap-1 hover:text-slate-200"
                      >
                        <span>Impr</span>
                      </button>
                    </th>
                    <th className="py-2.5 px-2 text-right">
                      <button
                        onClick={() => toggleSort("ctr")}
                        className="inline-flex items-center gap-1 hover:text-slate-200"
                      >
                        <span>CTR</span>
                      </button>
                    </th>
                    <th className="py-2.5 px-2 text-right">
                      <button
                        onClick={() => toggleSort("avgViewDurationSec")}
                        className="inline-flex items-center gap-1 hover:text-slate-200"
                      >
                        <span>AVD</span>
                      </button>
                    </th>
                    <th className="py-2.5 px-2 text-right">
                      <button
                        onClick={() => toggleSort("avgViewPercentage")}
                        className="inline-flex items-center gap-1 hover:text-slate-200"
                      >
                        <span>Ret %</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                    <th className="py-2.5 px-2 text-right">
                      <button
                        onClick={() => toggleSort("likes")}
                        className="inline-flex items-center gap-1 hover:text-slate-200"
                      >
                        <span>Likes</span>
                      </button>
                    </th>
                    <th className="py-2.5 px-2 text-right">
                      <button
                        onClick={() => toggleSort("comments")}
                        className="inline-flex items-center gap-1 hover:text-slate-200"
                      >
                        <span>Comm</span>
                      </button>
                    </th>
                    <th className="py-2.5 px-2 text-right">
                      <button
                        onClick={() => toggleSort("shares")}
                        className="inline-flex items-center gap-1 hover:text-slate-200"
                      >
                        <span>Shares</span>
                      </button>
                    </th>
                    <th className="py-2.5 pl-2 text-right">
                      <button
                        onClick={() => toggleSort("engagementRate")}
                        className="inline-flex items-center gap-1 hover:text-slate-200"
                      >
                        <span>Eng %</span>
                        <ArrowUpDown className="w-3 h-3" />
                      </button>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {sortedVideos.map((v) => (
                    <tr key={v.youtubeId} className="hover:bg-slate-800/40 transition-colors">
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2.5 max-w-xs">
                          {v.thumbnailUrl && (
                            <img
                              src={v.thumbnailUrl}
                              alt=""
                              className="w-14 h-8 object-cover rounded-md shrink-0 border border-slate-700/70"
                            />
                          )}
                          <a
                            href={v.url}
                            target="_blank"
                            rel="noreferrer"
                            className="font-semibold text-slate-200 hover:text-cyan-400 line-clamp-2"
                          >
                            {v.title}
                          </a>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-400 whitespace-nowrap">
                        {formatDate(v.publishedAt)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-400 font-mono">
                        {v.durationFormatted}
                      </td>
                      <td className="py-2.5 px-2 text-right font-bold text-slate-100">
                        {formatNumber(v.views)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-300">
                        {formatNumber(v.watchHours)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-300">
                        {v.impressions > 0 ? formatNumber(v.impressions) : "—"}
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-300">
                        {v.ctr != null ? `${v.ctr}%` : "—"}
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-300 font-mono">
                        {v.avgViewDurationFormatted}
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-300">
                        {v.avgViewPercentage}%
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-300">
                        {formatNumber(v.likes)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-300">
                        {formatNumber(v.comments)}
                      </td>
                      <td className="py-2.5 px-2 text-right text-slate-300">
                        {formatNumber(v.shares)}
                      </td>
                      <td className="py-2.5 pl-2 text-right text-cyan-300 font-semibold">
                        {v.engagementRate}%
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
