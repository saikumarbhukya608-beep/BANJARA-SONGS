// ==========================================
// ST MUSIC - BANJARA SONGS
// NEW + OLD SONGS
// UP TO 200 RESULTS
// DAILY AUTO REFRESH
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

const API_KEY = "stMusicYouTubeApiKey";
const LIBRARY_KEY = "stMusicBanjaraOnlineLibrary";

const MAX_SONGS = 200;
const MAX_PAGES = 4;

let onlineSongs = [];
let onlineQueue = [];
let onlineIndex = -1;

let onlineShuffle = false;
let onlineRepeat = false;

let ytPlayer = null;
let ytApiReady = false;
let pendingVideoId = null;
let searchInProgress = false;

// ==========================================
// LOAD SAVED API KEY
// ==========================================

if (ytKeyInput) {
  ytKeyInput.value = localStorage.getItem(API_KEY) || "";
}

// ==========================================
// YOUTUBE IFRAME API
// ==========================================

(function loadYouTubeAPI() {
  if (
    document.querySelector(
      'script[src="https://www.youtube.com/iframe_api"]'
    )
  ) return;

  const script = document.createElement("script");
  script.src = "https://www.youtube.com/iframe_api";
  document.head.appendChild(script);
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
          if (onlineRepeat) {
            playOnlineIndex(onlineIndex);
          } else {
            playNextOnline();
          }
        }
      },

      onError: () => {
        onlineStatus.textContent =
          "Song unavailable. Try another song.";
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
      localStorage.getItem(LIBRARY_KEY) || "[]"
    );
  } catch {
    return [];
  }
}

function saveOnlineLibrary(items) {
  localStorage.setItem(
    LIBRARY_KEY,
    JSON.stringify(items)
  );

  renderOnlineLibrary();
}

function addToOnlineLibrary(item) {
  const saved = getOnlineLibrary();

  const exists = saved.some(
    song => song.id.videoId === item.id.videoId
  );

  if (exists) {
    onlineStatus.textContent = "Song already saved.";
    return;
  }

  saved.push(item);
  saveOnlineLibrary(saved);

  onlineStatus.textContent = "Song added to library!";
}

function addAllOnlineSongs() {
  const saved = getOnlineLibrary();

  const ids = new Set(
    saved.map(song => song.id.videoId)
  );

  onlineSongs.forEach(song => {
    if (!ids.has(song.id.videoId)) {
      saved.push(song);
      ids.add(song.id.videoId);
    }
  });

  saveOnlineLibrary(saved);

  onlineStatus.textContent =
    "All available songs added to library!";
}

// ==========================================
// SONG CARD
// ==========================================

function makeOnlineCard(item, inLibrary = false) {
  const card = document.createElement("article");
  card.className = "online-song-card";

  const img = document.createElement("img");

  img.src =
    item.snippet?.thumbnails?.medium?.url || "";

  img.alt = item.snippet?.title || "Banjara Song";

  const title = document.createElement("h3");
  title.textContent =
    item.snippet?.title || "Banjara Song";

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
      song => song.id.videoId === item.id.videoId
    );

    playOnlineIndex(onlineIndex);
  });

  const add = document.createElement("button");
  add.type = "button";

  add.textContent = inLibrary
    ? "♥ Saved"
    : "♡ Add";

  add.disabled = inLibrary;

  add.addEventListener("click", event => {
    event.stopPropagation();
    addToOnlineLibrary(item);
  });

  actions.append(play, add);
  card.append(img, title, channel, actions);

  return card;
}

// ==========================================
// RENDER SONGS
// ==========================================

function renderOnlineSongs() {
  onlineSongGrid.innerHTML = "";

  if (!onlineSongs.length) {
    onlineSongGrid.textContent = "No songs found.";
    return;
  }

  onlineSongs.forEach(song => {
    onlineSongGrid.appendChild(
      makeOnlineCard(song)
    );
  });
}

function renderOnlineLibrary() {
  const saved = getOnlineLibrary();

  onlineLibraryGrid.innerHTML = "";

  if (!saved.length) {
    onlineLibraryGrid.textContent =
      "Your online library is empty.";
    return;
  }

  saved.forEach(song => {
    onlineLibraryGrid.appendChild(
      makeOnlineCard(song, true)
    );
  });
}

// ==========================================
// SEARCH UP TO 200 SONGS
// ==========================================

