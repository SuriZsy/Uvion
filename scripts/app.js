const pageTitles = {
  home: "主页",
  copywriter: "文案助手",
  template: "图文模板",
  ip: "角色图生成",
  video: "视频工具",
  settings: "全局设置",
};

const providerPresets = {
  DeepSeek: {
    baseUrl: "https://api.deepseek.com/v1",
    modelName: "deepseek-v4-pro",
  },
  OpenAI: {
    baseUrl: "https://api.openai.com/v1",
    modelName: "gpt-5.2-chat-latest",
  },
  Gemini: {
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    modelName: "gemini-2.5-pro",
  },
  通义千问: {
    baseUrl: "https://dashscope.aliyuncs.com/compatible-mode/v1",
    modelName: "qwen-plus-latest",
  },
  "智谱 GLM": {
    baseUrl: "https://open.bigmodel.cn/api/paas/v4",
    modelName: "glm-4.5",
  },
};

const navItems = document.querySelectorAll(".nav-item");
const pages = document.querySelectorAll(".page");
const pageTitle = document.querySelector("#pageTitle");
const themeToggle = document.querySelector(".theme-toggle");
const storageKey = "uvion-settings";
const copyOptionsStorageKey = "uvion-copy-options";
const copyOptionIds = ["useStructured", "useEmoji", "useTags"];
const defaultStructuredPageCount = 3;

let discardModalResolve = null;

function closeDiscardEditModal(confirmed) {
  const modal = document.querySelector("#discardEditModal");
  if (modal) modal.hidden = true;
  if (discardModalResolve) {
    discardModalResolve(confirmed);
    discardModalResolve = null;
  }
}

function requestDiscardEditConfirm() {
  const modal = document.querySelector("#discardEditModal");
  if (!modal) return Promise.resolve(true);
  if (discardModalResolve) closeDiscardEditModal(false);

  modal.hidden = false;
  window.setTimeout(() => document.querySelector("#cancelDiscardEdit")?.focus(), 0);
  return new Promise((resolve) => {
    discardModalResolve = resolve;
  });
}

function openSettingsModal() {
  const modal = document.querySelector("#settingsModal");
  if (!modal) return;
  modal.hidden = false;
  window.setTimeout(() => document.querySelector("#apiKey")?.focus(), 0);
}

function closeSettingsModal() {
  const modal = document.querySelector("#settingsModal");
  if (modal) modal.hidden = true;
}

async function confirmTemplateEditorExit() {
  const templatePage = document.querySelector("#template");
  const studio = document.querySelector("#templateStudio");
  const isTemplateVisible = templatePage?.classList.contains("is-visible");
  const isEditorOpen = Boolean(isTemplateVisible && studio && !studio.hidden);
  if (!isEditorOpen) return true;

  if (!(await requestDiscardEditConfirm())) return false;

  if (window.resetTemplateToLibrary) {
    await window.resetTemplateToLibrary({ skipConfirm: true });
  } else {
    const library = document.querySelector("#templateLibrary");
    const filterTabs = document.querySelector("#templateFilterTabs");
    const templateTitle = document.querySelector("#templateTitle");
    const templateDescription = document.querySelector("#templateDescription");
    studio.hidden = true;
    if (library) library.hidden = false;
    if (filterTabs) filterTabs.hidden = false;
    if (templateTitle) templateTitle.textContent = "\u6a21\u677f\u5e93";
    if (templateDescription) {
      templateDescription.textContent = "\u9ed8\u8ba4\u5c55\u793a\u5168\u90e8\u6a21\u677f\uff0c\u5e76\u6309\u4f7f\u7528\u9891\u6b21\u6392\u5217\uff1b\u4e5f\u53ef\u6309\u5c0f\u7ea2\u4e66\u3001\u6296\u97f3\u548c\u5176\u4ed6\u7c7b\u578b\u7b5b\u9009\u3002";
    }
  }

  return true;
}

async function showPage(pageId, options = {}) {
  if (!options.skipTemplateGuard && !(await confirmTemplateEditorExit())) {
    return;
  }

  navItems.forEach((item) => {
    item.classList.toggle("is-active", item.dataset.page === pageId);
  });

  pages.forEach((page) => {
    page.classList.toggle("is-visible", page.id === pageId);
  });

  pageTitle.textContent = pageTitles[pageId] || "\u4e3b\u9875";

  if (pageId === "template" && window.resetTemplateToLibrary && !options.keepTemplateEditor) {
    await window.resetTemplateToLibrary({ skipConfirm: true });
  }

  if (pageId === "copywriter") queueResultHeightSync();
}

function getSelectValue(select) {
  return select?.querySelector("[data-select-value]")?.textContent.trim() || "";
}

function setSelectValue(name, nextValue) {
  const select = document.querySelector(`[data-select-name="${name}"]`);
  if (!select) return;

  select.querySelector("[data-select-value]").textContent = nextValue;
  select.querySelectorAll(".select-option").forEach((option) => {
    const isSelected = option.textContent.trim() === nextValue;
    option.classList.toggle("is-selected", isSelected);
    option.setAttribute("aria-selected", String(isSelected));
  });
}

function loadSettings() {
  try {
    return JSON.parse(localStorage.getItem(storageKey)) || {};
  } catch {
    return {};
  }
}

function normalizeBaseUrl(url) {
  return String(url || "").trim().replace(/\/$/, "");
}

function getSettingsForProvider(provider, sourceSettings = loadSettings()) {
  const preset = providerPresets[provider];
  const providerKeys = sourceSettings.providerKeys || {};
  const providerConfigs = sourceSettings.providerConfigs || {};
  const legacyProvider = sourceSettings.provider || "DeepSeek";
  const useLegacySettings = !sourceSettings.providerKeys && provider === legacyProvider;
  const savedConfig = providerConfigs[provider] || {};
  const rawBaseUrl = savedConfig.baseUrl || (useLegacySettings ? sourceSettings.baseUrl : "") || preset?.baseUrl || "";
  const staleDeepSeekBaseUrl = provider === "DeepSeek" && normalizeBaseUrl(rawBaseUrl) === "https://api.deepseek.com";

  return {
    provider,
    baseUrl: staleDeepSeekBaseUrl ? preset?.baseUrl || "" : normalizeBaseUrl(rawBaseUrl),
    apiKey: providerKeys[provider] || (useLegacySettings ? sourceSettings.apiKey || "" : ""),
    modelName: savedConfig.modelName || (useLegacySettings ? sourceSettings.modelName : "") || preset?.modelName || "",
  };
}

function saveSettings(settings) {
  const existing = loadSettings();
  const provider = settings.provider || existing.provider || "DeepSeek";
  const providerKeys = { ...(existing.providerKeys || {}) };
  const providerConfigs = { ...(existing.providerConfigs || {}) };

  if (settings.apiKey) {
    providerKeys[provider] = settings.apiKey;
  } else {
    delete providerKeys[provider];
  }
  providerConfigs[provider] = {
    baseUrl: settings.baseUrl,
    modelName: settings.modelName,
  };

  const nextSettings = {
    ...existing,
    provider,
    providerKeys,
    providerConfigs,
  };
  delete nextSettings.apiKey;
  delete nextSettings.baseUrl;
  delete nextSettings.modelName;
  localStorage.setItem(storageKey, JSON.stringify(nextSettings));
}

function loadCopyOptions() {
  let savedOptions = {};
  try {
    savedOptions = JSON.parse(localStorage.getItem(copyOptionsStorageKey)) || {};
  } catch {
    savedOptions = {};
  }

  copyOptionIds.forEach((id) => {
    const input = document.querySelector(`#${id}`);
    if (input) input.checked = savedOptions[id] === true;
  });
  const pageInput = document.querySelector("#structuredPageCount");
  if (pageInput) pageInput.value = normalizePageCount(savedOptions.structuredPageCount);
  updateStructuredPageControl();
}

function saveCopyOptions() {
  const options = {};
  copyOptionIds.forEach((id) => {
    const input = document.querySelector(`#${id}`);
    options[id] = Boolean(input?.checked);
  });
  options.structuredPageCount = getStructuredPageCount();
  localStorage.setItem(copyOptionsStorageKey, JSON.stringify(options));
}

function normalizePageCount(value) {
  const numberValue = Number.parseInt(value, 10);
  if (!Number.isFinite(numberValue)) return defaultStructuredPageCount;
  return Math.min(12, Math.max(1, numberValue));
}

function getStructuredPageCount() {
  return normalizePageCount(document.querySelector("#structuredPageCount")?.value);
}

function setStructuredPageCount(value) {
  const input = document.querySelector("#structuredPageCount");
  if (!input) return;
  input.value = normalizePageCount(value);
  updateStructuredPageLabel();
}

function updateStructuredPageLabel() {
  const pageCount = getStructuredPageCount();
  const label = document.querySelector("#structuredPageLabel");
  if (label) label.textContent = `${pageCount} \u9875`;
  document.querySelectorAll("[data-page-step]").forEach((button) => {
    const step = Number.parseInt(button.dataset.pageStep, 10);
    button.disabled = (step < 0 && pageCount <= 1) || (step > 0 && pageCount >= 12);
  });
}

function updateStructuredPageControl() {
  const useStructured = document.querySelector("#useStructured")?.checked;
  const control = document.querySelector("#copyPageControl");
  const input = document.querySelector("#structuredPageCount");
  if (!control || !input) return;
  control.hidden = !useStructured;
  input.disabled = !useStructured;
  setStructuredPageCount(input.value);
  document.querySelectorAll("[data-page-step]").forEach((button) => {
    button.disabled = !useStructured || button.disabled;
  });
  queueResultHeightSync();
}

function applyProviderPreset(provider) {
  const preset = providerPresets[provider];
  const settings = getSettingsForProvider(provider);
  document.querySelector(".settings-panel")?.classList.toggle("is-custom-provider", !preset);

  document.querySelector("#baseUrl").value = settings.baseUrl;
  document.querySelector("#apiKey").value = settings.apiKey;
  document.querySelector("#modelName").value = settings.modelName;
}

