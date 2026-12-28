(function (global) {
  "use strict";

  const SCHEMA_VERSION = 3;
  const STORAGE_KEYS = {
    session: "gomution_session",
    profileCache: "gomution_user_profile_v1",
    settingsCache: "gomution_user_settings_v1",
    theme: "gomution_idx_theme",
    controls: "gomution_page_controls_v1",
    syncChannel: "gomution_dev_sync_v1"
  };

  function sanitizeHandle(raw) {
    return (
      String(raw || "")
        .trim()
        .replace(/^@+/, "")
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, "")
        .slice(0, 32) || "gomution_builder"
    );
  }

  function sanitizeUrl(raw, fallback) {
    const s = String(raw || "").trim();
    if (!s) return fallback || "";
    if (/^(https?:\/\/|\/|\.\.?\/|data:image\/|blob:)/i.test(s)) return s;
    return fallback || "";
  }

  function sanitizeArray(arr, maxLen) {
    const limit = typeof maxLen === "number" ? maxLen : 30;
    if (!Array.isArray(arr)) return [];
    return arr
      .map((item) => String(item || "").trim())
      .filter(Boolean)
      .slice(0, limit);
  }

  function createDefaultInventions(items) {
    if (!Array.isArray(items)) return [];
    return items.slice(0, 30).map((item, idx) => {
      const it = item && typeof item === "object" ? item : {};
      return {
        id: String(it.id || `inv_${idx + 1}`).trim(),
        title: String(it.title || "Untitled Invention").trim().slice(0, 120),
        category: String(it.category || "Hardware").trim().slice(0, 48),
        summary: String(it.summary || "").trim().slice(0, 600),
        historicalContext: String(it.historicalContext || "").trim().slice(0, 600),
        materialsUsed: sanitizeArray(it.materialsUsed, 20),
        patentOrIpStatus: String(it.patentOrIpStatus || "Open Source / Public Domain").trim().slice(0, 100),
        patentNumber: String(it.patentNumber || "").trim().slice(0, 64),
        yearCreated: Number(it.yearCreated) || new Date().getFullYear(),
        documentationUrl: sanitizeUrl(it.documentationUrl, ""),
        sourceOrDemoUrl: sanitizeUrl(it.sourceOrDemoUrl, ""),
        isFeatured: Boolean(it.isFeatured)
      };
    });
  }

  function createDefaultChronology(items) {
    if (!Array.isArray(items)) return [];
    return items.slice(0, 25).map((item, idx) => {
      const it = item && typeof item === "object" ? item : {};
      return {
        id: String(it.id || `chron_${idx + 1}`).trim(),
        year: Number(it.year) || new Date().getFullYear(),
        eventTitle: String(it.eventTitle || "Milestone").trim().slice(0, 120),
        description: String(it.description || "").trim().slice(0, 400),
        institutionOrContext: String(it.institutionOrContext || "").trim().slice(0, 120),
        referenceUrl: sanitizeUrl(it.referenceUrl, "")
      };
    });
  }

  function createDefaultProfile(overrides) {
    const o = overrides && typeof overrides === "object" ? overrides : {};
    const handle = sanitizeHandle(o.handle || o.uniqueHandle);
    const inventions = createDefaultInventions(o.inventions);
    const chronology = createDefaultChronology(
      o.inventorChronology || o.history || o.background
    );

    const patentCountFromList = inventions.filter((i) => Boolean(i.patentNumber)).length;
    const openSourceFromList = inventions.filter((i) => !i.patentNumber).length;

    return {
      schemaVersion: SCHEMA_VERSION,
      userKey: String(o.userKey || o.id || "").trim(),
      handle,

      identity: {
        displayName: String(o.identity?.displayName || o.displayName || o.name || handle).trim().slice(0, 64),
        legalName: String(o.identity?.legalName || "").trim().slice(0, 100),
        aliases: sanitizeArray(o.identity?.aliases, 10),
        role: String(o.identity?.role || o.role || "Inventor & Maker").trim().slice(0, 64),
        craftCategory: String(o.identity?.craftCategory || o.craftCategory || "Robotics & Electronics").trim().slice(0, 64),
        headline: String(o.identity?.headline || o.tagline || "").trim().slice(0, 140),
        bio: String(o.identity?.bio || o.bio || "").trim().slice(0, 400),
        origin: String(o.identity?.origin || "").trim().slice(0, 100),
        location: String(o.identity?.location || o.location || "Asaba, Nigeria").trim().slice(0, 80),
        discoverabilityTags: sanitizeArray(o.identity?.discoverabilityTags || o.keywords, 30)
      },

      branding: {
        avatarUrl: sanitizeUrl(o.branding?.avatarUrl || o.avatarUrl, "/assets/Gallery/gomution-logo.jpg"),
        bannerUrl: sanitizeUrl(
          o.branding?.bannerUrl || o.bannerUrl,
          "/uploaded_asset/gallery/IMG_20261213_005206_467.png"
        ),
        logoUrl: sanitizeUrl(o.branding?.logoUrl || o.logoUrl, "/assets/Gallery/gomution-logo.jpg"),
        accentHex: String(o.branding?.accentHex || "#3b82f6").trim().slice(0, 9)
      },

      businessProfile: {
        organizationName: String(o.businessProfile?.organizationName || "").trim().slice(0, 120),
        businessType: String(o.businessProfile?.businessType || "Independent Inventor Lab").trim().slice(0, 64),
        description: String(o.businessProfile?.description || o.businessDescription || "").trim().slice(0, 1200),
        registrationId: String(o.businessProfile?.registrationId || "").trim().slice(0, 64),
        yearEstablished: Number(o.businessProfile?.yearEstablished) || new Date().getFullYear(),
        websiteUrl: sanitizeUrl(o.businessProfile?.websiteUrl, ""),
        verifiedBusiness: Boolean(o.businessProfile?.verifiedBusiness)
      },

      inventorChronology: chronology,
      inventions,

      intellectualProperty: {
        patentsCount:
          Number(o.intellectualProperty?.patentsCount) || patentCountFromList,
        openSourceProjectsCount:
          Number(o.intellectualProperty?.openSourceProjectsCount) || openSourceFromList,
        licensingPreferences: String(
          o.intellectualProperty?.licensingPreferences || "Open for attribution & research collaboration"
        )
          .trim()
          .slice(0, 140)
      },

      capabilities: {
        skills: sanitizeArray(o.capabilities?.skills || o.skills, 25),
        toolsAndStack: sanitizeArray(o.capabilities?.toolsAndStack, 30),
        hardwareCrafts: sanitizeArray(o.capabilities?.hardwareCrafts, 25),
        certifications: sanitizeArray(o.capabilities?.certifications, 15),
        researchInterests: sanitizeArray(o.capabilities?.researchInterests, 15)
      },

      contactAndSocials: {
        publicEmail: String(o.contactAndSocials?.publicEmail || "").trim().slice(0, 120),
        phone: String(o.contactAndSocials?.phone || "").trim().slice(0, 32),
        portfolioUrl: sanitizeUrl(o.contactAndSocials?.portfolioUrl || o.portfolioUrl, ""),
        githubUrl: sanitizeUrl(o.contactAndSocials?.githubUrl || o.githubUrl, ""),
        xUrl: sanitizeUrl(o.contactAndSocials?.xUrl || o.xUrl || o.twitterUrl, ""),
        linkedinUrl: sanitizeUrl(o.contactAndSocials?.linkedinUrl, ""),
        discordHandle: String(o.contactAndSocials?.discordHandle || "").trim().slice(0, 64),
        showcaseUrls: sanitizeArray(o.contactAndSocials?.showcaseUrls || o.showcaseUrls, 12).map((u) =>
          sanitizeUrl(u, "")
        ).filter(Boolean)
      },

      membership: {
        tier: String(o.membership?.tier || o.membershipTier || "Founder/Maker").trim().slice(0, 32),
        verified: Boolean(o.verified || o.developerVerified),
        joinedDate: Number(o.createdAt || o.membership?.joinedDate) || Date.now(),
        lastActive: Number(o.membership?.lastActive) || Date.now()
      },

      stats: {
        projectsCount: Number(o.stats?.projectsCount) || inventions.length,
        collaborationsCount: Number(o.stats?.collaborationsCount ?? o.stats?.collaborations) || 0,
        spotlightsCount: Number(o.stats?.spotlightsCount ?? o.stats?.spotlights) || 0,
        viewsCount: Number(o.stats?.viewsCount ?? o.stats?.views) || 0
      },

      updatedAt: Number(o.updatedAt) || Date.now()
    };
  }

  function createDefaultSettings(overrides) {
    const o = overrides && typeof overrides === "object" ? overrides : {};
    return {
      schemaVersion: SCHEMA_VERSION,
      theme: o.theme === "midnight" ? "midnight" : "dark",
      publicProfile: o.publicProfile !== false,
      showActivityStatus: o.showActivityStatus !== false,
      emailNotifications: Boolean(o.emailNotifications),
      spotlightAlerts: o.spotlightAlerts !== false,
      showBusinessDetails: o.showBusinessDetails !== false,
      showInventionsPublicly: o.showInventionsPublicly !== false,
      enableSearchIndexing: o.enableSearchIndexing !== false,
      compactCards: Boolean(o.compactCards),
      updatedAt: Number(o.updatedAt) || Date.now()
    };
  }

  function validateProfilePatch(patch) {
    const errors = [];
    const p = patch && typeof patch === "object" ? patch : {};
    const displayName = String(p.identity?.displayName ?? p.displayName ?? "").trim();
    const bio = String(p.identity?.bio ?? p.bio ?? "").trim();
    const businessDesc = String(p.businessProfile?.description ?? p.businessDescription ?? "").trim();

    if (displayName.length < 2) errors.push("Display name must be at least 2 characters.");
    if (bio.length > 400) errors.push("Bio cannot exceed 400 characters.");
    if (businessDesc.length > 1200) errors.push("Business description cannot exceed 1200 characters.");

    return {
      valid: errors.length === 0,
      errors
    };
  }

  function buildPersonJsonLd(profile, canonicalUrl) {
    const p = createDefaultProfile(profile);
    const sameAs = [
      p.contactAndSocials.portfolioUrl,
      p.contactAndSocials.githubUrl,
      p.contactAndSocials.xUrl,
      p.contactAndSocials.linkedinUrl,
      p.businessProfile.websiteUrl
    ].filter(Boolean);

    return {
      "@context": "https://schema.org",
      "@type": "Person",
      name: p.identity.displayName,
      alternateName: [p.handle].concat(p.identity.aliases),
      description: p.identity.bio || p.businessProfile.description,
      jobTitle: p.identity.role,
      image: p.branding.avatarUrl,
      url: canonicalUrl || "https://gomution.pages.dev/",
      address: {
        "@type": "PostalAddress",
        addressLocality: p.identity.location
      },
      knowsAbout: p.capabilities.skills
        .concat(p.capabilities.hardwareCrafts)
        .concat(p.identity.discoverabilityTags),
      affiliation: p.businessProfile.organizationName
        ? {
            "@type": "Organization",
            name: p.businessProfile.organizationName,
            url: p.businessProfile.websiteUrl || undefined
          }
        : undefined,
      sameAs
    };
  }

  global.GomutionUserSchema = Object.freeze({
    SCHEMA_VERSION,
    STORAGE_KEYS,
    sanitizeHandle,
    sanitizeUrl,
    sanitizeArray,
    createDefaultInventions,
    createDefaultChronology,
    createDefaultProfile,
    createDefaultSettings,
    validateProfilePatch,
    buildPersonJsonLd
  });
})(window);
