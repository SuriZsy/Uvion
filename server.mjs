import { createServer } from "node:http";
import { mkdir, readFile, readdir, stat, unlink, writeFile } from "node:fs/promises";
import { spawn } from "node:child_process";
import { basename, extname, join, normalize } from "node:path";
import { randomUUID } from "node:crypto";

const root = process.cwd();
const port = 8765;
const outputDir = join(root, "outputs", "video");
const loraDir = join(root, "lora-models");
const ipOutputDir = join(root, "outputs", "ip");
const maxVideoBytes = 300 * 1024 * 1024;
const maxVideoDuration = 10 * 60;

const mimeTypes = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".ttf": "font/ttf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".mp4": "video/mp4",
  ".mov": "video/quicktime",
  ".webm": "video/webm",
  ".avi": "video/x-msvideo",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
};

function sendJson(response, status, payload) {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
  });
  response.end(body);
}

async function readRequestJson(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString("utf-8") || "{}");
}

async function readRequestBuffer(request, maxBytes = Infinity) {
  const chunks = [];
  let total = 0;
  for await (const chunk of request) {
    total += chunk.length;
    if (total > maxBytes) {
      const error = new Error("\u4e0a\u4f20\u6587\u4ef6\u8d85\u8fc7 300MB \u9650\u5236\u3002");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function runCommand(command, args) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { windowsHide: true });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(stderr || `${command} exited with code ${code}`));
    });
  });
}

async function hasFfmpeg() {
  try {
    await runCommand("ffmpeg", ["-version"]);
    return true;
  } catch {
    return false;
  }
}

async function getMediaDuration(filePath) {
  const result = await runCommand("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "default=noprint_wrappers=1:nokey=1",
    filePath,
  ]);
  const duration = Number(result.stdout.trim());
  return Number.isFinite(duration) ? duration : 0;
}

function parseSilenceEvents(stderr) {
  const events = [];
  for (const line of stderr.split(/\r?\n/)) {
    const start = line.match(/silence_start:\s*([0-9.]+)/);
    if (start) events.push({ type: "start", time: Number(start[1]) });
    const end = line.match(/silence_end:\s*([0-9.]+)/);
    if (end) events.push({ type: "end", time: Number(end[1]) });
  }
  return events.filter((event) => Number.isFinite(event.time)).sort((a, b) => a.time - b.time);
}

function speechSegmentsFromSilence(events, duration, padding, minSegmentDuration) {
  if (!duration) return [];
  const segments = [];
  let cursor = 0;
  let silenceStart = null;

  for (const event of events) {
    if (event.type === "start") {
      silenceStart = Math.max(0, Math.min(duration, event.time));
      if (silenceStart > cursor) segments.push([cursor, silenceStart]);
    }
    if (event.type === "end") {
      cursor = Math.max(0, Math.min(duration, event.time));
      silenceStart = null;
    }
  }

  if (silenceStart === null && cursor < duration) segments.push([cursor, duration]);
  if (!events.length) segments.push([0, duration]);

  return segments
    .map(([start, end]) => [Math.max(0, start - padding), Math.min(duration, end + padding)])
    .filter(([start, end]) => end - start >= minSegmentDuration);
}

function mergeCloseSegments(segments, maxGap) {
  const merged = [];
  for (const segment of segments) {
    const last = merged[merged.length - 1];
    if (last && segment[0] - last[1] <= maxGap) {
      last[1] = Math.max(last[1], segment[1]);
    } else {
      merged.push([...segment]);
    }
  }
  return merged;
}

async function detectSpeechSegments(inputPath, duration, fields) {
  const presets = {
    "\u4fdd\u5b88": { silenceThreshold: -38, minSilence: 0.75, speechPadding: 0.28, minSegmentDuration: 0.35 },
    "\u6807\u51c6": { silenceThreshold: -35, minSilence: 0.55, speechPadding: 0.18, minSegmentDuration: 0.45 },
    "\u5f3a\u529b": { silenceThreshold: -32, minSilence: 0.38, speechPadding: 0.1, minSegmentDuration: 0.55 },
  };
  const preset = presets[fields.smartPreset] || presets["\u6807\u51c6"];
  const silenceThreshold = preset.silenceThreshold;
  const minSilence = preset.minSilence;
  const speechPadding = preset.speechPadding;
  const minSegmentDuration = preset.minSegmentDuration;
  const result = await runCommand("ffmpeg", [
    "-hide_banner",
    "-i",
    inputPath,
    "-af",
    `silencedetect=noise=${silenceThreshold}dB:d=${minSilence}`,
    "-f",
    "null",
    "-",
  ]);
  const events = parseSilenceEvents(result.stderr);
  const segments = mergeCloseSegments(speechSegmentsFromSilence(events, duration, speechPadding, minSegmentDuration), minSilence);
  return { segments, silenceThreshold, minSilence };
}