function resolveSettingsFromForm() {
  const provider = getSelectValue(document.querySelector('[data-select-name="provider"]')) || "DeepSeek";
  const preset = providerPresets[provider] || {};
  return {
    provider,
    baseUrl: normalizeBaseUrl(document.querySelector("#baseUrl").value || preset.baseUrl),
    apiKey: document.querySelector("#apiKey").value.trim(),
    modelName: (document.querySelector("#modelName").value || preset.modelName || "").trim(),
  };
}

function getActiveSettings() {
  const settings = loadSettings();
  const provider = settings.provider || "DeepSeek";
  return getSettingsForProvider(provider, settings);
}

function shouldUseLocalProxy() {
  return ["localhost", "127.0.0.1"].includes(window.location.hostname);
}

function buildChatRequest(settings, messages, options = {}) {
  const body = {
    model: settings.modelName,
    messages,
    ...options,
  };

  if (shouldUseLocalProxy()) {
    body.baseUrl = settings.baseUrl;
    body.apiKey = settings.apiKey;
  }

  return {
    endpoint: shouldUseLocalProxy() ? "/api/chat/completions" : `${settings.baseUrl}/chat/completions`,
    headers: shouldUseLocalProxy()
      ? { "Content-Type": "application/json" }
      : {
          "Content-Type": "application/json",
          Authorization: `Bearer ${settings.apiKey}`,
        },
    body,
  };
}

function buildSystemPrompt(category, style, useStructured, useEmoji, useTags, pageCount = defaultStructuredPageCount) {
  const lines = [
    "\u4f60\u662f\u4e00\u540d\u4e2d\u6587\u521b\u610f\u8fd0\u8425\u6587\u6848\u4e13\u5bb6\uff0c\u64c5\u957f\u4e3a\u7559\u5b66\u3001\u827a\u672f\u6559\u80b2\u3001\u673a\u6784\u670d\u52a1\u548c\u5185\u5bb9\u8425\u9500\u5199\u9ad8\u8f6c\u5316\u4f46\u514b\u5236\u53ef\u4fe1\u7684\u6587\u6848\u3002",
    "\u6587\u6848\u5fc5\u987b\u771f\u5b9e\u3001\u6e05\u695a\u3001\u9002\u5408\u76f4\u63a5\u53d1\u5e03\uff0c\u907f\u514d\u865a\u5047\u627f\u8bfa\u3001\u7edd\u5bf9\u5316\u8868\u8ff0\u548c\u8d2c\u4f4e\u7ade\u54c1\u3002",
  ];

  const isXhs = category.includes("\u5c0f\u7ea2\u4e66") || !category;
  const isDouyin = category.includes("\u6296\u97f3");
  const isWechat = category.includes("\u516c\u4f17\u53f7");
  const isSubtitle = category.includes("\u5b57\u5e55");

  if (isDouyin) lines.push("\u5e73\u53f0\u662f\u6296\u97f3\u3002\u5185\u5bb9\u8981\u77ed\u3001\u76f4\u63a5\uff0c\u6709\u5f00\u5934\u94a9\u5b50\u548c\u4e92\u52a8\u5f15\u5bfc\u3002");
  else if (isWechat) lines.push("\u5e73\u53f0\u662f\u516c\u4f17\u53f7\u3002\u7ed3\u6784\u6e05\u6670\u3001\u4e13\u4e1a\u53ef\u4fe1\uff0c\u9002\u5408\u8f83\u957f\u9605\u8bfb\u3002");
  else if (isSubtitle) lines.push("\u7528\u9014\u662f\u89c6\u9891\u5b57\u5e55\u6587\u6848\u3002\u6bcf\u884c\u4e00\u53e5\uff0c\u8bed\u8a00\u6b63\u5f0f\u7cbe\u70bc\uff0c\u6bcf\u884c\u5c3d\u91cf\u4e0d\u8d85\u8fc7 20 \u4e2a\u6c49\u5b57\u3002");
  else lines.push("\u5e73\u53f0\u662f\u5c0f\u7ea2\u4e66\u3002\u9700\u8981\u6709\u5c01\u9762\u611f\u3001\u6536\u85cf\u4ef7\u503c\u548c\u4fe1\u606f\u5bc6\u5ea6\uff0c\u9002\u5408\u56fe\u6587\u7b14\u8bb0\u3002");

  lines.push(style.includes("\u4e13\u4e1a") ? "\u8bed\u6c14\u4e13\u4e1a\u3001\u5ba2\u89c2\u3001\u4fe1\u606f\u5bc6\u5ea6\u9ad8\uff0c\u7528\u4e8b\u5b9e\u8bf4\u8bdd\u3002" : "\u8bed\u6c14\u6d3b\u6cfc\u3001\u76f4\u63a5\u3001\u6709\u7f51\u611f\uff0c\u591a\u7528\u77ed\u53e5\u3002");

  if (useStructured) {
    const safePageCount = normalizePageCount(pageCount);
    if (isXhs) lines.push(`\u6309 P1 \u5230 P${safePageCount} \u7684\u56fe\u6587\u5206\u9875\u7ed3\u6784\u8f93\u51fa\uff0c\u5fc5\u987b\u521a\u597d ${safePageCount} \u9875\uff0c\u4e0d\u8981\u591a\u9875\u6216\u5c11\u9875\u3002P1 \u662f\u5c01\u9762\u6807\u9898\u548c\u94a9\u5b50\uff0c\u6700\u540e\u4e00\u9875\u662f\u603b\u7ed3\u6216\u5f15\u6d41\uff0c\u4e2d\u95f4\u9875\u627f\u63a5\u5177\u4f53\u8981\u70b9\u3002`);
    if (isDouyin) lines.push(`\u6309\u3010\u5f00\u5934\u94a9\u5b50\u3011\u3010\u6b63\u6587\u3011\u3010\u4e92\u52a8\u5f15\u5bfc\u3011\u8f93\u51fa\uff0c\u6b63\u6587\u5c3d\u91cf\u62c6\u6210 ${safePageCount} \u4e2a\u77ed\u6bb5\u6216\u955c\u5934\u8981\u70b9\u3002`);
    if (isWechat) lines.push(`\u6309 Markdown \u5c42\u7ea7\u8f93\u51fa\uff0c\u5305\u62ec\u6807\u9898\u3001\u5f15\u8a00\u548c ${safePageCount} \u4e2a\u4e3b\u8981\u5c0f\u8282\u3002`);
    if (isSubtitle) lines.push("\u8f93\u51fa\u7eaf\u6587\u672c\uff0c\u6bcf\u884c\u4e00\u53e5\uff0c\u4e0d\u8981\u6807\u7b7e\u3001\u5e8f\u53f7\u548c\u89e3\u91ca\u3002");
  } else {
    lines.push("\u4e0d\u8981\u4f7f\u7528\u7ed3\u6784\u6807\u7b7e\uff0c\u8f93\u51fa\u81ea\u7136\u6bb5\u843d\u3002");
  }

  lines.push(useEmoji ? "\u53ef\u4ee5\u5c11\u91cf\u4f7f\u7528 emoji\uff0c\u4f46\u4e0d\u8981\u5806\u780c\u3002" : "\u7981\u6b62\u4f7f\u7528 emoji\u3002");
  if (useTags) {
    lines.push(
      [
        "\u7ed3\u5c3e\u5fc5\u987b\u5355\u72ec\u8f93\u51fa\u4e00\u884c\u3010\u9ad8\u9891 Tag\u3011\u3002",
        "\u3010\u9ad8\u9891 Tag\u3011\u540e\u53ea\u5141\u8bb8\u8f93\u51fa 8-12 \u4e2a\u957f\u5c3e\u641c\u7d22\u8bcd\uff0c\u6bcf\u4e2a\u8bcd\u5fc5\u987b\u4ee5 # \u5f00\u5934\uff0c\u683c\u5f0f\u5fc5\u987b\u662f\uff1a#\u5ef6\u4e16\u5927\u5b66\u672c\u79d1\u7533\u8bf7 #\u65e0TOPIK\u7533\u8bf7\u97e9\u56fd #\u97e9\u56fd\u827a\u672f\u4e13\u4e1a\u62e9\u6821\u3002",
        "Tag \u4e4b\u95f4\u53ea\u7528\u4e00\u4e2a\u7a7a\u683c\u5206\u9694\uff1b\u4e0d\u8981\u9017\u53f7\u3001\u987f\u53f7\u3001\u9879\u76ee\u7b26\u53f7\u3001\u5e8f\u53f7\u3001\u6362\u884c\u89e3\u91ca\u6216\u672a\u5e26 # \u7684\u8bcd\u3002",
        "\u6bcf\u4e2a Tag 4-14 \u4e2a\u6c49\u5b57\uff0c\u56f4\u7ed5\u5177\u4f53\u5b66\u6821\u3001\u4e13\u4e1a\u3001\u7533\u8bf7\u6761\u4ef6\u3001\u57ce\u5e02\u3001\u65f6\u95f4\u3001\u75db\u70b9\u6216\u4eba\u7fa4\uff0c\u907f\u514d #\u7559\u5b66 #\u827a\u672f\u7559\u5b66 #\u97e9\u56fd\u7559\u5b66 \u8fd9\u79cd\u5927\u8bcd\u3002",
      ].join("\n"),
    );
  } else {
    lines.push("\u4e0d\u8981\u8f93\u51fa Tag \u6216\u641c\u7d22\u8bcd\u3002");
  }
  lines.push("\u53ea\u8f93\u51fa\u6700\u7ec8\u6587\u6848\uff0c\u4e0d\u8981\u89e3\u91ca\u521b\u4f5c\u8fc7\u7a0b\u3002");
  return lines.join("\\n");
}

function buildUserPrompt(topic, notes, reference) {
  return [
    `主题/关键词：${topic.trim()}`,
    `补充说明：${notes.trim() || "无"}`,
    `参考文案/语气参考：${reference.trim() || "无"}`,
  ].join("\n");
}

