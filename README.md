# MEGA Link Viewer

A small self-hosted web app for browsing public MEGA file/folder shares and streaming common media files through an in-app player.

## Requirements
- Node.js 20 or newer
- Internet access to reach MEGA

## Run on Linux / Chromebook Linux
1. Extract the ZIP.
2. Open a terminal in the extracted `mega-viewer` folder.
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start the site:
   ```bash
   npm start
   ```
5. Open `http://localhost:3000` in your browser.

To stop the server, press `Ctrl+C`.

## Use
Paste a public MEGA file or folder URL, including the decryption key after `#`. Browse folders in the file list. Select a supported video/audio/image to preview it.

## Supported previews
Video: MP4, M4V, MOV, WebM, OGV  
Audio: MP3, M4A, OGG, WAV  
Images: JPG, JPEG, PNG, GIF, WebP

Browser playback depends on the codecs supported by the browser. For example, some MOV files use codecs that Chrome cannot play. MKV is listed but not directly previewed because browser codec support is inconsistent.

## Important limitations
- Public links only; this app does not sign in to MEGA accounts or bypass passwords, access controls, quotas, or download restrictions.
- The MEGA share key must be present in the URL. Password-protected shares need a supported password workflow and are not handled here.
- MEGA's unofficial JavaScript SDK is used. MEGA may change its service behavior, impose limits, or block requests.
- Large video streaming relies on byte-range support from the MEGA SDK. Network interruptions, rate limits, or unsupported codecs can interrupt playback.
- This app is a local starter project. To make it available on the internet, deploy it to a Node.js host with HTTPS, request limits, authentication, and monitoring. Do not expose an unauthenticated public proxy.
- The server temporarily keeps file handles in memory. Restarting the server clears them.

## Privacy and safety
The server receives the MEGA URL so it can read the public share metadata and stream the selected file. Do not paste private links you do not have permission to access. Do not publish the site as an open relay.
