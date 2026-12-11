const $ = id => document.getElementById(id);
const urlInput = $("megaUrl"), openBtn = $("openBtn"), message = $("message");
let currentFolderId = null, rootName = "", breadcrumbStack = [], activeMediaId = null;

function formatSize(bytes) {
  if (!bytes) return "Size unavailable";
  const units = ["B","KB","MB","GB","TB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, i)).toFixed(i ? 1 : 0)} ${units[i]}`;
}
function kindIcon(item) {
  if (item.type === "folder") return "▰";
  const ext = item.name.split(".").pop().toLowerCase();
  if (["mp4","m4v","mov","webm","ogv","mkv"].includes(ext)) return "▶";
  if (["mp3","m4a","ogg","wav","flac"].includes(ext)) return "♫";
  if (["jpg","jpeg","png","gif","webp"].includes(ext)) return "▧";
  if (ext === "pdf") return "▤";
  return "▱";
}
function mediaKind(name) {
  const ext = name.split(".").pop().toLowerCase();
  if (["mp4","m4v","mov","webm","ogv"].includes(ext)) return "video";
  if (["mp3","m4a","ogg","wav"].includes(ext)) return "audio";
  if (["jpg","jpeg","png","gif","webp"].includes(ext)) return "image";
  return null;
}
function setMessage(text, error = true) {
  message.textContent = text;
  message.style.color = error ? "#ff9eae" : "#9ee5c1";
}
async function openLink() {
  const url = urlInput.value.trim();
  if (!url) return setMessage("Paste a public MEGA link to get started.");
  openBtn.disabled = true; openBtn.querySelector("span").textContent = "Opening…";
  setMessage("");
  try {
    const response = await fetch("/api/open", {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({url})});
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not open this link.");
    $("workspace").classList.remove("hidden");
    rootName = data.name; breadcrumbStack = [{name:data.name, id:data.folderId || null, items:data.items}];
    currentFolderId = data.folderId || null;
    $("shareName").textContent = data.name;
    renderItems(data.items);
    if (data.kind === "file") playFile(data.items[0]);
    else resetPlayer();
    setMessage("MEGA share opened successfully.", false);
    $("workspace").scrollIntoView({behavior:"smooth",block:"start"});
  } catch (err) { setMessage(err.message); }
  finally { openBtn.disabled = false; openBtn.querySelector("span").textContent = "Open link"; }
}
function renderBreadcrumbs() {
  $("breadcrumbs").innerHTML = breadcrumbStack.map((crumb,i) =>
    `<span class="crumb" data-index="${i}">${escapeHtml(crumb.name)}</span>${i < breadcrumbStack.length-1 ? "　/　" : ""}`
  ).join("");
  $("breadcrumbs").querySelectorAll(".crumb").forEach(el => el.addEventListener("click", () => {
    const index = Number(el.dataset.index);
    breadcrumbStack = breadcrumbStack.slice(0,index+1);
    const crumb = breadcrumbStack[index]; currentFolderId = crumb.id;
    renderItems(crumb.items);
  }));
}
function renderItems(items) {
  $("fileCount").textContent = `${items.length} ITEM${items.length===1?"":"S"}`;
  $("fileList").innerHTML = "";
  renderBreadcrumbs();
  if (!items.length) { $("fileList").innerHTML = '<div class="empty-list">This folder is empty.</div>'; return; }
  for (const item of items) {
    const row = document.createElement("div");
    row.className = `file-row ${item.type}`;
    row.innerHTML = `<div class="file-icon">${kindIcon(item)}</div><div class="file-info"><strong title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</strong><small>${item.type === "folder" ? "Folder" : formatSize(item.size)}</small></div><span class="file-arrow">${item.type === "folder" ? "›" : "↗"}</span>`;
    row.addEventListener("click", () => item.type === "folder" ? openFolder(item) : playFile(item));
    $("fileList").appendChild(row);
  }
}
async function openFolder(item) {
  try {
    const response = await fetch(`/api/folder/${encodeURIComponent(item.id)}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Could not open folder.");
    currentFolderId = item.id;
    breadcrumbStack.push({name:item.name,id:item.id,items:data.items});
    renderItems(data.items);
  } catch (err) { setMessage(err.message); }
}
function resetPlayer() {
  $("playerStage").innerHTML = '<div class="empty-player"><div class="play-orb">▶</div><strong>Your next watch starts here</strong><span>Select a supported media file from the list.</span></div>';
  $("playerSubtitle").textContent = "Choose a video or audio file";
  $("nowTitle").textContent = "Nothing selected"; $("mediaType").textContent = "—";
}
function playFile(item) {
  const kind = mediaKind(item.name);
  if (!kind) { setMessage("Preview is available for common video, audio, and image formats. Other files can be opened from MEGA."); return; }
  activeMediaId = item.id;
  const src = `/api/stream/${encodeURIComponent(item.id)}`;
  if (kind === "video") $("playerStage").innerHTML = `<video controls autoplay playsinline preload="metadata"><source src="${src}"></video>`;
  else if (kind === "audio") $("playerStage").innerHTML = `<audio controls autoplay preload="metadata"><source src="${src}"></audio>`;
  else $("playerStage").innerHTML = `<img src="${src}" alt="${escapeHtml(item.name)}" style="max-width:100%;max-height:100%;object-fit:contain">`;
  $("playerSubtitle").textContent = kind[0].toUpperCase()+kind.slice(1)+" preview";
  $("nowTitle").textContent = item.name; $("mediaType").textContent = kind;
  setMessage("");
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}
openBtn.addEventListener("click", openLink);
urlInput.addEventListener("keydown", e => { if (e.key === "Enter") openLink(); });