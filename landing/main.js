(function () {
  "use strict";

  /* --------------------------------------------------------------------------
     1. Theme Toggle (Light / Dark)
     -------------------------------------------------------------------------- */
  var themeToggleBtn = document.getElementById("theme-toggle");
  var rootEl = document.documentElement;

  function applyTheme(theme) {
    rootEl.classList.add("theme-switching");
    rootEl.setAttribute("data-theme", theme);
    if (themeToggleBtn) {
      themeToggleBtn.setAttribute("aria-pressed", theme === "dark" ? "true" : "false");
    }
    try {
      localStorage.setItem("contextlens-theme", theme);
    } catch (e) {
      // Ignore storage errors in private contexts
    }
    void rootEl.offsetWidth;
    window.requestAnimationFrame(function () {
      rootEl.classList.remove("theme-switching");
    });
  }

  if (themeToggleBtn) {
    var initialTheme = rootEl.getAttribute("data-theme") === "light" ? "light" : "dark";
    applyTheme(initialTheme);

    themeToggleBtn.addEventListener("click", function () {
      var current = rootEl.getAttribute("data-theme") === "light" ? "light" : "dark";
      applyTheme(current === "dark" ? "light" : "dark");
    });
  }

  /* --------------------------------------------------------------------------
     2. Mobile Navigation Drawer
     -------------------------------------------------------------------------- */
  var mobileToggle = document.getElementById("mobile-nav-toggle");
  var mobileDrawer = document.getElementById("mobile-nav-drawer");

  if (mobileToggle && mobileDrawer) {
    mobileToggle.addEventListener("click", function () {
      var isHidden = mobileDrawer.hasAttribute("hidden");
      if (isHidden) {
        mobileDrawer.removeAttribute("hidden");
        mobileToggle.setAttribute("aria-expanded", "true");
      } else {
        mobileDrawer.setAttribute("hidden", "");
        mobileToggle.setAttribute("aria-expanded", "false");
      }
    });

    var mobileLinks = mobileDrawer.querySelectorAll("a");
    mobileLinks.forEach(function (link) {
      link.addEventListener("click", function () {
        mobileDrawer.setAttribute("hidden", "");
        mobileToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  /* --------------------------------------------------------------------------
     3. Video Player & Interactive Chapter Jump Buttons
     -------------------------------------------------------------------------- */
  var demoVideo = document.getElementById("demo-video");
  var heroPlayBtn = document.getElementById("hero-play-btn");
  var headerCtaDemo = document.getElementById("header-cta-demo");
  var chapterButtons = Array.prototype.slice.call(document.querySelectorAll(".chapter-btn"));
  var pendingSeekTarget = null;
  var pendingSeekTimer = null;

  function safePlayVideo(videoEl) {
    if (!videoEl || typeof videoEl.play !== "function") return;
    try {
      var playPromise = videoEl.play();
      if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(function () {
          // Autoplay or abort error safely handled
        });
      }
    } catch (e) {
      // Ignore synchronous playback errors in non-media environments
    }
  }

  function setActiveChapterButton(activeBtn) {
    chapterButtons.forEach(function (btn) {
      var isTarget = btn === activeBtn;
      btn.classList.toggle("is-active", isTarget);
      btn.setAttribute("aria-pressed", isTarget ? "true" : "false");
    });
  }

  function jumpVideoTo(seconds, activeBtn) {
    if (activeBtn) {
      setActiveChapterButton(activeBtn);
    }
    if (!demoVideo) return;

    pendingSeekTarget = seconds;
    if (pendingSeekTimer) {
      window.clearTimeout(pendingSeekTimer);
    }
    pendingSeekTimer = window.setTimeout(function () {
      pendingSeekTarget = null;
    }, 1500);

    var seekAndPlay = function () {
      try {
        demoVideo.currentTime = seconds;
      } catch (e) {
        // Ignore if media isn't seekable yet
      }
      safePlayVideo(demoVideo);
    };

    if (demoVideo.readyState >= 1) {
      seekAndPlay();
    } else {
      demoVideo.addEventListener(
        "loadedmetadata",
        function () {
          seekAndPlay();
        },
        { once: true }
      );
      if (typeof demoVideo.load === "function") {
        demoVideo.load();
      }
      safePlayVideo(demoVideo);
    }
  }

  chapterButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var timeVal = parseFloat(btn.getAttribute("data-time") || "0");
      jumpVideoTo(isNaN(timeVal) ? 0 : timeVal, btn);
    });
  });

  if (demoVideo) {
    demoVideo.addEventListener("seeked", function () {
      if (pendingSeekTarget !== null && Math.abs((demoVideo.currentTime || 0) - pendingSeekTarget) < 0.6) {
        pendingSeekTarget = null;
      }
    });

    demoVideo.addEventListener("timeupdate", function () {
      if (pendingSeekTarget !== null) {
        return;
      }
      var t = demoVideo.currentTime || 0;
      var matchedBtn = chapterButtons[0] || null;
      for (var i = 0; i < chapterButtons.length; i++) {
        var cTime = parseFloat(chapterButtons[i].getAttribute("data-time") || "0");
        if (t >= cTime - 0.15) {
          matchedBtn = chapterButtons[i];
        }
      }
      if (matchedBtn) {
        setActiveChapterButton(matchedBtn);
      }
    });
  }

  function scrollToAndPlayVideo(event) {
    if (event) event.preventDefault();
    if (demoVideo) {
      demoVideo.scrollIntoView({ behavior: "smooth", block: "center" });
      safePlayVideo(demoVideo);
    }
  }

  if (heroPlayBtn) {
    heroPlayBtn.addEventListener("click", scrollToAndPlayVideo);
  }
  if (headerCtaDemo) {
    headerCtaDemo.addEventListener("click", scrollToAndPlayVideo);
  }

  /* --------------------------------------------------------------------------
     4. Interactive Bilingual HUD & Context RL Simulator
     -------------------------------------------------------------------------- */
  var mode1Btn = document.getElementById("hud-mode-1");
  var mode2Btn = document.getElementById("hud-mode-2");
  var contextToggleBtn = document.getElementById("hud-context-toggle");
  var contextLabelEl = document.getElementById("hud-context-label");
  var hudRouteBadge = document.getElementById("hud-route-badge");
  var hudVersionBadge = document.getElementById("hud-context-badge");
  var hudTimerReadout = document.getElementById("hud-timer-readout");
  var hudBodyContent = document.getElementById("hud-body-content");
  var hudModelChip = document.getElementById("hud-model-chip");
  var hudGlossaryCount = document.getElementById("hud-glossary-count");
  var hudFlagBtn = document.getElementById("hud-flag-btn");
  var rlPanel = document.getElementById("hud-rl-panel");
  var rlCancelBtn = document.getElementById("hud-rl-cancel-btn");
  var rlCommitBtn = document.getElementById("hud-rl-commit-btn");
  var rlStatusBanner = document.getElementById("hud-rl-status");
  var rlResetBtn = document.getElementById("hud-rl-reset-btn");

  var hudState = {
    mode: "mode1", // "mode1" | "mode2"
    contextOn: false,
    rlLearned: false
  };

  function renderHudSimulator() {
    if (!hudBodyContent) return;

    var isMode1 = hudState.mode === "mode1";
    if (mode1Btn) {
      mode1Btn.classList.toggle("is-active", isMode1);
      mode1Btn.setAttribute("aria-pressed", isMode1 ? "true" : "false");
    }
    if (mode2Btn) {
      mode2Btn.classList.toggle("is-active", !isMode1);
      mode2Btn.setAttribute("aria-pressed", !isMode1 ? "true" : "false");
    }

    if (contextToggleBtn) {
      contextToggleBtn.setAttribute("aria-pressed", hudState.contextOn ? "true" : "false");
    }
    if (contextLabelEl) {
      contextLabelEl.textContent = hudState.contextOn
        ? "Project Context: On — Core Payment Migration"
        : "Project Context: Off";
    }

    if (hudRouteBadge) {
      hudRouteBadge.textContent = isMode1 ? "AUTO → VI" : "VI+EN Notes";
    }

    if (hudVersionBadge) {
      var versionText = "Context Off";
      if (hudState.contextOn) {
        versionText = hudState.rlLearned ? "Context v2" : "Context v1";
      } else if (hudState.rlLearned) {
        versionText = "Context v2 (Off)";
      }
      hudVersionBadge.textContent = versionText;
      hudVersionBadge.classList.toggle("is-on", hudState.contextOn);
    }

    if (hudTimerReadout) {
      hudTimerReadout.innerHTML =
        '<span class="live-dot" aria-hidden="true"></span>' +
        (isMode1 ? "00:05 · $0.0021" : "00:18 · $0.0003 (Notes Only)");
    }

    if (hudModelChip) {
      hudModelChip.textContent = isMode1
        ? "gemini-3.5-transcribe-live + 3.5-flash-lite"
        : "gemini-3.5-transcribe ['vi', 'en'] · Mode 2";
    }

    if (hudGlossaryCount) {
      if (!hudState.contextOn) {
        hudGlossaryCount.textContent = "0 DNT rules active";
      } else {
        hudGlossaryCount.textContent = hudState.rlLearned
          ? "7 DNT/Glossary rules · +RL Kafka Consumer Lag"
          : "6 DNT/Glossary rules active";
      }
    }

    if (rlStatusBanner) {
      if (hudState.rlLearned) {
        rlStatusBanner.removeAttribute("hidden");
      } else {
        rlStatusBanner.setAttribute("hidden", "");
      }
    }

    if (isMode1) {
      if (!hudState.contextOn) {
        hudBodyContent.innerHTML =
          '<div class="hud-line hud-line-flagged">' +
            '<div class="hud-speaker"><span>[Remote] Sarah Chen</span><span>Generic ASR · No Context Pack</span></div>' +
            '<p class="hud-en">EN: "Please check the consumer lag of the cubelet on staging before merging the pull request..."</p>' +
            '<p class="hud-vi">VI: "Vui lòng kiểm tra <span class="err-chip">độ trễ người tiêu dùng</span> của <span class="err-chip">khối lập phương</span> trên <span class="err-chip">dàn dựng</span> trước khi <span class="err-chip">hợp nhất yêu cầu kéo</span>..."</p>' +
          '</div>' +
          '<div class="hud-line">' +
            '<div class="hud-speaker"><span>[Remote] Minh Nguyen</span><span>Generic Translation</span></div>' +
            '<p class="hud-en">EN: "We saw a small spike on the eye-dempotency key validation path during load testing."</p>' +
            '<p class="hud-vi">VI: "Chúng tôi thấy một đỉnh tăng nhẹ trên luồng kiểm tra <span class="err-chip">khóa lũy đẳng mắt</span> khi chạy thử tải."</p>' +
          '</div>';
      } else {
        var lagChip = hudState.rlLearned
          ? '<span class="dnt-chip">Kafka Consumer Lag (RL v2)</span>'
          : '<span class="dnt-chip">Kafka Consumer Lag</span>';

        hudBodyContent.innerHTML =
          '<div class="hud-line">' +
            '<div class="hud-speaker"><span>[Remote] Sarah Chen</span><span>Explicit Context Cache · Hybrid Vietnamese</span></div>' +
            '<p class="hud-en">EN: "Please check the Kafka Consumer Lag of Kubelet on staging before merging the ISO-20022 reconciliation PR..."</p>' +
            '<p class="hud-vi">VI: "Nhờ bạn check ' + lagChip + ' của <span class="dnt-chip">Kubelet</span> trên <span class="dnt-chip">staging</span> trước khi <span class="dnt-chip">merge PR</span> tích hợp <span class="dnt-chip">ISO-20022</span> đối soát thanh toán..."</p>' +
          '</div>' +
          '<div class="hud-line">' +
            '<div class="hud-speaker"><span>[Remote] Minh Nguyen</span><span>DNT + Glossary Active</span></div>' +
            '<p class="hud-en">EN: "We confirmed zero spike on the Idempotency-Key validation path before the Settlement Window."</p>' +
            '<p class="hud-vi">VI: "Bên mình xác nhận không có đỉnh tải trên luồng validate <span class="dnt-chip">Idempotency-Key</span> trước <span class="dnt-chip">Cửa sổ quyết toán</span>."</p>' +
          '</div>';
      }
    } else {
      var mode2ContextNote = hudState.contextOn
        ? "ASR Custom Vocab: ISO-20022, Idempotency-Key, Kafka Consumer Lag"
        : "Standard Bilingual ['vi', 'en']";

      hudBodyContent.innerHTML =
        '<div class="mode2-pill-header">' +
          '<span><span class="live-dot" style="display:inline-block;margin-right:6px;"></span>Recording Pill · Internal VI+EN Notes (~$0.06/hr)</span>' +
          '<span>' + mode2ContextNote + '</span>' +
        '</div>' +
        '<div class="hud-line">' +
          '<div class="hud-speaker"><span>[Remote] Minh Nguyen · 00:14</span><span>Mixed VI+EN</span></div>' +
          '<p class="hud-vi">"Em vừa kiểm tra log bên gateway, cái webhook <span class="dnt-chip">ISO-20022</span> bị timeout do <span class="dnt-chip">retry policy</span> đang để backoff ngắn quá."</p>' +
        '</div>' +
        '<div class="hud-line">' +
          '<div class="hud-speaker"><span>[Me] Tuan · 00:18</span><span>Mic Notes Only (No Live Translation Cost)</span></div>' +
          '<p class="hud-vi">"Ok để anh tăng retry backoff cho <span class="dnt-chip">Idempotency-Key</span> lên 30s rồi deploy lên <span class="dnt-chip">staging</span> trước 17h."</p>' +
          '<span class="action-preview-chip">&rarr; Auto Action Item: Increase Idempotency-Key retry backoff to 30s before 17:00</span>' +
        '</div>';
    }
  }

  if (mode1Btn) {
    mode1Btn.addEventListener("click", function () {
      hudState.mode = "mode1";
      renderHudSimulator();
    });
  }

  if (mode2Btn) {
    mode2Btn.addEventListener("click", function () {
      hudState.mode = "mode2";
      renderHudSimulator();
    });
  }

  if (contextToggleBtn) {
    contextToggleBtn.addEventListener("click", function () {
      hudState.contextOn = !hudState.contextOn;
      renderHudSimulator();
    });
  }

  if (hudFlagBtn && rlPanel) {
    hudFlagBtn.addEventListener("click", function () {
      rlPanel.removeAttribute("hidden");
      rlPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  }

  if (rlCancelBtn && rlPanel) {
    rlCancelBtn.addEventListener("click", function () {
      rlPanel.setAttribute("hidden", "");
    });
  }

  if (rlCommitBtn && rlPanel) {
    rlCommitBtn.addEventListener("click", function () {
      hudState.rlLearned = true;
      hudState.contextOn = true;
      hudState.mode = "mode1";
      rlPanel.setAttribute("hidden", "");
      renderHudSimulator();
    });
  }

  if (rlResetBtn) {
    rlResetBtn.addEventListener("click", function () {
      hudState.rlLearned = false;
      hudState.contextOn = false;
      hudState.mode = "mode1";
      if (rlPanel) rlPanel.setAttribute("hidden", "");
      renderHudSimulator();
    });
  }

  renderHudSimulator();

  /* --------------------------------------------------------------------------
     5. Product Screenshot Gallery & Lightbox Modal
     -------------------------------------------------------------------------- */
  var galleryItems = [
    {
      src: "./assets/01_workspace_launcher.png",
      alt: "ContextLens 3-Zone Workspace with Project → Session sidebar tree and Bottom Session Dock",
      title: "01. Workspace & Bottom Session Dock (3-Zone Layout)",
      desc: "The left sidebar organizes your Project → Session tree with instant FTS5 search. Along the bottom, the Session Dock switches between Live Translation / Internal Notes, selects languages, and launches Demo Mode with no API key required."
    },
    {
      src: "./assets/02_live_bilingual_hud.png",
      alt: "Minimal 3-button Top Floating Stealth HUD with live EN→VI bilingual subtitles",
      title: "02. Live Bilingual Stealth HUD (Minimal 3 Buttons + ⋯)",
      desc: "Floating window flagged with WDA_EXCLUDEFROMCAPTURE showing real-time bilingual subtitles and just 3 primary controls (Flag Ctrl+Shift+F, Pause, Stop), with secondary options tucked into the ⋯ menu."
    },
    {
      src: "./assets/03_context_pack_glossary.png",
      alt: "Collapsible Right Context Inspector panel next to the active meeting session",
      title: "03. Right Panel: Glossary & Project Context",
      desc: "Toggle the right inspector with one shortcut beside your meeting flow: edit project briefs, add Do-Not-Translate terms or custom Vietnamese mappings without exposing raw AI jargon."
    },
    {
      src: "./assets/04b_meeting_notes.png",
      alt: "Automatically extracted Meeting Notes, Decisions, and Action Items in a clean editorial layout",
      title: "04. Automatic Recap: Meeting Notes, Decisions & Action Items",
      desc: "When a session ends, ContextLens automatically opens Recap with clean structured notes, Decisions, [Me]/[Remote] Action Items, and a quick + Add Term to Glossary button."
    },
    {
      src: "./assets/04_notes_and_rl_review.png",
      alt: "One-step RL correction (Save & Teach AI) syncing directly to the Right Context Panel",
      title: "05. One-Step Self-Learning (Save & Teach AI + 5s Undo)",
      desc: "Filter flagged utterances, edit the mistranslated phrase inline, and click Save & Teach AI to automatically upgrade your Glossary in the Right Panel (complete with a 5-second Undo toast)."
    },
    {
      src: "./assets/05_finops_google_ai_pro.png",
      alt: "Centralized Settings screen with $10/month Google AI Pro Credit Tracker, Stealth HUD, and Hotkeys",
      title: "06. Settings & Google AI Pro Credit Tracker ($10/month)",
      desc: "Accessible from the bottom-left sidebar: monitor your $10/month budget with Hard-Cap Protection, store API keys securely in Windows Credential Manager, and configure Stealth HUD behavior."
    }
  ];

  var galleryMainImg = document.getElementById("gallery-main-img");
  var galleryCaptionTitle = document.getElementById("gallery-caption-title");
  var galleryCaptionDesc = document.getElementById("gallery-caption-desc");
  var galleryTabs = Array.prototype.slice.call(document.querySelectorAll(".gallery-tab"));
  var galleryThumbs = Array.prototype.slice.call(document.querySelectorAll(".gallery-thumb"));
  var galleryZoomBtn = document.getElementById("gallery-zoom-btn");
  var galleryMainTrigger = document.getElementById("gallery-main-trigger");

  var lightboxModal = document.getElementById("lightbox-modal");
  var lightboxBackdrop = document.getElementById("lightbox-backdrop");
  var lightboxImg = document.getElementById("lightbox-img");
  var lightboxCaption = document.getElementById("lightbox-caption");
  var lightboxClose = document.getElementById("lightbox-close");
  var lightboxPrev = document.getElementById("lightbox-prev");
  var lightboxNext = document.getElementById("lightbox-next");

  var activeGalleryIndex = 0;

  function setActiveGalleryIndex(index) {
    var safeIndex = ((index % galleryItems.length) + galleryItems.length) % galleryItems.length;
    activeGalleryIndex = safeIndex;
    var item = galleryItems[safeIndex];

    if (galleryMainImg) {
      galleryMainImg.src = item.src;
      galleryMainImg.alt = item.alt;
    }
    if (galleryCaptionTitle) {
      galleryCaptionTitle.textContent = item.title;
    }
    if (galleryCaptionDesc) {
      galleryCaptionDesc.textContent = item.desc;
    }

    galleryTabs.forEach(function (tab, idx) {
      var active = idx === safeIndex;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-selected", active ? "true" : "false");
    });

    galleryThumbs.forEach(function (thumb, idx) {
      thumb.classList.toggle("is-active", idx === safeIndex);
    });

    if (lightboxModal && !lightboxModal.hasAttribute("hidden")) {
      updateLightboxView();
    }
  }

  function updateLightboxView() {
    var item = galleryItems[activeGalleryIndex];
    if (lightboxImg) {
      lightboxImg.src = item.src;
      lightboxImg.alt = item.alt;
    }
    if (lightboxCaption) {
      lightboxCaption.textContent = item.title + " — " + item.desc;
    }
  }

  function openLightbox() {
    if (!lightboxModal) return;
    updateLightboxView();
    lightboxModal.removeAttribute("hidden");
    if (lightboxClose) {
      lightboxClose.focus();
    }
  }

  function closeLightbox() {
    if (!lightboxModal) return;
    lightboxModal.setAttribute("hidden", "");
    if (galleryZoomBtn) {
      galleryZoomBtn.focus();
    }
  }

  galleryTabs.forEach(function (tab) {
    tab.addEventListener("click", function () {
      var idx = parseInt(tab.getAttribute("data-index") || "0", 10);
      setActiveGalleryIndex(idx);
    });
  });

  galleryThumbs.forEach(function (thumb) {
    thumb.addEventListener("click", function () {
      var idx = parseInt(thumb.getAttribute("data-index") || "0", 10);
      setActiveGalleryIndex(idx);
    });
  });

  if (galleryMainTrigger) {
    galleryMainTrigger.addEventListener("click", openLightbox);
  }
  if (galleryZoomBtn) {
    galleryZoomBtn.addEventListener("click", openLightbox);
  }
  if (lightboxClose) {
    lightboxClose.addEventListener("click", closeLightbox);
  }
  if (lightboxBackdrop) {
    lightboxBackdrop.addEventListener("click", closeLightbox);
  }
  if (lightboxPrev) {
    lightboxPrev.addEventListener("click", function () {
      setActiveGalleryIndex(activeGalleryIndex - 1);
      updateLightboxView();
    });
  }
  if (lightboxNext) {
    lightboxNext.addEventListener("click", function () {
      setActiveGalleryIndex(activeGalleryIndex + 1);
      updateLightboxView();
    });
  }

  document.addEventListener("keydown", function (event) {
    if (!lightboxModal || lightboxModal.hasAttribute("hidden")) return;
    if (event.key === "Escape") {
      closeLightbox();
    } else if (event.key === "ArrowLeft") {
      setActiveGalleryIndex(activeGalleryIndex - 1);
      updateLightboxView();
    } else if (event.key === "ArrowRight") {
      setActiveGalleryIndex(activeGalleryIndex + 1);
      updateLightboxView();
    }
  });

  /* --------------------------------------------------------------------------
     6. Interactive FinOps Calculator
     -------------------------------------------------------------------------- */
  var hoursSlider = document.getElementById("finops-hours-slider");
  var hoursValueEl = document.getElementById("finops-hours-value");
  var presetBalancedBtn = document.getElementById("preset-balanced");
  var presetUltraBtn = document.getElementById("preset-ultra-budget");
  var totalCostEl = document.getElementById("finops-total-cost");
  var rateFormulaEl = document.getElementById("finops-rate-formula");
  var remainingEl = document.getElementById("finops-remaining");
  var outOfPocketEl = document.getElementById("finops-out-of-pocket");
  var oopCardEl = document.getElementById("finops-oop-card");
  var oopNoteEl = document.getElementById("finops-oop-note");
  var comparisonHoursEl = document.getElementById("comparison-hours-label");
  var barSelectedLabel = document.getElementById("bar-selected-label");
  var barSelectedValue = document.getElementById("bar-selected-value");
  var barSelectedFill = document.getElementById("bar-selected-fill");
  var barLive4Value = document.getElementById("bar-live4-value");
  var barLive4Fill = document.getElementById("bar-live4-fill");
  var barSaasValue = document.getElementById("bar-saas-value");
  var barSaasFill = document.getElementById("bar-saas-fill");

  var finopsState = {
    hours: 30,
    preset: "balanced" // "balanced" ($0.29/hr) | "ultra" ($0.19/hr)
  };

  function formatUsd(amount) {
    return "$" + amount.toFixed(2);
  }

  function renderFinops() {
    var hours = finopsState.hours;
    var isBalanced = finopsState.preset === "balanced";
    var rate = isBalanced ? 0.29 : 0.19;
    var presetName = isBalanced ? "Balanced" : "Ultra-Budget";

    var credit = 10.0;
    var totalCost = hours * rate;
    var outOfPocket = Math.max(0, totalCost - credit);
    var remaining = Math.max(0, credit - totalCost);
    var live4Cost = hours * 1.43;
    var saasCost = 25.0;

    if (presetBalancedBtn) {
      presetBalancedBtn.classList.toggle("is-active", isBalanced);
      presetBalancedBtn.setAttribute("aria-pressed", isBalanced ? "true" : "false");
    }
    if (presetUltraBtn) {
      presetUltraBtn.classList.toggle("is-active", !isBalanced);
      presetUltraBtn.setAttribute("aria-pressed", !isBalanced ? "true" : "false");
    }

    if (hoursValueEl) {
      hoursValueEl.textContent = hours + " hrs / month";
    }
    if (totalCostEl) {
      totalCostEl.textContent = formatUsd(totalCost);
    }
    if (rateFormulaEl) {
      rateFormulaEl.textContent = hours + " hrs × " + formatUsd(rate) + "/hr blended";
    }
    if (remainingEl) {
      remainingEl.textContent =
        remaining > 0
          ? formatUsd(remaining) + " remaining this month"
          : "$10.00/mo credit fully utilized";
    }

    if (outOfPocketEl) {
      outOfPocketEl.textContent = formatUsd(outOfPocket);
      outOfPocketEl.classList.toggle("is-zero", outOfPocket === 0);
    }
    if (oopCardEl) {
      oopCardEl.classList.toggle("is-covered", outOfPocket === 0);
    }
    if (oopNoteEl) {
      oopNoteEl.textContent =
        outOfPocket === 0
          ? "Fully covered by $10/mo credit"
          : "Exceeds $10.00 credit (or switch to Ultra-Budget to reduce cost)";
    }

    if (comparisonHoursEl) {
      comparisonHoursEl.textContent = hours + " hrs";
    }

    var maxBar = Math.max(live4Cost, saasCost, totalCost, 1);

    if (barSelectedLabel) {
      barSelectedLabel.textContent = "ContextLens (" + presetName + " · " + formatUsd(rate) + "/hr)";
    }
    if (barSelectedValue) {
      barSelectedValue.textContent =
        formatUsd(totalCost) + " (" + formatUsd(outOfPocket) + " out-of-pocket)";
    }
    if (barSelectedFill) {
      barSelectedFill.style.width = Math.max(4, Math.round((totalCost / maxBar) * 100)) + "%";
    }

    if (barLive4Value) {
      barLive4Value.textContent = formatUsd(live4Cost);
    }
    if (barLive4Fill) {
      barLive4Fill.style.width = Math.max(6, Math.round((live4Cost / maxBar) * 100)) + "%";
    }

    if (barSaasValue) {
      barSaasValue.textContent = "$25.00+";
    }
    if (barSaasFill) {
      barSaasFill.style.width = Math.max(6, Math.round((saasCost / maxBar) * 100)) + "%";
    }
  }

  if (hoursSlider) {
    hoursSlider.addEventListener("input", function () {
      var parsed = parseInt(hoursSlider.value, 10);
      finopsState.hours = isNaN(parsed) ? 30 : parsed;
      renderFinops();
    });
  }

  if (presetBalancedBtn) {
    presetBalancedBtn.addEventListener("click", function () {
      finopsState.preset = "balanced";
      renderFinops();
    });
  }

  if (presetUltraBtn) {
    presetUltraBtn.addEventListener("click", function () {
      finopsState.preset = "ultra";
      renderFinops();
    });
  }

  renderFinops();

  /* --------------------------------------------------------------------------
     7. Copyable Quick-Start Terminal Commands
     -------------------------------------------------------------------------- */
  var copyButtons = Array.prototype.slice.call(document.querySelectorAll(".copy-btn"));

  function fallbackCopy(text) {
    var textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand("copy");
    } catch (e) {
      // Ignore fallback errors
    }
    document.body.removeChild(textarea);
  }

  copyButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var text = btn.getAttribute("data-copy") || "";
      if (!text) return;

      var markCopied = function () {
        var original = btn.getAttribute("data-original-label") || btn.textContent;
        btn.setAttribute("data-original-label", original);
        btn.textContent = "Copied";
        btn.classList.add("is-copied");
        window.setTimeout(function () {
          btn.textContent = original;
          btn.classList.remove("is-copied");
        }, 1800);
      };

      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        navigator.clipboard
          .writeText(text)
          .then(markCopied)
          .catch(function () {
            fallbackCopy(text);
            markCopied();
          });
      } else {
        fallbackCopy(text);
        markCopied();
      }
    });
  });
})();