function buildConcatFilter(segments, outputSize) {
  const filters = [];
  const outputs = [];
  segments.forEach(([start, end], index) => {
    filters.push(`[0:v]trim=start=${start.toFixed(3)}:end=${end.toFixed(3)},setpts=PTS-STARTPTS[v${index}]`);
    filters.push(`[0:a]atrim=start=${start.toFixed(3)}:end=${end.toFixed(3)},asetpts=PTS-STARTPTS[a${index}]`);
    outputs.push(`[v${index}][a${index}]`);
  });
  filters.push(`${outputs.join("")}concat=n=${segments.length}:v=1:a=1[vcat][aout]`);
  if (outputSize === "1080p") {
    filters.push("[vcat]scale=-2:1080[vout]");
  } else if (outputSize === "720p") {
    filters.push("[vcat]scale=-2:720[vout]");
  } else {
    filters.push("[vcat]null[vout]");
  }
  return filters.join(";");
}

function parseMultipart(buffer, contentType) {
  const boundary = contentType.match(/boundary=(.+)$/)?.[1];
  if (!boundary) throw new Error("Missing multipart boundary");

  const delimiter = Buffer.from(`--${boundary}`);
  const fields = {};
  const files = {};
  let file = null;
  let start = buffer.indexOf(delimiter);

  while (start !== -1) {
    const next = buffer.indexOf(delimiter, start + delimiter.length);
    if (next === -1) break;
    const part = buffer.subarray(start + delimiter.length + 2, next - 2);
    const headerEnd = part.indexOf(Buffer.from("\r\n\r\n"));
    if (headerEnd > -1) {
      const header = part.subarray(0, headerEnd).toString("utf-8");
      const body = part.subarray(headerEnd + 4);
      const name = header.match(/name="([^"]+)"/)?.[1];
      const filename = header.match(/filename="([^"]*)"/)?.[1];
      if (name && filename) {
        files[name] = { name, filename, buffer: body };
        if (!file || name === "video") file = files[name];
      }
      else if (name) fields[name] = body.toString("utf-8");
    }
    start = next;
  }

  return { fields, file, files };
}

async function ffmpegStatus(response) {
  sendJson(response, 200, {
    available: await hasFfmpeg(),
  });
}