function analyzeRisk(text) {
  const highRisk = ["包录取", "百分百录取", "100%录取", "唯一", "最便宜", "保过", "稳赚"];
  const mediumRisk = ["保证", "必录", "顶级", "第一", "最低价", "无风险"];
  const highMatches = highRisk.filter((word) => text.includes(word));
  const mediumMatches = mediumRisk.filter((word) => text.includes(word));

  if (highMatches.length) return { level: "high", label: `高风险：${highMatches.join("、")}` };
  if (mediumMatches.length) return { level: "medium", label: `中风险：${mediumMatches.join("、")}` };
  return { level: "low", label: "低风险：未发现明显违规词" };
}

function updateRiskBadge(text) {
  const badge = document.querySelector("#riskBadge");
  const rewriteButton = document.querySelector("#rewriteRiskCopy");
  const risk = analyzeRisk(text);
  badge.className = `risk-badge is-${risk.level}`;
  badge.textContent = risk.label;
  if (rewriteButton) rewriteButton.hidden = risk.level !== "high";
}

function setResult(text) {
  const output = document.querySelector("#copyOutput");
  output.textContent = text;
  output.hidden = false;
  document.querySelector("#resultMeta").textContent = `${text.replace(/\s/g, "").length} 字`;
  updateRiskBadge(text);
  document.querySelector("#resultEmpty").hidden = true;
  document.querySelector("#resultContent").hidden = false;
  syncEmptyResultHeight();
}

function setCopyStatus(message) {
  const status = document.querySelector("#copyStatus");
  if (status) status.textContent = message;
}

function syncEmptyResultHeight() {
  const controlPanel = document.querySelector(".control-panel");
  const resultPanel = document.querySelector("#copyResultPanel");
  const resultContent = document.querySelector("#resultContent");
  const output = document.querySelector("#copyOutput");
  if (!controlPanel || !resultPanel || !resultContent || !output) return;

  if (!output.textContent.trim()) {
    resultPanel.style.minHeight = Math.ceil(controlPanel.getBoundingClientRect().height) + "px";
  } else {
    resultPanel.style.minHeight = "";
  }
}

function queueResultHeightSync() {
  syncEmptyResultHeight();
  window.requestAnimationFrame(syncEmptyResultHeight);
}

function applySettingsToForm() {
  const settings = getActiveSettings();
  setSelectValue("provider", settings.provider);
  applyProviderPreset(settings.provider);
  document.querySelector("#baseUrl").value = settings.baseUrl;
  document.querySelector("#apiKey").value = settings.apiKey;
  document.querySelector("#modelName").value = settings.modelName;
  if (settings.provider === "DeepSeek" && settings.apiKey) {
    saveSettings(settings);
  }
  setCopyStatus(settings.apiKey ? "API 配置已就绪。" : "请先在全局设置里选择平台，并填写 API Key 和模型。");
}

async function generateCopy() {
  const settings = getActiveSettings();
  const category = getSelectValue(document.querySelector('[data-select-name="category"]')) || "小红书";
  const style = getSelectValue(document.querySelector('[data-select-name="style"]')) || "活泼网感";
  const topic = document.querySelector("#copyTopic").value;
  const notes = document.querySelector("#copyNotes").value;
  const reference = document.querySelector("#copyReference").value;
  const useStructured = document.querySelector("#useStructured").checked;
  const useEmoji = document.querySelector("#useEmoji").checked;
  const useTags = document.querySelector("#useTags").checked;
  const structuredPageCount = getStructuredPageCount();
  const button = document.querySelector("#generateCopy");
  saveCopyOptions();

  if (!topic.trim()) {
    setCopyStatus("请先输入主题或关键词。");
    return;
  }

  if (!settings.baseUrl || !settings.apiKey || !settings.modelName) {
    setCopyStatus("缺少 API 配置，请先到全局设置保存。");
    openSettingsModal();
    return;
  }

  const systemPrompt = buildSystemPrompt(category, style, useStructured, useEmoji, useTags, structuredPageCount);
  const userPrompt = buildUserPrompt(topic, notes, reference);
  const requestConfig = buildChatRequest(
    settings,
    [
      { role: "system", content: systemPrompt },
      { role: "user", content: userPrompt },
    ],
    { temperature: style === "专业干货" ? 0.55 : 0.8 },
  );

  button.disabled = true;
  button.textContent = "生成中...";
  setCopyStatus("正在生成，请稍等。");

  try {
    const response = await fetch(requestConfig.endpoint, {
      method: "POST",
      headers: requestConfig.headers,
      body: JSON.stringify(requestConfig.body),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      throw new Error(errorData?.error || `请求失败：${response.status}`);
    }

    const data = await response.json();
    const result = data.choices?.[0]?.message?.content?.trim();
    if (!result) throw new Error("接口没有返回文案内容。");

    setResult(result);
    setCopyStatus("生成完成。");
  } catch (error) {
    setCopyStatus(`生成失败：${error.message}`);
  } finally {
    button.disabled = false;
    button.textContent = "生成文案";
  }
}

const highRiskReplacementRules = [
  ["\u767e\u5206\u767e\u5f55\u53d6", "\u63d0\u5347\u5f55\u53d6\u673a\u4f1a"],
  ["100%\u5f55\u53d6", "\u63d0\u5347\u5f55\u53d6\u673a\u4f1a"],
  ["\u5305\u5f55\u53d6", "\u534f\u52a9\u89c4\u5212\u7533\u8bf7"],
  ["\u4fdd\u8fc7", "\u63d0\u9ad8\u901a\u8fc7\u53ef\u80fd"],
  ["\u7a33\u8d5a", "\u66f4\u7a33\u59a5"],
  ["\u6700\u4fbf\u5b9c", "\u66f4\u5177\u6027\u4ef7\u6bd4"],
  ["\u552f\u4e00", "\u91cd\u8981"],
];

function rewriteHighRiskText(text) {
  return highRiskReplacementRules.reduce((current, [source, replacement]) => current.split(source).join(replacement), text);
}

async function rewriteRiskCopy() {
  const button = document.querySelector("#rewriteRiskCopy");
  const output = document.querySelector("#copyOutput");
  const text = output?.textContent.trim();
  if (!button || !text) return;

  const risk = analyzeRisk(text);
  if (risk.level !== "high") return;

  const rewritten = rewriteHighRiskText(text);
  if (rewritten === text) {
    setCopyStatus("\u672a\u627e\u5230\u9700\u8981\u66ff\u6362\u7684\u9ad8\u98ce\u9669\u8bcd\u3002");
    return;
  }
  setResult(rewritten);
  setCopyStatus("\u5df2\u66ff\u6362\u9ad8\u98ce\u9669\u8bcd\u3002");
  return;

  /*
  const settings = getActiveSettings();
  if (!settings.baseUrl || !settings.apiKey || !settings.modelName) {
    setCopyStatus("缺少 API 配置，请先到全局设置保存。");
    openSettingsModal();
    return;
  }

  const requestConfig = buildChatRequest(
    settings,
    [
      {
        role: "system",
        content: [
          "你是中文运营文案合规改写助手。",
          "保留原文信息、结构、语气和平台风格，但删除或弱化绝对化承诺、夸大宣传、保过保录、最低价、稳赚、无风险等中高风险表达。",
          "不要新增事实，不要解释修改原因，只输出改写后的最终文案。",
        ].join("\n"),
      },
      {
        role: "user",
        content: `风险提示：${risk.label}\n\n请改写以下文案：\n${text}`,
      },
    ],
    { temperature: 0.35 },
  );

  button.disabled = true;
  button.textContent = "修改中...";
  setCopyStatus("正在降低风险表达。");

  try {
    const response = await fetch(requestConfig.endpoint, {
      method: "POST",
      headers: requestConfig.headers,
      body: JSON.stringify(requestConfig.body),
    });
    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      throw new Error(errorData?.error || `改写请求失败：${response.status}`);
    }
    const data = await response.json();
    const rewritten = data.choices?.[0]?.message?.content?.trim();
    if (!rewritten) throw new Error("接口没有返回改写内容。");
    setResult(rewritten);
    setCopyStatus("已完成风险改写。");
  } catch (error) {
    setCopyStatus(`一键修改失败：${error.message}`);
  } finally {
    button.disabled = false;
    button.textContent = "一键修改";
  }
}

  */
}

const templateCanvas = document.querySelector("#templateCanvas");
const templateState = { active: "axis", size: "xhs" };
const templatePresets = {
  axis: { bg: "#ffffff", panel: "#f4f5f6", accent: "#5551ff", title: "#000000", body: "#2d2d2d" },
  note: { bg: "#fefefe", panel: "#e4e7ed", accent: "#5f3fff", title: "#000000", body: "#2d2d2d" },
  poster: { bg: "#000000", panel: "#ffffff", accent: "#ffd21f", title: "#ffffff", body: "#d2d4d7" },
};
const templateNames = {
  axis: "\u5c01\u9762\u4e3b\u89c6\u89c9",
  note: "\u7b14\u8bb0\u5185\u9875",
  poster: "\u7ad6\u7248\u5c01\u9762",
};
const templateSizes = {
  xhs: { label: "\u5c0f\u7ea2\u4e66\u901a\u7528\u56fe\u6587", width: 1242, height: 1660 },
  douyin: { label: "\u6296\u97f3\u89c6\u9891\u5c01\u9762", width: 1080, height: 1920 },
  other: { label: "\u5176\u4ed6\u7c7b\u578b", width: 1080, height: 1080 },
};
const templateTextLimits = {
  templateTitleInput: 10,
  templateTitleSecondInput: 10,
  templateSubtitleInput: 18,
  templateCornerInput: 6,
  templateBadgeInput: 8,
};
const templateDefaultValues = {
  templateTitleInput: "",
  templateTitleSecondInput: "",
  templateSubtitleInput: "",
  templateCornerInput: "",
  templateBadgeInput: "",
};
let templateBackgroundImage = null;
let templateBackgroundObjectUrl = "";
const templateDefaultBackgroundImage = new Image();
templateDefaultBackgroundImage.src = "./template-assets/cover-2135-59/background.png";
templateDefaultBackgroundImage.onload = () => drawTemplate();
const templateDecorationImage = new Image();
templateDecorationImage.src = "./template-assets/cover-2135-59/decoration.png";
templateDecorationImage.onload = () => drawTemplate();

function getTemplateInput(id) {
  return document.querySelector(`#${id}`)?.value.trim() || "";
}

function wrapCanvasText(ctx, text, maxWidth) {
  const chars = [...text.replace(/\s+/g, " ").trim()];
  const lines = [];
  let line = "";

  chars.forEach((char) => {
    const testLine = line + char;
    if (ctx.measureText(testLine).width > maxWidth && line) {
      lines.push(line);
      line = char;
    } else {
      line = testLine;
    }
  });

  if (line) lines.push(line);
  return lines;
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function drawBottomRightRoundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + width, y);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x, y + height);
  ctx.closePath();
}

