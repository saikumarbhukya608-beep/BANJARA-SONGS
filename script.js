
/* ==========================================
   ST MUSIC - BANJARA SONGS
   YouTube Music Player
   ========================================== */

"use strict";

// ==========================================
// DOM ELEMENTS
// ==========================================

const $ = id => document.getElementById(id);

const queryInput = $("onlineQuery");
const searchBtn = $("searchOnlineBtn");
const statusText = $("onlineStatus");
const songGrid = $("onlineSongGrid");
const libraryGrid = $("onlineLibraryGrid");
const nowPlaying = $("onlineNowPlaying");

const playAllBtn = $("playAllOnlineBtn");
const addAllBtn = $("addAllOnlineBtn");
const refreshBtn = $("refreshOnlineBtn");

const prevBtn = $("onlinePrevBtn");
const playPauseBtn = $("onlinePlayPauseBtn");
const nextBtn = $("onlineNextBtn");
const shuffleBtn = $("onlineShuffleBtn");
const repeatBtn = $("onlineRepeatBtn");

const voiceBtn = $("voiceSearchBtn");

// ==========================================
// CHECK REQUIRED ELEMENTS
// ==========================================

const requiredElements = [
  queryInput,
  searchBtn,
  statusText,
  songGrid,
  libraryGrid,
  nowPlaying,
  playAllBtn,
  addAllBtn,
  refreshBtn,
  prevBtn,
  playPauseBtn,
  nextBtn,
  shuffleBtn,
  repeatBtn
];

if (requiredElements.some(element => !element)) {
  console.error("ST Music: One or more required HTML elements are missing.");
}

// ==========================================
// SERVERS
// ==========================================

const SERVERS = [
  "https://invidious.nerdvpn.de",
  "https://yt.chocolatemoo53.com",
  "https://invidious.tiekoetter.com",
  "https://inv.nadeko.net"
];

// ==========================================
// PLAYER VARIABLES
// ==========================================

let songs = [];
let library = [];
let queue = [];

let currentIndex = -1;

let player = null;
let playerReady = false;

let serverIndex = 0;
let searchBusy = false;

let shuffleMode = false;
let repeatMode = 0;

// Repeat modes:
// 0 = Off
// 1 = All
// 2 = One

// ==========================================
// STATUS
// ==========================================

function setStatus(message) {
  if (statusText) {
    statusText.textContent = message;
  }
}

// ==========================================
// LOCAL STORAGE
// ==========================================

function loadLibrary() {
  try {
    const stored = localStorage.getItem("stMusicLibrary");

    const parsed = stored ? JSON.parse(stored) : [];

    library = Array.isArray(parsed) ? parsed : [];

  } catch (error) {
    console.error("Library loading error:", error);
    library = [];
  }
}

function saveLibrary() {
  try {
    localStorage.setItem(
      "stMusicLibrary",
      JSON.stringify(library)
    );

  } catch (error) {
    console.error("Library saving error:", error);
    setStatus("Unable to save music library.");
  }

  renderLibrary();
}

// ==========================================
// FETCH WITH TIMEOUT
// ==========================================

async function fetchWithTimeout(url, timeout = 12000) {
  const controller = new AbortController();

  const timer = setTimeout(() => {
    controller.abort();
  }, timeout);

  try {
    return await fetch(url, {
      signal: controller.signal
    });

  } finally {
    clearTimeout(timer);
  }
}

// ==========================================
// YOUTUBE IFRAME API
// ==========================================

function loadYouTubeAPI() {
  if (!document.getElementById("youtubePlayer")) {
    setStatus("YouTube player element not found.");
    return;
  }

  if (window.YT && window.YT.Player) {
    createPlayer();
    return;
  }

  window.onYouTubeIframeAPIReady = createPlayer;

  if (!document.getElementById("youtube-iframe-api")) {
    const tag = document.createElement("script");

    tag.id = "youtube-iframe-api";
    tag.src = "https://www.youtube.com/iframe_api";
    tag.async = true;

    tag.onerror = () => {
      setStatus("YouTube Player API could not load.");
    };

    document.head.appendChild(tag);
  }
}

function createPlayer() {
  if (player || !window.YT || !window.YT.Player) {
    return;
  }

  try {
    player = new YT.Player("youtubePlayer", {
      width: "100%",
      height: "100%",

      playerVars: {
        autoplay: 0,
        controls: 1,
        playsinline: 1,
        rel: 0
      },

      events: {

        onReady: () => {
          playerReady = true;

          setStatus("ST Music Player Ready.");
        },

        onStateChange: event => {

          if (event.data === YT.PlayerState.ENDED) {

            if (repeatMode === 2) {
              player.seekTo(0, true);
              player.playVideo();

            } else {
              nextSong();
            }
          }

          if (event.data === YT.PlayerState.PLAYING) {
            if (playPauseBtn) {
              playPauseBtn.textContent = "Pause";
            }
          }

          if (event.data === YT.PlayerState.PAUSED) {
            if (playPauseBtn) {
              playPauseBtn.textContent = "Play";
            }
          }
        },

        onError: () => {
          setStatus(
            "ఈ పాట Play కాలేదు. Next Song ప్రయత్నిస్తున్నాం..."
          );

          setTimeout(nextSong, 1500);
        }
      }
    });

  } catch (error) {
    console.error("YouTube player creation error:", error);
    setStatus("Unable to create YouTube Player.");
  }
}

