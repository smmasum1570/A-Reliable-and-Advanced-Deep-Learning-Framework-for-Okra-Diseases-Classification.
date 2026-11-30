(function () {
  "use strict";

  const engine = new window.TriFuseBrowserEngine("./model");
  const kb = window.TRIFUSE_KB || { diseases: {}, benchmarks: [], gate_matrix: [], fold_summary: [] };

  const state = {
    selectedFile: null,
    currentResult: null,
    currentLime: null,
    history: [],
    xaiMode: "curtain",
    curtainPos: 50,
    blendOpacity: 65,
    atlasFilter: "all",
    atlasQuery: "",
    benchMetric: "test_accuracy",
    busy: false,
  };

  const els = {
    statusPill: document.getElementById("statusPill"),
    statusText: document.getElementById("statusText"),
    modelLoaderBar: document.getElementById("modelLoaderBar"),
    modelLoaderPhase: document.getElementById("modelLoaderPhase"),
    modelLoaderPct: document.getElementById("modelLoaderPct"),
    modelLoaderFill: document.getElementById("modelLoaderFill"),
    modelLoaderDetail: document.getElementById("modelLoaderDetail"),
    setupBanner: document.getElementById("setupBanner"),
    setupBannerMsg: document.getElementById("setupBannerMsg"),
    runtimeInfoText: document.getElementById("runtimeInfoText"),

    themeToggle: document.getElementById("themeToggle"),
    themeIconSun: document.getElementById("themeIconSun"),
    themeIconMoon: document.getElementById("themeIconMoon"),

    fileInput: document.getElementById("fileInput"),
    cameraInput: document.getElementById("cameraInput"),
    dropzone: document.getElementById("dropzone"),
    previewBox: document.getElementById("previewBox"),
    previewImg: document.getElementById("previewImg"),
    previewName: document.getElementById("previewName"),
    clearImageBtn: document.getElementById("clearImageBtn"),
    browseBtn: document.getElementById("browseBtn"),
    cameraBtn: document.getElementById("cameraBtn"),
    analyzeBtn: document.getElementById("analyzeBtn"),

    optTta: document.getElementById("optTta"),
    optGradcam: document.getElementById("optGradcam"),

    emptyState: document.getElementById("emptyState"),
    loaderPanel: document.getElementById("loaderPanel"),
    loaderTitle: document.getElementById("loaderTitle"),
    loaderSubtitle: document.getElementById("loaderSubtitle"),
    resultPanel: document.getElementById("resultPanel"),

    resSeverityBadge: document.getElementById("resSeverityBadge"),
    resClassName: document.getElementById("resClassName"),
    resAgent: document.getElementById("resAgent"),
    resSummary: document.getElementById("resSummary"),
    resConfidence: document.getElementById("resConfidence"),
    resModeMeta: document.getElementById("resModeMeta"),
    probList: document.getElementById("probList"),
    gateStackedBar: document.getElementById("gateStackedBar"),
    gateLegend: document.getElementById("gateLegend"),
    resSymptoms: document.getElementById("resSymptoms"),
    resManagement: document.getElementById("resManagement"),

    inlineXaiCard: document.getElementById("inlineXaiCard"),
    xaiModePills: document.getElementById("xaiModePills"),
    curtainStage: document.getElementById("curtainStage"),
    stageOriginalImg: document.getElementById("stageOriginalImg"),
    stageHeatmapImg: document.getElementById("stageHeatmapImg"),
    curtainDivider: document.getElementById("curtainDivider"),
    curtainRange: document.getElementById("curtainRange"),
    curtainVal: document.getElementById("curtainVal"),
    curtainControlBox: document.getElementById("curtainControlBox"),
    opacityControlBox: document.getElementById("opacityControlBox"),
    opacitySlider: document.getElementById("opacitySlider"),
    opacityVal: document.getElementById("opacityVal"),
    tagLeft: document.getElementById("tagLeft"),
    tagRight: document.getElementById("tagRight"),

    openXaiLabBtn: document.getElementById("openXaiLabBtn"),
    runLimeInlineBtn: document.getElementById("runLimeInlineBtn"),
    downloadHeatmapBtn: document.getElementById("downloadHeatmapBtn"),
    downloadJsonBtn: document.getElementById("downloadJsonBtn"),
    printReportBtn: document.getElementById("printReportBtn"),

    historyStrip: document.getElementById("historyStrip"),
    historyItems: document.getElementById("historyItems"),
    clearHistoryBtn: document.getElementById("clearHistoryBtn"),

    labOriginalBox: document.getElementById("labOriginalBox"),
    labGradcamBox: document.getElementById("labGradcamBox"),
    labLimeBox: document.getElementById("labLimeBox"),
    labLimeMeta: document.getElementById("labLimeMeta"),
    limeCoalitionsSelect: document.getElementById("limeCoalitionsSelect"),
    computeLimeLabBtn: document.getElementById("computeLimeLabBtn"),

    benchMetricSelect: document.getElementById("benchMetricSelect"),
    benchBars: document.getElementById("benchBars"),
    benchTableBody: document.getElementById("benchTableBody"),
    gateMatrixList: document.getElementById("gateMatrixList"),
    foldCards: document.getElementById("foldCards"),

    atlasFilterPills: document.getElementById("atlasFilterPills"),
    atlasSearch: document.getElementById("atlasSearch"),
    atlasGrid: document.getElementById("atlasGrid"),

    toast: document.getElementById("toast"),
  };

  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("visible"), 3600);
  }

  function formatClassLabel(key) {
    return String(key || "").replace(/_/g, " ");
  }

  function updateAnalyzeButtonState() {
    els.analyzeBtn.disabled = !state.selectedFile || !engine.ready || state.busy;
  }

  // Theme Management
  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("trifuse_theme", theme);
    const isDark = theme === "dark";
    els.themeIconSun.style.display = isDark ? "block" : "none";
    els.themeIconMoon.style.display = isDark ? "none" : "block";
  }

  const savedTheme = localStorage.getItem("trifuse_theme") || "light";
  applyTheme(savedTheme);
  els.themeToggle.addEventListener("click", () => {
    const next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(next);
  });

  // View Switching (Desktop & Mobile Sync)
  function switchView(viewName) {
    document.querySelectorAll(".view-section").forEach((sec) => {
      sec.classList.toggle("active", sec.id === "view-" + viewName);
    });
    document.querySelectorAll("[data-view]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-view") === viewName);
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  document.querySelectorAll("[data-view]").forEach((btn) => {
    btn.addEventListener("click", () => switchView(btn.getAttribute("data-view")));
  });

  document.querySelectorAll("[data-view-link]").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      switchView(link.getAttribute("data-view-link"));
    });
  });

  els.openXaiLabBtn.addEventListener("click", () => switchView("xai"));

  // Initialize Browser TF.js Engine
  async function initBrowserEngine() {
    // Wait briefly if fallback CDN script is still loading
    for (let attempt = 0; attempt < 40; attempt++) {
      if (typeof window.tf !== "undefined") break;
      await new Promise((r) => setTimeout(r, 150));
    }
    try {
      await engine.init((prog) => {
        els.modelLoaderPhase.textContent = prog.phase;
        els.modelLoaderPct.textContent = prog.percent + "%";
        els.modelLoaderFill.style.width = prog.percent + "%";
        els.modelLoaderDetail.textContent = prog.detail;
        els.statusText.textContent = "Loading " + prog.percent + "%";
      });
      els.statusPill.classList.remove("warning");
      els.statusPill.classList.add("ready");
      els.statusText.textContent = "Ready | Fold 5 " + engine.backendName.toUpperCase();
      els.runtimeInfoText.textContent = "Fold 5 Best Model active on " + engine.backendName.toUpperCase();
      els.setupBanner.classList.remove("visible");
      setTimeout(() => {
        els.modelLoaderBar.classList.remove("visible");
      }, 650);
      updateAnalyzeButtonState();
    } catch (err) {
      els.statusPill.classList.remove("ready");
      els.statusPill.classList.add("warning");
      els.statusText.textContent = "Load Failed";
      els.modelLoaderBar.classList.remove("visible");
      els.setupBanner.classList.add("visible");
      els.setupBannerMsg.textContent = err.message || "Failed to initialize TriFuse OkraNet browser engine.";
      showToast("Model initialization error.");
    }
  }

  // File Selection & Drag Drop
  function handleFile(file) {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      showToast("Please select a valid image file in JPEG, PNG, or WEBP format.");
      return;
    }
    if (file.size > 20 * 1024 * 1024) {
      showToast("Image file is larger than the 20 MB limit.");
      return;
    }
    state.selectedFile = file;
    state.currentLime = null;

    const reader = new FileReader();
    reader.onload = (ev) => {
      els.previewImg.src = ev.target.result;
      els.previewName.textContent = file.name.length > 26 ? file.name.slice(0, 23) + "..." : file.name;
      els.dropzone.style.display = "none";
      els.previewBox.classList.add("visible");
      updateAnalyzeButtonState();
    };
    reader.readAsDataURL(file);
  }

  els.browseBtn.addEventListener("click", () => els.fileInput.click());
  els.cameraBtn.addEventListener("click", () => els.cameraInput.click());
  els.dropzone.addEventListener("click", () => els.fileInput.click());
  els.dropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      els.fileInput.click();
    }
  });

  els.fileInput.addEventListener("change", (e) => handleFile(e.target.files[0]));
  els.cameraInput.addEventListener("change", (e) => handleFile(e.target.files[0]));

  els.clearImageBtn.addEventListener("click", () => {
    state.selectedFile = null;
    els.fileInput.value = "";
    els.cameraInput.value = "";
    els.previewBox.classList.remove("visible");
    els.dropzone.style.display = "block";
    updateAnalyzeButtonState();
  });

  ["dragenter", "dragover"].forEach((evt) => {
    els.dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      els.dropzone.classList.add("dragover");
    });
  });

  ["dragleave", "drop"].forEach((evt) => {
    els.dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      els.dropzone.classList.remove("dragover");
    });
  });

  els.dropzone.addEventListener("drop", (e) => {
    const file = e.dataTransfer.files && e.dataTransfer.files[0];
    handleFile(file);
  });

  // Diagnostic Prediction
  async function runPrediction() {
    if (!state.selectedFile || !engine.ready || state.busy) return;

    state.busy = true;
    updateAnalyzeButtonState();

    els.emptyState.style.display = "none";
    els.resultPanel.classList.remove("visible");
    els.loaderTitle.textContent = "Running TriFuse OkraNet Inference";
    els.loaderSubtitle.textContent = "Computing multi backbone features, adaptive gate weights, and Grad CAM++ on device";
    els.loaderPanel.classList.add("visible");

    try {
      await new Promise((r) => setTimeout(r, 30));
      const data = await engine.predict(state.selectedFile, {
        useTta: els.optTta.checked,
        includeGradcam: els.optGradcam.checked,
      });

      state.currentResult = data;
      state.currentLime = null;
      addToHistory(data, state.selectedFile.name);
      renderResult(data);
      updateXaiLab();
      showToast("Diagnosis completed on device in " + data.latency_ms + " ms.");
    } catch (err) {
      els.loaderPanel.classList.remove("visible");
      els.emptyState.style.display = "block";
      showToast(err.message || "Prediction failed.");
    } finally {
      state.busy = false;
      updateAnalyzeButtonState();
    }
  }

  els.analyzeBtn.addEventListener("click", runPrediction);

  function renderResult(res) {
    els.loaderPanel.classList.remove("visible");
    els.emptyState.style.display = "none";
    els.resultPanel.classList.add("visible");

    const prof = res.profile || {};
    const sevLevel = prof.severity_level || "moderate";
    els.resSeverityBadge.className = "severity-badge severity-" + sevLevel;
    els.resSeverityBadge.textContent = prof.severity || "Detected";

    els.resClassName.textContent = prof.display_name || formatClassLabel(res.predicted_class);
    els.resAgent.textContent = prof.scientific_agent || "";
    els.resSummary.textContent = prof.summary || "";
    els.resConfidence.textContent = res.confidence.toFixed(2) + "%";
    els.resModeMeta.textContent =
      res.inference_mode + " | " + (res.tta_enabled ? "4x TTA" : "Single Pass") + " | " + res.latency_ms + " ms";

    els.probList.innerHTML = res.probabilities
      .map((item, idx) => {
        const label = formatClassLabel(item.class_key);
        const topClass = idx === 0 ? " top" : "";
        return (
          '<div class="prob-item' + topClass + '">' +
            '<div class="prob-head"><span>' + label + '</span><span class="mono">' + item.probability.toFixed(2) + '%</span></div>' +
            '<div class="prob-track"><div class="prob-fill" style="width:' + Math.max(1, item.probability) + '%"></div></div>' +
          '</div>'
        );
      })
      .join("");

    const colors = ["gate-seg-mbv3", "gate-seg-dense", "gate-seg-shuf"];
    els.gateStackedBar.innerHTML = res.gate_weights
      .map((g, i) => '<div class="' + colors[i] + '" style="width:' + g.weight + '%" title="' + g.backbone + ': ' + g.weight + '%"></div>')
      .join("");

    els.gateLegend.innerHTML = res.gate_weights
      .map(
        (g, i) =>
          '<div class="gate-row">' +
            '<span class="gate-name"><span class="gate-swatch ' + colors[i] + '"></span>' + g.backbone + '</span>' +
            '<span class="mono" style="font-weight:700;">' + g.weight.toFixed(2) + '%</span>' +
          '</div>'
      )
      .join("");

    if (res.gradcam_overlay) {
      els.inlineXaiCard.style.display = "block";
      els.stageOriginalImg.src = res.original_image;
      els.stageHeatmapImg.src = res.gradcam_overlay;
      applyXaiViewMode(state.xaiMode);
    } else {
      els.inlineXaiCard.style.display = "none";
    }

    els.resSymptoms.innerHTML = (prof.symptoms || [])
      .map((s) => '<li><span class="list-bullet"></span><span>' + s + '</span></li>')
      .join("");
    els.resManagement.innerHTML = (prof.management || [])
      .map((m) => '<li><span class="list-bullet"></span><span>' + m + '</span></li>')
      .join("");
  }

  // Interactive XAI Curtain & Opacity Blend
  function updateCurtain(pct) {
    state.curtainPos = Math.max(0, Math.min(100, Number(pct)));
    els.curtainRange.value = state.curtainPos;
    els.curtainVal.textContent = Math.round(state.curtainPos) + "%";
    if (state.xaiMode === "curtain") {
      els.stageHeatmapImg.style.clipPath = "inset(0 0 0 " + state.curtainPos + "%)";
      els.curtainDivider.style.left = state.curtainPos + "%";
    }
  }

  function applyXaiViewMode(mode) {
    state.xaiMode = mode;
    els.xaiModePills.querySelectorAll(".mode-pill").forEach((p) => {
      p.classList.toggle("active", p.getAttribute("data-xai-mode") === mode);
    });

    if (!state.currentResult) return;

    if (mode === "curtain") {
      els.stageHeatmapImg.src = state.currentResult.gradcam_overlay;
      els.stageHeatmapImg.style.display = "block";
      els.stageHeatmapImg.style.opacity = "1";
      els.curtainDivider.style.display = "block";
      els.curtainControlBox.style.display = "block";
      els.opacityControlBox.style.display = "none";
      els.tagLeft.style.display = "block";
      els.tagRight.style.display = "block";
      els.tagRight.textContent = "Grad CAM++";
      updateCurtain(state.curtainPos);
    } else if (mode === "blend") {
      els.stageHeatmapImg.src = state.currentResult.gradcam_layer || state.currentResult.gradcam_overlay;
      els.stageHeatmapImg.style.display = "block";
      els.stageHeatmapImg.style.clipPath = "none";
      els.stageHeatmapImg.style.opacity = String(state.blendOpacity / 100);
      els.curtainDivider.style.display = "none";
      els.curtainControlBox.style.display = "none";
      els.opacityControlBox.style.display = "block";
      els.tagLeft.style.display = "none";
      els.tagRight.style.display = "block";
      els.tagRight.textContent = "Blend " + state.blendOpacity + "%";
    } else if (mode === "gradcam") {
      els.stageHeatmapImg.src = state.currentResult.gradcam_overlay;
      els.stageHeatmapImg.style.display = "block";
      els.stageHeatmapImg.style.clipPath = "none";
      els.stageHeatmapImg.style.opacity = "1";
      els.curtainDivider.style.display = "none";
      els.curtainControlBox.style.display = "none";
      els.opacityControlBox.style.display = "none";
      els.tagLeft.style.display = "none";
      els.tagRight.style.display = "block";
      els.tagRight.textContent = "Grad CAM++";
    } else {
      els.stageHeatmapImg.style.display = "none";
      els.curtainDivider.style.display = "none";
      els.curtainControlBox.style.display = "none";
      els.opacityControlBox.style.display = "none";
      els.tagLeft.style.display = "block";
      els.tagRight.style.display = "none";
    }
  }

  els.xaiModePills.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-xai-mode]");
    if (!btn) return;
    applyXaiViewMode(btn.getAttribute("data-xai-mode"));
  });

  els.curtainRange.addEventListener("input", (e) => updateCurtain(e.target.value));
  els.opacitySlider.addEventListener("input", (e) => {
    state.blendOpacity = Number(e.target.value);
    els.opacityVal.textContent = state.blendOpacity + "%";
    if (state.xaiMode === "blend") {
      els.stageHeatmapImg.style.opacity = String(state.blendOpacity / 100);
      els.tagRight.textContent = "Blend " + state.blendOpacity + "%";
    }
  });

  let isDragging = false;
  function moveCurtainFromPointer(clientX) {
    const rect = els.curtainStage.getBoundingClientRect();
    if (!rect.width) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    updateCurtain(pct);
  }

  els.curtainStage.addEventListener("pointerdown", (e) => {
    if (state.xaiMode !== "curtain") return;
    isDragging = true;
    els.curtainStage.setPointerCapture(e.pointerId);
    moveCurtainFromPointer(e.clientX);
  });
  els.curtainStage.addEventListener("pointermove", (e) => {
    if (!isDragging || state.xaiMode !== "curtain") return;
    moveCurtainFromPointer(e.clientX);
  });
  els.curtainStage.addEventListener("pointerup", () => { isDragging = false; });
  els.curtainStage.addEventListener("pointercancel", () => { isDragging = false; });

  // On Demand Client Side LIME Computation
  async function computeLimeExplanation() {
    if (!state.selectedFile || !engine.ready || state.busy) {
      showToast("Upload and analyze a specimen first before running LIME.");
      return;
    }
    switchView("xai");
    state.busy = true;
    updateAnalyzeButtonState();
    els.computeLimeLabBtn.disabled = true;
    els.labLimeBox.innerHTML =
      '<div class="xai-frame-placeholder"><div class="spinner" style="width:32px;height:32px;margin-bottom:10px;"></div><div id="limeProgressText">Starting SLIC superpixel perturbations</div></div>';

    try {
      const coalitions = Number(els.limeCoalitionsSelect.value) || 36;
      const data = await engine.explainLime(state.selectedFile, coalitions, (done, total) => {
        const el = document.getElementById("limeProgressText");
        if (el) el.textContent = "Evaluating perturbation " + done + " of " + total;
      });
      state.currentLime = data;
      updateXaiLab();
      showToast("LIME attribution ready in " + (data.latency_ms / 1000).toFixed(1) + " s.");
    } catch (err) {
      els.labLimeBox.innerHTML = '<div class="xai-frame-placeholder">' + (err.message || "LIME computation failed.") + "</div>";
      showToast(err.message || "LIME failed.");
    } finally {
      state.busy = false;
      updateAnalyzeButtonState();
      els.computeLimeLabBtn.disabled = false;
    }
  }

  els.runLimeInlineBtn.addEventListener("click", computeLimeExplanation);
  els.computeLimeLabBtn.addEventListener("click", computeLimeExplanation);

  function updateXaiLab() {
    if (state.currentResult) {
      els.labOriginalBox.innerHTML = '<img src="' + state.currentResult.original_image + '" alt="Original specimen" />';
      if (state.currentResult.gradcam_overlay) {
        els.labGradcamBox.innerHTML = '<img src="' + state.currentResult.gradcam_overlay + '" alt="Grad CAM++ heatmap" />';
      } else {
        els.labGradcamBox.innerHTML = '<div class="xai-frame-placeholder">Enable Gate Weighted Grad CAM++ in Diagnostic Studio to generate this map.</div>';
      }
    }
    if (state.currentLime) {
      els.labLimeBox.innerHTML = '<img src="' + state.currentLime.lime_image + '" alt="LIME explanation" />';
      els.labLimeMeta.textContent =
        "Selected " +
        state.currentLime.superpixels_selected +
        " of " +
        state.currentLime.superpixels_total +
        " superpixels using " +
        state.currentLime.coalitions +
        " perturbations (" +
        (state.currentLime.latency_ms / 1000).toFixed(1) +
        " s).";
    } else if (state.currentResult) {
      els.labLimeBox.innerHTML = '<div class="xai-frame-placeholder">Click Compute LIME to generate superpixel attribution for this specimen.</div>';
      els.labLimeMeta.textContent = "Perturbation based superpixel localization with adaptive thresholding.";
    }
  }

  // Session History
  function addToHistory(result, filename) {
    const entry = {
      id: Date.now(),
      filename: filename,
      result: result,
    };
    state.history.unshift(entry);
    if (state.history.length > 8) state.history.pop();
    renderHistory();
  }

  function renderHistory() {
    if (!state.history.length) {
      els.historyStrip.classList.remove("visible");
      return;
    }
    els.historyStrip.classList.add("visible");
    els.historyItems.innerHTML = state.history
      .map((item, idx) => {
        const clsName = (item.result.profile && item.result.profile.display_name) || formatClassLabel(item.result.predicted_class);
        return (
          '<button class="history-card' + (idx === 0 ? " active" : "") + '" data-hist-id="' + item.id + '" type="button">' +
            '<img src="' + item.result.original_image + '" alt="Specimen thumbnail" />' +
            '<div class="history-meta"><strong>' + clsName + '</strong><span class="mono">' + item.result.confidence.toFixed(1) + '%</span></div>' +
          '</button>'
        );
      })
      .join("");
  }

  els.historyItems.addEventListener("click", (e) => {
    const card = e.target.closest("[data-hist-id]");
    if (!card) return;
    const id = Number(card.getAttribute("data-hist-id"));
    const found = state.history.find((h) => h.id === id);
    if (found) {
      state.currentResult = found.result;
      state.currentLime = null;
      renderResult(found.result);
      updateXaiLab();
      els.historyItems.querySelectorAll(".history-card").forEach((c) => c.classList.toggle("active", Number(c.getAttribute("data-hist-id")) === id));
    }
  });

  els.clearHistoryBtn.addEventListener("click", () => {
    state.history = [];
    renderHistory();
  });

  // Export Actions
  els.downloadHeatmapBtn.addEventListener("click", () => {
    if (!state.currentResult || !state.currentResult.gradcam_overlay) {
      showToast("No heatmap available to save.");
      return;
    }
    const a = document.createElement("a");
    a.href = state.currentResult.gradcam_overlay;
    a.download = "trifuse_gradcam_" + state.currentResult.predicted_class.toLowerCase() + ".png";
    a.click();
  });

  els.downloadJsonBtn.addEventListener("click", () => {
    if (!state.currentResult) return;
    const payload = {
      model: "TriFuse OkraNet (Fold 5)",
      predicted_class: state.currentResult.predicted_class,
      confidence_percent: state.currentResult.confidence,
      inference_mode: state.currentResult.inference_mode,
      tta_enabled: state.currentResult.tta_enabled,
      latency_ms: state.currentResult.latency_ms,
      probabilities: state.currentResult.probabilities,
      gate_weights: state.currentResult.gate_weights,
      profile: state.currentResult.profile,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "trifuse_diagnostic_report.json";
    a.click();
    URL.revokeObjectURL(url);
  });

  els.printReportBtn.addEventListener("click", () => window.print());

  // Benchmarks Rendering
  function renderBenchmarks() {
    const metric = state.benchMetric;
    const sorted = [...kb.benchmarks].sort((a, b) => b[metric] - a[metric]);

    els.benchBars.innerHTML = sorted
      .map((row) => {
        const val = row[metric];
        const minScale = 84;
        const pct = Math.max(8, Math.min(100, ((val - minScale) / (100 - minScale)) * 100));
        return (
          '<div class="bench-bar-row' + (row.is_proposed ? " proposed" : "") + '">' +
            '<span>' + row.model + '</span>' +
            '<div class="bench-track"><div class="bench-fill" style="width:' + pct.toFixed(1) + '%"></div></div>' +
            '<span class="mono" style="text-align:right;">' + val.toFixed(2) + '%</span>' +
          '</div>'
        );
      })
      .join("");

    els.benchTableBody.innerHTML = kb.benchmarks
      .map(
        (r) =>
          '<tr class="' + (r.is_proposed ? "proposed-row" : "") + '">' +
            '<td>' + r.model + (r.is_proposed ? " (Proposed)" : "") + '</td>' +
            '<td class="mono">' + r.test_accuracy.toFixed(2) + '%</td>' +
            '<td class="mono">' + r.test_precision.toFixed(2) + '%</td>' +
            '<td class="mono">' + r.test_recall.toFixed(2) + '%</td>' +
            '<td class="mono">' + r.test_f1.toFixed(2) + '%</td>' +
            '<td class="mono">' + r.val_accuracy.toFixed(2) + '%</td>' +
            '<td class="mono">' + r.val_f1.toFixed(2) + '%</td>' +
          '</tr>'
      )
      .join("");
  }

  els.benchMetricSelect.addEventListener("change", (e) => {
    state.benchMetric = e.target.value;
    renderBenchmarks();
  });

  function renderGateMatrix() {
    els.gateMatrixList.innerHTML = kb.gate_matrix
      .map(
        (row) =>
          '<div class="prob-item">' +
            '<div class="prob-head">' +
              '<span>' + row.class_name + '</span>' +
              '<span class="mono" style="font-size:0.74rem; color:var(--text-muted);">' +
                row.mobilenet.toFixed(1) + '% / ' + row.densenet.toFixed(1) + '% / ' + row.shufflenet.toFixed(1) + '%' +
              '</span>' +
            '</div>' +
            '<div class="gate-stacked-bar" style="height:12px; margin-bottom:0;">' +
              '<div class="gate-seg-mbv3" style="width:' + row.mobilenet + '%"></div>' +
              '<div class="gate-seg-dense" style="width:' + row.densenet + '%"></div>' +
              '<div class="gate-seg-shuf" style="width:' + row.shufflenet + '%"></div>' +
            '</div>' +
          '</div>'
      )
      .join("");
  }

  function renderFoldCards() {
    els.foldCards.innerHTML = kb.fold_summary
      .map((f) => {
        const isBest = f.fold === "Fold 5";
        return (
          '<div class="fold-card' + (isBest ? " best" : "") + '">' +
            '<h4><span>' + f.fold + '</span>' + (isBest ? '<span style="font-size:0.68rem; color:var(--primary);">Best</span>' : "") + '</h4>' +
            '<div class="fold-stat"><span>Val Acc</span><strong class="mono">' + f.val_accuracy.toFixed(2) + '%</strong></div>' +
            '<div class="fold-stat"><span>Val F1</span><strong class="mono">' + f.val_f1.toFixed(2) + '%</strong></div>' +
            '<div class="fold-stat"><span>Val Loss</span><strong class="mono">' + f.val_loss.toFixed(4) + '</strong></div>' +
          '</div>'
        );
      })
      .join("");
  }

  // Pathology Atlas Rendering
  function renderAtlas() {
    const entries = Object.values(kb.diseases).filter((d) => {
      const matchSev = state.atlasFilter === "all" || d.severity_level === state.atlasFilter;
      const q = state.atlasQuery.trim().toLowerCase();
      const matchText =
        !q ||
        d.display_name.toLowerCase().includes(q) ||
        d.scientific_agent.toLowerCase().includes(q) ||
        d.summary.toLowerCase().includes(q) ||
        d.symptoms.some((s) => s.toLowerCase().includes(q));
      return matchSev && matchText;
    });

    els.atlasGrid.innerHTML = entries
      .map(
        (d) =>
          '<article class="atlas-card">' +
            '<div>' +
              '<span class="severity-badge severity-' + d.severity_level + '">' + d.severity + '</span>' +
              '<h3>' + d.display_name + '</h3>' +
              '<div class="atlas-meta">' + d.scientific_agent + ' | ' + d.organ + '</div>' +
            '</div>' +
            '<p>' + d.summary + '</p>' +
            '<div>' +
              '<div style="font-size:0.75rem; font-weight:700; text-transform:uppercase; color:var(--text-muted); margin-bottom:6px;">Key Indicators</div>' +
              '<ul class="clean-list">' +
                d.symptoms.map((s) => '<li><span class="list-bullet"></span><span>' + s + '</span></li>').join("") +
              '</ul>' +
            '</div>' +
            '<div style="margin-top:auto; padding-top:10px; border-top:1px solid var(--border); font-size:0.76rem; color:var(--text-muted);">' +
              'Dominant Attention Branch: <strong style="color:var(--text);">' + d.dominant_backbone + '</strong>' +
            '</div>' +
          '</article>'
      )
      .join("");
  }

  els.atlasFilterPills.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-severity]");
    if (!btn) return;
    state.atlasFilter = btn.getAttribute("data-severity");
    els.atlasFilterPills.querySelectorAll(".mode-pill").forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-severity") === state.atlasFilter);
    });
    renderAtlas();
  });

  els.atlasSearch.addEventListener("input", (e) => {
    state.atlasQuery = e.target.value;
    renderAtlas();
  });

  // Render static analytics immediately while weights download in background
  renderBenchmarks();
  renderGateMatrix();
  renderFoldCards();
  renderAtlas();
  initBrowserEngine();
})();
