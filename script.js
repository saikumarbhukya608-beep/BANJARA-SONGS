// ==========================================
// ST MUSIC - BANJARA SONGS
// YouTube Online Music Player
// 50 + 50 + 50 ... LOAD MORE SONGS
// ==========================================

const $ = (id) => document.getElementById(id);

const ytKeyInput = $("youtubeApiKey");
const saveApiKeyBtn = $("saveApiKeyBtn");
const onlineQuery = $("onlineQuery");
const searchOnlineBtn = $("searchOnlineBtn");
const loadMoreBtn = $("loadMoreOnlineBtn");

const onlineStatus = $("onlineStatus");
const onlineSongGrid = $("onlineSongGrid");
const onlineLibraryGrid = $("onlineLibraryGrid");

const playAllOnlineBtn = $("playAllOnlineBtn");
const addAllOnlineBtn = $("addAllOnlineBtn");
const refreshOnlineBtn = $("refreshOnlineBtn");

const onlineNowPlaying = $("onlineNowPlaying");
const onlinePrevBtn = $("onlinePrevBtn");
const onlinePlayPauseBtn = $("onlinePlayPauseBtn");
const onlineNextBtn = $("onlineNextBtn");
const onlineShuffleBtn = $("onlineShuffleBtn");
const onlineRepeatBtn = $("onlineRepeatBtn");

const youtubePlayerWrap = $("youtubePlayerWrap");

const MAX_RESULTS = 50;

let apiKey = localStorage.getItem("stMusicApiKey") || "";
let currentQuery = "";
let nextPageToken = "";
let onlineSongs = [];
let onlineQueue = [];
let currentIndex = -1;

let isLoading = false;
let isShuffle = false;
let repeatMode = 0;

let player = null;
let playerReady = false;

let seenVideoIds = new Set();

let library = JSON.parse(
  localStorage.getItem("stMusicLibrary") || "[]"
);

// ==========================================
// API KEY
// ==========================================

if (ytKeyInput && apiKey) {
  ytKeyInput.value = apiKey;
}

function setStatus(message) {
  if (onlineStatus) {
    onlineStatus.textContent = message;
  }
}

if (saveApiKeyBtn) {
  saveApiKeyBtn.addEventListener("click", () => {
    const key = ytKeyInput?.value.trim();

    if (!key) {
      setStatus("Please enter your YouTube API key.");
      return;
    }

    apiKey = key;
    localStorage.setItem("stMusicApiKey", apiKey);

    setStatus("YouTube API key saved successfully!");
  });
}

// ==========================================
// YOUTUBE PLAYER
// ==========================================

function loadYouTubeAPI() {
  if (window.YT && window.YT.Player) {
    createPlayer();
    return;
  }

  if (document.getElementById("youtube-iframe-api")) return;

  const tag = document.createElement("script");
  tag.id = "youtube-iframe-api";
  tag.src = "https://www.youtube.com/iframe_api";

  document.head.appendChild(tag);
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
        setStatus("This video cannot be played. Skipping to next song...");
        setTimeout(playNextSong, 1500);
      }
    }
  });
}

loadYouTubeAPI();

function onPlayerStateChange(event) {
  if (!window.YT) return;

  if (event.data === YT.PlayerState.PLAYING) {
    if (onlinePlayPauseBtn) {
      onlinePlayPauseBtn.textContent = "Pause";
    }
  }

  if (event.data === YT.PlayerState.PAUSED) {
    if (onlinePlayPauseBtn) {
      onlinePlayPauseBtn.textContent = "Play";
    }
  }

  if (event.data === YT.PlayerState.ENDED) {
    if (repeatMode === 2 && currentIndex >= 0) {
      playOnlineSong(currentIndex);
    } else {
      playNextSong();
    }
  }
}

// ==========================================
// SEARCH YOUTUBE SONGS
// ==========================================