// ==========================================
// SEARCH SONGS
// ==========================================

async function searchSongs() {

  if (!queryInput || !searchBtn || !songGrid) {
    return;
  }

  const query = queryInput.value.trim();

  if (!query) {
    setStatus("దయచేసి పాట పేరు టైప్ చేయండి.");
    return;
  }

  if (searchBusy) {
    return;
  }

  searchBusy = true;

  searchBtn.disabled = true;

  setStatus("Searching Banjara Songs...");

  songGrid.innerHTML = "";

  let results = [];
  let success = false;

  for (let i = 0; i < SERVERS.length; i++) {

    const server =
      SERVERS[(serverIndex + i) % SERVERS.length];

    try {

      const url =
        server +
        "/api/v1/search?q=" +
        encodeURIComponent(query + " Banjara Lambadi") +
        "&type=video&page=1&region=IN";

      const response = await fetchWithTimeout(url);

      if (!response.ok) {
        console.warn("Search server HTTP error:", server, response.status);
        continue;
      }

      const data = await response.json();

      if (!Array.isArray(data)) {
        console.warn("Invalid search response:", server);
        continue;
      }

      results = data
        .filter(item =>
          item &&
          item.type === "video" &&
          item.videoId &&
          item.title
        )
        .filter(item =>
          /banjara|lambadi|gor|gorboli|tanda|sevalal/i.test(
            item.title + " " + (item.author || "")
          )
        )
        .map(item => ({
          id: item.videoId,
          title: item.title,
          author: item.author || "Unknown Artist",

          thumbnail:
            item.videoThumbnails?.find(
              thumbnail => thumbnail.quality === "medium"
            )?.url ||
            `https://i.ytimg.com/vi/${item.videoId}/mqdefault.jpg`
        }));

      success = true;

      serverIndex = (serverIndex + i) % SERVERS.length;

      break;

    } catch (error) {

      console.warn("Search server failed:", server, error);
    }
  }

  if (success) {

    songs = results.slice(0, 200);

    renderSongs();

    setStatus(
      songs.length
        ? `${songs.length} songs found.`
        : "No songs found. Try another search."
    );

  } else {

    setStatus(
      "Search servers unavailable. Please try again later."
    );
  }

  searchBusy = false;

  searchBtn.disabled = false;
}

// ==========================================
// SONG CARD
// ==========================================

function createSongCard(song, index, isLibrary = false) {

  const card = document.createElement("div");

  card.className = "song-card";

  const img = document.createElement("img");

  img.className = "song-thumb";

  img.src = song.thumbnail;

  img.alt = song.title;

  img.loading = "lazy";

  img.onerror = () => {
    img.src = "./icon-512-1.png";
  };

  const info = document.createElement("div");

  info.className = "song-info";

  const title = document.createElement("h4");

  title.textContent = song.title;

  const artist = document.createElement("p");

  artist.textContent = song.author;

  const play = document.createElement("button");

  play.type = "button";

  play.textContent = "▶ Play";

  play.addEventListener("click", () => {

    queue = isLibrary ? [...library] : [...songs];

    currentIndex = index;

    playSong(index);
  });

  const add = document.createElement("button");

  add.type = "button";

  add.textContent = isLibrary ? "Remove" : "＋ Add";

  add.addEventListener("click", () => {

    if (isLibrary) {

      library.splice(index, 1);

    } else {

      if (library.some(item => item.id === song.id)) {

        setStatus("Song already added.");

        return;
      }

      library.push(song);
    }

    saveLibrary();

    renderLibrary();
  });

  info.append(title, artist);

  card.append(img, info, play, add);

  return card;
}

// ==========================================
// RENDER SONGS
// ==========================================

function renderSongs() {

  if (!songGrid) return;

  songGrid.innerHTML = "";

  songs.forEach((song, index) => {

    songGrid.appendChild(
      createSongCard(song, index, false)
    );

  });
}

// ==========================================
// RENDER LIBRARY
// ==========================================

function renderLibrary() {

  if (!libraryGrid) return;

  libraryGrid.innerHTML = "";

  library.forEach((song, index) => {

    libraryGrid.appendChild(
      createSongCard(song, index, true)
    );

  });
}

// ==========================================
// PLAY SONG
// ==========================================

