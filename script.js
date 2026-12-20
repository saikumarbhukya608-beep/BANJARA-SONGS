// ==========================================
// ST MUSIC - BANJARA SONGS
// UP TO 200 NEW SONGS
// DAILY AUTO REFRESH + ONLINE LIBRARY
// ==========================================

const $ = id => document.getElementById(id);

const ytKeyInput = $("youtubeApiKey");
const saveApiKeyBtn = $("saveApiKeyBtn");
const searchOnlineBtn = $("searchOnlineBtn");
const onlineQuery = $("onlineQuery");
const onlineStatus = $("onlineStatus");
const onlineSongGrid = $("onlineSongGrid");
const onlineLibraryGrid = $("onlineLibraryGrid");
const youtubePlayerWrap = $("youtubePlayerWrap");
const onlineNowPlaying = $("onlineNowPlaying");

const onlineLibraryKey = "stMusicBanjaraOnlineLibrary";
const apiKeyStorage = "stMusicYouTubeApiKey";

let onlineSongs = [];
let onlineQueue = [];
let onlineIndex = -1;
let onlineShuffle = false;
let onlineRepeat = false;
let ytPlayer = null;
let ytApiReady = false;
let pendingVideoId = null;

const MAX_SONGS = 200;
const MAX_PAGES = 4;

// ==========================================
// API KEY
// ==========================================

if (ytKeyInput) {
  ytKeyInput.value = localStorage.getItem(apiKeyStorage) || "";
}

// ==========================================
// YOUTUBE IFRAME API
// ==========================================

(function loadYouTubeAPI() {
  if (document.querySelector(
    'script[src="https://www.youtube.com/iframe_api"]'
  )) return;

  const tag = document.createElement("script");
  tag.src = "https://www.youtube.com/iframe_api";
  document.head.appendChild(tag);
})();

window.onYouTubeIframeAPIReady = function () {
  ytApiReady = true;

  ytPlayer = new YT.Player("youtubePlayer", {
    width: "100%",
    height: "220",
    videoId: "",
    playerVars: {
      playsinline: 1,
      rel: 0
    },
    events: {
      onReady: () => {
        if (pendingVideoId) {
          startYouTubeVideo(pendingVideoId);
        }
      },

      onStateChange: event => {
        if (event.data === YT.PlayerState.ENDED) {
          if (onlineRepeat && onlineIndex >= 0) {
            playOnlineIndex(onlineIndex);
          } else {
            playNextOnline();
          }
        }
      },

      onError: () => {
        if (onlineStatus) {
          onlineStatus.textContent =
            "Song unavailable. Try another song.";
        }
      }
    }
  });
};

// ==========================================
// LIBRARY
// ==========================================

function getOnlineLibrary() {
  try {
    return JSON.parse(
      localStorage.getItem(onlineLibraryKey) || "[]"
    );
  } catch {
    return [];
  }
}

function saveOnlineLibrary(items) {
  localStorage.setItem(
    onlineLibraryKey,
    JSON.stringify(items)
  );

  renderOnlineLibrary();
}

function addToOnlineLibrary(item) {
  const saved = getOnlineLibrary();

  const id = item.id.videoId;

  if (!saved.some(x => x.id.videoId === id)) {
    saved.push(item);
    saveOnlineLibrary(saved);

    onlineStatus.textContent = "Song added to library!";
  } else {
    onlineStatus.textContent = "Song already saved.";
  }
}

function addAllOnlineSongs() {
  const saved = getOnlineLibrary();
  const ids = new Set(saved.map(x => x.id.videoId));

  onlineSongs.forEach(item => {
    if (!ids.has(item.id.videoId)) {
      saved.push(item);
      ids.add(item.id.videoId);
    }
  });

  saveOnlineLibrary(saved);
  onlineStatus.textContent = "All songs saved!";
}

// ==========================================
// SONG CARDS
// ==========================================