async function searchOnlineSongs(forceRefresh = false) {
  if (isLoading) return;

  if (!apiKey) {
    setStatus("First enter and save your YouTube API key.");
    return;
  }

  const query = onlineQuery?.value.trim() || "Banjara Songs";

  if (!query) {
    setStatus("Please enter a song search name.");
    return;
  }

  currentQuery = query;
  isLoading = true;

  if (loadMoreBtn) loadMoreBtn.disabled = true;
  if (searchOnlineBtn) searchOnlineBtn.disabled = true;

  try {
    if (forceRefresh) {
      onlineSongs = [];
      onlineQueue = [];
      currentIndex = -1;
      nextPageToken = "";
      seenVideoIds.clear();
    }

    // Restore daily cache for a new search
    if (!forceRefresh && onlineSongs.length === 0) {
      const cached = getSearchCache(query);

      if (cached) {
        onlineSongs = cached.items || [];
        nextPageToken = cached.nextPageToken || "";

        onlineSongs.forEach(song => {
          seenVideoIds.add(song.id);
        });

        renderOnlineSongs();
        updateLoadMoreButton();

        setStatus(
          `${onlineSongs.length} songs loaded from saved cache.`
        );

        isLoading = false;
        if (searchOnlineBtn) searchOnlineBtn.disabled = false;
        return;
      }
    }

    if (onlineSongs.length === 0) {
      setStatus("Searching Banjara songs...");
    }

    await fetchSongPage("");

  } catch (error) {
    console.error(error);
    setStatus("Error: " + error.message);
  } finally {
    isLoading = false;

    if (searchOnlineBtn) searchOnlineBtn.disabled = false;
    if (loadMoreBtn) loadMoreBtn.disabled = !nextPageToken;
  }
}

// ==========================================
// LOAD NEXT 50 SONGS
// ==========================================

async function loadMoreOnlineSongs() {
  if (isLoading) return;

  if (!nextPageToken) {
    setStatus("No more songs available for this search.");
    return;
  }

  if (!apiKey) {
    setStatus("Please save your YouTube API key first.");
    return;
  }

  isLoading = true;

  if (loadMoreBtn) {
    loadMoreBtn.disabled = true;
    loadMoreBtn.textContent = "Loading...";
  }

  try {
    await fetchSongPage(nextPageToken);
  } catch (error) {
    console.error(error);
    setStatus("Could not load more songs: " + error.message);
  } finally {
    isLoading = false;
    updateLoadMoreButton();
  }
}

// ==========================================
// FETCH ONE PAGE FROM YOUTUBE
// ==========================================