async function searchOnlineSongs(forceRefresh = false) {
  if (searchInProgress) return;

  const key = (
    ytKeyInput?.value ||
    localStorage.getItem(API_KEY) ||
    ""
  ).trim();

  if (!key) {
    onlineStatus.textContent =
      "Please enter YouTube API key.";

    ytKeyInput?.focus();
    return;
  }

  const query = (
    onlineQuery.value ||
    "New Banjara Songs"
  ).trim();

  const cacheKey =
    "stMusicCache_" + encodeURIComponent(query);

  const dateKey =
    "stMusicDate_" + encodeURIComponent(query);

  const today = new Date().toISOString().slice(0, 10);

  // DAILY CACHE
  if (!forceRefresh) {
    const cached = localStorage.getItem(cacheKey);
    const lastDate = localStorage.getItem(dateKey);

    if (cached && lastDate === today) {
      try {
        onlineSongs = JSON.parse(cached);

        renderOnlineSongs();

        onlineStatus.textContent =
          onlineSongs.length +
          " songs loaded from today's collection.";

        return;
      } catch {}
    }
  }

  searchInProgress = true;

  onlineSongs = [];

  onlineStatus.textContent =
    "Searching new Banjara songs...";

  onlineSongGrid.textContent = "Loading songs...";

  const allSongs = [];
  const seen = new Set();

  let nextPageToken = "";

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

      if (nextPageToken) {
        params.set("pageToken", nextPageToken);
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
          !seen.has(id)
        ) {
          seen.add(id);
          allSongs.push(item);
        }
      });

      nextPageToken = data.nextPageToken || "";

      onlineStatus.textContent =
        "Searching... " + allSongs.length + " songs found";

      if (!nextPageToken) break;
    }

    onlineSongs = allSongs.slice(0, MAX_SONGS);

    localStorage.setItem(
      cacheKey,
      JSON.stringify(onlineSongs)
    );

    localStorage.setItem(dateKey, today);

    renderOnlineSongs();

    onlineStatus.textContent =
      onlineSongs.length +
      " songs found successfully!";

  } catch (error) {
    onlineStatus.textContent =
      "Search failed: " + error.message;

    renderOnlineSongs();

  } finally {
    searchInProgress = false;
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

  youtubePlayerWrap.hidden = false;

  ytPlayer.loadVideoById(videoId);
}

function playOnlineIndex(index) {
  if (
    !onlineQueue.length ||
    index < 0 ||
    index >= onlineQueue.length
  ) return;

  onlineIndex = index;

  const song = onlineQueue[index];

  onlineNowPlaying.textContent =
    "Now Playing: " + song.snippet.title;

  startYouTubeVideo(song.id.videoId);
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

    localStorage.setItem(API_KEY, key);

    onlineStatus.textContent = "API key saved.";

    searchOnlineSongs(true);
  });
}

searchOnlineBtn.addEventListener("click", () => {
  searchOnlineSongs(true);
});

$("playAllOnlineBtn").addEventListener("click", () => {
  if (!onlineSongs.length) {
    onlineStatus.textContent = "Search songs first.";
    return;
  }

  onlineQueue = onlineSongs;
  playOnlineIndex(0);
});

$("addAllOnlineBtn").addEventListener(
  "click",
  addAllOnlineSongs
);

$("refreshOnlineBtn").addEventListener("click", () => {
  searchOnlineSongs(true);
});

$("onlineNextBtn").addEventListener(
  "click",
  playNextOnline
);

$("onlinePrevBtn").addEventListener("click", () => {
  if (onlineQueue.length) {
    const previous =
      (onlineIndex - 1 + onlineQueue.length) %
      onlineQueue.length;

    playOnlineIndex(previous);
  }
});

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

$("onlineShuffleBtn").addEventListener("click", event => {
  onlineShuffle = !onlineShuffle;

  event.currentTarget.classList.toggle(
    "enabled",
    onlineShuffle
  );
});

$("onlineRepeatBtn").addEventListener("click", event => {
  onlineRepeat = !onlineRepeat;

  event.currentTarget.classList.toggle(
    "enabled",
    onlineRepeat
  );
});

// ==========================================
// START
// ==========================================

renderOnlineLibrary();

if (localStorage.getItem(API_KEY)) {
  searchOnlineSongs(false);
}
