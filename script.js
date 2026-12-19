const songs = [
  {
    title: "Banjara Traditional Song",
    artist: "Banjara Folk Music",
    language: "Lambadi",
    file: "songs/mp3.mpeg",
    symbol: "✺"
  }
];

const audio = document.getElementById("audioPlayer");
const songGrid = document.getElementById("songGrid");
const searchInput = document.getElementById("searchInput");
const emptyState = document.getElementById("emptyState");
const songHeading = document.getElementById("songHeading");
const playBtn = document.getElementById("playBtn");
const seekBar = document.getElementById("seekBar");
const currentTimeEl = document.getElementById("currentTime");
const totalTimeEl = document.getElementById("totalTime");
const nowTitle = document.getElementById("nowTitle");
const nowArtist = document.getElementById("nowArtist");
const miniCover = document.getElementById("miniCover");
const likeBtn = document.getElementById("likeBtn");

let currentIndex = -1;
let activeLanguage = "All";
let shuffle = false;
let repeat = false;
let liked = false;

const coverClass = language => "cover-" + language.toLowerCase();

function renderSongs() {
  const query = searchInput.value.trim().toLowerCase();
  const visible = songs.map((song, index) => ({ song, index })).filter(({ song }) => {
    const matchesLanguage = activeLanguage === "All" || song.language === activeLanguage;
    const matchesSearch = [song.title, song.artist, song.language].some(value => value.toLowerCase().includes(query));
    return matchesLanguage && matchesSearch;
  });

  songGrid.innerHTML = "";
  emptyState.hidden = visible.length > 0;

  visible.forEach(({ song, index }) => {
    const card = document.createElement("article");
    card.className = "song-card";

    const cover = document.createElement("div");
    cover.className = `cover-art ${coverClass(song.language)}`;
    const symbol = document.createElement("span");
    symbol.className = "cover-symbol";
    symbol.textContent = song.symbol || "♫";
    cover.appendChild(symbol);

    const title = document.createElement("h3");
    title.textContent = song.title;
    const artist = document.createElement("p");
    artist.textContent = `${song.artist} · ${song.language}`;

    const button = document.createElement("button");
    button.className = "card-play";
    button.type = "button";
    button.textContent = "▶";
    button.setAttribute("aria-label", `Play ${song.title}`);
    button.addEventListener("click", () => playSong(index));

    card.append(cover, title, artist, button);
    songGrid.appendChild(card);
  });
}

function setLanguage(language) {
  activeLanguage = language;
  songHeading.textContent = language === "All" ? "All songs" : `${language} songs`;
  document.querySelectorAll("[data-language]").forEach(button => {
    button.classList.toggle("active", button.dataset.language === language);
  });
  renderSongs();
}

function playSong(index) {
  if (!Number.isInteger(index) || index < 0 || index >= songs.length) return;
  currentIndex = index;
  const song = songs[index];
  audio.src = song.file;
  nowTitle.textContent = song.title;
  nowArtist.textContent = `${song.artist} · ${song.language}`;
  miniCover.textContent = song.symbol || "♫";
  miniCover.className = `mini-cover ${coverClass(song.language)}`;
  seekBar.value = 0;
  currentTimeEl.textContent = "0:00";
  totalTimeEl.textContent = "0:00";
  audio.play().then(updatePlayButton).catch(() => {
    updatePlayButton();
    alert(`Could not play "${song.title}". Check that ${song.file} exists in your GitHub repository and that the filename matches exactly.`);
  });
}

function updatePlayButton() {
  const playing = !audio.paused;
  playBtn.textContent = playing ? "Ⅱ" : "▶";
  playBtn.setAttribute("aria-label", playing ? "Pause" : "Play");
  playBtn.title = playing ? "Pause" : "Play";
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds)) return "0:00";
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

function nextSong() {
  if (!songs.length) return;
  if (shuffle && songs.length > 1) {
    let next;
    do { next = Math.floor(Math.random() * songs.length); } while (next === currentIndex);
    playSong(next);
  } else {
    playSong((currentIndex + 1) % songs.length);
  }
}

document.querySelectorAll(".filter-chip, .side-playlist, .language-tile").forEach(button => {
  button.addEventListener("click", () => {
    setLanguage(button.dataset.language);
    document.getElementById("search-area").scrollIntoView({ behavior: "smooth", block: "start" });
  });
});

searchInput.addEventListener("input", renderSongs);