function getCenteredTextBaseline(ctx, text, centerY) {
  const metrics = ctx.measureText(text);
  const ascent = metrics.actualBoundingBoxAscent || 0;
  const descent = metrics.actualBoundingBoxDescent || 0;
  if (!ascent && !descent) return centerY;
  return centerY + (ascent - descent) / 2;
}

function drawCornerTitle(ctx, text, boxX, boxY, boxWidth, boxHeight, fontSize) {
  const firstPart = [...text].slice(0, 2).join("");
  const restPart = [...text].slice(2).join("");
  ctx.font = `900 ${fontSize}px XinYuGongZhangJiaSongA, OPPO Sans, sans-serif`;
  const baseline = getCenteredTextBaseline(ctx, text, boxY + boxHeight / 2);
  const textWidth = ctx.measureText(text).width;
  const startX = boxX + (boxWidth - textWidth) / 2;
  ctx.textBaseline = "alphabetic";
  ctx.textAlign = "left";
  ctx.fillStyle = "#fffec5";
  ctx.fillText(firstPart, startX, baseline);
  ctx.fillStyle = "#ffffff";
  ctx.fillText(restPart, startX + ctx.measureText(firstPart).width, baseline);
}

function drawGrid(ctx, color, x1, y1, x2, y2, step) {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, step * 0.025);
  for (let x = x1; x <= x2; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, y1);
    ctx.lineTo(x, y2);
    ctx.stroke();
  }
  for (let y = y1; y <= y2; y += step) {
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();
  }
  ctx.restore();
}

function enforceTemplateLimit(input) {
  if (!input) return "";
  const limit = Number(input.maxLength || templateTextLimits[input.id] || 0);
  if (limit > 0 && [...input.value].length > limit) {
    input.value = [...input.value].slice(0, limit).join("");
  }
  const counter = document.querySelector(`[data-count-for="${input.id}"]`);
  if (counter && limit > 0) counter.textContent = `${[...input.value].length}/${limit}`;
  return input.value.trim();
}

function getLimitedTemplateInput(id, fallback = "") {
  const input = document.querySelector(`#${id}`);
  const value = enforceTemplateLimit(input);
  return value || fallback;
}

function drawImageCover(ctx, image, x, y, width, height) {
  const ratio = Math.max(width / image.naturalWidth, height / image.naturalHeight);
  const drawWidth = image.naturalWidth * ratio;
  const drawHeight = image.naturalHeight * ratio;
  ctx.drawImage(image, x + (width - drawWidth) / 2, y + (height - drawHeight) / 2, drawWidth, drawHeight);
}

