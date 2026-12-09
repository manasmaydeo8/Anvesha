// src/pages/ContributePage.jsx
import React, { useState, useEffect, useCallback } from "react";
import { api } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { MonoEyebrow } from "../components/guide/MonoEyebrow";
import { SyntaxChip } from "../components/guide/SyntaxChip";
import { Button } from "../components/ui/button";
import { toast } from "sonner";
import {
  Loader2,
  Pencil,
  Trash2,
  CheckCircle2,
  ExternalLink,
  Plus,
  Check,
  RotateCcw,
} from "lucide-react";

export function ContributePage({
  initialType = "language",
  editType,
  editId,
  onNavigate,
}) {
  const { user } = useAuth();
  const [entryType, setEntryType] = useState(initialType); // 'language' | 'fact' | 'guideline'
  const [languagesList, setLanguagesList] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Mode & Tabs
  const [activeTab, setActiveTab] = useState("form"); // 'form' | 'my-contributions'
  const [isEditing, setIsEditing] = useState(false);
  const [editingItem, setEditingItem] = useState(null); // { type, id, slug }
  const [publishedContribution, setPublishedContribution] = useState(null); // { type, id, slug, title, preview, data }

  // My contributions list
  const [myContributions, setMyContributions] = useState({
    languages: [],
    facts: [],
    guidelines: [],
  });
  const [loadingContributions, setLoadingContributions] = useState(false);

  // Language form state
  const [langForm, setLangForm] = useState({
    name: "",
    year: "",
    paradigms: ["functional"],
    typing: "static, strong",
    execution: "compiled to native",
    tagline: "",
    overview: "",
    hello_world: "pub fn main() {\n    // Code specimen\n}",
  });

  // Fact form state
  const [factForm, setFactForm] = useState({
    languageSlug: "",
    text: "",
  });

  // Guideline form state
  const [guidelineForm, setGuidelineForm] = useState({
    languageSlug: "",
    title: "",
    body: "",
    when_to_use: "",
    avoid: "",
    category: "Practical Guidelines",
  });

  const availableParadigms = [
    "SCRIPTING",
    "FUNCTIONAL",
    "SYSTEMS",
    "OBJECT-ORIENTED",
    "CONCURRENT",
    "DATA",
  ];

  // Fetch my contributions
  const fetchMyContributions = useCallback(async () => {
    if (!user) return;
    setLoadingContributions(true);
    try {
      const res = await api("/api/me/contributions");
      setMyContributions(res || { languages: [], facts: [], guidelines: [] });
    } catch (err) {
      console.error("Failed to fetch my contributions:", err);
    } finally {
      setLoadingContributions(false);
    }
  }, [user]);

  // Load languages for pickers
  useEffect(() => {
    api("/api/languages")
      .then((data) => {
        setLanguagesList(data);
        if (data.length > 0) {
          setFactForm((f) => ({
            ...f,
            languageSlug: f.languageSlug || data[0].slug,
          }));
          setGuidelineForm((g) => ({
            ...g,
            languageSlug: g.languageSlug || data[0].slug,
          }));
        }
      })
      .catch((err) => console.error(err));
  }, []);

  useEffect(() => {
    if (user) {
      fetchMyContributions();
    }
  }, [user, fetchMyContributions]);

  // Load entry for editing
  const loadEntryForEdit = useCallback(
    async (type, id) => {
      setErrorMsg("");
      setSubmitting(true);
      try {
        if (type === "language") {
          const res = await api(`/api/languages/${id}`);
          const l = res.language;
          setEntryType("language");
          setLangForm({
            name: l.name || "",
            year: l.year ? String(l.year) : "",
            paradigms: l.paradigms || ["functional"],
            typing: l.typing || "",
            execution: l.execution || "",
            tagline: l.tagline || "",
            overview: l.overview || "",
            hello_world: l.hello_world || "",
          });
          setIsEditing(true);
          setEditingItem({ type: "language", id: l.id, slug: l.slug, data: l });
          setPublishedContribution(null);
          setActiveTab("form");
        } else if (type === "fact" || type === "facts") {
          const res = await api(`/api/facts/${id}`);
          const f = res.fact;
          const targetLang = languagesList.find((l) => l.id === f.language_id);
          setEntryType("fact");
          setFactForm({
            languageSlug: targetLang ? targetLang.slug : languagesList[0]?.slug || "",
            text: f.text || "",
          });
          setIsEditing(true);
          setEditingItem({
            type: "fact",
            id: f.id,
            slug: targetLang?.slug || "",
            data: f,
          });
          setPublishedContribution(null);
          setActiveTab("form");
        } else if (type === "guideline" || type === "guidelines") {
          const res = await api(`/api/guidelines/${id}`);
          const g = res.guideline;
          const targetLang = languagesList.find((l) => l.id === g.language_id);
          setEntryType("guideline");
          setGuidelineForm({
            languageSlug: targetLang ? targetLang.slug : languagesList[0]?.slug || "",
            title: g.title || "",
            body: g.body || "",
            when_to_use: g.when_to_use || "",
            avoid: g.avoid || "",
            category: g.category || "Practical Guidelines",
          });
          setIsEditing(true);
          setEditingItem({
            type: "guideline",
            id: g.id,
            slug: targetLang?.slug || "",
            data: g,
          });
          setPublishedContribution(null);
          setActiveTab("form");
        }
      } catch (err) {
        setErrorMsg(err.message || "Failed to load contribution for editing");
      } finally {
        setSubmitting(false);
      }
    },
    [languagesList],
  );

  // If editType and editId are passed from URL
  useEffect(() => {
    if (editType && editId && languagesList.length > 0) {
      loadEntryForEdit(editType, editId);
    }
  }, [editType, editId, languagesList, loadEntryForEdit]);

  const toggleParadigm = (p) => {
    const lower = p.toLowerCase();
    setLangForm((prev) => {
      const exists = prev.paradigms.includes(lower);
      const updated = exists
        ? prev.paradigms.filter((item) => item !== lower)
        : [...prev.paradigms, lower];
      return { ...prev, paradigms: updated };
    });
  };

  const handleCancelEdit = () => {
    setIsEditing(false);
    setEditingItem(null);
    setErrorMsg("");
  };

  const handleStartEditPublished = (pub) => {
    if (!pub) return;
    if (pub.type === "language") {
      setEntryType("language");
      if (pub.data) {
        const l = pub.data;
        setLangForm({
          name: l.name || "",
          year: l.year ? String(l.year) : "",
          paradigms: l.paradigms || ["functional"],
          typing: l.typing || "",
          execution: l.execution || "",
          tagline: l.tagline || "",
          overview: l.overview || "",
          hello_world: l.hello_world || "",
        });
        setIsEditing(true);
        setEditingItem({ type: "language", id: pub.id, slug: pub.slug, data: l });
        setPublishedContribution(null);
      } else {
        loadEntryForEdit("language", pub.id);
      }
    } else if (pub.type === "fact") {
      setEntryType("fact");
      if (pub.data) {
        const f = pub.data;
        setFactForm({
          languageSlug: pub.slug || languagesList[0]?.slug || "",
          text: f.text || pub.preview || "",
        });
        setIsEditing(true);
        setEditingItem({ type: "fact", id: pub.id, slug: pub.slug, data: f });
        setPublishedContribution(null);
      } else {
        loadEntryForEdit("fact", pub.id);
      }
    } else if (pub.type === "guideline") {
      setEntryType("guideline");
      if (pub.data) {
        const g = pub.data;
        setGuidelineForm({
          languageSlug: pub.slug || languagesList[0]?.slug || "",
          title: g.title || pub.title || "",
          body: g.body || pub.preview || "",
          when_to_use: g.when_to_use || "",
          avoid: g.avoid || "",
          category: g.category || "Practical Guidelines",
        });
        setIsEditing(true);
        setEditingItem({
          type: "guideline",
          id: pub.id,
          slug: pub.slug,
          data: g,
        });
        setPublishedContribution(null);
      } else {
        loadEntryForEdit("guideline", pub.id);
      }
    }
  };

  const handleAddNewContribution = () => {
    setPublishedContribution(null);
    setIsEditing(false);
    setEditingItem(null);
    setErrorMsg("");
    setLangForm({
      name: "",
      year: "",
      paradigms: ["functional"],
      typing: "static, strong",
      execution: "compiled to native",
      tagline: "",
      overview: "",
      hello_world: "pub fn main() {\n    // Code specimen\n}",
    });
    setFactForm({
      languageSlug: languagesList[0]?.slug || "",
      text: "",
    });
    setGuidelineForm({
      languageSlug: languagesList[0]?.slug || "",
      title: "",
      body: "",
      when_to_use: "",
      avoid: "",
      category: "Practical Guidelines",
    });
  };

  const handleDeleteContribution = async (type, id, label) => {
    if (!confirm(`Are you sure you want to delete this ${label}?`)) return;
    try {
      await api(`/api/${type}/${id}`, { method: "DELETE" });
      toast.success(`${label} deleted`);
      if (publishedContribution?.id === id) {
        setPublishedContribution(null);
      }
      fetchMyContributions();
    } catch (err) {
      toast.error(err.message || `Failed to delete ${label}`);
    }
  };

  const handleLanguageSubmit = async (e) => {
    e.preventDefault();
    const name = langForm.name.trim();
    if (!name) {
      setErrorMsg("Language name is required.");
      return;
    }
    if (!langForm.overview.trim()) {
      setErrorMsg("Overview is required.");
      return;
    }

    const currentYear = new Date().getFullYear();
    const parsedYear = parseInt(langForm.year, 10);
    if (
      langForm.year &&
      (isNaN(parsedYear) || parsedYear < 1940 || parsedYear > currentYear + 1)
    ) {
      setErrorMsg(`Release year must be between 1940 and ${currentYear + 1}.`);
      return;
    }

    setSubmitting(true);
    setErrorMsg("");
    try {
      const payload = {
        name,
        year: parsedYear || currentYear,
        paradigms: langForm.paradigms.length
          ? langForm.paradigms
          : ["multi-paradigm"],
        typing: langForm.typing.trim(),
        execution: langForm.execution.trim(),
        tagline: langForm.tagline.trim(),
        overview: langForm.overview.trim(),
        hello_world: langForm.hello_world.trim(),
      };

      let res;
      if (isEditing && editingItem?.id) {
        res = await api(`/api/languages/${editingItem.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast.success("Contribution updated successfully!");
      } else {
        res = await api("/api/languages", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        toast.success("Contribution published successfully!");
      }

      const savedLang = res?.language;
      setPublishedContribution({
        type: "language",
        id: savedLang?.id || editingItem?.id,
        slug: savedLang?.slug,
        title: savedLang?.name || name,
        preview: savedLang?.tagline || savedLang?.overview || payload.overview,
        data: savedLang,
      });
      setIsEditing(false);
      setEditingItem(null);
      fetchMyContributions();
    } catch (err) {
      setErrorMsg(err.message || "Failed to save language");
    } finally {
      setSubmitting(false);
    }
  };

  const handleFactSubmit = async (e) => {
    e.preventDefault();
    const text = factForm.text.trim();
    if (text.length < 5) {
      setErrorMsg("Field note must be at least 5 characters.");
      return;
    }
    if (!factForm.languageSlug) {
      setErrorMsg("Select a language.");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");
    try {
      let res;
      if (isEditing && editingItem?.id) {
        res = await api(`/api/facts/${editingItem.id}`, {
          method: "PUT",
          body: JSON.stringify({ text, languageSlug: factForm.languageSlug }),
        });
        toast.success("Contribution updated successfully!");
      } else {
        res = await api(`/api/languages/${factForm.languageSlug}/facts`, {
          method: "POST",
          body: JSON.stringify({ text }),
        });
        toast.success("Contribution published successfully!");
      }

      const targetLang = languagesList.find(
        (l) => l.slug === factForm.languageSlug,
      );
      setPublishedContribution({
        type: "fact",
        id: res?.fact?.id || editingItem?.id,
        slug: factForm.languageSlug,
        title: `Field Note on ${targetLang?.name || "Specimen"}`,
        preview: text,
        data: res?.fact || { text, languageSlug: factForm.languageSlug },
      });
      setIsEditing(false);
      setEditingItem(null);
      fetchMyContributions();
    } catch (err) {
      setErrorMsg(err.message || "Failed to save field note");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuidelineSubmit = async (e) => {
    e.preventDefault();
    const title = guidelineForm.title.trim();
    const body = guidelineForm.body.trim();
    if (title.length < 3) {
      setErrorMsg("Rule title must be at least 3 characters.");
      return;
    }
    if (body.length < 5) {
      setErrorMsg("Guideline explanation must be at least 5 characters.");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");
    try {
      const payload = {
        title,
        body,
        when_to_use: guidelineForm.when_to_use.trim(),
        avoid: guidelineForm.avoid.trim(),
        category: guidelineForm.category.trim(),
        languageSlug: guidelineForm.languageSlug,
      };

      let res;
      if (isEditing && editingItem?.id) {
        res = await api(`/api/guidelines/${editingItem.id}`, {
          method: "PUT",
          body: JSON.stringify(payload),
        });
        toast.success("Contribution updated successfully!");
      } else {
        res = await api(
          `/api/languages/${guidelineForm.languageSlug}/guidelines`,
          {
            method: "POST",
            body: JSON.stringify(payload),
          },
        );
        toast.success("Contribution published successfully!");
      }

      setPublishedContribution({
        type: "guideline",
        id: res?.guideline?.id || editingItem?.id,
        slug: guidelineForm.languageSlug,
        title: title,
        preview: body,
        data: res?.guideline || payload,
      });
      setIsEditing(false);
      setEditingItem(null);
      fetchMyContributions();
    } catch (err) {
      setErrorMsg(err.message || "Failed to save guideline");
    } finally {
      setSubmitting(false);
    }
  };

  const totalMyContributions =
    (myContributions.languages?.length || 0) +
    (myContributions.facts?.length || 0) +
    (myContributions.guidelines?.length || 0);

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <MonoEyebrow className="mb-2">CONTRIBUTE</MonoEyebrow>
          <h1 className="font-display text-[30px] sm:text-[44px] text-foreground tracking-tight leading-tight mb-2">
            Add or edit your contributions.
          </h1>
          <p className="text-[14px] sm:text-[15px] text-muted-foreground font-sans max-w-2xl leading-relaxed">
            Every entry appears immediately and is signed with your name. You
            can edit your own contribution anytime after saving or publishing if
            you are not satisfied.
          </p>
        </div>

        {/* View Switcher Tabs */}
        {user && (
          <div className="grid grid-cols-2 sm:inline-flex w-full sm:w-auto rounded-md border border-border p-1 bg-card/60 self-start sm:self-auto shrink-0 font-mono text-[12px]">
            <button
              type="button"
              onClick={() => {
                setActiveTab("form");
                setErrorMsg("");
              }}
              className={`px-3 py-1.5 rounded transition-colors cursor-pointer ${
                activeTab === "form"
                  ? "bg-primary text-primary-foreground font-medium shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              + File Entry
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("my-contributions");
                setErrorMsg("");
              }}
              className={`px-3 py-1.5 rounded transition-colors cursor-pointer ${
                activeTab === "my-contributions"
                  ? "bg-primary text-primary-foreground font-medium shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              My Contributions ({totalMyContributions})
            </button>
          </div>
        )}
      </div>

      {/* Main Tab Content */}
      {activeTab === "my-contributions" && user ? (
        /* My Contributions Tab View */
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <MonoEyebrow>YOUR FILED CONTRIBUTIONS ({totalMyContributions})</MonoEyebrow>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => {
                setActiveTab("form");
                handleAddNewContribution();
              }}
              className="cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 mr-1" />
              File New Entry
            </Button>
          </div>

          {loadingContributions ? (
            <div className="p-8 text-center font-mono text-[12px] text-muted-foreground animate-pulse">
              LOADING CONTRIBUTIONS...
            </div>
          ) : totalMyContributions === 0 ? (
            <div className="bg-card/50 border border-border rounded-lg p-10 text-center space-y-3">
              <h3 className="font-display text-[20px] text-foreground">
                No contributions filed yet
              </h3>
              <p className="font-sans text-[14px] text-muted-foreground max-w-sm mx-auto">
                File a new programming language, surprising field note, or
                engineering guideline to build this field guide.
              </p>
              <Button
                variant="primary"
                onClick={() => {
                  setActiveTab("form");
                  handleAddNewContribution();
                }}
                className="mt-2"
              >
                File an entry now
              </Button>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Languages */}
              {myContributions.languages?.length > 0 && (
                <div className="space-y-3">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                    Specimens ({myContributions.languages.length})
                  </span>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {myContributions.languages.map((l) => (
                      <div
                        key={l.id}
                        className="p-5 bg-card/70 border border-border rounded-lg flex flex-col justify-between space-y-3 hover:border-foreground/30 transition-colors"
                      >
                        <div>
                          <div className="flex items-center justify-between font-mono text-[11px] text-muted-foreground">
                            <span>NO. {String(l.specimen_no).padStart(3, "0")}</span>
                            <span>ERA {l.year}</span>
                          </div>
                          <h4 className="font-display text-[20px] text-foreground mt-1">
                            {l.name}
                          </h4>
                          <p className="font-sans text-[13px] text-muted-foreground line-clamp-2 mt-1">
                            {l.tagline || l.overview}
                          </p>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-border/60">
                          <button
                            type="button"
                            onClick={() => onNavigate(`/languages/${l.slug}`)}
                            className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground hover:text-foreground inline-flex items-center gap-1 cursor-pointer"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            View
                          </button>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => loadEntryForEdit("language", l.id)}
                              className="font-mono text-[11px] uppercase tracking-wider text-primary hover:underline inline-flex items-center gap-1 cursor-pointer font-medium"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleDeleteContribution(
                                  "languages",
                                  l.id,
                                  "language specimen",
                                )
                              }
                              className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground hover:text-red-600 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Facts */}
              {myContributions.facts?.length > 0 && (
                <div className="space-y-3">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                    Field Notes ({myContributions.facts.length})
                  </span>
                  <div className="space-y-3">
                    {myContributions.facts.map((f, idx) => (
                      <div
                        key={f.id}
                        className="p-4 bg-card/70 border border-border rounded-lg space-y-2"
                      >
                        <p className="font-sans text-[14px] text-foreground/90">
                          {f.text}
                        </p>
                        <div className="flex items-center justify-between pt-2 border-t border-border/60 font-mono text-[11px]">
                          <span className="text-muted-foreground">
                            NOTE #{idx + 1}
                          </span>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => loadEntryForEdit("fact", f.id)}
                              className="uppercase tracking-wider text-primary hover:underline inline-flex items-center gap-1 cursor-pointer font-medium"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleDeleteContribution(
                                  "facts",
                                  f.id,
                                  "field note",
                                )
                              }
                              className="uppercase tracking-wider text-muted-foreground hover:text-red-600 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Guidelines */}
              {myContributions.guidelines?.length > 0 && (
                <div className="space-y-3">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-muted-foreground">
                    Guidelines ({myContributions.guidelines.length})
                  </span>
                  <div className="space-y-3">
                    {myContributions.guidelines.map((g, idx) => (
                      <div
                        key={g.id}
                        className="p-4 bg-card/70 border border-border rounded-lg space-y-2"
                      >
                        <h4 className="font-sans font-semibold text-[15px] text-foreground">
                          {g.title}
                        </h4>
                        <p className="font-sans text-[13px] text-muted-foreground line-clamp-2">
                          {g.body}
                        </p>
                        <div className="flex items-center justify-between pt-2 border-t border-border/60 font-mono text-[11px]">
                          <span className="text-muted-foreground">
                            RULE #{idx + 1}
                          </span>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() =>
                                loadEntryForEdit("guideline", g.id)
                              }
                              className="uppercase tracking-wider text-primary hover:underline inline-flex items-center gap-1 cursor-pointer font-medium"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                handleDeleteContribution(
                                  "guidelines",
                                  g.id,
                                  "guideline",
                                )
                              }
                              className="uppercase tracking-wider text-muted-foreground hover:text-red-600 inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              Delete
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        /* Form View */
        <div className="grid grid-cols-1 md:grid-cols-[300px_1fr] lg:grid-cols-[320px_1fr] gap-8 lg:gap-12 items-start">
          {/* Left Column: Menu Selector */}
          <div className="space-y-6">
            <MonoEyebrow>CHOOSE YOUR ENTRY</MonoEyebrow>

            <div className="border border-border/80 rounded-md divide-y divide-border/80 bg-background overflow-hidden">
              <button
                type="button"
                onClick={() => {
                  setEntryType("language");
                  setErrorMsg("");
                  if (isEditing && editingItem?.type !== "language") {
                    handleCancelEdit();
                  }
                }}
                className={`w-full text-left p-4 transition-colors cursor-pointer ${
                  entryType === "language"
                    ? "bg-card/90 font-medium"
                    : "hover:bg-card/40"
                }`}
              >
                <div className="font-sans text-[15px] text-foreground">
                  {isEditing && editingItem?.type === "language"
                    ? "Edit language"
                    : "Add a language"}
                </div>
                <div className="font-mono text-[11px] text-muted-foreground mt-0.5">
                  A specimen page
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setEntryType("fact");
                  setErrorMsg("");
                  if (isEditing && editingItem?.type !== "fact") {
                    handleCancelEdit();
                  }
                }}
                className={`w-full text-left p-4 transition-colors cursor-pointer ${
                  entryType === "fact"
                    ? "bg-card/90 font-medium"
                    : "hover:bg-card/40"
                }`}
              >
                <div className="font-sans text-[15px] text-foreground">
                  {isEditing && editingItem?.type === "fact"
                    ? "Edit field note"
                    : "Add a field note"}
                </div>
                <div className="font-mono text-[11px] text-muted-foreground mt-0.5">
                  One surprising truth
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  setEntryType("guideline");
                  setErrorMsg("");
                  if (isEditing && editingItem?.type !== "guideline") {
                    handleCancelEdit();
                  }
                }}
                className={`w-full text-left p-4 transition-colors cursor-pointer ${
                  entryType === "guideline"
                    ? "bg-card/90 font-medium"
                    : "hover:bg-card/40"
                }`}
              >
                <div className="font-sans text-[15px] text-foreground">
                  {isEditing && editingItem?.type === "guideline"
                    ? "Edit guideline"
                    : "Add a guideline"}
                </div>
                <div className="font-mono text-[11px] text-muted-foreground mt-0.5">
                  One practical rule
                </div>
              </button>
            </div>

            <p className="text-[13px] text-muted-foreground font-sans leading-relaxed">
              Field notes should be verifiable. Guidelines should describe a rule
              you have seen save someone time. You can edit any contribution you
              file at any time.
            </p>
          </div>

          {/* Right Column: Form Panel on bg-card */}
          <div className="bg-card/80 border border-border/80 rounded-lg p-6 sm:p-8 space-y-6">
            {!user ? (
              <div className="text-center py-10 space-y-4">
                <h3 className="font-display text-[22px] text-foreground">
                  Sign in to file entries
                </h3>
                <p className="text-[14px] text-muted-foreground font-sans max-w-sm mx-auto">
                  Contributors have entries signed with their name and can edit
                  their contributions anytime.
                </p>
                <Button
                  variant="primary"
                  onClick={() => onNavigate("/signin?next=/contribute")}
                  className="mt-2"
                >
                  Sign in or create account
                </Button>
              </div>
            ) : (
              <div>
                {/* Published / Saved Success Card with EDIT BUTTON */}
                {publishedContribution && (
                  <div className="bg-background border-2 border-primary/60 rounded-lg p-5 sm:p-6 space-y-4 shadow-sm mb-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="inline-flex items-center gap-2 font-mono text-[11px] text-primary font-semibold tracking-wider uppercase">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <span>Contribution Published & Saved</span>
                      </div>
                      <span className="font-mono text-[11px] bg-primary/10 text-primary px-2 py-0.5 rounded uppercase">
                        {publishedContribution.type}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-display text-[22px] text-foreground">
                        {publishedContribution.title}
                      </h3>
                      {publishedContribution.preview && (
                        <p className="font-sans text-[14px] text-muted-foreground mt-1 line-clamp-2">
                          {publishedContribution.preview}
                        </p>
                      )}
                    </div>

                    <p className="font-sans text-[13px] text-muted-foreground">
                      Your entry is published. If you are not satisfied with
                      your contribution, you can edit it immediately below:
                    </p>

                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      {/* PRIMARY EDIT BUTTON */}
                      <Button
                        type="button"
                        variant="primary"
                        onClick={() =>
                          handleStartEditPublished(publishedContribution)
                        }
                        className="inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                        <span>Edit your contribution</span>
                      </Button>

                      {publishedContribution.slug && (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() =>
                            onNavigate(
                              `/languages/${publishedContribution.slug}`,
                            )
                          }
                          className="inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>View in field guide</span>
                        </Button>
                      )}

                      <Button
                        type="button"
                        variant="outline"
                        onClick={handleAddNewContribution}
                        className="cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5 mr-1" />
                        <span>File another entry</span>
                      </Button>
                    </div>
                  </div>
                )}

                {/* Edit Mode Banner */}
                {isEditing && (
                  <div className="flex items-center justify-between p-3.5 mb-6 bg-primary/10 border border-primary/30 rounded-md text-foreground">
                    <div className="flex items-center gap-2 font-mono text-[12px]">
                      <Pencil className="w-4 h-4 text-primary shrink-0" />
                      <span>
                        EDITING CONTRIBUTION ·{" "}
                        <span className="font-semibold uppercase">
                          {editingItem?.type}
                        </span>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCancelEdit}
                      className="font-mono text-[11px] text-muted-foreground hover:text-foreground underline cursor-pointer"
                    >
                      Cancel edit
                    </button>
                  </div>
                )}

                {errorMsg && (
                  <div className="mb-6 p-3 bg-red-500/10 border border-red-500/30 rounded font-mono text-[12px] text-red-600">
                    {errorMsg}
                  </div>
                )}

                {/* Form 1: Language */}
                {entryType === "language" && (
                  <form onSubmit={handleLanguageSubmit} className="space-y-6">
                    {/* Row: Name + Released */}
                    <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-4">
                      <div>
                        <label className="block font-mono text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                          LANGUAGE NAME
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={60}
                          value={langForm.name}
                          onChange={(e) =>
                            setLangForm({ ...langForm, name: e.target.value })
                          }
                          placeholder="e.g. Gleam"
                          className="w-full h-10 px-3 bg-background border border-border rounded-md font-sans text-[14px] text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
                        />
                      </div>
                      <div>
                        <label className="block font-mono text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                          RELEASED
                        </label>
                        <input
                          type="number"
                          min="1940"
                          max="2030"
                          value={langForm.year}
                          onChange={(e) =>
                            setLangForm({ ...langForm, year: e.target.value })
                          }
                          placeholder="2016"
                          className="w-full h-10 px-3 bg-background border border-border rounded-md font-sans text-[14px] text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
                        />
                      </div>
                    </div>

                    {/* Paradigms */}
                    <div>
                      <label className="block font-mono text-[11px] uppercase tracking-wider text-muted-foreground mb-2">
                        PARADIGMS
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {availableParadigms.map((p) => {
                          const isSelected = langForm.paradigms.includes(
                            p.toLowerCase(),
                          );
                          return (
                            <SyntaxChip
                              key={p}
                              label={p}
                              selected={isSelected}
                              onClick={() => toggleParadigm(p)}
                            />
                          );
                        })}
                      </div>
                    </div>

                    {/* Row: Typing + Execution */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block font-mono text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                          TYPING
                        </label>
                        <input
                          type="text"
                          maxLength={60}
                          value={langForm.typing}
                          onChange={(e) =>
                            setLangForm({ ...langForm, typing: e.target.value })
                          }
                          placeholder="static, strong"
                          className="w-full h-10 px-3 bg-background border border-border rounded-md font-sans text-[14px] text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
                        />
                      </div>
                      <div>
                        <label className="block font-mono text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                          EXECUTION
                        </label>
                        <input
                          type="text"
                          maxLength={60}
                          value={langForm.execution}
                          onChange={(e) =>
                            setLangForm({
                              ...langForm,
                              execution: e.target.value,
                            })
                          }
                          placeholder="compiled to native / BEAM"
                          className="w-full h-10 px-3 bg-background border border-border rounded-md font-sans text-[14px] text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
                        />
                      </div>
                    </div>

                    {/* One-Line Summary */}
                    <div>
                      <label className="block font-mono text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                        ONE-LINE SUMMARY
                      </label>
                      <input
                        type="text"
                        maxLength={200}
                        value={langForm.tagline}
                        onChange={(e) =>
                          setLangForm({ ...langForm, tagline: e.target.value })
                        }
                        placeholder="A short punchy thesis on what makes this language distinct"
                        className="w-full h-10 px-3 bg-background border border-border rounded-md font-sans text-[14px] text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
                      />
                    </div>

                    {/* Overview */}
                    <div>
                      <label className="block font-mono text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                        OVERVIEW (SERIF ARTICLE PROSE)
                      </label>
                      <textarea
                        rows={4}
                        required
                        maxLength={5000}
                        value={langForm.overview}
                        onChange={(e) =>
                          setLangForm({ ...langForm, overview: e.target.value })
                        }
                        placeholder="Describe the historical context, creator motivations, and core design trade-offs..."
                        className="w-full p-3 bg-background border border-border rounded-md font-serif text-[15px] leading-relaxed text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40 focus:border-primary"
                      />
                    </div>

                    {/* Hello World Code */}
                    <div>
                      <label className="block font-mono text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                        HELLO WORLD CODE SPECIMEN
                      </label>
                      <textarea
                        rows={4}
                        maxLength={4000}
                        value={langForm.hello_world}
                        onChange={(e) =>
                          setLangForm({
                            ...langForm,
                            hello_world: e.target.value,
                          })
                        }
                        placeholder="fn main() {\n    // Code here\n}"
                        className="w-full p-3 bg-foreground text-background border border-foreground/30 rounded-md font-mono text-[13px] leading-relaxed focus:outline-none focus:ring-2 focus:ring-primary/60"
                      />
                    </div>

                    <div className="pt-2 flex flex-wrap items-center gap-3">
                      <Button
                        type="submit"
                        variant="primary"
                        disabled={submitting}
                        className="w-full sm:w-auto"
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin mr-2" />
                            <span>
                              {isEditing
                                ? "Saving changes..."
                                : "Filing entry..."}
                            </span>
                          </>
                        ) : isEditing ? (
                          <>
                            <Check className="w-4 h-4 mr-1.5" />
                            <span>Save changes</span>
                          </>
                        ) : (
                          <span>File this entry</span>
                        )}
                      </Button>

                      {isEditing && (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={handleCancelEdit}
                        >
                          Cancel
                        </Button>
                      )}
                    </div>
                  </form>
                )}

                {/* Form 2: Fact */}
                {entryType === "fact" && (
                  <form onSubmit={handleFactSubmit} className="space-y-6">
                    <div>
                      <label className="block font-mono text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                        TARGET LANGUAGE SPECIMEN
                      </label>
                      <select
                        value={factForm.languageSlug}
                        onChange={(e) =>
                          setFactForm({
                            ...factForm,
                            languageSlug: e.target.value,
                          })
                        }
                        className="w-full h-10 px-3 bg-background border border-border rounded-md font-sans text-[14px] text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                      >
                        {languagesList.map((l) => (
                          <option key={l.slug} value={l.slug}>
                            {l.name} (Specimen No.{" "}
                            {String(l.specimen_no).padStart(3, "0")})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-mono text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                        ONE SURPRISING TRUTH (FIELD NOTE)
                      </label>
                      <textarea
                        rows={4}
                        required
                        maxLength={1000}
                        value={factForm.text}
                        onChange={(e) =>
                          setFactForm({ ...factForm, text: e.target.value })
                        }
                        placeholder="Share a verifiable technical curiosity, historical anecdote, or design anomaly..."
                        className="w-full p-3 bg-background border border-border rounded-md font-sans text-[15px] leading-relaxed text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                      />
                    </div>

                    <div className="pt-2 flex flex-wrap items-center gap-3">
                      <Button
                        type="submit"
                        variant="primary"
                        disabled={submitting}
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin mr-2" />
                            <span>
                              {isEditing
                                ? "Saving note..."
                                : "Filing field note..."}
                            </span>
                          </>
                        ) : isEditing ? (
                          <>
                            <Check className="w-4 h-4 mr-1.5" />
                            <span>Save changes</span>
                          </>
                        ) : (
                          <span>File this field note</span>
                        )}
                      </Button>

                      {isEditing && (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={handleCancelEdit}
                        >
                          Cancel
                        </Button>
                      )}
                    </div>
                  </form>
                )}

                {/* Form 3: Guideline */}
                {entryType === "guideline" && (
                  <form onSubmit={handleGuidelineSubmit} className="space-y-6">
                    <div>
                      <label className="block font-mono text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                        TARGET LANGUAGE SPECIMEN
                      </label>
                      <select
                        value={guidelineForm.languageSlug}
                        onChange={(e) =>
                          setGuidelineForm({
                            ...guidelineForm,
                            languageSlug: e.target.value,
                          })
                        }
                        className="w-full h-10 px-3 bg-background border border-border rounded-md font-sans text-[14px] text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                      >
                        {languagesList.map((l) => (
                          <option key={l.slug} value={l.slug}>
                            {l.name} (Specimen No.{" "}
                            {String(l.specimen_no).padStart(3, "0")})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-mono text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                        GUIDELINE TITLE / RULE SUMMARY
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={guidelineForm.title}
                        onChange={(e) =>
                          setGuidelineForm({
                            ...guidelineForm,
                            title: e.target.value,
                          })
                        }
                        placeholder="e.g. Always check errors immediately with annotated context"
                        className="w-full h-10 px-3 bg-background border border-border rounded-md font-sans text-[14px] text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                      />
                    </div>

                    <div>
                      <label className="block font-mono text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                        RATIONALE & BEHAVIOR
                      </label>
                      <textarea
                        rows={3}
                        required
                        maxLength={3000}
                        value={guidelineForm.body}
                        onChange={(e) =>
                          setGuidelineForm({
                            ...guidelineForm,
                            body: e.target.value,
                          })
                        }
                        placeholder="Explain why this rule prevents failures or saves engineering time..."
                        className="w-full p-3 bg-background border border-border rounded-md font-sans text-[14px] leading-relaxed text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block font-mono text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                          WHEN TO USE
                        </label>
                        <input
                          type="text"
                          maxLength={500}
                          value={guidelineForm.when_to_use}
                          onChange={(e) =>
                            setGuidelineForm({
                              ...guidelineForm,
                              when_to_use: e.target.value,
                            })
                          }
                          placeholder="Public APIs, memory critical boundaries"
                          className="w-full h-10 px-3 bg-background border border-border rounded-md font-sans text-[14px] text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                        />
                      </div>
                      <div>
                        <label className="block font-mono text-[11px] uppercase tracking-wider text-muted-foreground mb-1.5">
                          AVOID
                        </label>
                        <input
                          type="text"
                          maxLength={500}
                          value={guidelineForm.avoid}
                          onChange={(e) =>
                            setGuidelineForm({
                              ...guidelineForm,
                              avoid: e.target.value,
                            })
                          }
                          placeholder="Loose equality comparisons"
                          className="w-full h-10 px-3 bg-background border border-border rounded-md font-sans text-[14px] text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
                        />
                      </div>
                    </div>

                    <div className="pt-2 flex flex-wrap items-center gap-3">
                      <Button
                        type="submit"
                        variant="primary"
                        disabled={submitting}
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin mr-2" />
                            <span>
                              {isEditing
                                ? "Saving guideline..."
                                : "Filing guideline..."}
                            </span>
                          </>
                        ) : isEditing ? (
                          <>
                            <Check className="w-4 h-4 mr-1.5" />
                            <span>Save changes</span>
                          </>
                        ) : (
                          <span>File this guideline</span>
                        )}
                      </Button>

                      {isEditing && (
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={handleCancelEdit}
                        >
                          Cancel
                        </Button>
                      )}
                    </div>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
