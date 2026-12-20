// ==========================================
// ST MUSIC - BANJARA SONGS
// YOUTUBE MUSIC PLAYER
// MAXIMUM 200 SONGS
// ==========================================

const $ = id => document.getElementById(id);

const apiInput = $("youtubeApiKey");
const saveKeyBtn = $("saveApiKeyBtn");
const queryInput = $("onlineQuery");
const searchBtn = $("searchOnlineBtn");
const statusText = $("onlineStatus");

const songGrid = $("onlineSongGrid");
const libraryGrid = $("onlineLibraryGrid");

const playAllBtn = $("playAllOnlineBtn");
const addAllBtn = $("addAllOnlineBtn");
const refreshBtn = $("refreshOnlineBtn");

const playerWrap = $("youtubePlayerWrap");
const nowPlaying = $("onlineNowPlaying");

const prevBtn = $("onlinePrevBtn");
const playPauseBtn = $("onlinePlayPauseBtn");
const nextBtn = $("onlineNextBtn");
const shuffleBtn = $("onlineShuffleBtn");
const repeatBtn = $("onlineRepeatBtn");

const MAX_SONGS = 200;
const PAGE_SIZE = 50;

let apiKey = localStorage.getItem("stMusicApiKey") || "";

let songs = [];
let library = [];
let queue = [];
let currentIndex = -1;

let player = null;
let playerReady = false;

let shuffleEnabled = false;
let repeatMode = 0;

let searchInProgress = false;

try {
  library = JSON.parse(
    localStorage.getItem("stMusicLibrary") || "[]"
  );
  if (!Array.isArray(library)) library = [];
} catch {
  library = [];
}

if (apiInput) {
  apiInput.value = apiKey;
}

// ==========================================
// STATUS
// ==========================================

function setStatus(message) {
  if (statusText) statusText.textContent = message;
}

// ==========================================
// SAVE YOUTUBE API KEY
// ==========================================

saveKeyBtn.addEventListener("click", () => {
  const key = apiInput.value.trim();

  if (!key) {
    setStatus("Please enter YouTube API Key.");
    return;
  }

  apiKey = key;
  localStorage.setItem("stMusicApiKey", key);

  setStatus("YouTube API Key saved successfully!");
});

// ==========================================
// YOUTUBE IFRAME PLAYER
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
      playsinline: 1,
      rel: 0,
      controls: 1
    },
    events: {
      onReady: () => {
        playerReady = true;
      },

      onStateChange: event => {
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
      },

      onError: () => {
        setStatus("Video unavailable. Skipping to next song...");
        setTimeout(playNext, 1500);
      }
    }
  });
}

loadYouTubeAPI();

// ==========================================
// SEARCH SONGS - UP TO 200
// ==========================================

async function searchSongs() {
  if (searchInProgress) return;

  if (!apiKey) {
    setStatus("Please enter and save your YouTube API Key.");
    return;
  }

  const query = queryInput.value.trim();

  if (!query) {
    setStatus("Please enter song name.");
    return;
  }

  searchInProgress = true;
  searchBtn.disabled = true;

  songs = [];
  queue = [];
  currentIndex = -1;

  songGrid.innerHTML = "";
  setStatus("Searching songs... Please wait.");

  let pageToken = "";
  const seen = new Set();

  try {
    for (let page = 0; page < MAX_SONGS / PAGE_SIZE; page++) {
      const params = new URLSearchParams({
        part: "snippet",
        type: "video",
        q: query,
        maxResults: String(PAGE_SIZE),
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
          data.error?.message || "YouTube search failed."
        );
      }

      for (const item of data.items || []) {
        const id = item.id?.videoId;

        if (!id || seen.has(id)) continue;

        seen.add(id);

        songs.push({
          id,
          title: item.snippet?.title || "Unknown Song",
          channel: item.snippet?.channelTitle || "Unknown Artist",
          thumbnail:
            item.snippet?.thumbnails?.high?.url ||
            item.snippet?.thumbnails?.medium?.url ||
            item.snippet?.thumbnails?.default?.url ||
            ""
        });
      }

      renderSongs();

      pageToken = data.nextPageToken || "";

      setStatus(
        `Loading songs... ${songs.length} of ${MAX_SONGS}`
      );

      if (!pageToken || songs.length >= MAX_SONGS) {
        break;
      }
    }

    queue = songs;

    renderSongs();

    if (songs.length) {
      setStatus(`${songs.length} songs loaded successfully!`);
    } else {
      setStatus("No songs found. Try another search.");
    }

  } catch (error) {
    console.error(error);
    setStatus("Error: " + error.message);
  } finally {
    searchInProgress = false;
    searchBtn.disabled = false;
  }
}