playBtn.addEventListener("click", () => {
  if (currentIndex === -1) {
    const first = songs.findIndex(song => activeLanguage === "All" || song.language === activeLanguage);
    if (first !== -1) playSong(first);
  } else if (audio.paused) {
    audio.play().catch(() => alert("Unable to play this song. Check the MP3 file."));
  } else {
    audio.pause();
  }
});

document.getElementById("nextBtn").addEventListener("click", nextSong);
document.getElementById("previousBtn").addEventListener("click", () => {
  if (currentIndex === -1) return;
  playSong((currentIndex - 1 + songs.length) % songs.length);
});
document.getElementById("shuffleBtn").addEventListener("click", event => {
  shuffle = !shuffle;
  event.currentTarget.classList.toggle("enabled", shuffle);
});
document.getElementById("repeatBtn").addEventListener("click", event => {
  repeat = !repeat;
  event.currentTarget.classList.toggle("enabled", repeat);
});
audio.addEventListener("ended", () => {
  if (repeat) {
    audio.currentTime = 0;
    audio.play().catch(() => {});
  } else nextSong();
});
audio.addEventListener("play", updatePlayButton);
audio.addEventListener("pause", updatePlayButton);
audio.addEventListener("loadedmetadata", () => totalTimeEl.textContent = formatTime(audio.duration));
audio.addEventListener("timeupdate", () => {
  if (Number.isFinite(audio.duration) && audio.duration > 0) {
    seekBar.value = (audio.currentTime / audio.duration) * 100;
    currentTimeEl.textContent = formatTime(audio.currentTime);
  }
});
seekBar.addEventListener("input", () => {
  if (Number.isFinite(audio.duration)) audio.currentTime = (Number(seekBar.value) / 100) * audio.duration;
});
document.getElementById("volumeBar").addEventListener("input", event => {
  audio.volume = Number(event.target.value);
});
likeBtn.addEventListener("click", () => {
  liked = !liked;
  likeBtn.classList.toggle("liked", liked);
  likeBtn.textContent = liked ? "♥" : "♡";
});

audio.volume = 0.8;
renderSongs();


// Online Banjara/Lambadi streaming via the official YouTube Data API and IFrame Player.
// Search is restricted to embeddable videos carrying YouTube's Creative Commons license label.
const ytKeyInput = document.getElementById("youtubeApiKey");
const saveApiKeyBtn = document.getElementById("saveApiKeyBtn");
const searchOnlineBtn = document.getElementById("searchOnlineBtn");
const onlineQuery = document.getElementById("onlineQuery");
const onlineStatus = document.getElementById("onlineStatus");
const onlineSongGrid = document.getElementById("onlineSongGrid");
const onlineLibraryGrid = document.getElementById("onlineLibraryGrid");
const youtubePlayerWrap = document.getElementById("youtubePlayerWrap");
const onlineNowPlaying = document.getElementById("onlineNowPlaying");
const onlineCacheKey = "stMusicBanjaraOnlineResults";
const onlineLibraryKey = "stMusicBanjaraOnlineLibrary";
const dailyRefreshKey = "stMusicBanjaraLastDailyRefresh";
let onlineSongs = [];
let onlineQueue = [];
let onlineIndex = -1;
let onlineShuffle = false;
let onlineRepeat = false;
let ytPlayer = null;
let ytApiReady = false;
let pendingVideoId = null;

const storedYouTubeKey = localStorage.getItem("stMusicYouTubeApiKey");
if (storedYouTubeKey) ytKeyInput.value = storedYouTubeKey;

// Load the official YouTube IFrame Player API. Playback remains in YouTube's player.
(function loadYouTubeIFrameApi() {
  if (document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) return;
  const tag = document.createElement("script");
  tag.src = "https://www.youtube.com/iframe_api";
  document.head.appendChild(tag);
})();
window.onYouTubeIframeAPIReady = function () {
  ytApiReady = true;
  ytPlayer = new YT.Player("youtubePlayer", {
    width: "100%", height: "220", videoId: "",
    playerVars: { playsinline: 1, rel: 0 },
    events: {
      onReady: () => { if (pendingVideoId) startYouTubeVideo(pendingVideoId); },
      onStateChange: event => {
        if (event.data === YT.PlayerState.ENDED) {
          if (onlineRepeat && onlineIndex >= 0) playOnlineIndex(onlineIndex);
          else playNextOnline();
        }
      },
      onError: () => { onlineStatus.textContent = "This video cannot be played in the embedded player. Try another Banjara song."; }
    }
  });
};