function drawMaterialDefaultBackground(ctx, width, height) {
  const sky = ctx.createLinearGradient(0, 0, width, height);
  sky.addColorStop(0, "#38444f");
  sky.addColorStop(0.42, "#737a7d");
  sky.addColorStop(1, "#1a1718");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.beginPath();
  ctx.ellipse(width * 0.42, height * 0.34, width * 0.22, height * 0.16, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(18,18,18,0.35)";
  ctx.fillRect(0, height * 0.46, width, height * 0.54);
  ctx.fillStyle = "rgba(255,255,255,0.12)";
  ctx.fillRect(width * 0.08, height * 0.08, width * 0.42, height * 0.24);
}

function drawCenteredText(ctx, text, x, y, maxWidth, fontSize, fontFamily, color, options = {}) {
  ctx.save();
  ctx.fillStyle = color;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = options.shadowColor || "transparent";
  ctx.shadowBlur = options.shadowBlur || 0;
  ctx.shadowOffsetY = options.shadowOffsetY || 0;
  let size = fontSize;
  do {
    ctx.font = `${options.weight || 900} ${size}px ${fontFamily}`;
    if (ctx.measureText(text).width <= maxWidth || size <= options.minSize) break;
    size -= 4;
  } while (size > 0);
  ctx.fillText(text, x, y);
  ctx.restore();
}

function drawMaterialCover(ctx, width, height) {
  const titleTop = getLimitedTemplateInput("templateTitleInput", "AI\u90fd\u80fd\u5199\u6b4c\u4e86");
  const titleBottom = getLimitedTemplateInput("templateTitleSecondInput", "\u5b66\u97f3\u4e50\u8fd8\u6709\u610f\u4e49\u5417");
  const subtitle = getLimitedTemplateInput("templateSubtitleInput", "\u5ef6\u4e16\u827a\u672f\u9662 | \u8fd9\u95e8\u8bfe\u7ed9\u4f60\u7b54\u6848!");
  const corner = getLimitedTemplateInput("templateCornerInput", "\u7559\u5b66\u60c5\u62a5\u5c40");
  const badge = getLimitedTemplateInput("templateBadgeInput", "\u70ed\u70b9\u63ed\u79d8");

  ctx.clearRect(0, 0, width, height);
  if (templateBackgroundImage?.complete && templateBackgroundImage.naturalWidth) {
    drawImageCover(ctx, templateBackgroundImage, 0, 0, width, height);
  } else if (templateDefaultBackgroundImage.complete && templateDefaultBackgroundImage.naturalWidth) {
    ctx.save();
    ctx.filter = "saturate(70%) brightness(92%)";
    drawImageCover(ctx, templateDefaultBackgroundImage, 0, 0, width, height);
    ctx.restore();
  } else {
    drawMaterialDefaultBackground(ctx, width, height);
  }

  if (templateDecorationImage.complete && templateDecorationImage.naturalWidth) {
    ctx.drawImage(templateDecorationImage, width - 346, 0, 346, 327);
  }

  const bottomShade = ctx.createLinearGradient(0, height * 0.344, 0, height);
  bottomShade.addColorStop(0, "rgba(0,0,0,0)");
  bottomShade.addColorStop(0.64, "rgba(20,20,20,1)");
  bottomShade.addColorStop(1, "rgba(20,20,20,1)");
  ctx.fillStyle = bottomShade;
  ctx.fillRect(0, height * 0.344, width, height * 0.656);

  ctx.save();
  ctx.fillStyle = "#1a1a1a";
  drawBottomRightRoundedRect(ctx, 0, 0, 400, 126, 50);
  ctx.fill();
  drawCornerTitle(ctx, corner, 0, 0, 400, 126, 58);
  ctx.restore();

  ctx.save();
  const badgeFontSize = 46;
  const badgeHeight = 76;
  const badgeRight = width - 67;
  const badgeY = 975;
  const badgePaddingX = 38;
  ctx.font = `900 ${badgeFontSize}px XinYuGongZhangJiaSongA, OPPO Sans, sans-serif`;
  const badgeWidth = Math.max(160, ctx.measureText(badge).width + badgePaddingX * 2);
  const badgeX = badgeRight - badgeWidth;
  ctx.fillStyle = "rgba(250,250,250,0.96)";
  drawRoundedRect(ctx, badgeX, badgeY, badgeWidth, badgeHeight, badgeHeight / 2);
  ctx.fill();
  ctx.fillStyle = "#1a1a1a";
  ctx.textAlign = "center";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(badge, badgeX + badgeWidth / 2, getCenteredTextBaseline(ctx, badge, badgeY + badgeHeight / 2));
  ctx.restore();

  ctx.save();
  ctx.shadowColor = "rgba(0,0,0,0.42)";
  ctx.shadowBlur = 34;
  ctx.shadowOffsetY = 8;
  drawCenteredText(ctx, titleTop, width / 2, 1150, 1108, 138, "XinYuGongZhangJiaSongA, OPPO Sans, sans-serif", "#ffffff", {
    minSize: height * 0.05,
    shadowColor: "rgba(0,0,0,0.32)",
    shadowBlur: 28,
    shadowOffsetY: 6,
  });
  drawCenteredText(ctx, titleBottom, width / 2, 1305, 1108, 138, "XinYuGongZhangJiaSongA, OPPO Sans, sans-serif", "#8f83ff", {
    minSize: height * 0.05,
    shadowColor: "rgba(0,0,0,0.32)",
    shadowBlur: 28,
    shadowOffsetY: 6,
  });
  ctx.restore();

  drawCenteredText(ctx, subtitle, width / 2, height * 0.89, width * 0.68, height * 0.035, "XinYuGongZhangJiaSongA, OPPO Sans, sans-serif", "#ffffff", {
    weight: 800,
    minSize: height * 0.022,
    shadowColor: "rgba(0,0,0,0.25)",
    shadowBlur: 12,
    shadowOffsetY: 2,
  });

}

function syncTemplateCanvasSize() {
  if (!templateCanvas) return;
  const size = templateSizes[templateState.size] || templateSizes.xhs;
  const format = getTemplateExportFormat();
  templateCanvas.width = size.width;
  templateCanvas.height = size.height;
  const frame = document.querySelector(".template-canvas-frame");
  if (frame) frame.style.aspectRatio = `${size.width} / ${size.height}`;
  const status = document.querySelector("#templateStatus");
  if (status) status.textContent = `${size.label} \u00b7 ${size.width} \u00d7 ${size.height} ${format.label}`;
}

function getTemplateExportFormat() {
  const selected = getSelectValue(document.querySelector('[data-select-name="templateFormat"]')) || "PNG";
  const normalized = selected.toLowerCase();
  if (normalized === "jpg" || normalized === "jpeg") return { label: "JPG", extension: "jpg", mime: "image/jpeg", quality: 0.92 };
  if (normalized === "webp") return { label: "WebP", extension: "webp", mime: "image/webp", quality: 0.92 };
  return { label: "PNG", extension: "png", mime: "image/png" };
}

function drawTemplate() {
  if (!templateCanvas) return;

  syncTemplateCanvasSize();
  const ctx = templateCanvas.getContext("2d");
  const width = templateCanvas.width;
  const height = templateCanvas.height;

  if (templateState.active === "axis") {
    drawMaterialCover(ctx, width, height);
    return;
  }

  const preset = templatePresets[templateState.active] || templatePresets.axis;
  const title = getTemplateInput("templateTitleInput") || "Uvion";
  const eyebrow = getTemplateInput("templateCornerInput") || "XHS 3:4";
  const body = getTemplateInput("templateSubtitleInput") || "\u5728\u8fd9\u91cc\u8f93\u5165\u6b63\u6587\u8981\u70b9\u3002";
  const footer = "Uvion";
  const isPoster = templateState.active === "poster";
  const minSide = Math.min(width, height);
  const margin = Math.round(width * 0.08);
  const contentWidth = width - margin * 2;
  const radius = Math.round(minSide * 0.026);

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = isPoster ? "#111111" : preset.bg;
  ctx.fillRect(0, 0, width, height);

  if (templateState.active === "axis") {
    drawGrid(ctx, "rgba(21, 26, 35, 0.08)", margin * 1.65, height * 0.22, width - margin * 1.65, height * 0.58, Math.max(44, minSide * 0.06));
    ctx.fillStyle = preset.panel;
    drawRoundedRect(ctx, margin, height * 0.66, contentWidth, height * 0.2, radius);
    ctx.fill();
  }

  if (templateState.active === "note") {
    ctx.fillStyle = preset.panel;
    drawRoundedRect(ctx, margin, height * 0.08, contentWidth, height * 0.84, radius);
    ctx.fill();
    ctx.strokeStyle = "#d2d4d7";
    ctx.lineWidth = Math.max(2, minSide * 0.002);
    ctx.stroke();
  }

  if (isPoster) {
    ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
    ctx.lineWidth = Math.max(2, minSide * 0.002);
    ctx.strokeRect(margin, height * 0.08, contentWidth, height * 0.84);
  }

  ctx.fillStyle = preset.accent;
  drawRoundedRect(ctx, margin, height * 0.08, Math.max(80, width * 0.11), Math.max(14, height * 0.015), height * 0.008);
  ctx.fill();
  ctx.fillRect(margin, height * 0.57, Math.max(180, width * 0.32), Math.max(8, height * 0.01));

  ctx.fillStyle = isPoster ? "#ffffff" : "#8a8f98";
  ctx.font = `600 ${Math.max(22, minSide * 0.03)}px Outfit, OPPO Sans, sans-serif`;
  ctx.fillText(eyebrow.toUpperCase(), margin, height * 0.145);

  ctx.fillStyle = preset.title;
  ctx.font = `700 ${Math.max(44, minSide * 0.078)}px Outfit, OPPO Sans, sans-serif`;
  const titleLineHeight = Math.max(54, minSide * 0.095);
  wrapCanvasText(ctx, title, contentWidth * 0.92).slice(0, 3).forEach((line, index) => {
    ctx.fillText(line, margin, height * 0.25 + index * titleLineHeight);
  });

  ctx.fillStyle = preset.body;
  ctx.font = `400 ${Math.max(24, minSide * 0.037)}px OPPO Sans, Outfit, sans-serif`;
  const bodyLineHeight = Math.max(34, minSide * 0.052);
  wrapCanvasText(ctx, body, contentWidth * 0.9).slice(0, 5).forEach((line, index) => {
    ctx.fillText(line, margin + width * 0.025, height * 0.71 + index * bodyLineHeight);
  });

  ctx.fillStyle = isPoster ? "#ffffff" : "#000000";
  ctx.font = `600 ${Math.max(18, minSide * 0.027)}px Outfit, OPPO Sans, sans-serif`;
  ctx.fillText(footer, margin, height * 0.92);

  ctx.fillStyle = preset.accent;
  ctx.beginPath();
  ctx.arc(width - margin * 1.4, height * 0.905, Math.max(8, minSide * 0.012), 0, Math.PI * 2);
  ctx.fill();
}
function setupTemplateStudio() {
  if (!templateCanvas) return;

  const library = document.querySelector("#templateLibrary");
  const studio = document.querySelector("#templateStudio");
  const filterTabs = document.querySelector("#templateFilterTabs");
  const pageTitle = document.querySelector("#templateTitle");
  const pageDescription = document.querySelector("#templateDescription");
  const activeName = document.querySelector("#activeTemplateName");
  let activeFilter = "all";

  function isEditorOpen() {
    return Boolean(studio && !studio.hidden);
  }

  function setTemplateMode(mode) {
    const isEditor = mode === "editor";
    if (pageTitle) pageTitle.textContent = isEditor ? "\u6a21\u677f\u7f16\u8f91" : "\u6a21\u677f\u5e93";
    if (pageDescription) {
      pageDescription.textContent = isEditor
        ? "\u8c03\u6574\u6587\u5b57\u5185\u5bb9\u5e76\u5bfc\u51fa\u5bf9\u5e94\u5c3a\u5bf8\u7684\u5c01\u9762\u56fe\u3002"
        : "\u9ed8\u8ba4\u5c55\u793a\u5168\u90e8\u6a21\u677f\uff0c\u5e76\u6309\u4f7f\u7528\u9891\u6b21\u6392\u5217\uff1b\u4e5f\u53ef\u6309\u5c0f\u7ea2\u4e66\u3001\u6296\u97f3\u548c\u5176\u4ed6\u7c7b\u578b\u7b5b\u9009\u3002";
    }
  }

  function resetTemplateFields() {
    Object.entries(templateDefaultValues).forEach(([id, value]) => {
      const input = document.querySelector("#" + id);
      if (!input) return;
      input.value = value;
      enforceTemplateLimit(input);
    });

    const bgInput = document.querySelector("#templateBgInput");
    const bgMeta = document.querySelector("#templateBgMeta");
    if (bgInput) bgInput.value = "";
    if (bgMeta) bgMeta.textContent = "PNG\u3001JPG\u3001WebP\uff08\u672a\u4e0a\u4f20\u65f6\u4f7f\u7528\u9ed8\u8ba4\u80cc\u666f\uff09";
    if (templateBackgroundObjectUrl) {
      URL.revokeObjectURL(templateBackgroundObjectUrl);
      templateBackgroundObjectUrl = "";
    }
    templateBackgroundImage = null;
    drawTemplate();
  }

  async function resetTemplateToLibrary(options = {}) {
    if (!options.skipConfirm && isEditorOpen() && !(await requestDiscardEditConfirm())) {
      return false;
    }
    if (isEditorOpen()) resetTemplateFields();
    if (studio) studio.hidden = true;
    if (library) library.hidden = false;
    if (filterTabs) filterTabs.hidden = false;
    setTemplateMode("library");
    syncTemplateCanvasSize();
    return true;
  }

  window.resetTemplateToLibrary = resetTemplateToLibrary;
  window.confirmLeaveTemplateEditor = async () => {
    if (!isEditorOpen()) return true;
    if (!(await requestDiscardEditConfirm())) return false;
    await resetTemplateToLibrary({ skipConfirm: true });
    return true;
  };

  window.addEventListener("beforeunload", (event) => {
    if (!isEditorOpen()) return;
    event.preventDefault();
    event.returnValue = "";
  });

  function sortTemplateLibrary() {
    if (!library) return;
    const cards = Array.from(library.querySelectorAll(".template-library-card"));
    cards
      .sort((a, b) => Number(b.dataset.templateUsage || 0) - Number(a.dataset.templateUsage || 0))
      .forEach((card) => library.appendChild(card));
  }

  function getTemplateColumnCount() {
    if (window.matchMedia("(max-width: 720px)").matches) return 1;
    if (window.matchMedia("(max-width: 1024px)").matches) return 2;
    return 4;
  }

  function layoutTemplateLibrary() {
    if (!library) return;
    const cards = Array.from(library.querySelectorAll(".template-library-card"));
    const visibleCards = cards.filter((card) => !card.hidden);
    const fragment = document.createDocumentFragment();
    const columns = Array.from({ length: getTemplateColumnCount() }, () => {
      const column = document.createElement("div");
      column.className = "template-masonry-column";
      fragment.appendChild(column);
      return column;
    });

    visibleCards.forEach((card, index) => {
      columns[index % columns.length].appendChild(card);
    });

    cards.filter((card) => card.hidden).forEach((card) => fragment.appendChild(card));
    library.replaceChildren(fragment);
  }

  function filterTemplateLibrary(filter = activeFilter) {
    activeFilter = filter;
    document.querySelectorAll("[data-template-filter]").forEach((item) => {
      item.classList.toggle("is-active", item.dataset.templateFilter === filter);
    });
    document.querySelectorAll(".template-library-card").forEach((card) => {
      const matchesType = filter === "all" || card.dataset.templateType === filter;
      card.hidden = !matchesType;
    });
    window.requestAnimationFrame(layoutTemplateLibrary);
  }

  window.addEventListener("resize", () => window.requestAnimationFrame(layoutTemplateLibrary));

  function setActiveTemplate(templateId, openEditor = false, sourceButton = null) {
    templateState.active = templateId || "axis";
    const selectedCard = sourceButton?.closest(".template-library-card") ||
      document.querySelector(`.template-library-card [data-template-select="${templateState.active}"]`)?.closest(".template-library-card");
    if (selectedCard?.dataset.templateType) templateState.size = selectedCard.dataset.templateType;
    const cardTitle = selectedCard?.querySelector("h3")?.textContent.trim();
    if (activeName) activeName.textContent = cardTitle || templateNames[templateState.active] || "\u6a21\u677f\u7f16\u8f91";
    if (openEditor) {
      if (library) library.hidden = true;
      if (filterTabs) filterTabs.hidden = true;
      if (studio) studio.hidden = false;
      setTemplateMode("editor");
    }
    drawTemplate();
  }

  document.querySelectorAll("[data-template-select]").forEach((button) => {
    button.addEventListener("click", () => setActiveTemplate(button.dataset.templateSelect, true, button));
  });

  document.querySelectorAll("[data-template-filter]").forEach((button) => {
    button.addEventListener("click", () => filterTemplateLibrary(button.dataset.templateFilter || "all"));
  });

  document.querySelector("#backToTemplateLibrary")?.addEventListener("click", async () => {
    await resetTemplateToLibrary();
  });

  Object.keys(templateTextLimits).forEach((id) => {
    const input = document.querySelector("#" + id);
    if (!input) return;
    input.addEventListener("input", () => {
      enforceTemplateLimit(input);
      drawTemplate();
    });
    enforceTemplateLimit(input);
  });

  document.querySelector("#templateBgInput")?.addEventListener("change", (event) => {
    const file = event.currentTarget.files?.[0];
    const meta = document.querySelector("#templateBgMeta");
    if (templateBackgroundObjectUrl) {
      URL.revokeObjectURL(templateBackgroundObjectUrl);
      templateBackgroundObjectUrl = "";
    }
    if (!file) {
      templateBackgroundImage = null;
      if (meta) meta.textContent = "\u672a\u4e0a\u4f20\u65f6\u4f7f\u7528\u9ed8\u8ba4\u80cc\u666f";
      drawTemplate();
      return;
    }
    templateBackgroundObjectUrl = URL.createObjectURL(file);
    templateBackgroundImage = new Image();
    templateBackgroundImage.onload = drawTemplate;
    templateBackgroundImage.src = templateBackgroundObjectUrl;
    if (meta) meta.textContent = `${file.name} \u00b7 ${formatBytes(file.size)}`;
    drawTemplate();
  });

  document.querySelector('[data-select-name="templateFormat"]')?.querySelectorAll(".select-option").forEach((option) => {
    option.addEventListener("click", () => window.setTimeout(drawTemplate, 0));
  });

  document.querySelector("#useCopyForTemplate")?.addEventListener("click", () => {
    const output = document.querySelector("#copyOutput")?.textContent.trim();
    const status = document.querySelector("#templateStatus");
    if (!output) {
      if (status) status.textContent = "\u6682\u65e0\u6587\u6848\u7ed3\u679c";
      return;
    }

    const copyLines = output.split(/\n+/).map((line) => line.replace(/^#+\s*/, "").trim()).filter(Boolean);
    document.querySelector("#templateTitleInput").value = [...(copyLines[0] || "\u56fe\u6587\u5c01\u9762")].slice(0, templateTextLimits.templateTitleInput).join("");
    document.querySelector("#templateTitleSecondInput").value = [...(copyLines[1] || "\u70ed\u70b9\u9009\u9898")].slice(0, templateTextLimits.templateTitleSecondInput).join("");
    document.querySelector("#templateSubtitleInput").value = [...(copyLines.slice(2, 4).join(" ") || output)].slice(0, templateTextLimits.templateSubtitleInput).join("");
    Object.keys(templateTextLimits).forEach((id) => enforceTemplateLimit(document.querySelector("#" + id)));
    if (status) status.textContent = "\u5df2\u586b\u5165\u6587\u6848\u7ed3\u679c";
    showPage("template", { skipTemplateGuard: true, keepTemplateEditor: true });
    if (library) library.hidden = true;
    if (filterTabs) filterTabs.hidden = true;
    if (studio) studio.hidden = false;
    setTemplateMode("editor");
    drawTemplate();
  });

  document.querySelector("#exportTemplate")?.addEventListener("click", () => {
    const link = document.createElement("a");
    const size = templateSizes[templateState.size] || templateSizes.xhs;
    const format = getTemplateExportFormat();
    link.download = `uvion-${size.width}x${size.height}-${Date.now()}.${format.extension}`;
    link.href = templateCanvas.toDataURL(format.mime, format.quality);
    link.click();
    const status = document.querySelector("#templateStatus");
    if (status) status.textContent = `${format.label} \u5df2\u5bfc\u51fa`;
  });

  sortTemplateLibrary();
  filterTemplateLibrary("all");
  setTemplateMode("library");
  if (document.fonts?.ready) document.fonts.ready.then(drawTemplate);
  setActiveTemplate(templateState.active, false);
}
function formatBytes(bytes) {
  if (!bytes) return "0 MB";
  const units = ["B", "KB", "MB", "GB"];
  let size = bytes;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return `${size.toFixed(unit ? 1 : 0)} ${units[unit]}`;
}

function renderIpPlaceholders(options = {}) {
  const { resetStatus = true } = options;
  const grid = document.querySelector("#ipResultGrid");
  if (!grid) return;
  const count = Number(document.querySelector("#ipCountLabel")?.dataset.ipCount || 1);
  grid.innerHTML = Array.from({ length: count }, (_, index) => (
    `<button class="ip-thumb${index === 0 ? " is-active" : ""}" type="button"><span>${index + 1}</span></button>`
  )).join("");
  grid.querySelectorAll(".ip-thumb").forEach((button) => {
    button.addEventListener("click", () => {
      grid.querySelectorAll(".ip-thumb").forEach((item) => item.classList.remove("is-active"));
      button.classList.add("is-active");
      const mainLabel = document.querySelector("#ipMainPreview > span");
      if (mainLabel) mainLabel.textContent = `预览 ${button.textContent.trim()}`;
    });
  });
  const mainLabel = document.querySelector("#ipMainPreview > span");
  if (mainLabel) mainLabel.textContent = "当前选中的图片";
  document.querySelectorAll(".ip-image-actions button:not(#clearIpResult)").forEach((button) => {
    button.disabled = true;
  });
  const status = document.querySelector("#ipStatus");
  if (resetStatus && status) status.textContent = "已清空生成结果，提示词已保留。";
  updateIpPreviewMeta();
}

function updateIpPreviewMeta() {
  const meta = document.querySelector("#ipResultMeta");
  if (!meta) return;
  const count = document.querySelector("#ipCountLabel")?.dataset.ipCount || "1";
  const resolution = getSelectValue(document.querySelector('[data-select-name="ipResolution"]')) || "1024 × 1024";
  const format = getSelectValue(document.querySelector('[data-select-name="ipFormat"]')) || "PNG";
  meta.textContent = `${count} 张 · ${resolution} · ${format}`;
}

const ipModelState = {
  selected: null,
};

function getIpSizeValue() {
  return (getSelectValue(document.querySelector('[data-select-name="ipResolution"]')) || "1024 × 1024")
    .replace(/\s*×\s*/g, "x");
}

async function loadIpModelStatus() {
  const status = document.querySelector("#ipStatus");
  try {
    const response = await fetch("/api/ip/models");
    const payload = await response.json();
    const models = Array.isArray(payload.models) ? payload.models : [];
    ipModelState.selected = models[0] || null;
    if (status) {
      status.textContent = ipModelState.selected
        ? `已识别角色模型：${ipModelState.selected.name}。`
        : "未识别到角色 LoRA 模型，请放入 lora-models 文件夹或项目根目录。";
    }
  } catch (error) {
    ipModelState.selected = null;
    if (status) status.textContent = `模型状态读取失败：${error.message}`;
  }
}

async function generateIpImage() {
  const status = document.querySelector("#ipStatus");
  const prompt = document.querySelector("#ipPrompt")?.value.trim() || "";

  if (!prompt) {
    if (status) status.textContent = "先填写提示词。";
    document.querySelector("#ipPrompt")?.focus();
    return;
  }

  if (!ipModelState.selected) await loadIpModelStatus();
  if (!ipModelState.selected) return;

  const button = document.querySelector("#generateIpImage");
  button.disabled = true;
  if (status) status.textContent = "正在提交生成请求...";
  try {
    const response = await fetch("/api/ip/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: ipModelState.selected.id,
        prompt,
        count: Number(document.querySelector("#ipCountLabel")?.dataset.ipCount || 1),
        size: getIpSizeValue(),
        format: getSelectValue(document.querySelector('[data-select-name="ipFormat"]')) || "PNG",
      }),
    });
    const payload = await response.json();
    if (!response.ok) {
      if (status) status.textContent = payload.message || payload.error || "生成请求失败。";
      return;
    }
    if (status) status.textContent = "生成完成。";
  } catch (error) {
    if (status) status.textContent = `生成请求失败：${error.message}`;
    return;
  } finally {
    button.disabled = false;
  }

  const mainLabel = document.querySelector("#ipMainPreview > span");
  if (mainLabel) mainLabel.textContent = "模型已识别";
  document.querySelectorAll(".ip-image-actions button:not(#clearIpResult)").forEach((button) => {
    button.disabled = false;
  });
  updateIpPreviewMeta();
}