async function fetchSongPage(pageToken) {
  const params = new URLSearchParams({
    part: "snippet",
    type: "video",
    q: currentQuery,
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

  const url =
    "https://www.googleapis.com/youtube/v3/search?" +
    params.toString();

  const response = await fetch(url);
  const data = await response.json();

  if (!response.ok || data.error) {
    throw new Error(
      data.error?.message || "YouTube API request failed."
    );
  }

  const newSongs = [];

  (data.items || []).forEach(item => {
    const videoId = item.id?.videoId;

    if (!videoId || seenVideoIds.has(videoId)) return;

    seenVideoIds.add(videoId);

    newSongs.push({
      id: videoId,
      title: item.snippet?.title || "Unknown Song",
      channel: item.snippet?.channelTitle || "Unknown Artist",
      thumbnail:
        item.snippet?.thumbnails?.high?.url ||
        item.snippet?.thumbnails?.medium?.url ||
        item.snippet?.thumbnails?.default?.url ||
        "",
      publishedAt: item.snippet?.publishedAt || ""
    });
  });

  onlineSongs.push(...newSongs);

  nextPageToken = data.nextPageToken || "";

  renderOnlineSongs();
  saveSearchCache();

  setStatus(
    `${onlineSongs.length} songs loaded. ` +
    (nextPageToken
      ? "Tap Load More Songs for more."
      : "No more results available.")
  );

  updateLoadMoreButton();
}

// ==========================================
// DAILY SEARCH CACHE
// ==========================================

function getSearchCache(query) {
  try {
    const key = "stMusicCache_" + query.toLowerCase();
    const raw = localStorage.getItem(key);

    if (!raw) return null;

    const cache = JSON.parse(raw);
    const today = new Date().toDateString();

    if (cache.date !== today) return null;

    return cache;
  } catch (error) {
    console.warn("Cache read failed:", error);
    return null;
  }
}

function saveSearchCache() {
  try {
    const key = "stMusicCache_" + currentQuery.toLowerCase();

    localStorage.setItem(
      key,
      JSON.stringify({
        date: new Date().toDateString(),
        items: onlineSongs,
        nextPageToken
      })
    );
  } catch (error) {
    console.warn("Cache save failed:", error);
  }
}

// ==========================================
// LOAD MORE BUTTON
// ==========================================

function updateLoadMoreButton() {
  if (!loadMoreBtn) return;

  loadMoreBtn.style.display = "inline-block";
  loadMoreBtn.disabled = !nextPageToken || isLoading;
  loadMoreBtn.textContent = nextPageToken
    ? "Load More Songs"
    : "No More Songs";
}

// ==========================================
// DISPLAY SONGS
// ==========================================

function renderOnlineSongs() {
  if (!onlineSongGrid) return;

  onlineSongGrid.innerHTML = "";

  if (onlineSongs.length === 0) {
    onlineSongGrid.textContent = "No songs found.";
    return;
  }

  onlineSongs.forEach((song, index) => {
    const card = document.createElement("div");
    card.className = "song-card";

    const image = document.createElement("img");
    image.className = "song-thumb";
    image.src = song.thumbnail;
    image.alt = song.title;
    image.loading = "lazy";

    const info = document.createElement("div");
    info.className = "song-info";

    const title = document.createElement("h3");
    title.textContent = song.title;

    const artist = document.createElement("p");
    artist.textContent = song.channel;

    const playButton = document.createElement("button");
    playButton.textContent = "Play";
    playButton.addEventListener("click", () => {
      onlineQueue = onlineSongs;
      playOnlineSong(index);
    });

    const addButton = document.createElement("button");
    addButton.textContent = "Add to Library";
    addButton.addEventListener("click", () => {
      addSongToLibrary(song);
    });

    info.append(title, artist, playButton, addButton);
    card.append(image, info);
    onlineSongGrid.appendChild(card);
  });
}

// ==========================================
// PLAY SONG
// ==========================================

function playOnlineSong(index) {
  if (!playerReady || !player) {
    setStatus("YouTube player is still loading. Try again.");
    return;
  }

  if (!onlineQueue.length) {
    onlineQueue = onlineSongs;
  }

  if (index < 0 || index >= onlineQueue.length) return;

  currentIndex = index;

  const song = onlineQueue[currentIndex];

  if (youtubePlayerWrap) {
    youtubePlayerWrap.style.display = "block";
  }

  player.loadVideoById(song.id);

  if (onlineNowPlaying) {
    onlineNowPlaying.textContent =
      "Now Playing: " + song.title;
  }

  if (onlinePlayPauseBtn) {
    onlinePlayPauseBtn.textContent = "Pause";
  }

  setStatus("Playing: " + song.title);
}

// ==========================================
// PLAY ALL
// ==========================================

if (playAllOnlineBtn) {
  playAllOnlineBtn.addEventListener("click", () => {
    if (!onlineSongs.length) {
      setStatus("Search songs first.");
      return;
    }

    onlineQueue = onlineSongs;
    isShuffle = false;
    currentIndex = 0;
    playOnlineSong(0);
  });
}

// ==========================================
// NEXT / PREVIOUS
// ==========================================

function playNextSong() {
  if (!onlineQueue.length) return;

  let nextIndex;

  if (isShuffle && onlineQueue.length > 1) {
    do {
      nextIndex = Math.floor(
        Math.random() * onlineQueue.length
      );
    } while (nextIndex === currentIndex);
  } else {
    nextIndex = currentIndex + 1;
  }

  if (nextIndex >= onlineQueue.length) {
    if (repeatMode === 1) {
      nextIndex = 0;
    } else {
      setStatus("Playlist finished.");
      return;
    }
  }

  playOnlineSong(nextIndex);
}

function playPreviousSong() {
  if (!onlineQueue.length) return;

  let previousIndex = currentIndex - 1;

  if (previousIndex < 0) {
    previousIndex = onlineQueue.length - 1;
  }

  playOnlineSong(previousIndex);
}

if (onlineNextBtn) {
  onlineNextBtn.addEventListener("click", playNextSong);
}

if (onlinePrevBtn) {
  onlinePrevBtn.addEventListener("click", playPreviousSong);
}

// ==========================================
// PLAY / PAUSE
// ==========================================

if (onlinePlayPauseBtn) {
  onlinePlayPauseBtn.addEventListener("click", () => {
    if (!playerReady || !player) return;

    const state = player.getPlayerState();

    if (state === YT.PlayerState.PLAYING) {
      player.pauseVideo();
    } else {
      player.playVideo();
    }
  });
}

// ==========================================
// SHUFFLE
// ==========================================

if (onlineShuffleBtn) {
  onlineShuffleBtn.addEventListener("click", () => {
    isShuffle = !isShuffle;

    onlineShuffleBtn.textContent = isShuffle
      ? "Shuffle ON"
      : "Shuffle OFF";

    setStatus(
      isShuffle ? "Shuffle enabled." : "Shuffle disabled."
    );
  });
}

// ==========================================
// REPEAT
// 0 = OFF, 1 = ALL, 2 = ONE
// ==========================================

if (onlineRepeatBtn) {
  onlineRepeatBtn.addEventListener("click", () => {
    repeatMode = (repeatMode + 1) % 3;

    const labels = [
      "Repeat OFF",
      "Repeat ALL",
      "Repeat ONE"
    ];

    onlineRepeatBtn.textContent = labels[repeatMode];
  });
}

// ==========================================
// ONLINE LIBRARY
// ==========================================

function saveLibrary() {
  localStorage.setItem(
    "stMusicLibrary",
    JSON.stringify(library)
  );
}

function addSongToLibrary(song) {
  const alreadyExists = library.some(
    item => item.id === song.id
  );

  if (alreadyExists) {
    setStatus("This song is already in your library.");
    return;
  }

  library.push(song);
  saveLibrary();
  renderLibrary();

  setStatus("Song added to your library!");
}

if (addAllOnlineBtn) {
  addAllOnlineBtn.addEventListener("click", () => {
    let added = 0;

    onlineSongs.forEach(song => {
      if (!library.some(item => item.id === song.id)) {
        library.push(song);
        added++;
      }
    });

    saveLibrary();
    renderLibrary();

    setStatus(`${added} songs added to your library.`);
  });
}

function renderLibrary() {
  if (!onlineLibraryGrid) return;

  onlineLibraryGrid.innerHTML = "";

  if (!library.length) {
    onlineLibraryGrid.textContent = "Your library is empty.";
    return;
  }

  library.forEach((song, index) => {
    const card = document.createElement("div");
    card.className = "song-card";

    const image = document.createElement("img");
    image.className = "song-thumb";
    image.src = song.thumbnail || "";
    image.alt = song.title;
    image.loading = "lazy";

    const info = document.createElement("div");
    info.className = "song-info";

    const title = document.createElement("h3");
    title.textContent = song.title;

    const artist = document.createElement("p");
    artist.textContent = song.channel || "";

    const playButton = document.createElement("button");
    playButton.textContent = "Play";
    playButton.addEventListener("click", () => {
      onlineQueue = library;
      playOnlineSong(index);
    });

    const removeButton = document.createElement("button");
    removeButton.textContent = "Remove";
    removeButton.addEventListener("click", () => {
      library.splice(index, 1);
      saveLibrary();
      renderLibrary();
    });

    info.append(title, artist, playButton, removeButton);
    card.append(image, info);

    onlineLibraryGrid.appendChild(card);
  });
}

// ==========================================
// SEARCH BUTTON
// ==========================================

if (searchOnlineBtn) {
  searchOnlineBtn.addEventListener("click", () => {
    searchOnlineSongs(true);
  });
}

if (onlineQuery) {
  onlineQuery.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      searchOnlineSongs(true);
    }
  });
}

// ==========================================
// LOAD MORE BUTTON
// ==========================================

if (loadMoreBtn) {
  loadMoreBtn.addEventListener("click", loadMoreOnlineSongs);
}

// ==========================================
// REFRESH BUTTON
// ==========================================

if (refreshOnlineBtn) {
  refreshOnlineBtn.addEventListener("click", () => {
    searchOnlineSongs(true);
  });
}

// ==========================================
// INITIALIZE
// ==========================================

renderLibrary();
updateLoadMoreButton();

if (onlineQuery && !onlineQuery.value) {
  onlineQuery.value = "New Banjara Songs";
}

setStatus("ST Music ready. Search Banjara songs!");