function getOnlineLibrary() {
  try { return JSON.parse(localStorage.getItem(onlineLibraryKey) || "[]"); }
  catch (_) { return []; }
}
function saveOnlineLibrary(items) {
  localStorage.setItem(onlineLibraryKey, JSON.stringify(items));
  renderOnlineLibrary();
}
function escapeText(value) { return String(value || ""); }
function makeOnlineCard(item, inLibrary = false) {
  const card = document.createElement("article");
  card.className = "online-song-card";
  const img = document.createElement("img");
  img.src = item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.default?.url || "";
  img.alt = "";
  const title = document.createElement("h3");
  title.textContent = escapeText(item.snippet?.title || "Banjara song");
  const channel = document.createElement("p");
  channel.textContent = escapeText(item.snippet?.channelTitle || "YouTube");
  const actions = document.createElement("div");
  actions.className = "online-card-actions";
  const play = document.createElement("button");
  play.type = "button"; play.textContent = "▶ Play";
  play.addEventListener("click", event => { event.stopPropagation(); onlineQueue = inLibrary ? getOnlineLibrary() : onlineSongs; onlineIndex = onlineQueue.findIndex(x => x.id.videoId === item.id.videoId); playOnlineIndex(onlineIndex); });
  const add = document.createElement("button");
  add.type = "button"; add.textContent = inLibrary ? "♥ Saved" : "♡ Add";
  add.disabled = inLibrary;
  add.addEventListener("click", event => { event.stopPropagation(); addToOnlineLibrary(item); });
  actions.append(play, add);
  card.append(img, title, channel, actions);
  card.addEventListener("click", () => { onlineQueue = inLibrary ? getOnlineLibrary() : onlineSongs; onlineIndex = onlineQueue.findIndex(x => x.id.videoId === item.id.videoId); playOnlineIndex(onlineIndex); });
  return card;
}
function renderOnlineSongs() {
  onlineSongGrid.innerHTML = "";
  onlineSongs.forEach(item => onlineSongGrid.appendChild(makeOnlineCard(item)));
  if (!onlineSongs.length) onlineSongGrid.textContent = "No matching Creative Commons Banjara videos found yet.";
}
function renderOnlineLibrary() {
  if (!onlineLibraryGrid) return;
  const saved = getOnlineLibrary();
  onlineLibraryGrid.innerHTML = "";
  saved.forEach(item => onlineLibraryGrid.appendChild(makeOnlineCard(item, true)));
  if (!saved.length) onlineLibraryGrid.textContent = "Your online library is empty. Tap Add on a song to save it here.";
}
function addToOnlineLibrary(item) {
  const saved = getOnlineLibrary();
  if (!saved.some(x => x.id.videoId === item.id.videoId)) saved.push(item);
  saveOnlineLibrary(saved);
  onlineStatus.textContent = "Added to your online library on this device.";
}
function addAllOnlineSongs() {
  const saved = getOnlineLibrary();
  const ids = new Set(saved.map(x => x.id.videoId));
  onlineSongs.forEach(item => { if (!ids.has(item.id.videoId)) saved.push(item); });
  saveOnlineLibrary(saved);
  onlineStatus.textContent = `Saved ${onlineSongs.length} Banjara search results to your library on this device.`;
}
function startYouTubeVideo(videoId) {
  if (!ytPlayer || !ytApiReady) { pendingVideoId = videoId; return; }
  pendingVideoId = null;
  youtubePlayerWrap.hidden = false;
  ytPlayer.loadVideoById(videoId);
}
function playOnlineIndex(index) {
  if (!onlineQueue.length || index < 0 || index >= onlineQueue.length) return;
  onlineIndex = index;
  const item = onlineQueue[index];
  onlineNowPlaying.textContent = `Now playing: ${item.snippet?.title || "Banjara song"} — ${item.snippet?.channelTitle || "YouTube"}`;
  startYouTubeVideo(item.id.videoId);
  youtubePlayerWrap.hidden = false;
}
function playNextOnline() {
  if (!onlineQueue.length) return;
  let next = onlineIndex + 1;
  if (onlineShuffle && onlineQueue.length > 1) {
    do { next = Math.floor(Math.random() * onlineQueue.length); } while (next === onlineIndex);
  } else if (next >= onlineQueue.length) {
    if (!onlineRepeat) { onlineNowPlaying.textContent = "Playlist finished."; return; }
    next = 0;
  }
  playOnlineIndex(next);
}
function searchOnlineSongs(forceRefresh = false) {
  const key = (ytKeyInput.value || localStorage.getItem("stMusicYouTubeApiKey") || "").trim();
  if (!key) {
    onlineStatus.textContent = "First add your YouTube Data API key, then tap Save key.";
    ytKeyInput.focus(); return;
  }
  const query = (onlineQuery.value || "Banjara Lambadi songs").trim();
  const today = new Date().toISOString().slice(0, 10);
  const cached = localStorage.getItem(onlineCacheKey);
  const lastRefresh = localStorage.getItem(dailyRefreshKey);
  if (!forceRefresh && !query && cached && lastRefresh === today) {
    try { onlineSongs = JSON.parse(cached); renderOnlineSongs(); onlineStatus.textContent = "Today's Banjara songs are loaded."; return; } catch (_) {}
  }
  onlineStatus.textContent = "Searching for embeddable Creative Commons Banjara/Lambadi videos…";
  onlineSongGrid.innerHTML = "";
  const url = new URL("https://www.googleapis.com/youtube/v3/search");
  url.search = new URLSearchParams({
    part: "snippet", type: "video", maxResults: "50", q: query || "Banjara Lambadi songs",
    key, regionCode: "IN", safeSearch: "strict", videoEmbeddable: "true",
    videoLicense: "creativeCommon", order: forceRefresh || !query ? "date" : "relevance"
  }).toString();
  fetch(url).then(response => response.json().then(data => ({ response, data }))).then(({ response, data }) => {
    if (!response.ok) throw new Error(data.error?.message || "YouTube search failed. Check API key and quota.");
    onlineSongs = (data.items || []).filter(item => item.id?.videoId && item.snippet);
    localStorage.setItem(onlineCacheKey, JSON.stringify(onlineSongs));
    localStorage.setItem(dailyRefreshKey, today);
    renderOnlineSongs();
    onlineStatus.textContent = `${onlineSongs.length} Creative Commons, embeddable results found. Results may still be mislabeled by uploaders; playback uses YouTube's official player and owner restrictions apply.`;
  }).catch(error => { onlineStatus.textContent = `Could not load songs: ${error.message}`; });
}