function setupIpStudio() {
  if (!document.querySelector("#ip")) return;
  document.querySelectorAll("[data-ip-count-step]").forEach((button) => {
    button.addEventListener("click", () => {
      const label = document.querySelector("#ipCountLabel");
      if (!label) return;
      const current = Number(label.dataset.ipCount || 1);
      const next = Math.max(1, Math.min(4, current + Number(button.dataset.ipCountStep || 0)));
      label.dataset.ipCount = String(next);
      label.textContent = String(next);
      renderIpPlaceholders();
    });
  });
  ["ipResolution", "ipFormat"].forEach((name) => {
    document.querySelector(`[data-select-name="${name}"]`)?.querySelectorAll(".select-option").forEach((option) => {
      option.addEventListener("click", updateIpPreviewMeta);
    });
  });
  document.querySelector("#generateIpImage")?.addEventListener("click", generateIpImage);
  document.querySelector("#clearIpResult")?.addEventListener("click", renderIpPlaceholders);
  renderIpPlaceholders({ resetStatus: false });
  loadIpModelStatus();
}

function setupVideoTools() {
  const maxVideoBytes = 300 * 1024 * 1024;
  const maxVideoDuration = 10 * 60;
  const fileInput = document.querySelector("#videoFile");
  const audioInput = document.querySelector("#audioFile");
  const audioMeta = document.querySelector("#audioMeta");
  const preview = document.querySelector("#videoPreview");
  const outputResult = document.querySelector("#videoOutputResult");
  const outputPreview = document.querySelector("#videoOutputPreview");
  const outputEmpty = document.querySelector("#videoOutputEmpty");
  const outputMeta = document.querySelector("#videoOutputMeta");
  const meta = document.querySelector("#videoMeta");
  const status = document.querySelector("#videoStatus");
  const processButton = document.querySelector("#processVideo");
  const clearButton = document.querySelector("#clearVideo");
  const downloadLinks = document.querySelectorAll("[data-video-download]");
  const compressEstimate = document.querySelector("#compressEstimate");
  const tabs = document.querySelectorAll("[data-video-mode]");
  const panels = document.querySelectorAll("[data-video-panel]");
  const rangeInputs = document.querySelectorAll(".video-range input[type='range']");
  if (!fileInput || !preview || !meta || !status || !processButton || !downloadLinks.length) return;

  let activeFile = null;
  let activeAudio = null;
  let activeMode = "smart-cut";
  let latestVideoDownload = null;

  function clearVideoOutput() {
    if (outputPreview) {
      outputPreview.pause();
      outputPreview.removeAttribute("src");
      outputPreview.hidden = true;
      outputPreview.load();
    }
    if (outputEmpty) outputEmpty.hidden = false;
    if (outputMeta) outputMeta.textContent = "\u7b49\u5f85\u5904\u7406";
    latestVideoDownload = null;
  }

  function hideVideoDownloads() {
    downloadLinks.forEach((link) => {
      link.disabled = true;
      link.removeAttribute("data-download-url");
      link.removeAttribute("data-file-name");
    });
  }

  function showVideoDownloads(url, fileName) {
    latestVideoDownload = { url, fileName };
    downloadLinks.forEach((link) => {
      link.dataset.downloadUrl = url;
      link.dataset.fileName = fileName;
      link.disabled = false;
    });
  }

  async function downloadVideoResult(link) {
    const url = link.dataset.downloadUrl || latestVideoDownload?.url;
    const fileName = link.dataset.fileName || latestVideoDownload?.fileName || "uvion-video.mp4";
    if (!url) {
      status.textContent = "\u8bf7\u5148\u5904\u7406\u89c6\u9891\uff0c\u6210\u529f\u540e\u624d\u80fd\u4e0b\u8f7d\u3002";
      return;
    }

    const originalText = link.textContent;
    link.disabled = true;
    link.textContent = "\u6b63\u5728\u51c6\u5907...";
    status.textContent = "\u6b63\u5728\u51c6\u5907\u4e0b\u8f7d\u6587\u4ef6...";

    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error("\u4e0b\u8f7d\u6587\u4ef6\u4e0d\u5b58\u5728\uff0c\u8bf7\u91cd\u65b0\u5904\u7406\u4e00\u6b21\u89c6\u9891\u3002");

      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = blobUrl;
      anchor.download = fileName;
      anchor.style.display = "none";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
      status.textContent = `\u5df2\u89e6\u53d1\u4e0b\u8f7d\uff1a${fileName}`;
    } catch (error) {
      status.textContent = error.message || "\u4e0b\u8f7d\u5931\u8d25\uff0c\u8bf7\u91cd\u8bd5\u3002";
    } finally {
      link.disabled = false;
      link.textContent = originalText;
    }
  }

  function clearVideoSelection(message = "\u5df2\u6e05\u7a7a\u89c6\u9891\uff0c\u8bf7\u91cd\u65b0\u4e0a\u4f20\u3002") {
    activeFile = null;
    activeAudio = null;
    latestVideoDownload = null;
    fileInput.value = "";
    if (audioInput) audioInput.value = "";
    preview.pause();
    preview.removeAttribute("src");
    preview.load();
    preview.style.aspectRatio = "16 / 9";
    if (outputPreview) {
      outputPreview.pause();
      outputPreview.removeAttribute("src");
      outputPreview.hidden = true;
      outputPreview.load();
    }
    if (audioMeta) audioMeta.textContent = "\u672a\u9009\u62e9\u97f3\u9891";
    meta.textContent = "\u672a\u9009\u62e9\u6587\u4ef6";
    status.textContent = message;
    hideVideoDownloads();
    clearVideoOutput();
    updateCompressEstimate();
  }

  function updateCompressEstimate() {
    if (!compressEstimate) return;
    if (!activeFile) {
      compressEstimate.textContent = "\u8bf7\u5148\u9009\u62e9\u89c6\u9891";
      return;
    }

    const crf = Number(document.querySelector("#videoCrf")?.value || 24);
    const sizePreset = getSelectValue(document.querySelector('[data-select-name="videoSize"]')) || "\u539f\u5c3a\u5bf8";
    const crfFactor = Math.max(0.18, Math.min(0.95, 1 - (crf - 18) * 0.055));
    const sizeFactor = sizePreset === "720p" ? 0.55 : sizePreset === "1080p" ? 0.78 : 1;
    const estimated = Math.max(1024 * 1024, activeFile.size * crfFactor * sizeFactor);
    compressEstimate.textContent = `\u7ea6 ${formatBytes(estimated)}`;
  }

  function describeVideoResult(data) {
    const outputSize = Number(data.size || 0);
    const base = [data.outputName, formatBytes(outputSize)].filter(Boolean);
    if (data.summary) base.push(data.summary);

    if (activeMode !== "compress" || !activeFile || !outputSize) return base.join(" \u00b7 ");

    const delta = activeFile.size - outputSize;
    const ratio = activeFile.size > 0 ? Math.round((Math.abs(delta) / activeFile.size) * 100) : 0;
    if (delta > 0) base.push(`\u6bd4\u539f\u6587\u4ef6\u5c0f ${ratio}%`);
    if (delta < 0) base.push(`\u6bd4\u539f\u6587\u4ef6\u5927 ${ratio}%`);

    return base.join(" \u00b7 ");
  }

  function setMode(mode) {
    if (mode !== activeMode) {
      clearVideoSelection("\u5df2\u5207\u6362\u529f\u80fd\uff0c\u8bf7\u4e3a\u5f53\u524d\u6d41\u7a0b\u91cd\u65b0\u4e0a\u4f20\u89c6\u9891\u3002");
    }
    activeMode = mode;
    tabs.forEach((tab) => {
      const isActive = tab.dataset.videoMode === mode;
      tab.classList.toggle("is-active", isActive);
      tab.setAttribute("aria-selected", String(isActive));
    });
    panels.forEach((panel) => {
      panel.classList.toggle("is-active", panel.dataset.videoPanel === mode);
    });
    hideVideoDownloads();
  }

  async function refreshFfmpegStatus() {
    try {
      const response = await fetch("/api/video/status");
      const data = await response.json();
      status.textContent = data.available
        ? "FFmpeg 已就绪，可以处理视频。"
        : "未检测到 FFmpeg：当前可预览视频，安装 FFmpeg 后可转码、压缩和合成。";
      processButton.disabled = !data.available;
    } catch {
      status.textContent = "本地视频服务不可用，请确认已打开 Uvion。";
      processButton.disabled = true;
    }
  }

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => setMode(tab.dataset.videoMode));
  });

  clearButton?.addEventListener("click", () => clearVideoSelection());

  downloadLinks.forEach((link) => {
    link.addEventListener("click", async () => {
      await downloadVideoResult(link);
    });
  });

  rangeInputs.forEach((input) => {
    const value = document.querySelector(`[data-range-value="${input.id}"]`);
    const syncValue = () => {
      const min = Number(input.min || 0);
      const max = Number(input.max || 100);
      const current = Number(input.value || min);
      const progress = max > min ? ((current - min) / (max - min)) * 100 : 0;
      input.style.setProperty("--range-progress", `${progress}%`);
      if (!value) return;
      value.textContent = input.id === "musicVolume" ? `${input.value}%` : input.value;
    };
    input.addEventListener("input", syncValue);
    input.addEventListener("input", updateCompressEstimate);
    syncValue();
  });

  document.querySelector('[data-select-name="videoSize"]')?.querySelectorAll(".select-option").forEach((option) => {
    option.addEventListener("click", () => window.setTimeout(updateCompressEstimate, 0));
  });

  fileInput.addEventListener("change", () => {
    activeFile = fileInput.files?.[0] || null;
    hideVideoDownloads();
    clearVideoOutput();

    if (!activeFile) {
      preview.removeAttribute("src");
      preview.style.aspectRatio = "16 / 9";
      meta.textContent = "未选择文件";
      updateCompressEstimate();
      return;
    }

    if (activeFile.size > maxVideoBytes) {
      activeFile = null;
      fileInput.value = "";
      preview.removeAttribute("src");
      preview.style.aspectRatio = "16 / 9";
      meta.textContent = "\u6587\u4ef6\u8fc7\u5927\uff1a\u8bf7\u9009\u62e9 300MB \u4ee5\u5185\u7684\u89c6\u9891\u3002";
      status.textContent = "\u5f53\u524d\u7248\u672c\u9762\u5411\u77ed\u89c6\u9891\u5904\u7406\uff0c\u9650\u5236 10 \u5206\u949f\u4ee5\u5185\u3001300MB \u4ee5\u5185\u3002";
      updateCompressEstimate();
      return;
    }

    preview.style.aspectRatio = "16 / 9";
    preview.src = URL.createObjectURL(activeFile);
    meta.innerHTML = `<span>${activeFile.name}</span><span>${formatBytes(activeFile.size)}</span><span>${activeFile.type || "video"}</span>`;
    updateCompressEstimate();
  });

  audioInput?.addEventListener("change", () => {
    activeAudio = audioInput.files?.[0] || null;
    if (audioMeta) audioMeta.textContent = activeAudio ? `${activeAudio.name} ? ${formatBytes(activeAudio.size)}` : "未选择音频";
    hideVideoDownloads();
    clearVideoOutput();
  });

  preview.addEventListener("loadedmetadata", () => {
    if (!activeFile) return;
    if (preview.videoWidth && preview.videoHeight) {
      preview.style.aspectRatio = `${preview.videoWidth} / ${preview.videoHeight}`;
    }
    if (Number.isFinite(preview.duration) && preview.duration > maxVideoDuration) {
      activeFile = null;
      fileInput.value = "";
      preview.removeAttribute("src");
      preview.style.aspectRatio = "16 / 9";
      meta.textContent = "\u65f6\u957f\u8d85\u9650\uff1a\u8bf7\u9009\u62e9 10 \u5206\u949f\u4ee5\u5185\u7684\u89c6\u9891\u3002";
      status.textContent = "\u77ed\u89c6\u9891\u5904\u7406\u9650\u5236\uff1a10 \u5206\u949f\u4ee5\u5185\u3001300MB \u4ee5\u5185\u3002";
      updateCompressEstimate();
      return;
    }

    const duration = Number.isFinite(preview.duration) ? `${preview.duration.toFixed(1)}s` : "未知时长";
    meta.innerHTML = `<span>${activeFile.name}</span><span>${formatBytes(activeFile.size)}</span><span>${Math.round(preview.videoWidth)}?${Math.round(preview.videoHeight)}</span><span>${duration}</span>`;
    updateCompressEstimate();
  });

  processButton.addEventListener("click", async () => {
    if (!activeFile) {
      status.textContent = "请先选择视频文件。";
      return;
    }
    if (activeMode === "music" && !activeAudio) {
      status.textContent = "配乐合成需要先上传音频文件。";
      return;
    }

    const formData = new FormData();
    formData.append("video", activeFile);
    if (activeAudio) formData.append("audio", activeAudio);
    formData.append("action", activeMode);
    formData.append("format", getSelectValue(document.querySelector('[data-select-name="videoFormat"]')) || "mp4");
    formData.append("size", getSelectValue(document.querySelector('[data-select-name="videoSize"]')) || "\u539f\u5c3a\u5bf8");
    formData.append("crf", document.querySelector("#videoCrf")?.value || "24");
    formData.append("musicVolume", document.querySelector("#musicVolume")?.value || "55");
    formData.append("smartPreset", getSelectValue(document.querySelector('[data-select-name="smartCutPreset"]')) || "\u6807\u51c6");
    formData.append("audioMode", getSelectValue(document.querySelector('[data-select-name="audioMode"]')) || "混合原声");

    processButton.disabled = true;
    hideVideoDownloads();
    clearVideoOutput();
    status.textContent = "正在处理视频，请保持页面打开。";

    try {
      const response = await fetch("/api/video/process", {
        method: "POST",
        body: formData,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || data.detail || "处理失败");

      const resultText = describeVideoResult(data);
      showVideoDownloads(data.outputDownloadUrl || data.outputUrl, data.outputName);
      if (outputPreview && outputResult) {
        outputPreview.src = data.outputUrl;
        outputPreview.hidden = false;
        if (outputEmpty) outputEmpty.hidden = true;
      }
      if (outputMeta) outputMeta.textContent = resultText;
      status.textContent = `\u5904\u7406\u5b8c\u6210\uff1a${resultText}`;
    } catch (error) {
      status.textContent = error.message;
    } finally {
      processButton.disabled = false;
    }
  });

  setMode(activeMode);
  refreshFfmpegStatus();
}