async function processVideo(request, response) {
  if (!(await hasFfmpeg())) {
    sendJson(response, 501, {
      error: "\u672a\u68c0\u6d4b\u5230 FFmpeg",
      hint: "\u8bf7\u5148\u5b89\u88c5 FFmpeg\uff0c\u5e76\u786e\u4fdd ffmpeg \u547d\u4ee4\u53ef\u4ee5\u5728\u7cfb\u7edf PATH \u4e2d\u8bbf\u95ee\u3002",
    });
    return;
  }

  let inputPath = null;
  let audioPath = null;

  try {
    const contentLength = Number(request.headers["content-length"] || 0);
    if (contentLength > maxVideoBytes + 1024 * 1024) {
      sendJson(response, 413, { error: "\u4e0a\u4f20\u6587\u4ef6\u8d85\u8fc7 300MB \u9650\u5236\u3002" });
      return;
    }

    const buffer = await readRequestBuffer(request, maxVideoBytes + 1024 * 1024);
    const { fields, file, files } = parseMultipart(buffer, request.headers["content-type"] || "");
    if (!file) {
      sendJson(response, 400, { error: "\u8bf7\u5148\u9009\u62e9\u89c6\u9891\u6587\u4ef6\u3002" });
      return;
    }
    if (file.buffer.length > maxVideoBytes) {
      sendJson(response, 413, { error: "\u4e0a\u4f20\u6587\u4ef6\u8d85\u8fc7 300MB \u9650\u5236\u3002" });
      return;
    }

    await mkdir(outputDir, { recursive: true });
    const id = randomUUID();
    const inputExt = extname(file.filename) || ".mp4";
    const sourceFormat = inputExt.replace(".", "").toLowerCase();
    const outputFormat = ["mp4", "mov", "webm", "avi"].includes(fields.format) ? fields.format : "mp4";
    const outputSize = fields.size || "\u539f\u5c3a\u5bf8";
    inputPath = join(outputDir, id + "-input" + inputExt);
    const outputPath = join(outputDir, id + "-output." + outputFormat);
    await writeFile(inputPath, file.buffer);

    const sourceDuration = await getMediaDuration(inputPath).catch(() => 0);
    if (sourceDuration > maxVideoDuration) {
      sendJson(response, 400, { error: "\u89c6\u9891\u65f6\u957f\u8d85\u8fc7 10 \u5206\u949f\u9650\u5236\u3002" });
      return;
    }

    if (files.audio?.buffer?.length) {
      const audioExt = extname(files.audio.filename) || ".mp3";
      audioPath = join(outputDir, id + "-audio" + audioExt);
      await writeFile(audioPath, files.audio.buffer);
    }

    const action = fields.action || "compress";
    const crf = Math.min(32, Math.max(18, Number(fields.crf) || 24));
    const musicVolume = Math.min(1, Math.max(0, Number(fields.musicVolume) / 100 || 0.55));
    let detectedSpeechSegments = null;
    let autoCutSummary = "";

    if (action === "smart-cut") {
      const detection = await detectSpeechSegments(inputPath, sourceDuration, fields);
      detectedSpeechSegments = detection.segments;
      if (!detectedSpeechSegments.length) {
        sendJson(response, 400, { error: "\u672a\u68c0\u6d4b\u5230\u53ef\u4fdd\u7559\u7684\u6709\u58f0\u7247\u6bb5\uff0c\u8bf7\u6362\u4e00\u4e2a\u66f4\u6e05\u6670\u7684\u89c6\u9891\u6216\u964d\u4f4e\u7c97\u526a\u5f3a\u5ea6\u3002" });
        return;
      }
      const keptDuration = detectedSpeechSegments.reduce((total, [start, end]) => total + end - start, 0);
      autoCutSummary = `\u5df2\u81ea\u52a8\u4fdd\u7559 ${detectedSpeechSegments.length} \u6bb5\u6709\u58f0\u5185\u5bb9\uff0c\u7ea6 ${keptDuration.toFixed(1)}s`;
    }
    if (action === "convert" && outputFormat === sourceFormat && outputSize === "\u539f\u5c3a\u5bf8") {
      sendJson(response, 400, {
        error: "\u683c\u5f0f\u8f6c\u6362\u9700\u8981\u9009\u62e9\u4e0d\u540c\u7684\u8f93\u51fa\u683c\u5f0f\u6216\u8f93\u51fa\u5c3a\u5bf8\u3002",
      });
      return;
    }
    const args = ["-y"];

    if (detectedSpeechSegments) {
      args.push(
        "-i",
        inputPath,
        "-filter_complex",
        buildConcatFilter(detectedSpeechSegments, outputSize),
        "-map",
        "[vout]",
        "-map",
        "[aout]",
      );
    } else {
      args.push("-i", inputPath);
    }

    if (action === "music") {
      if (!audioPath) {
        sendJson(response, 400, { error: "\u914d\u4e50\u5408\u6210\u9700\u8981\u4e0a\u4f20\u97f3\u9891\u6587\u4ef6\u3002" });
        return;
      }
      args.push("-i", audioPath);
    }

    if (action === "music" && fields.audioMode === "\u66ff\u6362\u539f\u58f0") {
      args.push("-filter_complex", `[1:a]volume=${musicVolume}[aout]`, "-map", "0:v:0", "-map", "[aout]", "-shortest");
    } else if (action === "music") {
      args.push("-filter_complex", `[1:a]volume=${musicVolume}[music];[0:a][music]amix=inputs=2:duration=first:dropout_transition=2[aout]`, "-map", "0:v:0", "-map", "[aout]");
    }

    if (!detectedSpeechSegments && outputSize === "1080p") {
      args.push("-vf", "scale=-2:1080");
    } else if (!detectedSpeechSegments && outputSize === "720p") {
      args.push("-vf", "scale=-2:720");
    }

    if (outputFormat === "webm") {
      args.push("-c:v", "libvpx-vp9", "-crf", String(crf), "-b:v", "0", "-c:a", "libopus");
    } else if (outputFormat === "avi") {
      args.push("-c:v", "mpeg4", "-q:v", "5", "-c:a", "libmp3lame", "-q:a", "4");
    } else {
      args.push("-c:v", "libx264", "-crf", String(crf), "-preset", action === "compress" ? "slow" : "medium", "-c:a", "aac", "-movflags", "+faststart");
    }
    args.push(outputPath);

    await runCommand("ffmpeg", args);
    const outputStat = await stat(outputPath);
    const summaryMap = {
      "smart-cut": autoCutSummary || "\u5df2\u5b8c\u6210\u667a\u80fd\u7c97\u526a",
      music: "\u5df2\u5408\u6210\u914d\u4e50",
      convert: "\u5df2\u8f6c\u6362\u683c\u5f0f",
      compress: "\u5df2\u538b\u7f29\u5bfc\u51fa",
    };
    sendJson(response, 200, {
      outputUrl: "/outputs/video/" + id + "-output." + outputFormat,
      outputDownloadUrl: "/download/video/" + id + "-output." + outputFormat,
      outputName: "uvion-video." + outputFormat,
      action,
      summary: summaryMap[action] || "\u5df2\u5904\u7406\u5bfc\u51fa",
      size: outputStat.size,
    });
  } catch (error) {
    sendJson(response, error.statusCode || 500, {
      error: "\u89c6\u9891\u5904\u7406\u5931\u8d25",
      detail: error.message,
    });
  } finally {
    if (inputPath) await unlink(inputPath).catch(() => {});
    if (audioPath) await unlink(audioPath).catch(() => {});
  }
}

