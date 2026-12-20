/* ==========================================
   ST MUSIC - BANJARA SONGS
   YouTube Online Music Player
   50 Songs + Load More
========================================== */

const $ = id => document.getElementById(id);

// HTML ELEMENTS
const apiInput = $("youtubeApiKey");
const saveKeyBtn = $("saveApiKeyBtn");
const queryInput = $("onlineQuery");
const searchBtn = $("searchOnlineBtn");
const statusText = $("onlineStatus");

const playAllBtn = $("playAllOnlineBtn");
const addAllBtn = $("addAllOnlineBtn");
const refreshBtn = $("refreshOnlineBtn");
const loadMoreBtn = $("loadMoreOnlineBtn");

const nowPlaying = $("onlineNowPlaying");
const playerWrap = $("youtubePlayerWrap");

const prevBtn = $("onlinePrevBtn");
const playPauseBtn = $("onlinePlayPauseBtn");
const nextBtn = $("onlineNextBtn");
const shuffleBtn = $("onlineShuffleBtn");
const repeatBtn = $("onlineRepeatBtn");

const songGrid = $("onlineSongGrid");
const libraryGrid = $("onlineLibraryGrid");

// SETTINGS
const MAX_RESULTS = 50;

let apiKey = localStorage.getItem("stMusicApiKey") || "";
let songs = [];
let playlist = [];
let library = [];

let nextPageToken = "";
let currentQuery = "";
let currentIndex = -1;

let isLoading = false;
let shuffleEnabled = false;
let repeatMode = 0;

let seenIds = new Set();

let player = null;
let playerReady = false;

// RESTORE API KEY
if (apiInput) {
  apiInput.value = apiKey;
}

// RESTORE LIBRARY
try {
  library = JSON.parse(
    localStorage.getItem("stMusicLibrary") || "[]"
  );
  if (!Array.isArray(library)) library = [];
} catch {
  library = [];
}

// STATUS
function showStatus(message) {
  statusText.textContent = message;
}

// ==========================================
// SAVE API KEY
// ==========================================

saveKeyBtn.addEventListener("click", () => {
  const key = apiInput.value.trim();

  if (!key) {
    showStatus("Please enter YouTube API key.");
    return;
  }

  apiKey = key;
  localStorage.setItem("stMusicApiKey", key);

  showStatus("YouTube API key saved successfully!");
});

// ==========================================
// YOUTUBE PLAYER API
// ==========================================

function loadYouTubeAPI() {
  if (window.YT && window.YT.Player) {
    createPlayer();
    return;
  }

  if (document.getElementById("youtube-iframe-api")) return;

  const script = document.createElement("script");
  script.id = "youtube-iframe-api";
  script.src = "https://www.youtube.com/iframe_api";

  document.head.appendChild(script);
}

window.onYouTubeIframeAPIReady = function () {
  createPlayer();
};

function createPlayer() {
  if (player || !window.YT || !YT.Player) return;

  player = new YT.Player("youtubePlayer", {
    height: "315",
    width: "100%",
    videoId: "",
    playerVars: {
      autoplay: 0,
      controls: 1,
      rel: 0,
      playsinline: 1
    },
    events: {
      onReady: () => {
        playerReady = true;
      },
      onStateChange: onPlayerStateChange,
      onError: () => {
        showStatus("Video unavailable. Trying next song...");
        setTimeout(playNext, 1500);
      }
    }
  });
}

loadYouTubeAPI();

// ==========================================
// PLAYER STATE
// ==========================================

function onPlayerStateChange(event) {
  if (!window.YT) return;

  if (event.data === YT.PlayerState.PLAYING) {
    playPauseBtn.textContent = "⏸ Pause";
  }

  if (event.data === YT.PlayerState.PAUSED) {
    playPauseBtn.textContent = "▶ Play";
  }

  if (event.data === YT.PlayerState.ENDED) {
    if (repeatMode === 2) {
      playSong(currentIndex);
    } else {
      playNext();
    }
  }
}

// ==========================================
// SEARCH SONGS
// ==========================================

async function searchSongs(reset = true) {
  if (isLoading) return;

  if (!apiKey) {
    showStatus("Please enter and save YouTube API key.");
    return;
  }

  const query = queryInput.value.trim() || "Banjara Songs";

  if (reset) {
    songs = [];
    playlist = [];
    seenIds.clear();
    nextPageToken = "";
    currentIndex = -1;
    currentQuery = query;
  }

  isLoading = true;
  searchBtn.disabled = true;
  updateLoadMoreButton();

  try {
    // DAILY CACHE
    if (reset) {
      const cached = getCache(query);

      if (cached) {
        songs = cached.items || [];
        nextPageToken = cached.nextPageToken || "";

        songs.forEach(song => seenIds.add(song.id));

        renderSongs();
        updateLoadMoreButton();

        showStatus(
          `${songs.length} songs loaded from cache.`
        );

        return;
      }
    }

    showStatus(
      reset ? "Searching Banjara songs..." : "Loading more songs..."
    );

    await fetchSongs(nextPageToken);

  } catch (error) {
    console.error(error);
    showStatus("Error: " + error.message);
  } finally {
    isLoading = false;
    searchBtn.disabled = false;
    updateLoadMoreButton();
  }
}