navItems.forEach((item) => {
  item.addEventListener("click", () => {
    if (item.dataset.settingsOpen !== undefined) {
      openSettingsModal();
      return;
    }
    if (item.dataset.page) showPage(item.dataset.page);
  });
});

document.querySelectorAll("[data-jump]").forEach((button) => {
  button.addEventListener("click", () => showPage(button.dataset.jump));
});

const initialPage = new URLSearchParams(window.location.search).get("page");
if (initialPage && document.querySelector(`#${CSS.escape(initialPage)}.page`)) {
  showPage(initialPage, { skipTemplateGuard: true });
}

document.querySelector("#cancelDiscardEdit")?.addEventListener("click", () => closeDiscardEditModal(false));
document.querySelector("#confirmDiscardEdit")?.addEventListener("click", () => closeDiscardEditModal(true));
document.querySelectorAll("[data-modal-cancel]").forEach((item) => {
  item.addEventListener("click", () => closeDiscardEditModal(false));
});
document.querySelector("#closeSettingsModal")?.addEventListener("click", closeSettingsModal);
document.querySelectorAll("[data-settings-close]").forEach((item) => {
  item.addEventListener("click", closeSettingsModal);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !document.querySelector("#discardEditModal")?.hidden) {
    closeDiscardEditModal(false);
  }
  if (event.key === "Escape" && !document.querySelector("#settingsModal")?.hidden) {
    closeSettingsModal();
  }
});