function makeOnlineCard(item, inLibrary = false) {
  const card = document.createElement("article");
  card.className = "online-song-card";

  const img = document.createElement("img");
  img.src =
    item.snippet?.thumbnails?.medium?.url || "";
  img.alt = item.snippet?.title || "Banjara song";

  const title = document.createElement("h3");
  title.textContent =
    item.snippet?.title || "Banjara song";

  const channel = document.createElement("p");
  channel.textContent =
    item.snippet?.channelTitle || "YouTube";

  const actions = document.createElement("div");
  actions.className = "online-card-actions";

  const play = document.createElement("button");
  play.type = "button";
  play.textContent = "▶ Play";

  play.addEventListener("click", event => {
    event.stopPropagation();

    onlineQueue = inLibrary
      ? getOnlineLibrary()
      : onlineSongs;

    onlineIndex = onlineQueue.findIndex(
      x => x.id.videoId === item.id.videoId
    );

    playOnlineIndex(onlineIndex);
  });

  const add = document.createElement("button");
  add.type = "button";
  add.textContent = inLibrary ? "♥ Saved" : "♡ Add";
  add.disabled = inLibrary;

  add.addEventListener("click", event => {
    event.stopPropagation();
    addToOnlineLibrary(item);
  });

  actions.append(play, add);
  card.append(img, title, channel, actions);

  return card;
}

function renderOnlineSongs() {
  if (!onlineSongGrid) return;

  onlineSongGrid.innerHTML = "";

  onlineSongs.forEach(item => {
    onlineSongGrid.appendChild(makeOnlineCard(item));
  });

  if (!onlineSongs.length) {
    onlineSongGrid.textContent = "No songs found.";
  }
}

function renderOnlineLibrary() {
  if (!onlineLibraryGrid) return;

  const saved = getOnlineLibrary();
  onlineLibraryGrid.innerHTML = "";

  saved.forEach(item => {
    onlineLibraryGrid.appendChild(
      makeOnlineCard(item, true)
    );
  });

  if (!saved.length) {
    onlineLibraryGrid.textContent =
      "Your online library is empty.";
  }
}

// ==========================================
// SEARCH UP TO 200 SONGS
// ==========================================

async function searchOnlineSongs(forceRefresh = false) {
  const key = (
    ytKeyInput?.value ||
    localStorage.getItem(apiKeyStorage) ||
    ""
  ).trim();

  if (!key) {
    onlineStatus.textContent =
      "Please enter YouTube API key.";
    ytKeyInput?.focus();
    return;
  }

  const query = (
    onlineQuery?.value ||
    "New Banjara Lambadi songs"
  ).trim();

  const cacheKey =
    "stMusicSongs_" + encodeURIComponent(query);

  const dailyKey =
    "stMusicRefresh_" + encodeURIComponent(query);

  const today = new Date().toISOString().slice(0, 10);

  // Load today's cached songs
  if (!forceRefresh) {
    const cached = localStorage.getItem(cacheKey);
    const lastRefresh = localStorage.getItem(dailyKey);

    if (cached && lastRefresh === today) {
      try {
        onlineSongs = JSON.parse(cached);
        renderOnlineSongs();

        onlineStatus.textContent =
          onlineSongs.length + " songs loaded from today's collection.";

        return;
      } catch {}
    }
  }

  onlineStatus.textContent =
    "Searching new Banjara songs...";

  if (onlineSongGrid) {
    onlineSongGrid.innerHTML = "Loading songs...";
  }

  const allSongs = [];
  const seenIds = new Set();

  let pageToken = "";

  try {
    for (let page = 0; page < MAX_PAGES; page++) {
      const params = new URLSearchParams({
        part: "snippet",
        type: "video",
        maxResults: "50",
        q: query,
        key: key,
        regionCode: "IN",
        safeSearch: "strict",
        videoEmbeddable: "true",
        order: "date"
      });

      if (pageToken) {
        params.set("pageToken", pageToken);
      }

      const url =
        "https://www.googleapis.com/youtube/v3/search?" +
        params.toString();

      const response = await fetch(url);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.error?.message || "YouTube API error"
        );
      }

      (data.items || []).forEach(item => {
        const id = item.id?.videoId;

        if (
          id &&
          item.snippet &&
          !seenIds.has(id)
        ) {
          seenIds.add(id);
          allSongs.push(item);
        }
      });

      pageToken = data.nextPageToken || "";

      if (!pageToken || allSongs.length >= MAX_SONGS) {
        break;
      }

      onlineStatus.textContent =
        "Loading songs... " + allSongs.length + " found";
    }

    onlineSongs = allSongs.slice(0, MAX_SONGS);

    localStorage.setItem(
      cacheKey,
      JSON.stringify(onlineSongs)
    );

    localStorage.setItem(dailyKey, today);

    renderOnlineSongs();

    onlineStatus.textContent =
      onlineSongs.length +
      " songs found! New songs are shown first.";

  } catch (error) {
    onlineStatus.textContent =
      "Could not load songs: " + error.message;

    if (onlineSongs.length) {
      renderOnlineSongs();
    }
  }
}

