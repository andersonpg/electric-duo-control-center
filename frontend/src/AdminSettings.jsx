import React, { useState, useEffect } from "react";
import {
  Shield,
  Key,
  Users,
  Database,
  Share2,
  Download,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Sparkles,
  Save,
  Lock,
  UserPlus,
  Play,
  Globe,
  Video,
  Clock,
  Sliders,
  Check,
  Radio,
  ExternalLink,
  Unlink,
  CheckCircle,
  Tag,
  Plus,
  List,
  ChevronLeft,
  ChevronRight,
  Search,
  ArrowLeft,
  FileText,
  Layers,
  Trash2,
  EyeOff,
  DownloadCloud,
  ShieldCheck,
  BookOpen,
  FileSpreadsheet,
} from "lucide-react";

export default function AdminSettings({ currentUser }) {
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [backups, setBackups] = useState([]);
  const [dbSummary, setDbSummary] = useState(null);
  const [activeTab, setActiveTab] = useState("integrations"); // 'integrations' | 'users' | 'models' | 'terms' | 'maintenance'

  // Users State
  const [users, setUsers] = useState([]);
  const [newUserName, setNewUserName] = useState("");
  const [newUserUsername, setNewUserUsername] = useState("");
  const [newUserPassword, setNewUserPassword] = useState("");
  const [passwordUserId, setPasswordUserId] = useState(null);
  const [newPassword, setNewPassword] = useState("");

  // Integrations State
  const [integrations, setIntegrations] = useState({
    youtube_api_key: "",
    youtube_channel_id: "UCuhhyTS-Q66qq-gWrCcTOzg",
    google_client_id: "",
    google_client_secret: "",
    google_client_secret_configured: false,
    gemini_api_key: "",
    wp_site_url: "https://theelectricduo.com",
    wp_username: "patricka",
    wp_application_password: "",
    default_model: "gemini-3.7-flash",
    thinking_mode: "standard",
  });
  const [testResults, setTestResults] = useState({});
  const [testingService, setTestingService] = useState(null);

  // OAuth Status
  const [oauthStatus, setOauthStatus] = useState({
    isConnected: false,
    channelTitle: null,
    redirectUri: "https://cc.theelectricduo.com/api/auth/google/callback",
  });
  const [isDisconnecting, setIsDisconnecting] = useState(false);

  // Models State
  const [models, setModels] = useState([]);

  // Maintenance State
  const [isSyncingCatalog, setIsSyncingCatalog] = useState(false);
  const [catalogSyncMode, setCatalogSyncMode] = useState(null); // 'delta' | 'full'
  const [syncCatalogResult, setSyncCatalogResult] = useState(null);
  const [isPurgingNonPublic, setIsPurgingNonPublic] = useState(false);
  const [purgeNonPublicResult, setPurgeNonPublicResult] = useState(null);
  const [isSyncingDurations, setIsSyncingDurations] = useState(false);
  const [syncDurationResult, setSyncDurationResult] = useState(null);
  const [isExportingCsv, setIsExportingCsv] = useState(false);
  const [exportCsvResult, setExportCsvResult] = useState(null);

  // Category Manager State
  const [isCategoryManagerOpen, setIsCategoryManagerOpen] = useState(false);
  const [catalogVideos, setCatalogVideos] = useState([]);
  const [catalogTotal, setCatalogTotal] = useState(0);
  const [catalogTotalPages, setCatalogTotalPages] = useState(1);
  const [catalogPage, setCatalogPage] = useState(1);
  const [catalogSearch, setCatalogSearch] = useState("");
  const [catalogCategoryFilter, setCatalogCategoryFilter] = useState("all");
  const [isLoadingCatalog, setIsLoadingCatalog] = useState(false);
  const [categories, setCategories] = useState([]);
  const [stagedCategoryChanges, setStagedCategoryChanges] = useState({}); // { [youtubeId]: newCategory }
  const [isSavingCategoryChanges, setIsSavingCategoryChanges] = useState(false);

  // Create Category Modal State
  const [isCreateCategoryModalOpen, setIsCreateCategoryModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatDescription, setNewCatDescription] = useState("");
  const [newCatColor, setNewCatColor] = useState("#06b6d4");
  const [newCatAddToTemplates, setNewCatAddToTemplates] = useState(false);
  const [newCatPromptTemplate, setNewCatPromptTemplate] = useState("");
  const [isCreatingCategory, setIsCreatingCategory] = useState(false);

  // Manual Unlisted Video Add State
  const [unlistedInput, setUnlistedInput] = useState("");
  const [isAddingUnlisted, setIsAddingUnlisted] = useState(false);
  const [unlistedResult, setUnlistedResult] = useState(null);

  // EV Terms Registry & Title Prompt State
  const [terms, setTerms] = useState([]);
  const [loadingTerms, setLoadingTerms] = useState(false);
  const [termsSearch, setTermsSearch] = useState("");
  const [termsCategoryFilter, setTermsCategoryFilter] = useState("all");
  const [newTermCat, setNewTermCat] = useState("vehicles");
  const [newTermCorrect, setNewTermCorrect] = useState("");
  const [newTermWrong, setNewTermWrong] = useState("");
  const [isAddingTerm, setIsAddingTerm] = useState(false);

  // Title Prompt Settings State
  const [promptInstructions, setPromptInstructions] = useState("");
  const [thumbnailInstructions, setThumbnailInstructions] = useState("");
  const [descriptionInstructions, setDescriptionInstructions] = useState("");
  const [chapterInstructions, setChapterInstructions] = useState("");
  const [competitorInstructions, setCompetitorInstructions] = useState("");
  const [channelHealthInstructions, setChannelHealthInstructions] = useState("");
  const [auditInstructions, setAuditInstructions] = useState("");
  const [activePromptTab, setActivePromptTab] = useState("competitor"); // 'competitor' | 'channel_health' | 'audit' | 'instructions' | 'thumbnail' | 'description' | 'chapter'
  const [loadingPrompt, setLoadingPrompt] = useState(false);
  const [isSavingPrompt, setIsSavingPrompt] = useState(false);
  const [promptLastUpdated, setPromptLastUpdated] = useState("");

  // Gemini Connection Test Modal
  const [geminiSuccessModal, setGeminiSuccessModal] = useState({ isOpen: false, model: "", latency: 0, message: "" });

  // Feedback Toast
  const [toast, setToast] = useState(null);

  const showToast = (msg, type = "success") => {
    setToast(msg);
    setTimeout(() => setToast(null), 4000);
  };

  useEffect(() => {
    fetchUsers();
    fetchIntegrations();
    fetchModels();
    fetchOAuthStatus();
    fetchPromptSettings();

    // Check for OAuth query params
    const params = new URLSearchParams(window.location.search);
    if (params.get("oauth_success")) {
      showToast("Connected to YouTube Analytics & Google OAuth successfully!");
      window.history.replaceState({}, document.title, window.location.pathname);
      fetchOAuthStatus();
    } else if (params.get("oauth_error")) {
      showToast("OAuth Error: " + params.get("oauth_error"), "error");
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "maintenance") {
      loadBackups();
    }
    if (activeTab === "terms") {
      fetchTerms();
    }
    if (activeTab === "terms" || activeTab === "models") {
      fetchPromptSettings();
    }
  }, [activeTab]);

  const fetchUsers = async () => {
    try {
      const res = await fetch("/api/admin/users", { credentials: "same-origin" });
      if (res.ok) {
        const data = await res.json();
        setUsers(Array.isArray(data) ? data : []);
      }
    } catch (e) {}
  };

  const fetchIntegrations = async () => {
    try {
      const res = await fetch("/api/admin/integrations", { credentials: "same-origin" });
      if (res.ok) {
        const data = await res.json();
        setIntegrations((prev) => ({ ...prev, ...data, google_client_secret: "" }));
      }
    } catch (e) {}
  };

  const fetchOAuthStatus = async () => {
    try {
      const res = await fetch("/api/admin/oauth-status", { credentials: "same-origin" });
      if (res.ok) {
        const data = await res.json();
        setOauthStatus(data);
      }
    } catch (e) {}
  };

  const fetchModels = async () => {
    try {
      const res = await fetch("/api/models", { credentials: "same-origin" });
      if (res.ok) {
        const data = await res.json();
        setModels(Array.isArray(data) ? data : []);
      }
    } catch (e) {}
  };

  const handleSaveIntegrations = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch("/api/admin/integrations", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(integrations),
      });
      if (res.ok) {
        showToast("Integrations & API settings saved successfully.");
        fetchIntegrations();
        fetchOAuthStatus();
      } else {
        showToast("Failed to save settings.", "error");
      }
    } catch (err) {
      showToast("Error saving settings: " + err.message, "error");
    }
  };

  const [isRefreshingModels, setIsRefreshingModels] = useState(false);

  const handleRefreshModels = async () => {
    setIsRefreshingModels(true);
    try {
      const res = await fetch("/api/models/refresh", {
        method: "POST",
        credentials: "same-origin",
      });
      const data = await res.json();
      if (res.ok && data.models) {
        setModels(data.models);
        showToast(`Refreshed ${data.models.length} active models from Google AI Studio`);
      } else {
        showToast(data.error || "Failed to refresh models", "error");
      }
    } catch (e) {
      showToast("Failed to refresh models: " + e.message, "error");
    } finally {
      setIsRefreshingModels(false);
    }
  };

  const handleTestConnection = async (service) => {
    setTestingService(service);
    setTestResults((prev) => ({ ...prev, [service]: null }));

    try {
      const res = await fetch("/api/admin/test-connection", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ service }),
      });
      const data = await res.json();

      if (res.ok && data.ok) {
        setTestResults((prev) => ({
          ...prev,
          [service]: { ok: true, message: data.message },
        }));
        if (service === "gemini") {
          setGeminiSuccessModal({
            isOpen: true,
            model: data.model || "gemini-3.8-flash",
            latency: data.latency,
            message: data.message,
          });
        }
      } else {
        setTestResults((prev) => ({
          ...prev,
          [service]: { ok: false, error: data.error || data.message || "Connection failed." },
        }));
      }
    } catch (err) {
      setTestResults((prev) => ({
        ...prev,
        [service]: { ok: false, error: err.message },
      }));
    } finally {
      setTestingService(null);
    }
  };

  const handleDisconnectOAuth = async () => {
    if (!confirm("Are you sure you want to disconnect YouTube Analytics OAuth?")) return;
    setIsDisconnecting(true);
    try {
      const res = await fetch("/api/auth/google/disconnect", {
        method: "POST",
        credentials: "same-origin",
      });
      if (res.ok) {
        showToast("YouTube Analytics disconnected.");
        fetchOAuthStatus();
      }
    } catch (e) {
      showToast("Error disconnecting: " + e.message, "error");
    } finally {
      setIsDisconnecting(false);
    }
  };

  const handleCreateUser = async (e) => {
    e.preventDefault();
    if (!newUserName || !newUserUsername || !newUserPassword) return;

    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newUserName,
          username: newUserUsername,
          password: newUserPassword,
        }),
      });
      if (res.ok) {
        showToast(`User "${newUserName}" created successfully.`);
        setNewUserName("");
        setNewUserUsername("");
        setNewUserPassword("");
        fetchUsers();
      } else {
        const data = await res.json();
        showToast(data.error || "Failed to create user.", "error");
      }
    } catch (err) {
      showToast("Error creating user: " + err.message, "error");
    }
  };

  const handleUpdatePassword = async (userId) => {
    if (!newPassword) return;
    try {
      const res = await fetch("/api/admin/users/password", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, newPassword }),
      });
      if (res.ok) {
        showToast("Password updated successfully.");
        setPasswordUserId(null);
        setNewPassword("");
      }
    } catch (err) {
      showToast("Error updating password: " + err.message, "error");
    }
  };

  const handleSyncCatalog = async (mode = "delta") => {
    setIsSyncingCatalog(true);
    setCatalogSyncMode(mode);
    setSyncCatalogResult(null);

    try {
      const res = await fetch("/api/catalog/sync", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode }),
      });
      const data = await res.json();

      if (data.success) {
        const newCount = data.newCount || 0;
        const total = data.totalProcessed || 0;
        const removed = data.removedCount || 0;
        let msg = `Catalog sync complete (${mode === "delta" ? "Delta Sync" : "Full Library Sync"}): ${newCount} new published video${newCount === 1 ? "" : "s"} added (${total} checked).`;
        if (removed > 0) {
          msg += ` Removed ${removed} unlisted/private video${removed === 1 ? "" : "s"}.`;
        }
        setSyncCatalogResult({
          ok: true,
          message: msg,
          newCount,
          total,
          removed,
          newVideos: data.newVideos || [],
          isScraped: data.isScraped,
        });
        showToast(
          newCount > 0
            ? `Added ${newCount} new published video${newCount === 1 ? "" : "s"} to catalog!`
            : "Catalog is up-to-date! No new videos found."
        );
      } else {
        setSyncCatalogResult({ ok: false, error: data.error || "Catalog sync failed." });
        showToast("Catalog sync failed: " + (data.error || "Unknown error"), "error");
      }
    } catch (err) {
      setSyncCatalogResult({ ok: false, error: err.message });
      showToast("Catalog sync error: " + err.message, "error");
    } finally {
      setIsSyncingCatalog(false);
      setCatalogSyncMode(null);
    }
  };

  const handlePurgeNonPublic = async () => {
    if (!confirm("This will audit all videos in the database against YouTube and permanently remove any unlisted, private, or deleted videos so only published videos remain. Proceed?")) {
      return;
    }

    setIsPurgingNonPublic(true);
    setPurgeNonPublicResult(null);

    try {
      const res = await fetch("/api/catalog/purge-non-public", {
        method: "POST",
        credentials: "same-origin",
      });
      const data = await res.json();

      if (data.success) {
        const removed = data.removedCount || 0;
        const checked = data.checked || 0;
        const msg = removed > 0
          ? `Public video audit complete: Purged ${removed} unlisted/private/deleted video${removed === 1 ? "" : "s"} out of ${checked} checked.`
          : `Public video audit complete: All ${checked} catalog videos are verified public and published! 0 non-public videos found.`;
        
        setPurgeNonPublicResult({
          ok: true,
          message: msg,
          removedCount: removed,
          checked,
          removedVideos: data.removedVideos || [],
          method: data.method,
        });
        showToast(removed > 0 ? `Purged ${removed} non-public videos.` : "All catalog videos verified public!", "success");
      } else {
        setPurgeNonPublicResult({ ok: false, error: data.error || "Purge failed." });
        showToast("Purge error: " + (data.error || "Failed to audit non-public videos."), "error");
      }
    } catch (err) {
      setPurgeNonPublicResult({ ok: false, error: err.message });
      showToast("Purge error: " + err.message, "error");
    } finally {
      setIsPurgingNonPublic(false);
    }
  };

  const handleSyncDurations = async () => {
    setIsSyncingDurations(true);
    setSyncDurationResult(null);

    try {
      const res = await fetch("/api/catalog/sync-durations", {
        method: "POST",
        credentials: "same-origin",
      });
      const data = await res.json();

      if (data.success) {
        setSyncDurationResult(`Successfully updated exact real durations for ${data.updated} / ${data.total} catalog videos.`);
        showToast(`Backfilled ${data.updated} exact video durations.`);
      } else {
        setSyncDurationResult("Error: " + (data.error || "Failed to backfill durations."));
      }
    } catch (err) {
      setSyncDurationResult("Error: " + err.message);
    } finally {
      setIsSyncingDurations(false);
    }
  };

  const handleExportLongFormCsv = async () => {
    setIsExportingCsv(true);
    setExportCsvResult(null);

    try {
      const res = await fetch("/api/catalog/export-longform-csv", {
        credentials: "same-origin",
      });

      if (!res.ok) {
        let errMsg = "Failed to export CSV.";
        try {
          const errData = await res.json();
          if (errData?.error) errMsg = errData.error;
        } catch {
          // not json
        }
        throw new Error(errMsg);
      }

      const totalCount = res.headers.get("X-Total-Count");
      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      const dateStr = new Date().toISOString().slice(0, 10);
      a.download = `electric-duo-videos-over-4min-${dateStr}.csv`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      const countMsg = totalCount ? ` (${totalCount} videos)` : "";
      setExportCsvResult({
        ok: true,
        message: `Successfully retrieved and exported published videos over 4 minutes to CSV${countMsg}.`,
      });
      showToast(`Exported ${totalCount || "all"} published videos (>4m) to CSV.`);
    } catch (err) {
      setExportCsvResult({ ok: false, error: err.message });
      showToast("CSV export error: " + err.message, "error");
    } finally {
      setIsExportingCsv(false);
    }
  };

  // Fetch Categories for dropdowns
  const fetchCategories = async () => {
    try {
      const res = await fetch("/api/channel-health/categories", { credentials: "same-origin" });
      if (res.ok) {
        const data = await res.json();
        const sorted = Array.isArray(data)
          ? [...data].sort((a, b) => (a.name || "").localeCompare(b.name || "", undefined, { sensitivity: "base" }))
          : [];
        setCategories(sorted);
      }
    } catch (e) {
      console.error("Error fetching categories:", e);
    }
  };

  // Fetch paginated videos for Category Manager
  const fetchCatalogVideos = async (page = 1, search = catalogSearch, category = catalogCategoryFilter) => {
    setIsLoadingCatalog(true);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "50",
        search: search || "",
        category: category !== "all" ? category : "",
      });

      const res = await fetch(`/api/channel-health/video-catalog?${params.toString()}`, { credentials: "same-origin" });
      if (res.ok) {
        const data = await res.json();
        setCatalogVideos(data.videos || []);
        setCatalogTotal(data.total || 0);
        setCatalogTotalPages(data.totalPages || 1);
        setCatalogPage(data.page || 1);
      }
    } catch (e) {
      console.error("Error fetching video catalog:", e);
      showToast("Failed to load videos.", "error");
    } finally {
      setIsLoadingCatalog(false);
    }
  };

  const handleOpenCategoryManager = () => {
    setIsCategoryManagerOpen(true);
    setStagedCategoryChanges({});
    fetchCategories();
    fetchCatalogVideos(1, "", "all");
  };

  const handleCategorySelectChange = (youtubeId, newCategory) => {
    setStagedCategoryChanges((prev) => ({
      ...prev,
      [youtubeId]: newCategory,
    }));
  };

  const handleSaveBatchCategories = async () => {
    const changeKeys = Object.keys(stagedCategoryChanges);
    if (changeKeys.length === 0) {
      showToast("No category changes to save.", "info");
      return;
    }

    setIsSavingCategoryChanges(true);
    try {
      const updates = changeKeys.map((yId) => ({
        youtubeId: yId,
        category: stagedCategoryChanges[yId],
      }));

      const res = await fetch("/api/channel-health/batch-override-categories", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ updates }),
      });

      const data = await res.json();
      if (data.success) {
        showToast(`Saved category updates for ${data.count} video${data.count === 1 ? "" : "s"}!`);
        // Update local catalogVideos state
        setCatalogVideos((prev) =>
          prev.map((v) => {
            if (stagedCategoryChanges[v.youtube_id]) {
              return { ...v, content_type: stagedCategoryChanges[v.youtube_id] };
            }
            return v;
          })
        );
        setStagedCategoryChanges({});
      } else {
        showToast(data.error || "Failed to save category updates.", "error");
      }
    } catch (err) {
      showToast("Error saving category updates: " + err.message, "error");
    } finally {
      setIsSavingCategoryChanges(false);
    }
  };

  const handleCreateNewCategory = async (e) => {
    e.preventDefault();
    if (!newCatName || !newCatName.trim()) return;

    setIsCreatingCategory(true);
    try {
      const res = await fetch("/api/channel-health/categories", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newCatName.trim(),
          description: newCatDescription.trim(),
          color: newCatColor,
          addToTemplates: newCatAddToTemplates,
          promptTemplate: newCatPromptTemplate,
        }),
      });

      const data = await res.json();
      if (data.success) {
        showToast(`Category "${newCatName.trim()}" created!${newCatAddToTemplates ? " (Added to Article Generator templates)" : ""}`);
        setNewCatName("");
        setNewCatDescription("");
        setNewCatColor("#06b6d4");
        setNewCatAddToTemplates(false);
        setNewCatPromptTemplate("");
        setIsCreateCategoryModalOpen(false);
        fetchCategories();
      } else {
        showToast(data.error || "Failed to create category.", "error");
      }
    } catch (err) {
      showToast("Error creating category: " + err.message, "error");
    } finally {
      setIsCreatingCategory(false);
    }
  };

  const fetchTerms = async () => {
    setLoadingTerms(true);
    try {
      const res = await fetch("/api/terms", { credentials: "same-origin" });
      if (res.ok) {
        const data = await res.json();
        setTerms(Array.isArray(data) ? data : []);
      }
    } catch (e) {
    } finally {
      setLoadingTerms(false);
    }
  };

  const fetchPromptSettings = async () => {
    setLoadingPrompt(true);
    try {
      const res = await fetch("/api/title-prompt-settings", { credentials: "same-origin" });
      if (res.ok) {
        const data = await res.json();
        setPromptInstructions(data.instructions || "");
        setThumbnailInstructions(data.thumbnail_instructions || "");
        setDescriptionInstructions(data.description_instructions || "");
        setChapterInstructions(data.chapter_instructions || "");
        setCompetitorInstructions(data.competitor_instructions || "");
        setChannelHealthInstructions(data.channel_health_instructions || "");
        setAuditInstructions(data.audit_instructions || "");
        setPromptLastUpdated(data.updated_at || "");
      }
    } catch (e) {
    } finally {
      setLoadingPrompt(false);
    }
  };

  const handleAddUnlisted = async (e) => {
    e?.preventDefault();
    if (!unlistedInput.trim()) return;
    setIsAddingUnlisted(true);
    setUnlistedResult(null);
    try {
      const res = await fetch("/api/admin/add-unlisted", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ urlOrId: unlistedInput.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        setUnlistedResult({ ok: true, video: data.video, message: data.message });
        setUnlistedInput("");
        showToast(data.message || "Unlisted video added successfully!", "success");
      } else {
        setUnlistedResult({ ok: false, error: data.error || "Failed to add unlisted video" });
        showToast(data.error || "Failed to add unlisted video", "error");
      }
    } catch (e) {
      setUnlistedResult({ ok: false, error: e.message });
      showToast(e.message, "error");
    } finally {
      setIsAddingUnlisted(false);
    }
  };

  const handleAddTerm = async (e) => {
    e?.preventDefault();
    if (!newTermCorrect.trim() || !newTermWrong.trim()) return;
    setIsAddingTerm(true);
    try {
      const res = await fetch("/api/terms", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: newTermCat,
          term: newTermCorrect.trim(),
          variant: newTermWrong.trim(),
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(`Added variant "${newTermWrong.trim()}" for "${newTermCorrect.trim()}"!`, "success");
        setNewTermCorrect("");
        setNewTermWrong("");
        fetchTerms();
      } else {
        showToast(data.error || "Failed to add term", "error");
      }
    } catch (e) {
      showToast(e.message, "error");
    } finally {
      setIsAddingTerm(false);
    }
  };

  const handleRemoveVariant = async (category, term, variant) => {
    if (!confirm(`Are you sure you want to remove variant "${variant}" for "${term}"?`)) return;
    try {
      const res = await fetch("/api/terms", {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, term, variant }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast(`Removed variant "${variant}"!`, "success");
        fetchTerms();
      } else {
        showToast(data.error || "Failed to remove variant", "error");
      }
    } catch (e) {
      showToast(e.message, "error");
    }
  };

  const handleSavePromptSettings = async (e) => {
    e?.preventDefault();
    setIsSavingPrompt(true);
    try {
      const res = await fetch("/api/title-prompt-settings", {
        method: "PUT",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          instructions: promptInstructions,
          thumbnail_instructions: thumbnailInstructions,
          description_instructions: descriptionInstructions,
          chapter_instructions: chapterInstructions,
          competitor_instructions: competitorInstructions,
          channel_health_instructions: channelHealthInstructions,
          audit_instructions: auditInstructions,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        showToast("Prompt instructions saved successfully!", "success");
        setPromptLastUpdated(data.updated_at || new Date().toISOString());
      } else {
        showToast(data.error || "Failed to save prompt settings", "error");
      }
    } catch (e) {
      showToast(e.message, "error");
    } finally {
      setIsSavingPrompt(false);
    }
  };

  const handleResetPromptToDefault = async (promptKey) => {
    try {
      const res = await fetch("/api/title-prompt-settings/defaults", { credentials: "same-origin" });
      if (res.ok) {
        const defaults = await res.json();
        if (promptKey === "competitor" && defaults.competitor_instructions) {
          setCompetitorInstructions(defaults.competitor_instructions);
          showToast("Competitor instructions restored to default (click Save to persist)", "info");
        } else if (promptKey === "channel_health" && defaults.channel_health_instructions) {
          setChannelHealthInstructions(defaults.channel_health_instructions);
          showToast("Channel health instructions restored to default (click Save to persist)", "info");
        } else if (promptKey === "audit" && defaults.audit_instructions) {
          setAuditInstructions(defaults.audit_instructions);
          showToast("Video audit instructions restored to default (click Save to persist)", "info");
        } else if (promptKey === "instructions" && defaults.instructions) {
          setPromptInstructions(defaults.instructions);
          showToast("Title prompt instructions restored to default (click Save to persist)", "info");
        } else if (promptKey === "thumbnail" && defaults.thumbnail_instructions) {
          setThumbnailInstructions(defaults.thumbnail_instructions);
          showToast("Thumbnail instructions restored to default (click Save to persist)", "info");
        } else if (promptKey === "description" && defaults.description_instructions) {
          setDescriptionInstructions(defaults.description_instructions);
          showToast("Description instructions restored to default (click Save to persist)", "info");
        } else if (promptKey === "chapter" && defaults.chapter_instructions) {
          setChapterInstructions(defaults.chapter_instructions);
          showToast("Chapter instructions restored to default (click Save to persist)", "info");
        }
      }
    } catch (e) {
      showToast("Could not load default prompt instructions", "error");
    }
  };

  const filteredTerms = terms.filter((t) => {
    if (termsCategoryFilter !== "all" && t.category !== termsCategoryFilter) return false;
    const termStr = t.correct || t.term || "";
    const variantsArr = t.wrong || t.variants || [];
    if (termsSearch.trim()) {
      const q = termsSearch.toLowerCase();
      const matchTerm = termStr.toLowerCase().includes(q);
      const matchVariant = variantsArr.some((v) => v.toLowerCase().includes(q));
      return matchTerm || matchVariant;
    }
    return true;
  });

  const loadBackups = async () => {
    try {
      const res = await fetch("/api/admin/database/backups", { credentials: "same-origin" });
      if (res.ok) setBackups(await res.json());
    } catch (e) {
      /* non-fatal */
    }
  };

  const loadDbSummary = async () => {
    try {
      const res = await fetch("/api/admin/database/describe", { credentials: "same-origin" });
      if (res.ok) setDbSummary(await res.json());
      else showToast("Could not read database contents.", "error");
    } catch (e) {
      showToast("Could not read database contents: " + e.message, "error");
    }
  };

  const handleCreateBackup = async (shareable) => {
    setIsBackingUp(true);
    try {
      const res = await fetch("/api/admin/database/backup", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ shareable }),
      });
      const data = await res.json();
      if (data.success) {
        showToast(`Backup created: ${data.filename} (${data.size})`, "success");
        loadBackups();
      } else {
        showToast("Backup failed: " + (data.error || "unknown error"), "error");
      }
    } catch (e) {
      showToast("Backup failed: " + e.message, "error");
    } finally {
      setIsBackingUp(false);
    }
  };

  const handleDeleteBackup = async (filename) => {
    if (!confirm(`Permanently delete backup "${filename}"?`)) return;
    try {
      const res = await fetch(`/api/admin/database/backups/${encodeURIComponent(filename)}`, {
        method: "DELETE",
        credentials: "same-origin",
      });
      if (res.ok) {
        showToast("Backup deleted.");
        loadBackups();
      }
    } catch (e) {
      showToast("Could not delete backup: " + e.message, "error");
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-6 py-8 flex flex-col gap-6 font-sans text-slate-100">
      {/* Masthead Header */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 sm:p-8 backdrop-blur-xl shadow-xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center text-slate-950 shadow-md shadow-cyan-500/20 shrink-0">
            <Shield className="w-5 h-5 fill-current" />
          </div>
          <div>
            <div className="text-[11px] font-bold uppercase tracking-widest text-cyan-400">
              The Electric Duo · Command Center
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight text-white">
              Admin & System Settings
            </h2>
          </div>
        </div>
        <p className="text-slate-400 text-xs sm:text-sm mt-3 leading-relaxed">
          Manage user accounts, connect YouTube Analytics via Google OAuth 2.0 to stream live Studio retention curves, configure Gemini 3.7 Flash, manage deterministic EV vocabulary rules, and run catalog maintenance tools.
        </p>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-800 pb-3">
        {[
          { id: "integrations", label: "API Keys & Integrations", icon: Key },
          { id: "models", label: "AI Models & Prompts", icon: Sparkles },
          { id: "users", label: "User Accounts", icon: Users },
          { id: "terms", label: "EV Terms Registry", icon: BookOpen },
          { id: "maintenance", label: "Catalog Maintenance", icon: Database },
        ].map((t) => {
          const Icon = t.icon;
          const isActive = activeTab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all ${
                isActive
                  ? "bg-cyan-500/10 border border-cyan-500/40 text-cyan-300 shadow-md shadow-cyan-500/10"
                  : "bg-slate-900/60 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800"
              }`}
            >
              <Icon className="w-4 h-4 text-cyan-400" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: API KEYS & INTEGRATIONS */}
      {activeTab === "integrations" && (
        <form onSubmit={handleSaveIntegrations} className="flex flex-col gap-6">
          {/* YouTube Analytics API (Google OAuth 2.0) */}
          <div className="bg-gradient-to-br from-slate-900/90 to-slate-950 border border-cyan-500/30 rounded-3xl p-6 sm:p-7 shadow-xl shadow-cyan-950/20">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4 mb-5">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400">
                  <Radio className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center gap-2 flex-wrap">
                    YouTube Analytics API (Google OAuth 2.0)
                    {oauthStatus.tokenExpired && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/40 text-[10px] font-bold text-rose-300 uppercase tracking-wider">
                        <AlertTriangle className="w-3 h-3 text-rose-400" /> Session Expired (invalid_grant)
                      </span>
                    )}
                    {oauthStatus.isConnected && (
                      oauthStatus.hasCaptionScope === false ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/40 text-[10px] font-bold text-amber-400 uppercase tracking-wider">
                          <AlertTriangle className="w-3 h-3" /> Missing Caption Scope
                        </span>
                      ) : oauthStatus.hasCaptionScope === null ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-slate-800 border border-slate-700 text-[10px] font-bold text-slate-300 uppercase tracking-wider">
                          <CheckCircle className="w-3 h-3 text-slate-400" /> Connected (Scope Unknown)
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/40 text-[10px] font-bold text-emerald-400 uppercase tracking-wider">
                          <CheckCircle className="w-3 h-3" /> Live Studio Connected
                        </span>
                      )
                    )}
                  </h3>
                  <div className="text-xs text-slate-400 mt-0.5">
                    Pulls ground-truth retention curves, live impressions, true CTR, and traffic sources directly from YouTube Studio.
                  </div>
                  {oauthStatus.tokenExpired && (
                    <div className="mt-2.5 p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-rose-200 text-xs flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <div className="leading-relaxed">
                        <strong>OAuth Session Expired (<code className="px-1 py-0.5 rounded bg-slate-900 font-mono text-[11px] text-rose-300">invalid_grant</code>):</strong>{" "}
                        {oauthStatus.oauthError || "Your Google refresh token expired or was revoked. Click 'Reconnect with Google' to restore Channel Health, Video Audits, and Reach sync."}{" "}
                        <span className="text-slate-300/90">
                          (Note: If your Google Cloud OAuth Consent Screen is in <b>Testing</b> mode, Google expires tokens every 7 days — publish it to <b>In production</b> in Google Cloud Console to prevent recurring expirations.)
                        </span>
                      </div>
                    </div>
                  )}
                  {oauthStatus.isConnected && oauthStatus.hasCaptionScope === false && (
                    <div className="mt-2.5 p-2.5 rounded-xl bg-amber-950/50 border border-amber-500/40 text-amber-200 text-xs flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <div className="leading-relaxed">
                        <strong>Warning:</strong> Caption upload and download will fail because the current Google connection lacks the <code className="px-1 py-0.5 rounded bg-slate-900 font-mono text-[11px] text-amber-300">youtube.force-ssl</code> permission. Please disconnect and reconnect your channel to grant the missing permission.
                      </div>
                    </div>
                  )}
                  {oauthStatus.isConnected && oauthStatus.hasCaptionScope === null && (
                    <div className="mt-2.5 p-2.5 rounded-xl bg-slate-900/60 border border-slate-700/60 text-slate-300 text-xs flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                      <div className="leading-relaxed">
                        <strong>Scope Unknown:</strong> Stored OAuth token does not include a scope list. If caption operations fail with permission errors, disconnect and reconnect to refresh scopes.
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {oauthStatus.isConnected ? (
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href="/api/auth/google?returnTo=admin"
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition-colors"
                    title="Re-authorize Google OAuth tokens and scopes"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Reconnect</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleDisconnectOAuth}
                    disabled={isDisconnecting}
                    className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-950/40 hover:bg-red-950/70 border border-red-500/30 text-red-300 text-xs font-semibold transition-colors"
                  >
                    <Unlink className="w-3.5 h-3.5" />
                    <span>Disconnect Channel</span>
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href="/api/auth/google?returnTo=admin"
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-400 hover:to-rose-500 text-white text-xs font-bold shadow-md shadow-red-500/20 transition-all"
                  >
                    <Video className="w-4 h-4" />
                    <span>{oauthStatus.tokenExpired ? "Reconnect with Google" : "Sign in with Google & Connect"}</span>
                  </a>
                  {oauthStatus.hasStoredTokens && (
                    <button
                      type="button"
                      onClick={handleDisconnectOAuth}
                      disabled={isDisconnecting}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-slate-400 hover:text-slate-200 text-xs font-semibold transition-colors"
                      title="Clear expired OAuth tokens"
                    >
                      <Unlink className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* OAuth Credentials Inputs */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Google OAuth Client ID
                </label>
                <input
                  type="text"
                  placeholder="e.g. 123456789-abcdefg.apps.googleusercontent.com"
                  value={integrations.google_client_id || ""}
                  onChange={(e) => setIntegrations({ ...integrations, google_client_id: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700/80 text-xs text-slate-100 font-mono focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Google OAuth Client Secret
                </label>
                <input
                  type="password"
                  placeholder={integrations.google_client_secret_configured ? "••••••••••••••••••••••• (Configured)" : "Enter Client Secret (e.g. GOCSPX-...)"}
                  value={integrations.google_client_secret || ""}
                  onChange={(e) => setIntegrations({ ...integrations, google_client_secret: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700/80 text-xs text-slate-100 font-mono focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            {/* Redirect URI Info Helper */}
            <div className="mt-4 p-3.5 rounded-xl bg-slate-950/80 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
              <div className="text-slate-400">
                <span className="font-semibold text-slate-200">Authorized Redirect URI</span> (Add to Google Cloud Console):
              </div>
              <code className="text-cyan-300 font-mono bg-slate-900 px-2.5 py-1 rounded-lg border border-slate-700 text-[11px] select-all">
                {oauthStatus.redirectUri || "https://cc.theelectricduo.com/api/auth/google/callback"}
              </code>
            </div>
          </div>

          {/* YouTube Data API v3 */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Video className="w-5 h-5 text-red-500" />
                <h3 className="text-sm font-bold text-white">YouTube Data API v3 (Public Catalog)</h3>
              </div>
              <button
                type="button"
                onClick={() => handleTestConnection("youtube")}
                disabled={testingService === "youtube"}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-semibold border border-slate-700 transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${testingService === "youtube" ? "animate-spin" : ""}`} />
                <span>Test YouTube API</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">YouTube API Key</label>
                <input
                  type="password"
                  placeholder={integrations.youtube_api_key_configured ? "••••••••••••••••••••••• (Configured)" : "Enter API Key"}
                  value={integrations.youtube_api_key}
                  onChange={(e) => setIntegrations({ ...integrations, youtube_api_key: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700/80 text-xs text-slate-100 font-mono focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">YouTube Channel ID</label>
                <input
                  type="text"
                  value={integrations.youtube_channel_id}
                  onChange={(e) => setIntegrations({ ...integrations, youtube_channel_id: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700/80 text-xs text-slate-100 font-mono focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            {testResults.youtube && (
              <div className={`mt-4 p-3 rounded-xl text-xs font-medium border flex items-center gap-2 ${
                testResults.youtube.ok ? "bg-emerald-950/60 border-emerald-500/30 text-emerald-300" : "bg-red-950/60 border-red-500/30 text-red-300"
              }`}>
                {testResults.youtube.ok ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                <span>{testResults.youtube.message || testResults.youtube.error}</span>
              </div>
            )}
          </div>

          {/* Google Gemini AI API */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-cyan-400" />
                <h3 className="text-sm font-bold text-white">Google Gemini AI Studio</h3>
              </div>
              <button
                type="button"
                onClick={() => handleTestConnection("gemini")}
                disabled={testingService === "gemini"}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-semibold border border-slate-700 transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${testingService === "gemini" ? "animate-spin" : ""}`} />
                <span>Test Gemini API</span>
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">Gemini API Key</label>
              <input
                type="password"
                placeholder={integrations.gemini_api_key_configured ? "••••••••••••••••••••••• (Configured)" : "Enter Gemini API Key (AIzaSy...)"}
                value={integrations.gemini_api_key}
                onChange={(e) => setIntegrations({ ...integrations, gemini_api_key: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700/80 text-xs text-slate-100 font-mono focus:outline-none focus:border-cyan-500"
              />
            </div>

            {testResults.gemini && (
              <div className={`mt-4 p-3 rounded-xl text-xs font-medium border flex items-center gap-2 ${
                testResults.gemini.ok ? "bg-emerald-950/60 border-emerald-500/30 text-emerald-300" : "bg-red-950/60 border-red-500/30 text-red-300"
              }`}>
                {testResults.gemini.ok ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                <span>{testResults.gemini.message || testResults.gemini.error}</span>
              </div>
            )}
          </div>

          {/* WordPress REST API */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3 mb-4">
              <div className="flex items-center gap-2">
                <Globe className="w-5 h-5 text-blue-400" />
                <h3 className="text-sm font-bold text-white">WordPress REST API & Publishing</h3>
              </div>
              <button
                type="button"
                onClick={() => handleTestConnection("wordpress")}
                disabled={testingService === "wordpress"}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-semibold border border-slate-700 transition-colors"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${testingService === "wordpress" ? "animate-spin" : ""}`} />
                <span>Test WordPress Connection</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Site URL</label>
                <input
                  type="text"
                  value={integrations.wp_site_url}
                  onChange={(e) => setIntegrations({ ...integrations, wp_site_url: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700/80 text-xs text-slate-100 font-mono focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Username</label>
                <input
                  type="text"
                  value={integrations.wp_username}
                  onChange={(e) => setIntegrations({ ...integrations, wp_username: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700/80 text-xs text-slate-100 font-mono focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">Application Password</label>
                <input
                  type="password"
                  placeholder={integrations.wp_password_configured ? "••••••••••••••••••••••• (Configured)" : "Enter 24-character App Password"}
                  value={integrations.wp_application_password}
                  onChange={(e) => setIntegrations({ ...integrations, wp_application_password: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700/80 text-xs text-slate-100 font-mono focus:outline-none focus:border-cyan-500"
                />
              </div>
            </div>

            {testResults.wordpress && (
              <div className={`mt-4 p-3 rounded-xl text-xs font-medium border flex items-center gap-2 ${
                testResults.wordpress.ok ? "bg-emerald-950/60 border-emerald-500/30 text-emerald-300" : "bg-red-950/60 border-red-500/30 text-red-300"
              }`}>
                {testResults.wordpress.ok ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                <span>{testResults.wordpress.message || testResults.wordpress.error}</span>
              </div>
            )}
          </div>

          {/* Submit Button */}
          <div className="flex justify-end">
            <button
              type="submit"
              className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-lg shadow-cyan-500/20 transition-all"
            >
              <Save className="w-4 h-4" />
              <span>Save All Integration Settings</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: AI MODELS & PROMPTS */}
      {activeTab === "models" && (
        <div className="flex flex-col gap-6">
          <form onSubmit={handleSaveIntegrations} className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 flex flex-col gap-6">
            <div>
              <h3 className="text-base font-bold text-white mb-1">Gemini AI Model Selector</h3>
              <p className="text-xs text-slate-400">
                Select the primary Google Gemini model used across Article Generator and Video Audit diagnostics.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="block text-xs font-semibold text-slate-300">Default Gemini Model</label>
                  <button
                    type="button"
                    onClick={handleRefreshModels}
                    disabled={isRefreshingModels}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[11px] font-semibold border border-slate-700 transition-colors"
                    title="Query Google AI Studio live for available models"
                  >
                    <RefreshCw className={`w-3 h-3 ${isRefreshingModels ? "animate-spin" : ""}`} />
                    <span>Refresh Models from AI Studio</span>
                  </button>
                </div>
                <select
                  value={integrations.default_model}
                  onChange={(e) => setIntegrations({ ...integrations, default_model: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700/80 text-xs text-slate-100 font-medium focus:outline-none focus:border-cyan-500"
                >
                  {models.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">Thinking / Reasoning Depth</label>
                <select
                  value={integrations.thinking_mode}
                  onChange={(e) => setIntegrations({ ...integrations, thinking_mode: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-700/80 text-xs text-slate-100 font-medium focus:outline-none focus:border-cyan-500"
                >
                  <option value="standard">Standard (Sub-2s latency · Optimized for publishing speed)</option>
                  <option value="extended">Extended Reasoning (Deep diagnostic evaluation)</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-lg shadow-cyan-500/20"
              >
                <Save className="w-4 h-4" />
                <span>Update AI Settings</span>
              </button>
            </div>
          </form>

          {/* AI Prompts Management Section */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 flex flex-col gap-6">
            <div className="flex items-start justify-between flex-wrap gap-4 border-b border-slate-800 pb-5">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white">AI System Prompts & Instructions</h3>
                  <p className="text-xs text-slate-400">
                    View and customize the exact system prompts given to Gemini AI models across all features.
                  </p>
                </div>
              </div>

              {promptLastUpdated && (
                <div className="text-right">
                  <span className="text-[11px] text-slate-500">Last updated</span>
                  <div className="text-xs text-slate-300 font-mono">
                    {new Date(promptLastUpdated).toLocaleString()}
                  </div>
                </div>
              )}
            </div>

            {/* Prompt Category Pills */}
            <div className="flex flex-wrap gap-2">
              {[
                { id: "competitor", label: "Competitor Comparison", badge: "Analysis Narrative" },
                { id: "channel_health", label: "Channel Health", badge: "Executive Narrative" },
                { id: "audit", label: "Video Audit", badge: "Diagnostic Critique" },
                { id: "instructions", label: "Title Generator", badge: "8 Structured Titles" },
                { id: "thumbnail", label: "Thumbnail Words", badge: "2-4 Word Text" },
                { id: "description", label: "Video Description", badge: "Hook & Discussion" },
                { id: "chapter", label: "Video Chapters", badge: "Timestamps & Quotes" },
              ].map((tab) => {
                const isActive = activePromptTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActivePromptTab(tab.id)}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition-all ${
                      isActive
                        ? "bg-cyan-500 text-slate-950 shadow-md shadow-cyan-500/20"
                        : "bg-slate-950 hover:bg-slate-800 text-slate-300 border border-slate-800"
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span className={`text-[10px] px-1.5 py-0.5 rounded-md font-semibold ${
                      isActive ? "bg-slate-950/20 text-slate-950" : "bg-slate-800 text-slate-400"
                    }`}>
                      {tab.badge}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Active Prompt Editor Card */}
            <form onSubmit={handleSavePromptSettings} className="flex flex-col gap-4">
              {activePromptTab === "competitor" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-white flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-purple-400"></span>
                        Competitor Comparison Narrative Prompt
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Instructions given to Gemini when writing the YouTube Growth Consultant executive briefing on a competitor report. The structured data block (outliers, cadence, topics, packaging, engagement) is assembled in code and appended automatically.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleResetPromptToDefault("competitor")}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 transition-colors"
                      title="Restore factory default prompt"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
                      <span>Reset to Default</span>
                    </button>
                  </div>
                  <textarea
                    value={competitorInstructions}
                    onChange={(e) => setCompetitorInstructions(e.target.value)}
                    rows={16}
                    className="w-full p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500 transition-colors leading-relaxed selection:bg-cyan-500 selection:text-slate-950"
                    placeholder="Enter competitor comparison narrative instructions..."
                  />
                  <div className="flex items-center justify-between text-xs text-slate-500 font-mono">
                    <span>{competitorInstructions.length} characters · {competitorInstructions.split(/\s+/).filter(Boolean).length} words</span>
                  </div>
                </div>
              )}

              {activePromptTab === "channel_health" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-white flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-blue-400"></span>
                        Channel Health Narrative Prompt
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Instructions given to Gemini when writing the Channel Health executive narrative. The scorecard metrics, category breakdown, top and bottom performers, and unavailable metric safeguards are appended automatically.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleResetPromptToDefault("channel_health")}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 transition-colors"
                      title="Restore factory default prompt"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
                      <span>Reset to Default</span>
                    </button>
                  </div>
                  <textarea
                    value={channelHealthInstructions}
                    onChange={(e) => setChannelHealthInstructions(e.target.value)}
                    rows={16}
                    className="w-full p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500 transition-colors leading-relaxed selection:bg-cyan-500 selection:text-slate-950"
                    placeholder="Enter channel health narrative instructions..."
                  />
                  <div className="flex items-center justify-between text-xs text-slate-500 font-mono">
                    <span>{channelHealthInstructions.length} characters · {channelHealthInstructions.split(/\s+/).filter(Boolean).length} words</span>
                  </div>
                </div>
              )}

              {activePromptTab === "audit" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-white flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-rose-400"></span>
                        Video Audit & Diagnostic Strategic Prompt
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Strategic instructions given to Gemini as Editorial Director when diagnosing a video: hook drop-off critique, title & thumbnail packaging evaluation, alternative concepts, and prioritized action items. Video metadata, transcript context, measured metrics, and schema formatting are injected automatically.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleResetPromptToDefault("audit")}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 transition-colors"
                      title="Restore factory default prompt"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
                      <span>Reset to Default</span>
                    </button>
                  </div>
                  <textarea
                    value={auditInstructions}
                    onChange={(e) => setAuditInstructions(e.target.value)}
                    rows={16}
                    className="w-full p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500 transition-colors leading-relaxed selection:bg-cyan-500 selection:text-slate-950"
                    placeholder="Enter video audit diagnostic instructions..."
                  />
                  <div className="flex items-center justify-between text-xs text-slate-500 font-mono">
                    <span>{auditInstructions.length} characters · {auditInstructions.split(/\s+/).filter(Boolean).length} words</span>
                  </div>
                </div>
              )}

              {activePromptTab === "instructions" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-white flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                        Title Generation System Prompt
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        System instructions given to Gemini when generating 8 high-CTR title suggestions from cleaned video transcripts.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleResetPromptToDefault("instructions")}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 transition-colors"
                      title="Restore factory default prompt"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
                      <span>Reset to Default</span>
                    </button>
                  </div>
                  <textarea
                    value={promptInstructions}
                    onChange={(e) => setPromptInstructions(e.target.value)}
                    rows={16}
                    className="w-full p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500 transition-colors leading-relaxed selection:bg-cyan-500 selection:text-slate-950"
                    placeholder="Enter title prompt instructions..."
                  />
                  <div className="flex items-center justify-between text-xs text-slate-500 font-mono">
                    <span>{promptInstructions.length} characters · {promptInstructions.split(/\s+/).filter(Boolean).length} words</span>
                  </div>
                </div>
              )}

              {activePromptTab === "thumbnail" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-white flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-amber-400"></span>
                        Thumbnail Words & Phrases Instructions
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Instructions given to Gemini for generating 2–4 word punchy thumbnail text paired alongside each suggested title.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleResetPromptToDefault("thumbnail")}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 transition-colors"
                      title="Restore factory default prompt"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
                      <span>Reset to Default</span>
                    </button>
                  </div>
                  <textarea
                    value={thumbnailInstructions}
                    onChange={(e) => setThumbnailInstructions(e.target.value)}
                    rows={14}
                    className="w-full p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500 transition-colors leading-relaxed selection:bg-cyan-500 selection:text-slate-950"
                    placeholder="Enter thumbnail words instructions..."
                  />
                  <div className="flex items-center justify-between text-xs text-slate-500 font-mono">
                    <span>{thumbnailInstructions.length} characters · {thumbnailInstructions.split(/\s+/).filter(Boolean).length} words</span>
                  </div>
                </div>
              )}

              {activePromptTab === "description" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-white flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-cyan-400"></span>
                        YouTube Video Description Instructions
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Instructions given to Gemini for generating viewer-first video descriptions (hook, content breakdown, and discussion closing).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleResetPromptToDefault("description")}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 transition-colors"
                      title="Restore factory default prompt"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
                      <span>Reset to Default</span>
                    </button>
                  </div>
                  <textarea
                    value={descriptionInstructions}
                    onChange={(e) => setDescriptionInstructions(e.target.value)}
                    rows={14}
                    className="w-full p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500 transition-colors leading-relaxed selection:bg-cyan-500 selection:text-slate-950"
                    placeholder="Enter video description instructions..."
                  />
                  <div className="flex items-center justify-between text-xs text-slate-500 font-mono">
                    <span>{descriptionInstructions.length} characters · {descriptionInstructions.split(/\s+/).filter(Boolean).length} words</span>
                  </div>
                </div>
              )}

              {activePromptTab === "chapter" && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-white flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-indigo-400"></span>
                        Video Chapter List Instructions
                      </h4>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Instructions given to Gemini for generating 6–12 logical, non-clickbait chapters with accurate timestamps from the cleaned transcript.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleResetPromptToDefault("chapter")}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold border border-slate-700 transition-colors"
                      title="Restore factory default prompt"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-slate-400" />
                      <span>Reset to Default</span>
                    </button>
                  </div>
                  <textarea
                    value={chapterInstructions}
                    onChange={(e) => setChapterInstructions(e.target.value)}
                    rows={14}
                    className="w-full p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500 transition-colors leading-relaxed selection:bg-cyan-500 selection:text-slate-950"
                    placeholder="Enter chapter generation instructions..."
                  />
                  <div className="flex items-center justify-between text-xs text-slate-500 font-mono">
                    <span>{chapterInstructions.length} characters · {chapterInstructions.split(/\s+/).filter(Boolean).length} words</span>
                  </div>
                </div>
              )}

              <div className="flex justify-end pt-2 border-t border-slate-800">
                <button
                  type="submit"
                  disabled={isSavingPrompt}
                  className="flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-slate-950 font-bold text-xs uppercase tracking-wider shadow-lg shadow-cyan-500/20 disabled:opacity-50"
                >
                  <Save className={`w-4 h-4 ${isSavingPrompt ? "animate-spin" : ""}`} />
                  <span>{isSavingPrompt ? "Saving All Prompts..." : "Save Prompt Instructions"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 3: USER ACCOUNTS */}
      {activeTab === "users" && (
        <div className="flex flex-col gap-6">
          {/* User List */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6">
            <h3 className="text-base font-bold text-white mb-4">Command Center Users</h3>
            <div className="space-y-3">
              {users.map((u) => (
                <div
                  key={u.id}
                  className="bg-slate-950/70 border border-slate-800 p-4 rounded-xl flex items-center justify-between gap-4"
                >
                  <div>
                    <div className="text-sm font-bold text-white">{u.name}</div>
                    <div className="text-xs text-slate-400 font-mono">@{u.username}</div>
                  </div>

                  <div className="flex items-center gap-2">
                    {passwordUserId === u.id ? (
                      <div className="flex items-center gap-2">
                        <input
                          type="password"
                          placeholder="New password"
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                        />
                        <button
                          onClick={() => handleUpdatePassword(u.id)}
                          className="px-3 py-1.5 rounded-lg bg-cyan-600 text-slate-950 text-xs font-bold"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => setPasswordUserId(null)}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 text-slate-400 text-xs"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setPasswordUserId(u.id)}
                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-semibold border border-slate-700/80 transition-colors"
                      >
                        <Lock className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Change Password</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Add User Form */}
          <form onSubmit={handleCreateUser} className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6">
            <h3 className="text-base font-bold text-white mb-1">Add New User</h3>
            <p className="text-xs text-slate-400 mb-4">Create a new login for the Command Center.</p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Display Name</label>
                <input
                  type="text"
                  placeholder="e.g. Liv"
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700/80 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Username</label>
                <input
                  type="text"
                  placeholder="e.g. liv"
                  value={newUserUsername}
                  onChange={(e) => setNewUserUsername(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700/80 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Password</label>
                <input
                  type="password"
                  placeholder="Secure password"
                  value={newUserPassword}
                  onChange={(e) => setNewUserPassword(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-950 border border-slate-700/80 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
                  required
                />
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="submit"
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold text-xs"
              >
                <UserPlus className="w-4 h-4" />
                <span>Create User</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 4: EV TERMS & TITLE PROMPT */}
      {activeTab === "terms" && (
        <div className="flex flex-col gap-8">
          {/* Section A: EV Vocabulary Registry */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 sm:p-7 backdrop-blur-xl shadow-xl flex flex-col gap-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center text-slate-950 shadow-md shadow-cyan-500/20 shrink-0">
                  <BookOpen className="w-5 h-5 fill-current" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 uppercase tracking-widest">
                      Deterministic EV Vocabulary
                    </span>
                    <span className="text-xs text-slate-400 font-mono">ev_terms.json</span>
                  </div>
                  <h3 className="text-lg font-extrabold tracking-tight text-white mt-1">
                    EV Terms & Misspelling Registry
                  </h3>
                </div>
              </div>

              <button
                type="button"
                onClick={fetchTerms}
                disabled={loadingTerms}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold border border-slate-700 transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-cyan-400 ${loadingTerms ? "animate-spin" : ""}`} />
                <span>Refresh Terms</span>
              </button>
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              These rules are loaded by <code className="text-cyan-300 font-mono">fixTranscript.js</code> to deterministically fix YouTube subtitle errors (e.g., changing "lightening" to "Lightning", "mark e" to "Mach-E"). Rules can only be added or modified via <code className="text-cyan-300 font-mono">termList.js</code> and are never automated.
            </p>

            {/* Add Term Form */}
            <form onSubmit={handleAddTerm} className="bg-slate-950/70 border border-slate-800 p-5 rounded-2xl flex flex-col gap-4">
              <div className="text-xs font-bold text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-cyan-400" />
                <span>Add Vocabulary Rule / Misspelling Variant</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-slate-400 block mb-1">Category</label>
                  <select
                    value={newTermCat}
                    onChange={(e) => setNewTermCat(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                  >
                    <option value="vehicles">Vehicles</option>
                    <option value="infrastructure">Infrastructure & Tech</option>
                    <option value="people">People & Entities</option>
                    <option value="general">General EV Lingo</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-400 block mb-1">Correct Term</label>
                  <input
                    type="text"
                    value={newTermCorrect}
                    onChange={(e) => setNewTermCorrect(e.target.value)}
                    placeholder="e.g. F-150 Lightning"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                  />
                </div>

                <div>
                  <label className="text-[11px] font-semibold text-slate-400 block mb-1">Misspelling / Variant to Replace</label>
                  <input
                    type="text"
                    value={newTermWrong}
                    onChange={(e) => setNewTermWrong(e.target.value)}
                    placeholder="e.g. f150 lightening"
                    className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-500"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isAddingTerm || !newTermCorrect.trim() || !newTermWrong.trim()}
                  className="flex items-center gap-2 px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow-md shadow-cyan-500/20 disabled:opacity-50 transition-all"
                >
                  <Plus className={`w-3.5 h-3.5 ${isAddingTerm ? "animate-spin" : ""}`} />
                  <span>{isAddingTerm ? "Adding Rule…" : "Add Term Variant"}</span>
                </button>
              </div>
            </form>

            {/* Filter & Search */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
              <div className="relative flex-1 w-full">
                <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                <input
                  type="text"
                  value={termsSearch}
                  onChange={(e) => setTermsSearch(e.target.value)}
                  placeholder="Search correct terms or variants…"
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-950 border border-slate-700/80 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
                />
              </div>

              <select
                value={termsCategoryFilter}
                onChange={(e) => setTermsCategoryFilter(e.target.value)}
                className="w-full sm:w-56 px-3 py-2 rounded-xl bg-slate-950 border border-slate-700/80 text-xs text-slate-200 focus:outline-none focus:border-cyan-500"
              >
                <option value="all">All Categories</option>
                <option value="vehicles">Vehicles</option>
                <option value="infrastructure">Infrastructure & Tech</option>
                <option value="people">People & Entities</option>
                <option value="general">General EV Lingo</option>
              </select>
            </div>

            {/* Terms List Table */}
            <div className="bg-slate-950/70 border border-slate-800 rounded-2xl overflow-hidden max-h-[500px] overflow-y-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-900 border-b border-slate-800 text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                  <tr>
                    <th className="py-3 px-4 w-32">Category</th>
                    <th className="py-3 px-4 w-60">Correct Term</th>
                    <th className="py-3 px-4">Recognized Variants & Misspellings</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {filteredTerms.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="py-8 text-center text-slate-500">
                        {loadingTerms ? "Loading terms dictionary…" : "No vocabulary rules found matching criteria."}
                      </td>
                    </tr>
                  ) : (
                    filteredTerms.map((t, idx) => (
                      <tr key={idx} className="hover:bg-slate-900/50 transition-colors">
                        <td className="py-3 px-4">
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-md bg-slate-800 text-slate-300 capitalize">
                            {t.category}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-bold text-white">
                          {t.correct || t.term}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-1.5">
                            {(t.wrong || t.variants) && (t.wrong || t.variants).length > 0 ? (
                              (t.wrong || t.variants).map((v, vIdx) => (
                                <span
                                  key={vIdx}
                                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-slate-900 border border-slate-700/70 text-slate-300 text-[11px] font-mono group"
                                >
                                  <span>{v}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveVariant(t.category, t.correct || t.term, v)}
                                    className="text-slate-500 hover:text-rose-400 opacity-60 group-hover:opacity-100 transition-opacity"
                                    title={`Delete variant "${v}"`}
                                  >
                                    <Trash2 className="w-3 h-3" />
                                  </button>
                                </span>
                              ))
                            ) : (
                              <span className="text-slate-500 italic">No variants mapped</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Section B: Gemini Title Prompt Settings */}
          <div className="bg-slate-900/80 border border-slate-800 rounded-3xl p-6 sm:p-7 backdrop-blur-xl shadow-xl flex flex-col gap-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-cyan-500 to-blue-600 flex items-center justify-center text-slate-950 shadow-md shadow-cyan-500/20 shrink-0">
                  <Sparkles className="w-5 h-5 fill-current" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 uppercase tracking-widest">
                      Gemini Title Strategist
                    </span>
                    <span className="text-xs text-slate-400 font-mono">title_prompt_settings</span>
                  </div>
                  <h3 className="text-lg font-extrabold tracking-tight text-white mt-1">
                    System Instructions & Rules
                  </h3>
                </div>
              </div>

              {promptLastUpdated && (
                <span className="text-xs text-slate-400">
                  Last updated: {new Date(promptLastUpdated).toLocaleString()}
                </span>
              )}
            </div>

            <p className="text-xs text-slate-400 leading-relaxed">
              These instructions serve as the system prompt given to Gemini when generating high-performing title suggestions from cleaned transcripts.
            </p>

            <form onSubmit={handleSavePromptSettings} className="flex flex-col gap-4">
              <textarea
                value={promptInstructions}
                onChange={(e) => setPromptInstructions(e.target.value)}
                rows={16}
                className="w-full p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500 transition-colors leading-relaxed selection:bg-cyan-500 selection:text-slate-950"
                placeholder="Enter title prompt instructions..."
              />

              <div className="flex items-center justify-between flex-wrap gap-3">
                <span className="text-xs text-slate-500 font-mono">
                  {promptInstructions.length} characters · {promptInstructions.split(/\s+/).filter(Boolean).length} words
                </span>
              </div>

              {/* Thumbnail Words Suggestion Section */}
              <div className="pt-4 border-t border-slate-800 flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 uppercase tracking-widest">
                    Thumbnail Words Suggestion
                  </span>
                  <h4 className="text-sm font-bold text-white">Thumbnail Words & Phrases Instructions</h4>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Instructions given to Gemini for generating 2–4 word punchy thumbnail text alongside each suggested title.
                </p>
                <textarea
                  value={thumbnailInstructions}
                  onChange={(e) => setThumbnailInstructions(e.target.value)}
                  rows={8}
                  className="w-full p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500 transition-colors leading-relaxed selection:bg-cyan-500 selection:text-slate-950"
                  placeholder="Enter thumbnail words instructions..."
                />
                <span className="text-xs text-slate-500 font-mono">
                  {thumbnailInstructions.length} characters · {thumbnailInstructions.split(/\s+/).filter(Boolean).length} words
                </span>
              </div>

              {/* YouTube Video Description Instructions Section */}
              <div className="pt-4 border-t border-slate-800 flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/20 uppercase tracking-widest">
                    Video Description
                  </span>
                  <h4 className="text-sm font-bold text-white">YouTube Video Description Instructions</h4>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Instructions given to Gemini for generating viewer-first video descriptions (hook, content breakdown, and discussion closing).
                </p>
                <textarea
                  value={descriptionInstructions}
                  onChange={(e) => setDescriptionInstructions(e.target.value)}
                  rows={10}
                  className="w-full p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500 transition-colors leading-relaxed selection:bg-cyan-500 selection:text-slate-950"
                  placeholder="Enter video description prompt instructions..."
                />
                <span className="text-xs text-slate-500 font-mono">
                  {descriptionInstructions.length} characters · {descriptionInstructions.split(/\s+/).filter(Boolean).length} words
                </span>
              </div>

              {/* Video Chapter List Instructions Section */}
              <div className="pt-4 border-t border-slate-800 flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 uppercase tracking-widest">
                    Video Chapters
                  </span>
                  <h4 className="text-sm font-bold text-white">Video Chapter List Instructions</h4>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Instructions given to Gemini for generating 6–12 logical, non-clickbait chapters with accurate timestamps from the cleaned SRT.
                </p>
                <textarea
                  value={chapterInstructions}
                  onChange={(e) => setChapterInstructions(e.target.value)}
                  rows={10}
                  className="w-full p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500 transition-colors leading-relaxed selection:bg-cyan-500 selection:text-slate-950"
                  placeholder="Enter video chapter list instructions..."
                />
                <span className="text-xs text-slate-500 font-mono">
                  {chapterInstructions.length} characters · {chapterInstructions.split(/\s+/).filter(Boolean).length} words
                </span>
              </div>

              {/* Competitor Comparison Narrative Instructions */}
              <div className="pt-4 border-t border-slate-800 flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/20 uppercase tracking-widest">
                    Competitor
                  </span>
                  <h4 className="text-sm font-bold text-white">Competitor Comparison Instructions</h4>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Instructions given to Gemini when writing the executive narrative on a competitor report. The
                  structured data block (outliers, cadence, topics, packaging, engagement) is assembled in code and
                  appended automatically, so editing this cannot break the analysis.
                </p>
                <textarea
                  value={competitorInstructions}
                  onChange={(e) => setCompetitorInstructions(e.target.value)}
                  rows={12}
                  className="w-full p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500 transition-colors leading-relaxed selection:bg-cyan-500 selection:text-slate-950"
                  placeholder="Enter competitor comparison narrative instructions..."
                />
                <span className="text-xs text-slate-500 font-mono">
                  {competitorInstructions.length} characters · {competitorInstructions.split(/\s+/).filter(Boolean).length} words
                </span>
              </div>

              {/* Channel Health Narrative Instructions */}
              <div className="pt-4 border-t border-slate-800 flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-blue-500/10 text-blue-400 border border-blue-500/20 uppercase tracking-widest">
                    Channel Health
                  </span>
                  <h4 className="text-sm font-bold text-white">Channel Health Narrative Instructions</h4>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Instructions given to Gemini when writing the Channel Health narrative. The scorecard, category
                  breakdown, top and bottom performers, and an explicit list of unavailable metrics are appended
                  automatically.
                </p>
                <textarea
                  value={channelHealthInstructions}
                  onChange={(e) => setChannelHealthInstructions(e.target.value)}
                  rows={12}
                  className="w-full p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500 transition-colors leading-relaxed selection:bg-cyan-500 selection:text-slate-950"
                  placeholder="Enter channel health narrative instructions..."
                />
                <span className="text-xs text-slate-500 font-mono">
                  {channelHealthInstructions.length} characters · {channelHealthInstructions.split(/\s+/).filter(Boolean).length} words
                </span>
              </div>

              {/* Video Audit Strategic Evaluation Instructions */}
              <div className="pt-4 border-t border-slate-800 flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20 uppercase tracking-widest">
                    Video Audit
                  </span>
                  <h4 className="text-sm font-bold text-white">Video Audit Strategic Evaluation Prompt</h4>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Strategic instructions given to Gemini when writing a video diagnostic evaluation (hook retention drop-off critique, packaging assessment, alternative concepts, and prioritized action items).
                </p>
                <textarea
                  value={auditInstructions}
                  onChange={(e) => setAuditInstructions(e.target.value)}
                  rows={12}
                  className="w-full p-4 rounded-2xl bg-slate-950 border border-slate-800 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500 transition-colors leading-relaxed selection:bg-cyan-500 selection:text-slate-950"
                  placeholder="Enter video audit diagnostic instructions..."
                />
                <span className="text-xs text-slate-500 font-mono">
                  {auditInstructions.length} characters · {auditInstructions.split(/\s+/).filter(Boolean).length} words
                </span>
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="submit"
                  disabled={isSavingPrompt}
                  className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold text-xs shadow-md shadow-cyan-500/20 disabled:opacity-50 transition-all"
                >
                  <Save className={`w-3.5 h-3.5 ${isSavingPrompt ? "animate-spin" : ""}`} />
                  <span>{isSavingPrompt ? "Saving Instructions…" : "Save Prompt Instructions"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB 5: CATALOG MAINTENANCE */}
      {activeTab === "maintenance" && !isCategoryManagerOpen && (
        <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-6 flex flex-col gap-6">
          <div>
            <h3 className="text-base font-bold text-white mb-1">Catalog & Video Maintenance</h3>
            <p className="text-xs text-slate-400">
              Update the video catalog with newly published videos, manually register unlisted uploads, audit video privacy status, batch update video categories, and backfill accurate video durations.
            </p>
          </div>

          {/* 0. Database Backup & Download */}
          <div className="bg-slate-950/70 border border-slate-800 p-5 rounded-2xl flex flex-col gap-4">
            <div>
              <div className="text-xs font-bold text-white flex items-center gap-2">
                <Database className="w-4 h-4 text-cyan-400" />
                <span>Database Backup &amp; Download</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                Creates a consistent snapshot using SQLite&apos;s online backup API, so it is safe to run while the
                app is in use. A shareable copy additionally drops the user and session tables, making it safe to
                send to someone for debugging. The ten most recent backups are kept.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => handleCreateBackup(false)}
                disabled={isBackingUp}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-slate-950 font-bold text-xs disabled:opacity-50 transition-colors"
              >
                <Save className={`w-3.5 h-3.5 ${isBackingUp ? "animate-spin" : ""}`} />
                <span>{isBackingUp ? "Backing up…" : "Create Backup"}</span>
              </button>
              <button
                onClick={() => handleCreateBackup(true)}
                disabled={isBackingUp}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-slate-700 disabled:opacity-50 transition-colors"
              >
                <Share2 className="w-3.5 h-3.5 text-cyan-400" />
                <span>Create Shareable Copy</span>
              </button>
              <button
                onClick={loadDbSummary}
                className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold text-xs border border-slate-700 transition-colors"
              >
                <Search className="w-3.5 h-3.5 text-cyan-400" />
                <span>Inspect Contents</span>
              </button>
            </div>

            {dbSummary && (
              <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
                <div className="text-[10px] uppercase font-bold tracking-wider text-slate-500 mb-2">
                  Live database contents
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1.5 text-[11px] mb-3">
                  {Object.entries(dbSummary.counts || {}).map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-2">
                      <span className="text-slate-400 truncate">{k}</span>
                      <span className="font-bold text-white font-mono">{v ?? "\u2014"}</span>
                    </div>
                  ))}
                </div>
                {(dbSummary.categories || []).length > 0 && (
                  <div className="border-t border-slate-800 pt-2.5">
                    <div className="text-[10px] uppercase font-bold tracking-wider text-slate-500 mb-1.5">
                      Categories ({dbSummary.categories.length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {dbSummary.categories.map((c) => (
                        <span
                          key={c.name}
                          className="px-2 py-0.5 rounded bg-slate-950 border border-slate-800 text-[10px] text-slate-300"
                        >
                          {c.name} <span className="text-slate-500 font-mono">{c.videos}</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {backups.length > 0 && (
              <div className="rounded-xl border border-slate-800 overflow-hidden">
                <table className="w-full text-left text-[11px]">
                  <tbody className="divide-y divide-slate-800/60">
                    {backups.map((b) => (
                      <tr key={b.filename} className="hover:bg-slate-900/40">
                        <td className="px-3 py-2 text-slate-300 font-mono truncate max-w-xs" title={b.filename}>
                          {b.filename}
                        </td>
                        <td className="px-3 py-2 text-slate-500 whitespace-nowrap">{b.size}</td>
                        <td className="px-3 py-2 text-slate-500 whitespace-nowrap">
                          {new Date(b.createdAt).toLocaleString()}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          {b.shareable && (
                            <span className="px-1.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/30 text-emerald-300 text-[9px] font-bold">
                              SHAREABLE
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2 text-right whitespace-nowrap">
                          <a
                            href={`/api/admin/database/backups/${encodeURIComponent(b.filename)}/download`}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-500/30 text-cyan-300 font-semibold mr-1.5"
                          >
                            <Download className="w-3 h-3" />
                            <span>Download</span>
                          </a>
                          <button
                            onClick={() => handleDeleteBackup(b.filename)}
                            className="inline-flex items-center p-1 rounded-lg bg-slate-900 hover:bg-red-950/60 text-slate-400 hover:text-red-300 border border-slate-800"
                            title="Delete backup"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* 1. Manually Add Unlisted Video Card */}
          <div className="bg-slate-950/70 border border-slate-800 p-5 rounded-2xl flex flex-col gap-4">
            <div>
              <div className="text-xs font-bold text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-cyan-400" />
                <span>Manually Add Unlisted Video to Catalog</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                Manually register an unlisted YouTube video by its URL or 11-character video ID. The video's title, duration, and thumbnail will be retrieved and stored with <code className="text-cyan-300">unlisted</code> privacy status so you can clean its transcript and draft articles without affecting channel metrics.
              </div>
            </div>

            <form onSubmit={handleAddUnlisted} className="flex flex-col sm:flex-row items-center gap-3">
              <div className="relative flex-1 w-full">
                <input
                  type="text"
                  value={unlistedInput}
                  onChange={(e) => setUnlistedInput(e.target.value)}
                  placeholder="e.g. https://youtu.be/abc123xyz or abc123xyz"
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700/80 text-white text-xs placeholder:text-slate-500 focus:outline-none focus:border-cyan-500 transition-colors"
                />
              </div>

              <button
                type="submit"
                disabled={isAddingUnlisted || !unlistedInput.trim()}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold text-xs uppercase tracking-wider shrink-0 shadow-md shadow-cyan-500/20 disabled:opacity-50 transition-all"
              >
                <Plus className={`w-3.5 h-3.5 ${isAddingUnlisted ? "animate-spin" : ""}`} />
                <span>{isAddingUnlisted ? "Adding Video…" : "Add Unlisted Video"}</span>
              </button>
            </form>

            {unlistedResult && (
              <div
                className={`p-4 rounded-xl text-xs font-medium border flex flex-col gap-2 ${
                  unlistedResult.ok
                    ? "bg-emerald-950/60 border-emerald-500/30 text-emerald-300"
                    : "bg-red-950/60 border-red-500/30 text-red-300"
                }`}
              >
                <div className="flex items-center gap-2">
                  {unlistedResult.ok ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
                  )}
                  <span className="font-semibold">{unlistedResult.message || unlistedResult.error}</span>
                </div>
                {unlistedResult.video && (
                  <div className="text-[11px] text-emerald-200 mt-1 pl-6">
                    Title: <b>{unlistedResult.video.title}</b> · ID: <code className="text-[10px]">{unlistedResult.video.youtube_id}</code> · Privacy: <span className="uppercase text-[10px] font-bold tracking-wide text-cyan-300">{unlistedResult.video.privacy_status || "unlisted"}</span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 2. Update Video Catalog (New Videos Sync) Card */}
          <div className="bg-slate-950/70 border border-slate-800 p-5 rounded-2xl flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-xs font-bold text-white flex items-center gap-2">
                  <DownloadCloud className="w-4 h-4 text-cyan-400" />
                  <span>Update Video Catalog (Fetch New Published Videos)</span>
                </div>
                <div className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                  Scan YouTube for newly published public videos and import them into the Command Center catalog. Unlisted and private uploads are automatically filtered out.
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleSyncCatalog("delta")}
                  disabled={isSyncingCatalog}
                  className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold text-xs uppercase tracking-wider shrink-0 shadow-md shadow-cyan-500/20 disabled:opacity-50 transition-all"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isSyncingCatalog && catalogSyncMode === "delta" ? "animate-spin" : ""}`} />
                  <span>{isSyncingCatalog && catalogSyncMode === "delta" ? "Updating Catalog…" : "Update Catalog (New Videos)"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleSyncCatalog("full")}
                  disabled={isSyncingCatalog}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-700/80 text-xs font-semibold shrink-0 disabled:opacity-50 transition-colors"
                  title="Run a full catalog scan of all historical videos"
                >
                  <RefreshCw className={`w-3 h-3 ${isSyncingCatalog && catalogSyncMode === "full" ? "animate-spin" : ""}`} />
                  <span>Full Sync</span>
                </button>
              </div>
            </div>

            {syncCatalogResult && (
              <div
                className={`p-4 rounded-xl text-xs font-medium border flex flex-col gap-2 ${
                  syncCatalogResult.ok
                    ? "bg-emerald-950/60 border-emerald-500/30 text-emerald-300"
                    : "bg-red-950/60 border-red-500/30 text-red-300"
                }`}
              >
                <div className="flex items-center gap-2">
                  {syncCatalogResult.ok ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
                  )}
                  <span className="font-semibold">{syncCatalogResult.message || syncCatalogResult.error}</span>
                </div>

                {syncCatalogResult.newVideos && syncCatalogResult.newVideos.length > 0 && (
                  <div className="mt-1 pl-6 pt-2 border-t border-emerald-500/20 flex flex-col gap-1 text-[11px] text-emerald-200">
                    <span className="font-bold uppercase tracking-wider text-[10px] text-emerald-400">Newly Added Published Videos:</span>
                    <ul className="list-disc list-inside space-y-0.5">
                      {syncCatalogResult.newVideos.map((v) => (
                        <li key={v.id} className="truncate">
                          <span className="font-semibold">{v.title}</span> <code className="text-[10px] opacity-70">({v.id})</code>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3. Audit & Purge Non-Public Videos Card */}
          <div className="bg-slate-950/70 border border-slate-800 p-5 rounded-2xl flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-xs font-bold text-white flex items-center gap-2">
                  <EyeOff className="w-4 h-4 text-rose-400" />
                  <span>Audit Video Status (Mark Unlisted / Purge Private)</span>
                </div>
                <div className="text-[11px] text-slate-400 mt-1 leading-relaxed">
                  Cross-reference stored catalog videos against YouTube. Unlisted videos are safely marked with <code className="text-cyan-300">unlisted</code> privacy status (retained for transcripts and article drafts), while deleted or private uploads are purged.
                </div>
              </div>

              <button
                type="button"
                onClick={handlePurgeNonPublic}
                disabled={isPurgingNonPublic}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-red-950/40 hover:bg-red-950/70 border border-red-500/40 text-red-300 font-bold text-xs uppercase tracking-wider shrink-0 disabled:opacity-50 transition-colors shadow-sm"
              >
                <Trash2 className={`w-3.5 h-3.5 ${isPurgingNonPublic ? "animate-spin" : ""}`} />
                <span>{isPurgingNonPublic ? "Auditing Videos…" : "Audit & Purge Non-Public"}</span>
              </button>
            </div>

            {purgeNonPublicResult && (
              <div
                className={`p-4 rounded-xl text-xs font-medium border flex flex-col gap-2 ${
                  purgeNonPublicResult.ok
                    ? purgeNonPublicResult.removedCount > 0
                      ? "bg-amber-950/60 border-amber-500/30 text-amber-200"
                      : "bg-emerald-950/60 border-emerald-500/30 text-emerald-300"
                    : "bg-red-950/60 border-red-500/30 text-red-300"
                }`}
              >
                <div className="flex items-center gap-2">
                  {purgeNonPublicResult.ok ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
                  )}
                  <span className="font-semibold">{purgeNonPublicResult.message || purgeNonPublicResult.error}</span>
                </div>

                {purgeNonPublicResult.removedVideos && purgeNonPublicResult.removedVideos.length > 0 && (
                  <div className="mt-1 pl-6 pt-2 border-t border-amber-500/20 flex flex-col gap-1 text-[11px]">
                    <span className="font-bold uppercase tracking-wider text-[10px] text-amber-400">Purged Videos:</span>
                    <ul className="list-disc list-inside space-y-0.5">
                      {purgeNonPublicResult.removedVideos.map((v) => (
                        <li key={v.id} className="truncate">
                          <span className="font-semibold">{v.title}</span> <code className="text-[10px] opacity-70">({v.id})</code> — <span className="italic opacity-80">{v.reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3. Quick Video Category Manager Card */}
          <div className="bg-slate-950/70 border border-slate-800 p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-bold text-white flex items-center gap-2">
                <Tag className="w-4 h-4 text-cyan-400" />
                <span>Video Category Manager</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Quickly browse all video titles (50 per page), change categories inline, and create new categories on the fly with Article Generator template support.
              </div>
            </div>

            <button
              onClick={handleOpenCategoryManager}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold text-xs uppercase tracking-wider shrink-0 shadow-md shadow-cyan-500/20"
            >
              <List className="w-4 h-4" />
              <span>Open Category Manager</span>
            </button>
          </div>

          {/* 4. Catalog Duration Backfill Card */}
          <div className="bg-slate-950/70 border border-slate-800 p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-bold text-white flex items-center gap-2">
                <Clock className="w-4 h-4 text-cyan-400" />
                <span>Backfill Exact Video Durations</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                Query YouTube Data API v3 in batches of 50 to update exact real durations (e.g. 34:18 for Route 66, 8:45 for News) across all catalog videos in your local database.
              </div>
            </div>

            <button
              onClick={handleSyncDurations}
              disabled={isSyncingDurations}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs uppercase tracking-wider shrink-0 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${isSyncingDurations ? "animate-spin" : ""}`} />
              <span>{isSyncingDurations ? "Backfilling Durations…" : "Run Duration Backfill"}</span>
            </button>
          </div>

          {syncDurationResult && (
            <div className={`p-4 rounded-xl text-xs font-medium border flex items-center gap-2 ${
              syncDurationResult.startsWith("Error")
                ? "bg-red-950/60 border-red-500/30 text-red-300"
                : "bg-emerald-950/60 border-emerald-500/30 text-emerald-300"
            }`}>
              {syncDurationResult.startsWith("Error") ? (
                <AlertTriangle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <span>{syncDurationResult}</span>
            </div>
          )}

          {/* 5. Export Published Videos (> 4 Mins) to CSV Card */}
          <div className="bg-slate-950/70 border border-slate-800 p-5 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="text-xs font-bold text-white flex items-center gap-2">
                <FileSpreadsheet className="w-4 h-4 text-cyan-400" />
                <span>Export Long-Form Catalog to CSV (&gt; 4 mins)</span>
              </div>
              <div className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                Retrieve all published videos over 4 minutes in length and export their URL, title, published date, views, description, and mapped playlists into a downloadable CSV file.
              </div>
            </div>

            <button
              type="button"
              onClick={handleExportLongFormCsv}
              disabled={isExportingCsv}
              className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold text-xs uppercase tracking-wider shrink-0 shadow-md shadow-cyan-500/20 disabled:opacity-50 transition-all"
            >
              <Download className={`w-3.5 h-3.5 ${isExportingCsv ? "animate-spin" : ""}`} />
              <span>{isExportingCsv ? "Exporting CSV…" : "Export Videos CSV"}</span>
            </button>
          </div>

          {exportCsvResult && (
            <div
              className={`p-4 rounded-xl text-xs font-medium border flex items-center gap-2 ${
                exportCsvResult.ok
                  ? "bg-emerald-950/60 border-emerald-500/30 text-emerald-300"
                  : "bg-red-950/60 border-red-500/30 text-red-300"
              }`}
            >
              {exportCsvResult.ok ? (
                <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 text-red-400" />
              )}
              <span>{exportCsvResult.message || exportCsvResult.error}</span>
            </div>
          )}
        </div>
      )}

      {/* FULL SCREEN VIDEO CATEGORY MANAGER SCREEN */}
      {activeTab === "maintenance" && isCategoryManagerOpen && (
        <div className="bg-slate-900/90 border border-slate-800 rounded-3xl p-6 shadow-2xl flex flex-col gap-6">
          {/* Header Bar with Back & Create Category Actions */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-5">
            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsCategoryManagerOpen(false)}
                className="p-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-white border border-slate-800 transition-colors"
                title="Back to Catalog Maintenance"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <h3 className="text-base font-extrabold text-white flex items-center gap-2">
                  <Tag className="w-4 h-4 text-cyan-400" />
                  <span>Video Category Manager</span>
                </h3>
                <p className="text-xs text-slate-400">
                  {catalogTotal} long-form videos · 50 per page · Change categories and save in batch
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsCreateCategoryModalOpen(true)}
                className="flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-slate-700 text-xs font-bold transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Category</span>
              </button>

              <button
                onClick={handleSaveBatchCategories}
                disabled={isSavingCategoryChanges || Object.keys(stagedCategoryChanges).length === 0}
                className="flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-extrabold text-xs shadow-md shadow-cyan-500/20 disabled:opacity-40 transition-all"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {isSavingCategoryChanges
                    ? "Saving Changes…"
                    : `Save Changes ${
                        Object.keys(stagedCategoryChanges).length > 0
                          ? `(${Object.keys(stagedCategoryChanges).length})`
                          : ""
                      }`}
                </span>
              </button>
            </div>
          </div>

          {/* Search & Filter Bar */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-slate-950/70 p-3.5 rounded-2xl border border-slate-800">
            <div className="sm:col-span-8 relative">
              <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-500" />
              <input
                type="text"
                placeholder="Search videos by title or keywords…"
                value={catalogSearch}
                onChange={(e) => {
                  setCatalogSearch(e.target.value);
                  fetchCatalogVideos(1, e.target.value, catalogCategoryFilter);
                }}
                className="w-full pl-10 pr-4 py-2 rounded-xl bg-slate-900 border border-slate-700/80 text-xs text-slate-100 focus:outline-none focus:border-cyan-500"
              />
            </div>

            <div className="sm:col-span-4">
              <select
                value={catalogCategoryFilter}
                onChange={(e) => {
                  setCatalogCategoryFilter(e.target.value);
                  fetchCatalogVideos(1, catalogSearch, e.target.value);
                }}
                className="w-full px-3 py-2 rounded-xl bg-slate-900 border border-slate-700/80 text-xs font-semibold text-slate-200 focus:outline-none focus:border-cyan-500 cursor-pointer"
              >
                <option value="all">All Categories ({catalogTotal})</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.name}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Video List Table (Titles only, no thumbnails) */}
          <div className="border border-slate-800 rounded-2xl overflow-hidden bg-slate-950/60">
            {isLoadingCatalog ? (
              <div className="py-20 text-center text-slate-400 text-xs flex flex-col items-center gap-3">
                <div className="w-8 h-8 rounded-full border-2 border-cyan-400 border-t-transparent animate-spin" />
                <span>Loading video catalog…</span>
              </div>
            ) : catalogVideos.length === 0 ? (
              <div className="py-16 text-center text-slate-400 text-xs">
                No videos match your search or category filter.
              </div>
            ) : (
              <div className="divide-y divide-slate-800/80">
                {/* Table Header */}
                <div className="grid grid-cols-12 gap-4 px-5 py-3 bg-slate-900/90 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                  <div className="col-span-7 sm:col-span-8">Video Title</div>
                  <div className="col-span-5 sm:col-span-4 text-right sm:text-left">Category Selection</div>
                </div>

                {/* Rows */}
                {catalogVideos.map((video, idx) => {
                  const currentCat = stagedCategoryChanges[video.youtube_id] || video.content_type || "Other";
                  const isModified = stagedCategoryChanges[video.youtube_id] !== undefined && stagedCategoryChanges[video.youtube_id] !== video.content_type;

                  return (
                    <div
                      key={video.youtube_id}
                      className={`grid grid-cols-12 gap-4 px-5 py-3.5 items-center transition-colors ${
                        isModified ? "bg-cyan-950/30 border-l-4 border-l-cyan-400" : "hover:bg-slate-900/50"
                      }`}
                    >
                      {/* Title & Metadata */}
                      <div className="col-span-7 sm:col-span-8 pr-2">
                        <div className="text-xs font-semibold text-slate-100 line-clamp-2 leading-snug">
                          {video.title}
                        </div>
                        <div className="flex items-center gap-3 text-[10px] text-slate-500 mt-1">
                          <span>{new Date(video.published_at).toLocaleDateString()}</span>
                          <span>•</span>
                          <span>{video.duration || "15:00"}</span>
                          {isModified && (
                            <>
                              <span>•</span>
                              <span className="text-cyan-400 font-bold">Modified (Unsaved)</span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Category Selector */}
                      <div className="col-span-5 sm:col-span-4 flex items-center justify-end sm:justify-start gap-2">
                        <select
                          value={currentCat}
                          onChange={(e) => handleCategorySelectChange(video.youtube_id, e.target.value)}
                          className={`w-full max-w-[220px] px-3 py-1.5 rounded-xl text-xs font-bold border focus:outline-none transition-colors cursor-pointer ${
                            isModified
                              ? "bg-cyan-950 border-cyan-500 text-cyan-300 shadow-sm shadow-cyan-500/20"
                              : "bg-slate-900 border-slate-700 text-slate-200 focus:border-cyan-500"
                          }`}
                        >
                          {categories.map((c) => (
                            <option key={c.id} value={c.name}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bottom Bar: Pagination & Save Button */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-4 border-t border-slate-800">
            {/* Pagination Controls */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  const prevPage = Math.max(1, catalogPage - 1);
                  setCatalogPage(prevPage);
                  fetchCatalogVideos(prevPage, catalogSearch, catalogCategoryFilter);
                }}
                disabled={catalogPage <= 1 || isLoadingCatalog}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-semibold text-slate-300 hover:text-white disabled:opacity-40 transition-colors"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Prev</span>
              </button>

              <span className="text-xs text-slate-400 px-2 font-medium">
                Page <b className="text-white font-bold">{catalogPage}</b> of <b className="text-white font-bold">{catalogTotalPages}</b>
              </span>

              <button
                onClick={() => {
                  const nextPage = Math.min(catalogTotalPages, catalogPage + 1);
                  setCatalogPage(nextPage);
                  fetchCatalogVideos(nextPage, catalogSearch, catalogCategoryFilter);
                }}
                disabled={catalogPage >= catalogTotalPages || isLoadingCatalog}
                className="flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-semibold text-slate-300 hover:text-white disabled:opacity-40 transition-colors"
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Bottom Save Option */}
            <div className="flex items-center gap-3">
              {Object.keys(stagedCategoryChanges).length > 0 && (
                <span className="text-xs text-cyan-300 font-semibold">
                  {Object.keys(stagedCategoryChanges).length} unsaved change{Object.keys(stagedCategoryChanges).length === 1 ? "" : "s"}
                </span>
              )}
              <button
                onClick={handleSaveBatchCategories}
                disabled={isSavingCategoryChanges || Object.keys(stagedCategoryChanges).length === 0}
                className="flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-black text-xs uppercase tracking-wider shadow-lg shadow-cyan-500/20 disabled:opacity-40 transition-all"
              >
                <Save className="w-4 h-4" />
                <span>
                  {isSavingCategoryChanges ? "Saving Updates…" : "Save / Update Category Info"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE NEW CATEGORY MODAL (On The Fly) */}
      {isCreateCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl flex flex-col gap-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-cyan-500/20 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
                  <Tag className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-base font-extrabold text-white">Create New Category</h4>
                  <p className="text-[11px] text-slate-400">Add a new category classification on the fly.</p>
                </div>
              </div>
              <button
                onClick={() => setIsCreateCategoryModalOpen(false)}
                className="text-slate-500 hover:text-slate-200 text-lg font-bold"
              >
                ×
              </button>
            </div>

            <form onSubmit={handleCreateNewCategory} className="flex flex-col gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Category Name <span className="text-cyan-400">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Battery Tech & Tear Downs"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-cyan-500 font-medium"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Description (Optional)</label>
                <input
                  type="text"
                  placeholder="Brief description of videos belonging to this category"
                  value={newCatDescription}
                  onChange={(e) => setNewCatDescription(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-cyan-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Accent Badge Color</label>
                <div className="flex items-center gap-3">
                  <input
                    type="color"
                    value={newCatColor}
                    onChange={(e) => setNewCatColor(e.target.value)}
                    className="w-10 h-10 rounded-xl bg-transparent border-0 cursor-pointer"
                  />
                  <span className="text-xs font-mono text-slate-400">{newCatColor}</span>
                </div>
              </div>

              {/* Option to Add to Article Generator Templates */}
              <div className="bg-slate-950/80 border border-slate-800 p-4 rounded-2xl flex flex-col gap-3">
                <label className="flex items-center gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={newCatAddToTemplates}
                    onChange={(e) => setNewCatAddToTemplates(e.target.checked)}
                    className="w-4 h-4 rounded text-cyan-500 focus:ring-cyan-500 bg-slate-900 border-slate-700 cursor-pointer"
                  />
                  <span className="text-xs font-bold text-slate-200">
                    Add to Article Generator Templates
                  </span>
                </label>
                <p className="text-[11px] text-slate-400 pl-7">
                  If enabled, this category will immediately appear as a selectable content type in the Article Generator.
                </p>

                {newCatAddToTemplates && (
                  <div className="pt-2 border-t border-slate-800/80 pl-7 flex flex-col gap-2">
                    <label className="block text-xs font-bold text-slate-300">
                      Custom Prompt Template for Article Generator
                    </label>
                    <textarea
                      rows={4}
                      placeholder="Write your custom system prompt instructions for generating articles in this category..."
                      value={newCatPromptTemplate}
                      onChange={(e) => setNewCatPromptTemplate(e.target.value)}
                      className="w-full p-3 rounded-xl bg-slate-900 border border-slate-700 text-xs text-slate-100 focus:outline-none focus:border-cyan-500 font-mono leading-relaxed"
                    />
                    <span className="text-[10px] text-slate-500">
                      Leave blank to use The Electric Duo's default EV editorial template.
                    </span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsCreateCategoryModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-slate-950 hover:bg-slate-800 text-slate-400 text-xs font-bold border border-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isCreatingCategory || !newCatName.trim()}
                  className="flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 font-bold text-xs shadow-md shadow-cyan-500/20 disabled:opacity-40 transition-all"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isCreatingCategory ? "Creating Category…" : "Create Category"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Gemini Test Success Modal */}
      {geminiSuccessModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fade-in">
          <div className="relative w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <CheckCircle2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white">Gemini API Connected</h3>
                <p className="text-xs text-slate-400">Google Gemini Studio API test succeeded</p>
              </div>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-3">
              <div className="flex justify-between items-center text-xs">
                <span className="text-slate-400">Gemini Model Version:</span>
                <span className="font-mono font-bold text-cyan-400 px-2.5 py-1 rounded-lg bg-cyan-950/60 border border-cyan-500/30 text-xs">
                  {geminiSuccessModal.model}
                </span>
              </div>
              {geminiSuccessModal.latency > 0 && (
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400">Response Latency:</span>
                  <span className="font-mono text-slate-300">{geminiSuccessModal.latency}ms</span>
                </div>
              )}
              {geminiSuccessModal.message && (
                <div className="text-[11px] text-slate-400 pt-1 border-t border-slate-900 leading-relaxed font-mono">
                  {geminiSuccessModal.message}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="button"
                onClick={() => setGeminiSuccessModal({ ...geminiSuccessModal, isOpen: false })}
                className="px-5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-slate-950 text-xs font-bold transition-all shadow-md shadow-cyan-500/20"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating Toast */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 animate-fade-in">
          <div className="px-5 py-3 rounded-2xl bg-emerald-950/90 border border-emerald-500/40 text-emerald-300 text-xs font-bold shadow-2xl flex items-center gap-2 backdrop-blur-xl">
            <Check className="w-4 h-4" />
            <span>{toast}</span>
          </div>
        </div>
      )}
    </div>
  );
}
