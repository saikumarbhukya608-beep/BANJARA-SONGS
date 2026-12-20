// ==========================================
// ST MUSIC - BANJARA MUSIC PLAYER
// YouTube API | Auto Play | Load More
// ==========================================

const $ = id => document.getElementById(id);

const apiInput = $("youtubeApiKey");
const saveKeyBtn = $("saveApiKeyBtn");
const queryInput = $("onlineQuery");
const searchBtn = $("searchOnlineBtn");
const loadMoreBtn = $("loadMoreOnlineBtn");

const statusText = $("onlineStatus");
const songGrid = $("onlineSongGrid");
const libraryGrid = $("onlineLibraryGrid");

const playAllBtn = $("playAllOnlineBtn");
const addAllBtn = $("addAllOnlineBtn");
const refreshBtn = $("refreshOnlineBtn");

const nowPlaying = $("onlineNowPlaying");
const prevBtn = $("onlinePrevBtn");
const playPauseBtn = $("onlinePlayPauseBtn");
const nextBtn = $("onlineNextBtn");
const shuffleBtn = $("onlineShuffleBtn");
const repeatBtn = $("onlineRepeatBtn");

const playerWrap = $("youtubePlayerWrap");

let apiKey = localStorage.getItem("stMusicApiKey") || "";
let songs = [];
let library = JSON.parse(localStorage.getItem("stMusicLibrary") || "[]");

let nextPageToken = "";
let currentQuery = "";
let queue = [];
let currentIndex = -1;

let player = null;
let playerReady = false;
let pendingVideoId = null;

let loading = false;
let shuffleOn = false;
let repeatMode = 0; // 0 OFF, 1 ALL, 2 ONE

const seenIds = new Set();

if (apiInput) apiInput.value = apiKey;

function status(message) {
  if (statusText) statusText.textContent = message;
}

// ==========================================
// SAVE API KEY
// ==========================================

saveKeyBtn?.addEventListener("click", () => {
  const key = apiInput.value.trim();

  if (!key) {
    status("Please enter YouTube API Key.");
    return;
  }

  apiKey = key;
  localStorage.setItem("stMusicApiKey", key);
  status("YouTube API Key saved successfully!");
});

// ==========================================
// YOUTUBE IFRAME PLAYER
// ==========================================

function loadYouTubeAPI() {
  if (window.YT?.Player) {
    createPlayer();
    return;
  }

  if (document.getElementById("youtube-iframe-api")) return;

  const script = document.createElement("script");
  script.id = "youtube-iframe-api";
  script.src = "https://www.youtube.com/iframe_api";
  document.head.appendChild(script);
}

window.onYouTubeIframeAPIReady = createPlayer;

function createPlayer() {
  if (player || !window.YT?.Player) return;

  player = new YT.Player("youtubePlayer", {
    width: "100%",
    height: "315",
    videoId: "",
    playerVars: {
      autoplay: 1,
      controls: 1,
      playsinline: 1,
      rel: 0
    },
    events: {
      onReady: () => {
        playerReady = true;

        if (pendingVideoId) {
          player.loadVideoById(pendingVideoId);
          pendingVideoId = null;
        }
      },
      onStateChange: event => {
        if (event.data === YT.PlayerState.PLAYING) {
          if (playPauseBtn) playPauseBtn.textContent = "⏸ Pause";
        }

        if (event.data === YT.PlayerState.PAUSED) {
          if (playPauseBtn) playPauseBtn.textContent = "▶ Play";
        }

        if (event.data === YT.PlayerState.ENDED) {
          if (repeatMode === 2) {
            playSong(currentIndex);
          } else {
            playNext();
          }
        }
      },
      onError: () => {
        status("This song cannot be played. Trying next song...");
        setTimeout(playNext, 1200);
      }
    }
  });
}

loadYouTubeAPI();

// ==========================================
// SEARCH SONGS
// ==========================================

async function searchSongs(reset = true) {
  if (loading) return;

  if (!apiKey) {
    status("Please enter and save your YouTube API Key.");
    return;
  }

  const query = queryInput.value.trim();

  if (!query) {
    status("Enter a song name to search.");
    return;
  }

  if (reset) {
    songs = [];
    queue = [];
    currentIndex = -1;
    nextPageToken = "";
    seenIds.clear();
    currentQuery = query;
  }

  loading = true;
  searchBtn.disabled = true;
  if (loadMoreBtn) loadMoreBtn.disabled = true;

  status("Searching songs...");

  try {
    await fetchSongs(reset ? "" : nextPageToken);

    if (reset && songs.length > 0) {
      queue = songs;
      currentIndex = 0;

      // Try to play the first result automatically.
      playSong(0);
    }
  } catch (error) {
    console.error(error);
    status("Error: " + error.message);
  } finally {
    loading = false;
    searchBtn.disabled = false;
    updateLoadMore();
  }
}

// ==========================================
// FETCH YOUTUBE PAGE (50 SONGS)
// ==========================================

async function fetchSongs(pageToken = "") {
  const params = new URLSearchParams({
    part: "snippet",
    type: "video",
    q: currentQuery,
    maxResults: "50",
    order: "date",
    regionCode: "IN",
    safeSearch: "strict",
    videoEmbeddable: "true",
    key: apiKey
  });

  if (pageToken) params.set("pageToken", pageToken);

  const response = await fetch(
    "https://www.googleapis.com/youtube/v3/search?" + params
  );

  const data = await response.json();

  if (!response.ok || data.error) {
    throw new Error(data.error?.message || "YouTube search failed.");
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
        ""
    });
  });

  songs.push(...newSongs);
  nextPageToken = data.nextPageToken || "";

  renderSongs();

  status(
    songs.length + " songs loaded. " +
    (nextPageToken ? "You can load more songs." : "No more results available.")
  );
}