// ==========================================
// FETCH YOUTUBE RESULTS
// ==========================================

async function fetchSongs(pageToken = "") {
  const params = new URLSearchParams({
    part: "snippet",
    q: currentQuery,
    type: "video",
    maxResults: String(MAX_RESULTS),
    order: "date",
    regionCode: "IN",
    safeSearch: "strict",
    videoEmbeddable: "true",
    key: apiKey
  });

  if (pageToken) {
    params.set("pageToken", pageToken);
  }

  const response = await fetch(
    "https://www.googleapis.com/youtube/v3/search?" +
    params.toString()
  );

  const data = await response.json();

  if (!response.ok || data.error) {
    throw new Error(
      data.error?.message || "YouTube API error"
    );
  }

  const newSongs = [];

  (data.items || []).forEach(item => {
    const id = item.id?.videoId;

    if (!id || seenIds.has(id)) return;

    seenIds.add(id);

    newSongs.push({
      id,
      title: item.snippet?.title || "Unknown Song",
      channel: item.snippet?.channelTitle || "Unknown Artist",
      thumbnail:
        item.snippet?.thumbnails?.high?.url ||
        item.snippet?.thumbnails?.medium?.url ||
        item.snippet?.thumbnails?.default?.url ||
        "",
      date: item.snippet?.publishedAt || ""
    });
  });

  songs.push(...newSongs);

  nextPageToken = data.nextPageToken || "";

  renderSongs();
  saveCache();

  showStatus(
    `${songs.length} songs loaded. ` +
    (nextPageToken
      ? "Tap Load More Songs for more."
      : "No more results available.")
  );
}

// ==========================================
// LOAD MORE SONGS
// ==========================================

async function loadMoreSongs() {
  if (isLoading) return;

  if (!apiKey) {
    showStatus("Please save your YouTube API key first.");
    return;
  }

  if (!nextPageToken) {
    showStatus("No more songs available.");
    return;
  }

  isLoading = true;
  loadMoreBtn.disabled = true;
  loadMoreBtn.textContent = "Loading...";

  try {
    await fetchSongs(nextPageToken);
  } catch (error) {
    console.error(error);
    showStatus("Unable to load songs: " + error.message);
  } finally {
    isLoading = false;
    updateLoadMoreButton();
  }
}

function updateLoadMoreButton() {
  if (!loadMoreBtn) return;

  loadMoreBtn.disabled = isLoading || !nextPageToken;

  loadMoreBtn.textContent = isLoading
    ? "Loading..."
    : nextPageToken
      ? "Load More Songs"
      : "No More Songs";
}

// ==========================================
// CACHE
// ==========================================

function getCache(query) {
  try {
    const key = "stMusicCache_" + query.toLowerCase();
    const raw = localStorage.getItem(key);

    if (!raw) return null;

    const data = JSON.parse(raw);

    if (data.date !== new Date().toDateString()) {
      return null;
    }

    return data;
  } catch {
    return null;
  }
}

function saveCache() {
  try {
    const key = "stMusicCache_" + currentQuery.toLowerCase();

    localStorage.setItem(key, JSON.stringify({
      date: new Date().toDateString(),
      items: songs,
      nextPageToken
    }));
  } catch (error) {
    console.warn("Cache storage full:", error);
  }
}

// ==========================================
// DISPLAY SONGS
// ==========================================

function renderSongs() {
  songGrid.innerHTML = "";

  if (!songs.length) {
    songGrid.textContent = "No songs found.";
    return;
  }

  songs.forEach((song, index) => {
    const card = document.createElement("div");
    card.className = "song-card";

    const img = document.createElement("img");
    img.className = "song-thumb";
    img.src = song.thumbnail;
    img.alt = song.title;
    img.loading = "lazy";

    const info = document.createElement("div");
    info.className = "song-info";

    const title = document.createElement("h3");
    title.textContent = song.title;

    const artist = document.createElement("p");
    artist.textContent = song.channel;

    const play = document.createElement("button");
    play.textContent = "▶ Play";

    play.addEventListener("click", () => {
      playlist = songs;
      playSong(index);
    });

    const add = document.createElement("button");
    add.textContent = "♡ Add to Library";

    add.addEventListener("click", () => {
      addToLibrary(song);
    });

    info.append(title, artist, play, add);
    card.append(img, info);
    songGrid.appendChild(card);
  });
}

// ==========================================
// PLAY SONG
// ==========================================