// ==========================================
// YOUTUBE PLAYBACK
// ==========================================

function startYouTubeVideo(videoId) {
  if (!ytPlayer || !ytApiReady) {
    pendingVideoId = videoId;
    return;
  }

  pendingVideoId = null;

  if (youtubePlayerWrap) {
    youtubePlayerWrap.hidden = false;
  }

  ytPlayer.loadVideoById(videoId);
}

function playOnlineIndex(index) {
  if (
    !onlineQueue.length ||
    index < 0 ||
    index >= onlineQueue.length
  ) return;

  onlineIndex = index;

  const item = onlineQueue[index];

  if (onlineNowPlaying) {
    onlineNowPlaying.textContent =
      "Now playing: " + item.snippet.title;
  }

  startYouTubeVideo(item.id.videoId);
}

function playNextOnline() {
  if (!onlineQueue.length) return;

  let next = onlineIndex + 1;

  if (onlineShuffle && onlineQueue.length > 1) {
    do {
      next = Math.floor(
        Math.random() * onlineQueue.length
      );
    } while (next === onlineIndex);

  } else if (next >= onlineQueue.length) {
    if (!onlineRepeat) {
      onlineNowPlaying.textContent =
        "Playlist finished.";
      return;
    }

    next = 0;
  }

  playOnlineIndex(next);
}

// ==========================================
// BUTTON EVENTS
// ==========================================

if (saveApiKeyBtn) {
  saveApiKeyBtn.addEventListener("click", () => {
    const key = ytKeyInput.value.trim();

    if (!key) {
      onlineStatus.textContent =
        "Enter API key first.";
      return;
    }

    localStorage.setItem(apiKeyStorage, key);
    onlineStatus.textContent = "API key saved.";

    searchOnlineSongs(true);
  });
}

if (searchOnlineBtn) {
  searchOnlineBtn.addEventListener("click", () => {
    searchOnlineSongs(true);
  });
}

if ($("playAllOnlineBtn")) {
  $("playAllOnlineBtn").addEventListener("click", () => {
    if (!onlineSongs.length) {
      onlineStatus.textContent = "Search songs first.";
      return;
    }

    onlineQueue = onlineSongs;
    playOnlineIndex(0);
  });
}

if ($("addAllOnlineBtn")) {
  $("addAllOnlineBtn").addEventListener(
    "click",
    addAllOnlineSongs
  );
}

if ($("refreshOnlineBtn")) {
  $("refreshOnlineBtn").addEventListener("click", () => {
    searchOnlineSongs(true);
  });
}

if ($("onlineNextBtn")) {
  $("onlineNextBtn").addEventListener(
    "click",
    playNextOnline
  );
}

if ($("onlinePrevBtn")) {
  $("onlinePrevBtn").addEventListener("click", () => {
    if (onlineQueue.length) {
      playOnlineIndex(
        (onlineIndex - 1 + onlineQueue.length) %
        onlineQueue.length
      );
    }
  });
}

if ($("onlinePlayPauseBtn")) {
  $("onlinePlayPauseBtn").addEventListener("click", () => {
    if (!ytPlayer || !ytApiReady) {
      if (onlineSongs.length) {
        onlineQueue = onlineSongs;
        playOnlineIndex(
          Math.max(0, onlineIndex)
        );
      }
      return;
    }

    if (
      ytPlayer.getPlayerState() ===
      YT.PlayerState.PLAYING
    ) {
      ytPlayer.pauseVideo();
    } else {
      ytPlayer.playVideo();
    }
  });
}

if ($("onlineShuffleBtn")) {
  $("onlineShuffleBtn").addEventListener("click", event => {
    onlineShuffle = !onlineShuffle;

    event.currentTarget.classList.toggle(
      "enabled",
      onlineShuffle
    );
  });
}

if ($("onlineRepeatBtn")) {
  $("onlineRepeatBtn").addEventListener("click", event => {
    onlineRepeat = !onlineRepeat;

    event.currentTarget.classList.toggle(
      "enabled",
      onlineRepeat
    );
  });
}

// ==========================================
// START + DAILY AUTO REFRESH
// ==========================================

renderOnlineLibrary();

const storedYouTubeKey =
  localStorage.getItem(apiKeyStorage);

if (storedYouTubeKey) {
  searchOnlineSongs(false);
}