themeToggle?.addEventListener("click", () => {
  const isDark = document.documentElement.dataset.theme === "dark";
  document.documentElement.dataset.theme = isDark ? "" : "dark";
  themeToggle.querySelector("span:last-child").textContent = isDark ? "浅色" : "深色";
});

document.querySelectorAll("[data-select]").forEach((select) => {
  const trigger = select.querySelector(".select-trigger");
  const value = select.querySelector("[data-select-value]");
  const options = select.querySelectorAll(".select-option");

  trigger.addEventListener("click", () => {
    const isOpen = select.classList.toggle("is-open");
    trigger.setAttribute("aria-expanded", String(isOpen));
  });

  options.forEach((option) => {
    option.addEventListener("click", () => {
      value.textContent = option.textContent.trim();
      options.forEach((item) => {
        const isSelected = item === option;
        item.classList.toggle("is-selected", isSelected);
        item.setAttribute("aria-selected", String(isSelected));
      });
      select.classList.remove("is-open");
      trigger.setAttribute("aria-expanded", "false");
      if (select.dataset.selectName === "provider") {
        const provider = option.textContent.trim();
        applyProviderPreset(provider);
        const settings = getSettingsForProvider(provider);
        const message = settings.apiKey
          ? `${provider} \u5df2\u6709 API Key\u3002`
          : `\u5df2\u5207\u6362\u5230 ${provider}\uff0c\u8bf7\u586b\u5199\u8be5\u5e73\u53f0 API Key\u3002`;
        document.querySelector("#settingsStatus").textContent = message;
        setCopyStatus(settings.apiKey ? "API \u914d\u7f6e\u5df2\u5c31\u7eea\u3002" : "\u8bf7\u586b\u5199\u5f53\u524d\u5e73\u53f0\u7684 API Key\u3002");
      }
    });
  });
});

document.addEventListener("click", (event) => {
  document.querySelectorAll("[data-select].is-open").forEach((select) => {
    if (!select.contains(event.target)) {
      select.classList.remove("is-open");
      select.querySelector(".select-trigger").setAttribute("aria-expanded", "false");
    }
  });
});

document.querySelector("#saveSettings")?.addEventListener("click", () => {
  const settings = resolveSettingsFromForm();
  saveSettings(settings);
  document.querySelector("#settingsStatus").textContent = settings.apiKey && settings.baseUrl && settings.modelName
    ? "已保存，可直接生成文案。"
    : "请补全 API Key 和模型名称。";
  setCopyStatus(settings.apiKey && settings.baseUrl && settings.modelName ? "API 配置已就绪。" : "请补全 API Key 和模型名称。");
});

document.querySelector("#testConnection")?.addEventListener("click", async () => {
  const settings = resolveSettingsFromForm();
  const status = document.querySelector("#settingsStatus");
  const button = document.querySelector("#testConnection");

  if (!settings.baseUrl || !settings.apiKey || !settings.modelName) {
    status.textContent = "请先补全 API Key 和模型名称。";
    return;
  }

  const requestConfig = buildChatRequest(settings, [{ role: "user", content: "只回复 OK" }], { max_tokens: 8 });
  button.disabled = true;
  button.textContent = "测试中...";
  status.textContent = "正在测试连接。";

  try {
    const response = await fetch(requestConfig.endpoint, {
      method: "POST",
      headers: requestConfig.headers,
      body: JSON.stringify(requestConfig.body),
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => null);
      throw new Error(errorData?.error || `连接失败：${response.status}`);
    }
    status.textContent = "连接成功。";
  } catch (error) {
    status.textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = "测试连接";
  }
});

document.querySelector("#generateCopy")?.addEventListener("click", generateCopy);

copyOptionIds.forEach((id) => {
  const input = document.querySelector(`#${id}`);
  input?.addEventListener("input", () => {
    if (id === "useStructured") updateStructuredPageControl();
    saveCopyOptions();
  });
  input?.addEventListener("change", () => {
    if (id === "useStructured") updateStructuredPageControl();
    saveCopyOptions();
  });
});

document.querySelector("#structuredPageCount")?.addEventListener("input", () => {
  const input = document.querySelector("#structuredPageCount");
  if (input) setStructuredPageCount(input.value);
  saveCopyOptions();
});

document.querySelectorAll("[data-page-step]").forEach((button) => {
  button.addEventListener("click", () => {
    const step = Number.parseInt(button.dataset.pageStep, 10) || 0;
    setStructuredPageCount(getStructuredPageCount() + step);
    saveCopyOptions();
  });
});

function setupClearResult() {
  const copyButton = document.querySelector("#copyResult");
  const toolbar = document.querySelector(".result-toolbar");
  if (!copyButton || !toolbar || document.querySelector("#clearResult")) return;

  const clearButton = document.createElement("button");
  clearButton.className = "small-action";
  clearButton.id = "clearResult";
  clearButton.type = "button";
  clearButton.textContent = "清空";
  copyButton.insertAdjacentElement("afterend", clearButton);

  clearButton.addEventListener("click", () => {
    const output = document.querySelector("#copyOutput");
    output.textContent = "";
    output.hidden = true;
    document.querySelector("#resultMeta").textContent = "0 字";
    document.querySelector("#riskBadge").className = "risk-badge";
    document.querySelector("#riskBadge").textContent = "风险：未检测";
    document.querySelector("#rewriteRiskCopy").hidden = true;
    document.querySelector("#resultContent").hidden = false;
    document.querySelector("#resultEmpty").hidden = false;
    setCopyStatus("已清空文案。");
    syncEmptyResultHeight();
  });
}

document.querySelector("#copyResult")?.addEventListener("click", async () => {
  const text = document.querySelector("#copyOutput").textContent;
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    document.body.appendChild(textarea);
    textarea.select();
    document.execCommand("copy");
    textarea.remove();
  }
  document.querySelector("#resultMeta").textContent = "已复制";
});

document.querySelector("#rewriteRiskCopy")?.addEventListener("click", rewriteRiskCopy);

loadCopyOptions();
applySettingsToForm();
setupClearResult();
setupTemplateStudio();
setupIpStudio();
setupVideoTools();
syncEmptyResultHeight();
window.addEventListener("resize", syncEmptyResultHeight);