// ==========================================
// LOAD MORE SONGS
// ==========================================

loadMoreBtn?.addEventListener("click", async () => {
  if (!nextPageToken || loading) return;

  loading = true;
  loadMoreBtn.disabled = true;
  loadMoreBtn.textContent = "Loading...";

  try {
    await fetchSongs(nextPageToken);
  } catch (error) {
    status("Could not load more: " + error.message);
  } finally {
    loading = false;
    updateLoadMore();
  }
});

function updateLoadMore() {
  if (!loadMoreBtn) return;

  loadMoreBtn.disabled = loading || !nextPageToken;
  loadMoreBtn.textContent = nextPageToken
    ? "Load More Songs"
    : "No More Songs";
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
    const card = document.createElement("article");
    card.className = "song-card";

    const img = document.createElement("img");
    img.src = song.thumbnail;
    img.alt = song.title;
    img.loading = "lazy";

    const title = document.createElement("h3");
    title.textContent = song.title;

    const artist = document.createElement("p");
    artist.textContent = song.channel;

    const play = document.createElement("button");
    play.textContent = "▶ Play";
    play.onclick = () => {
      queue = songs;
      playSong(index);
    };

    const add = document.createElement("button");
    add.textContent = "♡ Add";
    add.onclick = () => addToLibrary(song);

    card.append(img, title, artist, play, add);
    songGrid.appendChild(card);
  });
}

// ==========================================
// PLAY SONG
// ==========================================

function playSong(index) {
  if (!queue.length || index < 0 || index >= queue.length) return;

  currentIndex = index;
  const song = queue[index];

  if (playerWrap) {
    playerWrap.hidden = false;
  }

  if (nowPlaying) {
    nowPlaying.textContent = "Now Playing: " + song.title;
  }

  if (playerReady && player) {
    player.loadVideoById(song.id);
  } else {
    pendingVideoId = song.id;
    status("YouTube player is loading. Please wait...");
  }
}

// ==========================================
// PLAY ALL
// ==========================================

playAllBtn?.addEventListener("click", () => {
  if (!songs.length) {
    status("Search songs first.");
    return;
  }

  queue = songs;
  shuffleOn = false;
  playSong(0);
});

// ==========================================
// NEXT / PREVIOUS
// ==========================================

function playNext() {
  if (!queue.length) return;

  let next;

  if (shuffleOn && queue.length > 1) {
    do {
      next = Math.floor(Math.random() * queue.length);
    } while (next === currentIndex);
  } else {
    next = currentIndex + 1;
  }

  if (next >= queue.length) {
    if (repeatMode === 1) next = 0;
    else {
      status("Playlist finished.");
      return;
    }
  }

  playSong(next);
}

function playPrevious() {
  if (!queue.length) return;

  let previous = currentIndex - 1;
  if (previous < 0) previous = queue.length - 1;

  playSong(previous);
}

nextBtn?.addEventListener("click", playNext);
prevBtn?.addEventListener("click", playPrevious);

// ==========================================
// PLAY / PAUSE
// ==========================================

playPauseBtn?.addEventListener("click", () => {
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

shuffleBtn?.addEventListener("click", () => {
  shuffleOn = !shuffleOn;
  shuffleBtn.textContent = shuffleOn
    ? "🔀 Shuffle ON"
    : "🔀 Shuffle";
});

// ==========================================
// REPEAT
// ==========================================

repeatBtn?.addEventListener("click", () => {
  repeatMode = (repeatMode + 1) % 3;

  repeatBtn.textContent = [
    "🔁 Repeat OFF",
    "🔁 Repeat ALL",
    "🔂 Repeat ONE"
  ][repeatMode];
});

// ==========================================
// LIBRARY
// ==========================================

function saveLibrary() {
  localStorage.setItem("stMusicLibrary", JSON.stringify(library));
}

function addToLibrary(song) {
  if (library.some(item => item.id === song.id)) {
    status("Song already exists in your library.");
    return;
  }

  library.push(song);
  saveLibrary();
  renderLibrary();
  status("Song added to your library.");
}

addAllBtn?.addEventListener("click", () => {
  let added = 0;

  songs.forEach(song => {
    if (!library.some(item => item.id === song.id)) {
      library.push(song);
      added++;
    }
  });

  saveLibrary();
  renderLibrary();
  status(added + " songs added to your library.");
});

function renderLibrary() {
  if (!libraryGrid) return;

  libraryGrid.innerHTML = "";

  if (!library.length) {
    libraryGrid.textContent = "Your library is empty.";
    return;
  }

  library.forEach((song, index) => {
    const card = document.createElement("article");
    card.className = "song-card";

    const img = document.createElement("img");
    img.src = song.thumbnail || "";
    img.alt = song.title;

    const title = document.createElement("h3");
    title.textContent = song.title;

    const artist = document.createElement("p");
    artist.textContent = song.channel || "";

    const play = document.createElement("button");
    play.textContent = "▶ Play";
    play.onclick = () => {
      queue = library;
      playSong(index);
    };

    const remove = document.createElement("button");
    remove.textContent = "Remove";
    remove.onclick = () => {
      library.splice(index, 1);
      saveLibrary();
      renderLibrary();
    };

    card.append(img, title, artist, play, remove);
    libraryGrid.appendChild(card);
  });
}

// ==========================================
// SEARCH / REFRESH
// ==========================================

searchBtn?.addEventListener("click", () => searchSongs(true));

queryInput?.addEventListener("keydown", event => {
  if (event.key === "Enter") searchSongs(true);
});

refreshBtn?.addEventListener("click", () => searchSongs(true));

// ==========================================
// START
// ==========================================

renderLibrary();
updateLoadMore();
status("ST Music ready. Search Banjara songs!");