async function serveVideoDownload(request, response) {
  const url = new URL(request.url, `http://127.0.0.1:${port}`);
  const fileName = basename(decodeURIComponent(url.pathname.replace("/download/video/", "")));
  const filePath = normalize(join(outputDir, fileName));

  if (!filePath.startsWith(outputDir)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  try {
    const body = await readFile(filePath);
    const extension = extname(filePath);
    response.writeHead(200, {
      "Content-Type": mimeTypes[extension] || "application/octet-stream",
      "Content-Disposition": `attachment; filename="uvion-video${extension}"`,
      "Content-Length": body.length,
    });
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end("Not found");
  }
}

async function proxyChat(request, response) {
  try {
    const payload = await readRequestJson(request);
    const { baseUrl, apiKey, ...chatPayload } = payload;
    if (!baseUrl || !apiKey) {
      sendJson(response, 400, { error: "缺少 Base URL 或 API Key。" });
      return;
    }

    const endpoint = `${String(baseUrl).replace(/\/$/, "")}/chat/completions`;
    const requestOptions = {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(chatPayload),
    };

    let upstream;
    try {
      upstream = await fetch(endpoint, requestOptions);
    } catch (error) {
      await new Promise((resolve) => setTimeout(resolve, 650));
      upstream = await fetch(endpoint, requestOptions);
    }

    const text = await upstream.text();
    response.writeHead(upstream.status, {
      "Content-Type": upstream.headers.get("content-type") || "application/json; charset=utf-8",
    });
    response.end(text || JSON.stringify({ error: upstream.statusText }));
  } catch (error) {
    sendJson(response, 502, {
      error: "代理请求失败",
      detail: error.message,
      hint: "请检查 Base URL、网络连接、API Key 和模型名称是否被平台支持。",
    });
  }
}

async function readIpModels() {
  await mkdir(loraDir, { recursive: true });
  const supportedExtensions = new Set([".safetensors", ".ckpt", ".pt"]);
  const toModel = (entry, source) => ({
    id: `${source}:${entry.name}`,
    name: entry.name.replace(/\.(safetensors|ckpt|pt)$/i, ""),
    type: entry.isDirectory() ? "folder" : extname(entry.name).slice(1).toLowerCase(),
    source,
  });
  const loraEntries = await readdir(loraDir, { withFileTypes: true });
  const localEntries = await readdir(root, { withFileTypes: true });
  const loraModels = loraEntries
    .filter((entry) => entry.isDirectory() || supportedExtensions.has(extname(entry.name).toLowerCase()))
    .map((entry) => toModel(entry, "lora-models"));
  const rootModels = localEntries
    .filter((entry) => {
      if (!entry.isFile()) return false;
      if (!supportedExtensions.has(extname(entry.name).toLowerCase())) return false;
      return /(?:lora|uyonbird)/i.test(entry.name);
    })
    .map((entry) => toModel(entry, "project-root"));
  return [...loraModels, ...rootModels]
    .sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
}

async function listIpModels(response) {
  try {
    const models = await readIpModels();
    sendJson(response, 200, {
      models,
      modelDir: "lora-models",
      fallbackDir: "project-root",
    });
  } catch (error) {
    sendJson(response, 500, {
      error: "模型扫描失败",
      detail: error.message,
    });
  }
}

async function generateIpImage(request, response) {
  try {
    const payload = await readRequestJson(request);
    const models = await readIpModels();
    const model = models.find((item) => item.id === payload.model || item.name === payload.model);

    if (!payload.model) {
      sendJson(response, 400, { error: "请选择 LoRA 角色模型" });
      return;
    }
    if (!model) {
      sendJson(response, 404, { error: "未找到选择的 LoRA 模型" });
      return;
    }
    if (!payload.prompt || !String(payload.prompt).trim()) {
      sendJson(response, 400, { error: "请填写生成描述" });
      return;
    }

    await mkdir(ipOutputDir, { recursive: true });
    sendJson(response, 501, {
      error: "IP 图片生成引擎尚未接入",
      message: "模型已识别，等 LoRA 训练完成后接入 ComfyUI 或 Diffusers 即可生成。",
      model,
      request: {
        prompt: String(payload.prompt).trim(),
        negativePrompt: String(payload.negativePrompt || "").trim(),
        scene: payload.scene || "avatar",
        size: payload.size || "1024x1024",
        seed: payload.seed ?? null,
      },
    });
  } catch (error) {
    sendJson(response, 500, {
      error: "生成请求失败",
      detail: error.message,
    });
  }
}

async function serveStatic(request, response) {
  const url = new URL(request.url, `http://127.0.0.1:${port}`);
  const pathname = url.pathname === "/" ? "/index.html" : decodeURIComponent(url.pathname);
  const filePath = normalize(join(root, pathname));
  const downloadName = url.searchParams.get("download");

  if (!filePath.startsWith(root)) {
    response.writeHead(403);
    response.end("Forbidden");
    return;
  }

  try {
    const body = await readFile(filePath);
    const headers = {
      "Content-Type": mimeTypes[extname(filePath)] || "application/octet-stream",
    };
    if (downloadName) {
      headers["Content-Disposition"] = `attachment; filename="${downloadName.replace(/"/g, "")}"`;
    }
    response.writeHead(200, headers);
    response.end(body);
  } catch {
    response.writeHead(404);
    response.end("Not found");
  }
}

createServer((request, response) => {
  if (request.method === "POST" && request.url === "/api/chat/completions") {
    proxyChat(request, response);
    return;
  }
  if (request.method === "GET" && request.url === "/api/video/status") {
    ffmpegStatus(response);
    return;
  }
  if (request.method === "GET" && request.url === "/api/ip/models") {
    listIpModels(response);
    return;
  }
  if (request.method === "POST" && request.url === "/api/ip/generate") {
    generateIpImage(request, response);
    return;
  }
  if (request.method === "POST" && request.url === "/api/video/process") {
    processVideo(request, response);
    return;
  }
  if (request.method === "GET" && request.url.startsWith("/download/video/")) {
    serveVideoDownload(request, response);
    return;
  }
  serveStatic(request, response);
}).listen(port, "127.0.0.1", () => {
  console.log(`Uvion running at http://127.0.0.1:${port}`);
});