// ==========================================
// RENDER SONGS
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

    const play = document.createElement("button");
    play.textContent = "▶ Play";
    play.addEventListener("click", () => {
      queue = songs;
      playSong(index);
    });

    const add = document.createElement("button");
    add.textContent = "♡ Add to Library";
    add.addEventListener("click", () => {
      addToLibrary(song);
    });

    info.append(title, artist, play, add);
    card.append(image, info);
    songGrid.appendChild(card);
  });
}

// ==========================================
// PLAY SONG
// ==========================================

function playSong(index) {
  if (!playerReady || !player) {
    setStatus("Player is loading. Please try again.");
    return;
  }

  if (index < 0 || index >= queue.length) return;

  currentIndex = index;

  const song = queue[index];

  playerWrap.hidden = false;
  player.loadVideoById(song.id);

  nowPlaying.textContent = "Now Playing: " + song.title;
  setStatus("Playing: " + song.title);
}

// ==========================================
// PLAY ALL
// ==========================================

playAllBtn.addEventListener("click", () => {
  if (!songs.length) {
    setStatus("Search songs first.");
    return;
  }

  queue = songs;
  shuffleEnabled = false;
  playSong(0);
});

// ==========================================
// NEXT SONG
// ==========================================

function playNext() {
  if (!queue.length) return;

  let next;

  if (shuffleEnabled && queue.length > 1) {
    do {
      next = Math.floor(Math.random() * queue.length);
    } while (next === currentIndex);
  } else {
    next = currentIndex + 1;
  }

  if (next >= queue.length) {
    if (repeatMode === 1) {
      next = 0;
    } else {
      setStatus("Playlist finished.");
      return;
    }
  }

  playSong(next);
}

// ==========================================
// PREVIOUS SONG
// ==========================================

function playPrevious() {
  if (!queue.length) return;

  let previous = currentIndex - 1;

  if (previous < 0) {
    previous = queue.length - 1;
  }

  playSong(previous);
}

nextBtn.addEventListener("click", playNext);
prevBtn.addEventListener("click", playPrevious);

// ==========================================
// PLAY / PAUSE
// ==========================================

playPauseBtn.addEventListener("click", () => {
  if (!playerReady || !player) {
    setStatus("Player is not ready yet.");
    return;
  }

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

  setStatus(
    shuffleEnabled ? "Shuffle enabled." : "Shuffle disabled."
  );
});

// ==========================================
// REPEAT
// 0 = OFF, 1 = ALL, 2 = ONE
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
  try {
    localStorage.setItem(
      "stMusicLibrary",
      JSON.stringify(library)
    );
  } catch (error) {
    setStatus("Library storage is full.");
  }
}

function addToLibrary(song) {
  if (library.some(item => item.id === song.id)) {
    setStatus("Song already exists in your library.");
    return;
  }

  library.push(song);
  saveLibrary();
  renderLibrary();

  setStatus("Song added to your library!");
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

  setStatus(`${added} songs added to your library.`);
});

function renderLibrary() {
  libraryGrid.innerHTML = "";

  if (!library.length) {
    libraryGrid.textContent = "Your library is empty.";
    return;
  }

  library.forEach((song, index) => {
    const card = document.createElement("article");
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

    const play = document.createElement("button");
    play.textContent = "▶ Play";

    play.addEventListener("click", () => {
      queue = library;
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
    card.append(image, info);
    libraryGrid.appendChild(card);
  });
}

// ==========================================
// SEARCH AND REFRESH
// ==========================================

searchBtn.addEventListener("click", searchSongs);

queryInput.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    searchSongs();
  }
});

refreshBtn.addEventListener("click", searchSongs);

// ==========================================
// INITIALIZE
// ==========================================

renderLibrary();
setStatus("ST Music ready. Search Banjara songs!");