function playSong(index) {

  if (!playerReady || !player) {

    setStatus("Player loading... Please wait.");

    return;
  }

  if (
    !queue.length ||
    index < 0 ||
    index >= queue.length
  ) {
    return;
  }

  currentIndex = index;

  const song = queue[currentIndex];

  try {

    player.loadVideoById(song.id);

    nowPlaying.textContent =
      "Now Playing: " + song.title;

    setStatus("Playing: " + song.title);

    playPauseBtn.textContent = "Pause";

  } catch (error) {

    console.error("Playback error:", error);

    setStatus("Unable to play this song.");
  }
}

// ==========================================
// NEXT SONG
// ==========================================

function nextSong() {

  if (!queue.length) return;

  if (shuffleMode && queue.length > 1) {

    let randomIndex;

    do {

      randomIndex = Math.floor(
        Math.random() * queue.length
      );

    } while (randomIndex === currentIndex);

    playSong(randomIndex);

    return;
  }

  if (currentIndex < queue.length - 1) {

    playSong(currentIndex + 1);

  } else if (repeatMode === 1) {

    playSong(0);

  } else {

    setStatus("Playlist completed.");
  }
}

// ==========================================
// PREVIOUS SONG
// ==========================================

function previousSong() {

  if (!queue.length) return;

  if (currentIndex > 0) {

    playSong(currentIndex - 1);

  } else if (repeatMode === 1) {

    playSong(queue.length - 1);
  }
}

// ==========================================
// PLAY ALL
// ==========================================

playAllBtn?.addEventListener("click", () => {

  if (!songs.length) {

    setStatus("First search songs.");

    return;
  }

  queue = [...songs];

  playSong(0);
});

// ==========================================
// ADD ALL
// ==========================================

addAllBtn?.addEventListener("click", () => {

  let added = 0;

  songs.forEach(song => {

    if (!library.some(item => item.id === song.id)) {

      library.push(song);

      added++;
    }
  });

  saveLibrary();

  setStatus(`${added} songs added to your library.`);
});

// ==========================================
// PLAYER CONTROLS
// ==========================================

nextBtn?.addEventListener("click", nextSong);

prevBtn?.addEventListener("click", previousSong);

playPauseBtn?.addEventListener("click", () => {

  if (!playerReady || !player) {

    setStatus("Player loading... Please wait.");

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

shuffleBtn?.addEventListener("click", () => {

  shuffleMode = !shuffleMode;

  shuffleBtn.textContent = shuffleMode
    ? "Shuffle ON"
    : "Shuffle OFF";
});

// ==========================================
// REPEAT
// ==========================================

repeatBtn?.addEventListener("click", () => {

  repeatMode = (repeatMode + 1) % 3;

  const names = [
    "Repeat Off",
    "Repeat All",
    "Repeat One"
  ];

  repeatBtn.textContent = names[repeatMode];
});

// ==========================================
// SEARCH BUTTON
// ==========================================

searchBtn?.addEventListener("click", searchSongs);

queryInput?.addEventListener("keydown", event => {

  if (event.key === "Enter") {

    searchSongs();
  }
});

// ==========================================
// REFRESH
// ==========================================

refreshBtn?.addEventListener("click", () => {

  searchSongs();
});

// ==========================================
// VOICE SEARCH
// ==========================================

function setupVoiceSearch() {

  if (!voiceBtn) {

    console.warn("Voice Search button not found.");

    return;
  }

  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {

    voiceBtn.disabled = true;

    voiceBtn.textContent = "Voice Not Supported";

    return;
  }

  const recognition = new SpeechRecognition();

  recognition.lang = "te-IN";

  recognition.continuous = false;

  recognition.interimResults = false;

  voiceBtn.addEventListener("click", () => {

    try {

      recognition.start();

      voiceBtn.textContent = "🎙️ Listening...";

      voiceBtn.classList.add("listening");

    } catch (error) {

      console.warn("Voice start error:", error);

      setStatus("Voice Search could not start. Try again.");
    }
  });

  recognition.onresult = event => {

    const voiceText =
      event.results[0][0].transcript;

    queryInput.value = voiceText;

    voiceBtn.textContent = "🎤 Voice";

    voiceBtn.classList.remove("listening");

    searchSongs();
  };

  recognition.onend = () => {

    voiceBtn.textContent = "🎤 Voice";

    voiceBtn.classList.remove("listening");
  };

  recognition.onerror = event => {

    console.warn("Voice Search Error:", event.error);

    setStatus("Voice Search Error. Please try again.");

    voiceBtn.textContent = "🎤 Voice";

    voiceBtn.classList.remove("listening");
  };
}

// ==========================================
// INITIALIZE
// ==========================================

function initializeMusic() {

  loadLibrary();

  renderLibrary();

  setupVoiceSearch();

  loadYouTubeAPI();

  console.log("ST Music Loaded Successfully!");
}

initializeMusic();