function playSong(index) {
  if (!playerReady || !player) {
    showStatus("YouTube player is loading. Try again.");
    return;
  }

  if (!playlist.length) playlist = songs;

  if (index < 0 || index >= playlist.length) return;

  currentIndex = index;

  const song = playlist[index];

  playerWrap.hidden = false;
  player.loadVideoById(song.id);

  nowPlaying.textContent = "Now Playing: " + song.title;

  playPauseBtn.textContent = "⏸ Pause";
}

// ==========================================
// PLAY ALL
// ==========================================

playAllBtn.addEventListener("click", () => {
  if (!songs.length) {
    showStatus("Search songs first.");
    return;
  }

  playlist = songs;
  shuffleEnabled = false;
  playSong(0);
});

// ==========================================
// NEXT SONG
// ==========================================

function playNext() {
  if (!playlist.length) return;

  let next;

  if (shuffleEnabled && playlist.length > 1) {
    next = currentIndex;

    while (next === currentIndex) {
      next = Math.floor(Math.random() * playlist.length);
    }
  } else {
    next = currentIndex + 1;
  }

  if (next >= playlist.length) {
    if (repeatMode === 1) {
      next = 0;
    } else {
      showStatus("Playlist finished.");
      return;
    }
  }

  playSong(next);
}

function playPrevious() {
  if (!playlist.length) return;

  let previous = currentIndex - 1;

  if (previous < 0) {
    previous = playlist.length - 1;
  }

  playSong(previous);
}

nextBtn.addEventListener("click", playNext);
prevBtn.addEventListener("click", playPrevious);

// ==========================================
// PLAY / PAUSE
// ==========================================

playPauseBtn.addEventListener("click", () => {
  if (!playerReady || !player) return;

  const state = player.getPlayerState();

  if (state === YT.PlayerState.PLAYING) {
    player.pauseVideo();
  } else {
    player.playVideo();
  }
});

// ==========================================
// SHUFFLE
// ==========================================

shuffleBtn.addEventListener("click", () => {
  shuffleEnabled = !shuffleEnabled;

  shuffleBtn.textContent = shuffleEnabled
    ? "🔀 Shuffle ON"
    : "🔀 Shuffle";

  showStatus(
    shuffleEnabled ? "Shuffle enabled." : "Shuffle disabled."
  );
});

// ==========================================
// REPEAT
// ==========================================

repeatBtn.addEventListener("click", () => {
  repeatMode = (repeatMode + 1) % 3;

  const labels = [
    "🔁 Repeat OFF",
    "🔁 Repeat ALL",
    "🔂 Repeat ONE"
  ];

  repeatBtn.textContent = labels[repeatMode];
});

// ==========================================
// LIBRARY
// ==========================================

function saveLibrary() {
  localStorage.setItem(
    "stMusicLibrary",
    JSON.stringify(library)
  );
}

function addToLibrary(song) {
  if (library.some(item => item.id === song.id)) {
    showStatus("Song already exists in library.");
    return;
  }

  library.push(song);
  saveLibrary();
  renderLibrary();

  showStatus("Song added to library!");
}

addAllBtn.addEventListener("click", () => {
  let added = 0;

  songs.forEach(song => {
    if (!library.some(item => item.id === song.id)) {
      library.push(song);
      added++;
    }
  });

  saveLibrary();
  renderLibrary();

  showStatus(`${added} songs added to library.`);
});

function renderLibrary() {
  libraryGrid.innerHTML = "";

  if (!library.length) {
    libraryGrid.textContent = "Your library is empty.";
    return;
  }

  library.forEach((song, index) => {
    const card = document.createElement("div");
    card.className = "song-card";

    const img = document.createElement("img");
    img.className = "song-thumb";
    img.src = song.thumbnail || "";
    img.alt = song.title;
    img.loading = "lazy";

    const info = document.createElement("div");
    info.className = "song-info";

    const title = document.createElement("h3");
    title.textContent = song.title;

    const artist = document.createElement("p");
    artist.textContent = song.channel || "";

    const play = document.createElement("button");
    play.textContent = "▶ Play";

    play.addEventListener("click", () => {
      playlist = library;
      playSong(index);
    });

    const remove = document.createElement("button");
    remove.textContent = "Remove";

    remove.addEventListener("click", () => {
      library.splice(index, 1);
      saveLibrary();
      renderLibrary();
    });

    info.append(title, artist, play, remove);
    card.append(img, info);

    libraryGrid.appendChild(card);
  });
}

// ==========================================
// BUTTON EVENTS
// ==========================================

searchBtn.addEventListener("click", () => {
  searchSongs(true);
});

queryInput.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    searchSongs(true);
  }
});

loadMoreBtn.addEventListener("click", loadMoreSongs);

refreshBtn.addEventListener("click", () => {
  searchSongs(true);
});

// ==========================================
// START WEBSITE
// ==========================================

renderLibrary();
updateLoadMoreButton();

queryInput.value = queryInput.value || "New Banjara Songs";

showStatus("ST Music ready. Search Banjara songs!");
