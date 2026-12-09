// src/lib/pbApi.js
import { pb } from "./pb";
import { ApiError } from "./apiErrors";

const slugify = (text) =>
  String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, "")
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);

const normalizeLanguage = (r) => ({
  ...r,
  paradigms: Array.isArray(r.paradigms) ? r.paradigms : [],
  created_at: r.created_at || r.created,
  updated_at: r.updated_at || r.updated,
});

const normalizeEntry = (r) => ({
  ...r,
  created_at: r.created_at || r.created,
  updated_at: r.updated_at || r.updated,
});

function toApiError(err, fallback = "Request failed") {
  if (err instanceof ApiError) return err;
  const status = err?.status || 400;
  const data = err?.response?.data;
  if (data && typeof data === "object") {
    const firstKey = Object.keys(data)[0];
    if (firstKey && data[firstKey]?.message) {
      return new ApiError(status, `${firstKey}: ${data[firstKey].message}`);
    }
  }
  return new ApiError(status, err?.response?.message || err?.message || fallback);
}

function requirePbUser() {
  if (!pb.authStore.isValid || !pb.authStore.record) {
    throw new ApiError(401, "Authentication required");
  }
  return pb.authStore.record;
}

function displayAuthor(user) {
  return (
    user.name?.trim() ||
    user.username?.trim() ||
    user.email?.split("@")[0] ||
    "Contributor"
  );
}

async function getVotesMap(targetType, targetIds, currentUserId) {
  const counts = new Map();
  const userVoted = new Set();
  if (!targetIds.length) return { counts, userVoted };

  const allVotes = await pb.collection("votes").getFullList({
    filter: pb.filter("target_type = {:type}", { type: targetType }),
    fields: "target_id,user",
  });

  const allowed = new Set(targetIds);
  for (const v of allVotes) {
    if (!allowed.has(v.target_id)) continue;
    counts.set(v.target_id, (counts.get(v.target_id) || 0) + 1);
    if (currentUserId && v.user === currentUserId) {
      userVoted.add(v.target_id);
    }
  }
  return { counts, userVoted };
}