saveApiKeyBtn.addEventListener("click", () => {
  const key = ytKeyInput.value.trim();
  if (!key) { onlineStatus.textContent = "Please paste your YouTube Data API key first."; return; }
  localStorage.setItem("stMusicYouTubeApiKey", key);
  onlineStatus.textContent = "API key saved in this browser. Loading Banjara songs…";
  searchOnlineSongs(true);
});
searchOnlineBtn.addEventListener("click", () => searchOnlineSongs(true));
document.getElementById("playAllOnlineBtn").addEventListener("click", () => {
  if (!onlineSongs.length) { onlineStatus.textContent = "Search or refresh songs first."; return; }
  onlineQueue = onlineSongs; playOnlineIndex(0);
});
document.getElementById("addAllOnlineBtn").addEventListener("click", addAllOnlineSongs);
document.getElementById("refreshOnlineBtn").addEventListener("click", () => searchOnlineSongs(true));
document.getElementById("onlineNextBtn").addEventListener("click", playNextOnline);
document.getElementById("onlinePrevBtn").addEventListener("click", () => { if (onlineQueue.length) playOnlineIndex((onlineIndex - 1 + onlineQueue.length) % onlineQueue.length); });
document.getElementById("onlinePlayPauseBtn").addEventListener("click", () => {
  if (!ytPlayer || !ytApiReady) { if (onlineSongs.length) { onlineQueue = onlineSongs; playOnlineIndex(Math.max(0, onlineIndex)); } return; }
  const state = ytPlayer.getPlayerState();
  if (state === YT.PlayerState.PLAYING) ytPlayer.pauseVideo(); else ytPlayer.playVideo();
});
document.getElementById("onlineShuffleBtn").addEventListener("click", event => {
  onlineShuffle = !onlineShuffle; event.currentTarget.classList.toggle("enabled", onlineShuffle);
  event.currentTarget.setAttribute("aria-pressed", String(onlineShuffle));
});
document.getElementById("onlineRepeatBtn").addEventListener("click", event => {
  onlineRepeat = !onlineRepeat; event.currentTarget.classList.toggle("enabled", onlineRepeat);
  event.currentTarget.setAttribute("aria-pressed", String(onlineRepeat));
});
renderOnlineLibrary();
// Daily automatic refresh on first visit each day, using the key saved in this browser.
if (storedYouTubeKey) {
  const today = new Date().toISOString().slice(0, 10);
  try { onlineSongs = JSON.parse(localStorage.getItem(onlineCacheKey) || "[]"); } catch (_) { onlineSongs = []; }
  renderOnlineSongs();
  if (localStorage.getItem(dailyRefreshKey) !== today) searchOnlineSongs(true);
  else onlineStatus.textContent = "Today's Banjara songs are loaded. Tap Refresh to check again.";
}
