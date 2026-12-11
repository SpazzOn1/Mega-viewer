import express from "express";
import { File } from "megajs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3000;
app.use(express.json({ limit: "16kb" }));
app.use(express.static(path.join(__dirname, "public")));

const sessions = new Map();
const MAX_SESSION_AGE = 30 * 60 * 1000;

function cleanSessions() {
  const now = Date.now();
  for (const [id, session] of sessions) {
    if (now - session.createdAt > MAX_SESSION_AGE) sessions.delete(id);
  }
}
setInterval(cleanSessions, 5 * 60 * 1000).unref();

function validateMegaUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error("Enter a valid MEGA link."); }
  const host = url.hostname.toLowerCase();
  if (!["mega.nz", "www.mega.nz", "mega.co.nz", "www.mega.co.nz"].includes(host)) {
    throw new Error("Only public mega.nz or mega.co.nz links are supported.");
  }
  if (!/^\/(file|folder|#!|#F!|#)/.test(url.pathname + url.hash) &&
      !url.pathname.startsWith("/file/") && !url.pathname.startsWith("/folder/")) {
    throw new Error("That does not look like a supported MEGA share link.");
  }
  return url.toString();
}

function publicItem(item, parentId = null) {
  const id = randomUUID();
  sessions.set(id, { item, createdAt: Date.now() });
  const isFolder = Array.isArray(item.children);
  return {
    id, name: item.name || (isFolder ? "Folder" : "Untitled file"),
    type: isFolder ? "folder" : "file",
    size: Number(item.size || 0),
    parentId
  };
}

function listChildren(folder, parentId) {
  return (folder.children || []).map(child => publicItem(child, parentId));
}

app.post("/api/open", async (req, res) => {
  try {
    if (typeof req.body?.url !== "string") return res.status(400).json({ error: "Paste a MEGA share link first." });
    const url = validateMegaUrl(req.body.url.trim());
    const root = File.fromURL(url);
    const selected = await root.loadAttributes();
    const item = selected || root;

    if (Array.isArray(item.children)) {
      const folderId = randomUUID();
      sessions.set(folderId, { item, createdAt: Date.now() });
      return res.json({
        kind: "folder", name: item.name || "Shared folder",
        folderId, items: listChildren(item, folderId)
      });
    }

    const file = publicItem(item);
    return res.json({ kind: "file", name: file.name, items: [file], playId: file.id });
  } catch (error) {
    console.error("MEGA open error:", error);
    res.status(400).json({ error: error.message || "Could not open this MEGA link. Check that it is public and the key is included." });
  }
});

app.get("/api/folder/:id", (req, res) => {
  const folder = sessions.get(req.params.id);
  if (!folder || !Array.isArray(folder.item.children)) return res.status(404).json({ error: "Folder expired or unavailable. Open the MEGA link again." });
  res.json({ name: folder.item.name || "Folder", items: listChildren(folder.item, req.params.id) });
});

app.get("/api/stream/:id", (req, res) => {
  const entry = sessions.get(req.params.id);
  if (!entry || Array.isArray(entry.item.children)) return res.status(404).send("File expired or unavailable. Reopen the MEGA link.");
  const file = entry.item;
  const size = Number(file.size || 0);
  const range = req.headers.range;
  let start = 0, end = Math.max(0, size - 1), status = 200;

  if (range) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(range);
    if (!match || (!match[1] && !match[2])) return res.status(416).set("Content-Range", `bytes */${size}`).end();
    if (!match[1]) {
      const suffix = Number(match[2]);
      start = Math.max(0, size - suffix);
    } else {
      start = Number(match[1]);
      if (match[2]) end = Number(match[2]);
    }
    if (start >= size || end < start) return res.status(416).set("Content-Range", `bytes */${size}`).end();
    end = Math.min(end, size - 1);
    status = 206;
  }

  const ext = path.extname(file.name || "").toLowerCase();
  const types = {
    ".mp4":"video/mp4", ".m4v":"video/mp4", ".webm":"video/webm",
    ".ogv":"video/ogg", ".mov":"video/quicktime", ".mp3":"audio/mpeg",
    ".m4a":"audio/mp4", ".ogg":"audio/ogg", ".wav":"audio/wav",
    ".pdf":"application/pdf", ".jpg":"image/jpeg", ".jpeg":"image/jpeg",
    ".png":"image/png", ".gif":"image/gif", ".txt":"text/plain"
  };
  res.status(status);
  res.set({
    "Content-Type": types[ext] || "application/octet-stream",
    "Accept-Ranges": "bytes",
    "Content-Length": String(end - start + 1),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  });
  if (status === 206) res.set("Content-Range", `bytes ${start}-${end}/${size}`);
  const stream = file.download({ start, end });
  stream.on("error", error => {
    console.error("MEGA stream error:", error);
    if (!res.headersSent) res.status(502).end("MEGA could not provide this file.");
    else res.destroy(error);
  });
  req.on("close", () => { if (!res.writableEnded) stream.destroy(); });
  stream.pipe(res);
});

app.get("*", (_req, res) => res.sendFile(path.join(__dirname, "public", "index.html")));
app.listen(PORT, () => console.log(`MEGA Link Viewer running at http://localhost:${PORT}`));