export async function pbApi(path, options = {}) {
  const method = (options.method || "GET").toUpperCase();
  const body = options.body ? JSON.parse(options.body) : {};
  const [pathname, searchStr] = path.split("?");
  const params = new URLSearchParams(searchStr || "");

  try {
    // Health
    if (pathname === "/api/" || pathname === "/api") {
      return { message: "The Language Field Guide (PocketBase) is online." };
    }

    // Stats
    if (pathname === "/api/stats" && method === "GET") {
      const [langsRes, factsRes, glRes] = await Promise.all([
        pb.collection("languages").getFullList({ fields: "id,created_by" }),
        pb.collection("facts").getFullList({ fields: "id,created_by" }),
        pb.collection("guidelines").getFullList({ fields: "id,created_by" }),
      ]);
      const authors = new Set([
        ...langsRes.map((x) => x.created_by).filter(Boolean),
        ...factsRes.map((x) => x.created_by).filter(Boolean),
        ...glRes.map((x) => x.created_by).filter(Boolean),
      ]);
      return {
        languages: langsRes.length,
        facts: factsRes.length,
        guidelines: glRes.length,
        contributors: Math.max(authors.size, 1),
      };
    }

    // Activity feed
    if (pathname === "/api/activity" && method === "GET") {
      const limit = Math.min(parseInt(params.get("limit") || "10", 10), 50);
      const [allLangs, recentFacts, recentGl] = await Promise.all([
        pb.collection("languages").getFullList({ sort: "-created" }),
        pb.collection("facts").getList(1, limit, { sort: "-created" }),
        pb.collection("guidelines").getList(1, limit, { sort: "-created" }),
      ]);

      const langMap = new Map(allLangs.map((l) => [l.id, l]));
      const items = [
        ...allLangs.slice(0, limit).map((l) => ({
          id: l.id,
          type: "language",
          title: `Added specimen ${l.name}`,
          language_name: l.name,
          language_slug: l.slug,
          author: l.author || "Curator",
          created_at: l.created,
        })),
        ...recentFacts.items.map((f) => {
          const l = langMap.get(f.language_id);
          return {
            id: f.id,
            type: "fact",
            title: `Note on ${l?.name || "Language"}: ${f.text.slice(0, 60)}${f.text.length > 60 ? "..." : ""}`,
            language_name: l?.name || "Language",
            language_slug: l?.slug || "",
            author: f.author || "Curator",
            created_at: f.created,
          };
        }),
        ...recentGl.items.map((g) => {
          const l = langMap.get(g.language_id);
          return {
            id: g.id,
            type: "guideline",
            title: `Rule on ${l?.name || "Language"}: ${g.title}`,
            language_name: l?.name || "Language",
            language_slug: l?.slug || "",
            author: g.author || "Curator",
            created_at: g.created,
          };
        }),
      ];
      items.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      return items.slice(0, limit);
    }

    // My contributions
    if (pathname === "/api/me/contributions" && method === "GET") {
      const u = requirePbUser();
      const filter = pb.filter("created_by = {:uid}", { uid: u.id });
      const [langs, facts, guidelines] = await Promise.all([
        pb.collection("languages").getFullList({ filter, sort: "-created" }),
        pb.collection("facts").getFullList({ filter, sort: "-created" }),
        pb.collection("guidelines").getFullList({ filter, sort: "-created" }),
      ]);

      const [factVotes, glVotes] = await Promise.all([
        getVotesMap("facts", facts.map((f) => f.id), u.id),
        getVotesMap("guidelines", guidelines.map((g) => g.id), u.id),
      ]);

      return {
        languages: langs.map(normalizeLanguage),
        facts: facts.map((f) => ({
          ...normalizeEntry(f),
          votes: factVotes.counts.get(f.id) || 0,
          voted: factVotes.userVoted.has(f.id),
        })),
        guidelines: guidelines.map((g) => ({
          ...normalizeEntry(g),
          votes: glVotes.counts.get(g.id) || 0,
          voted: glVotes.userVoted.has(g.id),
        })),
      };
    }

    // Languages list
    if (pathname === "/api/languages" && method === "GET") {
      const paradigm = params.get("paradigm")?.toLowerCase();
      const era = params.get("era");
      const search = params.get("search")?.trim().toLowerCase();
      const sort = params.get("sort") || "specimen";

      const [langs, facts, guidelines] = await Promise.all([
        pb.collection("languages").getFullList({ sort: "specimen_no,created" }),
        pb.collection("facts").getFullList({ fields: "id,language_id" }),
        pb.collection("guidelines").getFullList({ fields: "id,language_id" }),
      ]);

      const factsCounts = facts.reduce(
        (acc, f) => ((acc[f.language_id] = (acc[f.language_id] || 0) + 1), acc),
        {},
      );
      const glCounts = guidelines.reduce(
        (acc, g) => ((acc[g.language_id] = (acc[g.language_id] || 0) + 1), acc),
        {},
      );

      let list = langs.map((l) => {
        const fc = factsCounts[l.id] || 0;
        const gc = glCounts[l.id] || 0;
        return {
          ...normalizeLanguage(l),
          facts_count: fc,
          guidelines_count: gc,
          notes_count: fc + gc,
          contributor_count: 1 + (fc > 0 ? 1 : 0),
        };
      });

      if (paradigm) {
        list = list.filter((l) =>
          (l.paradigms || []).some((p) => p.toLowerCase().includes(paradigm)),
        );
      }
      if (era) {
        const match = era.match(/\d{4}/);
        if (match) {
          const start = parseInt(match[0], 10);
          list = list.filter((l) => l.year >= start && l.year <= start + 9);
        }
      }
      if (search) {
        list = list.filter(
          (l) =>
            l.name.toLowerCase().includes(search) ||
            (l.tagline || "").toLowerCase().includes(search) ||
            (l.overview || "").toLowerCase().includes(search) ||
            (l.paradigms || []).some((p) => p.toLowerCase().includes(search)),
        );
      }

      if (sort === "newest") {
        list.sort(
          (a, b) =>
            (b.year || 0) - (a.year || 0) ||
            (b.specimen_no || 0) - (a.specimen_no || 0),
        );
      } else if (sort === "notes") {
        list.sort(
          (a, b) =>
            (b.notes_count || 0) - (a.notes_count || 0) ||
            (a.specimen_no || 0) - (b.specimen_no || 0),
        );
      } else {
        list.sort(
          (a, b) => (a.specimen_no || 9999) - (b.specimen_no || 9999),
        );
      }

      return list;
    }

    // Create language
    if (pathname === "/api/languages" && method === "POST") {
      const u = requirePbUser();
      const name = (body.name || "").trim().slice(0, 60);
      if (!name) throw new ApiError(400, "Language name is required.");
      const slug = slugify(name);
      if (!slug) throw new ApiError(400, "Invalid language name.");

      const existing = await pb.collection("languages").getList(1, 1, {
        filter: pb.filter("slug = {:slug}", { slug }),
        fields: "id",
      });
      if (existing.totalItems > 0) {
        throw new ApiError(400, `Specimen '${name}' already exists.`);
      }

      const allLangs = await pb
        .collection("languages")
        .getFullList({ fields: "specimen_no" });
      const maxSpec = allLangs.reduce(
        (m, l) => Math.max(m, l.specimen_no || 0),
        0,
      );

      const currentYear = new Date().getFullYear();
      const parsedYear = parseInt(body.year, 10);
      const year =
        Number.isFinite(parsedYear) &&
        parsedYear >= 1940 &&
        parsedYear <= currentYear + 2
          ? parsedYear
          : currentYear;

      const created = await pb.collection("languages").create({
        slug,
        name,
        tagline: (body.tagline || "").trim().slice(0, 200),
        overview: (body.overview || "").trim().slice(0, 5000),
        year,
        designer: (body.designer || "").trim().slice(0, 80),
        paradigms: (body.paradigms || [])
          .slice(0, 8)
          .map((p) => String(p).trim().toLowerCase().slice(0, 30)),
        typing: (body.typing || "").trim().slice(0, 60),
        execution: (body.execution || "").trim().slice(0, 60),
        hello_world: (body.hello_world || "").trim().slice(0, 4000),
        specimen_no: maxSpec + 1,
        author: displayAuthor(u),
        created_by: u.id,
        seeded: false,
      });

      return { language: normalizeLanguage(created) };
    }

    // Specimen detail
    const detailMatch = pathname.match(/^\/api\/languages\/([^/]+)$/);
    if (detailMatch && method === "GET") {
      const key = detailMatch[1];
      let language;
      try {
        language = await pb.collection("languages").getFirstListItem(
          pb.filter("slug = {:slug} || id = {:id}", {
            slug: key.toLowerCase(),
            id: key,
          }),
        );
      } catch (err) {
        if (err?.status === 404) {
          throw new ApiError(404, "Language specimen not found");
        }
        throw err;
      }

      const uid = pb.authStore.record?.id;
      const itemFilter = pb.filter("language_id = {:lid}", { lid: language.id });
      const [facts, guidelines] = await Promise.all([
        pb
          .collection("facts")
          .getFullList({ filter: itemFilter, sort: "created" }),
        pb
          .collection("guidelines")
          .getFullList({ filter: itemFilter, sort: "created" }),
      ]);

      const [factVotes, glVotes] = await Promise.all([
        getVotesMap("facts", facts.map((f) => f.id), uid),
        getVotesMap("guidelines", guidelines.map((g) => g.id), uid),
      ]);

      return {
        language: normalizeLanguage(language),
        facts: facts.map((f) => ({
          ...normalizeEntry(f),
          votes: factVotes.counts.get(f.id) || 0,
          voted: factVotes.userVoted.has(f.id),
        })),
        guidelines: guidelines.map((g) => ({
          ...normalizeEntry(g),
          votes: glVotes.counts.get(g.id) || 0,
          voted: glVotes.userVoted.has(g.id),
        })),
      };
    }

    // Update language specimen
    if (detailMatch && (method === "PUT" || method === "PATCH")) {
      const u = requirePbUser();
      const key = detailMatch[1];
      const lang = await pb.collection("languages").getFirstListItem(
        pb.filter("id = {:id} || slug = {:slug}", {
          id: key,
          slug: key.toLowerCase(),
        }),
      );
      if (lang.created_by !== u.id) {
        throw new ApiError(403, "Only the author can edit this entry");
      }

      const patch = {};
      if (body.name !== undefined) {
        const name = (body.name || "").trim().slice(0, 60);
        if (!name) throw new ApiError(400, "Language name is required.");
        const newSlug = slugify(name);
        if (newSlug !== lang.slug) {
          const dup = await pb.collection("languages").getList(1, 1, {
            filter: pb.filter("slug = {:slug} && id != {:id}", {
              slug: newSlug,
              id: lang.id,
            }),
            fields: "id",
          });
          if (dup.totalItems > 0) {
            throw new ApiError(400, `Specimen '${name}' already exists.`);
          }
        }
        patch.name = name;
        patch.slug = newSlug;
      }
      if (body.year !== undefined) {
        const currentYear = new Date().getFullYear();
        const parsedYear = parseInt(body.year, 10);
        if (
          Number.isFinite(parsedYear) &&
          parsedYear >= 1940 &&
          parsedYear <= currentYear + 2
        ) {
          patch.year = parsedYear;
        }
      }
      if (body.tagline !== undefined) {
        patch.tagline = (body.tagline || "").trim().slice(0, 200);
      }
      if (body.overview !== undefined) {
        patch.overview = (body.overview || "").trim().slice(0, 5000);
      }
      if (body.paradigms !== undefined && Array.isArray(body.paradigms)) {
        patch.paradigms = body.paradigms
          .slice(0, 8)
          .map((p) => String(p).trim().toLowerCase().slice(0, 30));
      }
      if (body.typing !== undefined) {
        patch.typing = (body.typing || "").trim().slice(0, 60);
      }
      if (body.execution !== undefined) {
        patch.execution = (body.execution || "").trim().slice(0, 60);
      }
      if (body.hello_world !== undefined) {
        patch.hello_world = (body.hello_world || "").trim().slice(0, 4000);
      }

      const updated = await pb.collection("languages").update(lang.id, patch);
      return { language: normalizeLanguage(updated) };
    }

    // Delete language specimen
    if (detailMatch && method === "DELETE") {
      const u = requirePbUser();
      const key = detailMatch[1];
      const lang = await pb.collection("languages").getFirstListItem(
        pb.filter("id = {:id} || slug = {:slug}", {
          id: key,
          slug: key.toLowerCase(),
        }),
      );
      if (lang.created_by !== u.id) {
        throw new ApiError(403, "Only the author can delete this entry");
      }
      await pb.collection("languages").delete(lang.id);
      return { deleted: true };
    }

    // Add fact or guideline
    const addMatch = pathname.match(
      /^\/api\/languages\/([^/]+)\/(facts|guidelines)$/,
    );
    if (addMatch && method === "POST") {
      const u = requirePbUser();
      const [, slug, type] = addMatch;
      const lang = await pb
        .collection("languages")
        .getFirstListItem(pb.filter("slug = {:slug}", { slug: slug.toLowerCase() }));

      if (type === "facts") {
        const text = (body.text || "").trim().slice(0, 1000);
        if (text.length < 5) {
          throw new ApiError(400, "Note text must be at least 5 characters");
        }
        const created = await pb.collection("facts").create({
          language_id: lang.id,
          text,
          author: displayAuthor(u),
          created_by: u.id,
        });
        return {
          fact: { ...normalizeEntry(created), votes: 0, voted: false },
          language_slug: lang.slug,
        };
      }

      const title = (body.title || "").trim().slice(0, 120);
      const glBody = (body.body || "").trim().slice(0, 3000);
      if (title.length < 3) {
        throw new ApiError(400, "Rule title must be at least 3 characters");
      }
      if (glBody.length < 5) {
        throw new ApiError(400, "Rule body must be at least 5 characters");
      }

      const created = await pb.collection("guidelines").create({
        language_id: lang.id,
        title,
        body: glBody,
        when_to_use: (body.when_to_use || "").trim().slice(0, 500),
        avoid: (body.avoid || "").trim().slice(0, 500),
        category: (body.category || "Practical Guidelines").trim().slice(0, 60),
        author: displayAuthor(u),
        created_by: u.id,
      });
      return {
        guideline: { ...normalizeEntry(created), votes: 0, voted: false },
        language_slug: lang.slug,
      };
    }

    // Vote toggle (facts / guidelines)
    const voteMatch = pathname.match(
      /^\/api\/(facts|guidelines)\/([^/]+)\/vote$/,
    );
    if (voteMatch && method === "POST") {
      const u = requirePbUser();
      const [, type, id] = voteMatch;
      let existingVote = null;
      try {
        existingVote = await pb.collection("votes").getFirstListItem(
          pb.filter(
            "target_type = {:type} && target_id = {:id} && user = {:uid}",
            { type, id, uid: u.id },
          ),
        );
      } catch (err) {
        if (err?.status !== 404) throw err;
      }

      let voted;
      if (existingVote) {
        await pb.collection("votes").delete(existingVote.id);
        voted = false;
      } else {
        await pb.collection("votes").create({
          target_type: type,
          target_id: id,
          user: u.id,
        });
        voted = true;
      }

      const countRes = await pb.collection("votes").getList(1, 1, {
        filter: pb.filter("target_type = {:type} && target_id = {:id}", {
          type,
          id,
        }),
        fields: "id",
      });
      return { id, votes: countRes.totalItems, voted };
    }

    // Single entry GET / PUT / PATCH / DELETE (facts / guidelines)
    const entryMatch = pathname.match(/^\/api\/(facts|guidelines)\/([^/]+)$/);
    if (entryMatch) {
      const [, type, id] = entryMatch;
      const key = type === "facts" ? "fact" : "guideline";

      if (method === "GET") {
        const item = await pb.collection(type).getOne(id);
        return { [key]: normalizeEntry(item) };
      }

      if (method === "PUT" || method === "PATCH") {
        const u = requirePbUser();
        const existing = await pb.collection(type).getOne(id);
        if (existing.created_by !== u.id) {
          throw new ApiError(403, "Only the author can edit this entry");
        }

        const patch = {};
        if (body.languageSlug) {
          const targetLang = await pb.collection("languages").getFirstListItem(
            pb.filter("slug = {:slug}", {
              slug: body.languageSlug.toLowerCase(),
            }),
          );
          patch.language_id = targetLang.id;
        }

        if (type === "facts") {
          if (body.text !== undefined) {
            const text = (body.text || "").trim().slice(0, 1000);
            if (text.length < 5) {
              throw new ApiError(
                400,
                "Note text must be at least 5 characters",
              );
            }
            patch.text = text;
          }
        } else {
          if (body.title !== undefined) {
            const title = (body.title || "").trim().slice(0, 120);
            if (title.length < 3) {
              throw new ApiError(
                400,
                "Rule title must be at least 3 characters",
              );
            }
            patch.title = title;
          }
          if (body.body !== undefined) {
            const glBody = (body.body || "").trim().slice(0, 3000);
            if (glBody.length < 5) {
              throw new ApiError(
                400,
                "Rule body must be at least 5 characters",
              );
            }
            patch.body = glBody;
          }
          if (body.when_to_use !== undefined) {
            patch.when_to_use = (body.when_to_use || "").trim().slice(0, 500);
          }
          if (body.avoid !== undefined) {
            patch.avoid = (body.avoid || "").trim().slice(0, 500);
          }
          if (body.category !== undefined) {
            patch.category = (body.category || "Practical Guidelines")
              .trim()
              .slice(0, 60);
          }
        }

        const updated = await pb.collection(type).update(id, patch);
        return { [key]: normalizeEntry(updated) };
      }

      if (method === "DELETE") {
        const u = requirePbUser();
        const existing = await pb.collection(type).getOne(id);
        if (existing.created_by !== u.id) {
          throw new ApiError(403, "Only the author can delete this entry");
        }
        await pb.collection(type).delete(id);
        return { deleted: true };
      }
    }

    throw new ApiError(404, `Endpoint ${method} ${pathname} not found`);
  } catch (err) {
    throw toApiError(err);
  }
}
