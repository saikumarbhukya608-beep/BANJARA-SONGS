
// ==========================================
// ST MUSIC - BANJARA SONGS
// YouTube Music Player + Voice Search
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

const SERVERS = [
  "https://invidious.nerdvpn.de",
  "https://yt.chocolatemoo53.com",
  "https://invidious.tiekoetter.com",
  "https://inv.nadeko.net"
];

let songs = [];

let library = [];

try {
  library = JSON.parse(
    localStorage.getItem("stMusicLibrary") || "[]"
  );

  if (!Array.isArray(library)) library = [];
} catch (error) {
  library = [];
}

let queue = [];
let currentIndex = -1;

let player = null;
let playerReady = false;
let serverIndex = 0;
let searchBusy = false;
let shuffleMode = false;
let repeatMode = 0;

// ==========================================
// LOAD YOUTUBE PLAYER
// ==========================================

function loadYouTubeAPI() {
  if (window.YT && window.YT.Player) {
    createPlayer();
    return;
  }

  if (!document.querySelector("#youtube-iframe-api")) {
    const tag = document.createElement("script");
    tag.id = "youtube-iframe-api";
    tag.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(tag);
  }

  window.onYouTubeIframeAPIReady = createPlayer;
}

function createPlayer() {
  if (player || !document.getElementById("youtubePlayer")) return;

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
        statusText.textContent = "ST Music Player Ready";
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
      },

      onError: () => {
        statusText.textContent =
          "ఈ పాట Play కాలేదు. Next Song ప్రయత్నిస్తున్నాం...";

        setTimeout(nextSong, 1500);
      }
    }
  });
}

// ==========================================
// SEARCH SONGS
// ==========================================

async function searchSongs() {
  const query = queryInput.value.trim();

  if (!query) {
    statusText.textContent = "దయచేసి పాట పేరు చెప్పండి లేదా టైప్ చేయండి.";
    return;
  }

  if (searchBusy) return;

  searchBusy = true;
  searchBtn.disabled = true;

  statusText.textContent = "Searching Banjara Songs...";
  songGrid.innerHTML = "";

  let results = [];
  let success = false;

  for (let i = 0; i < SERVERS.length; i++) {
    const server = SERVERS[(serverIndex + i) % SERVERS.length];

    try {
      const url =
        server +
        "/api/v1/search?q=" +
        encodeURIComponent(query + " Banjara Lambadi") +
        "&type=video&page=1&region=IN";

      const response = await fetch(url, {
        signal: AbortSignal.timeout(12000)
      });

      if (!response.ok) continue;

      const data = await response.json();

      if (!Array.isArray(data)) continue;

      results = data
        .filter(item =>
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
              t => t.quality === "medium"
            )?.url ||
            `https://i.ytimg.com/vi/${item.videoId}/mqdefault.jpg`
        }));

      success = true;
      serverIndex = (serverIndex + i) % SERVERS.length;
      break;

    } catch (error) {
      console.log("Search server failed:", server, error);
    }
  }

  if (success) {
    songs = results.slice(0, 200);
    renderSongs();

    statusText.textContent = songs.length
      ? `${songs.length} songs found.`
      : "No songs found. Try another search.";
  } else {
    statusText.textContent =
      "Search servers unavailable. Please try again later.";
  }

  searchBusy = false;
  searchBtn.disabled = false;
}

// ==========================================
// SONG CARDS
// ==========================================

function createSongCard(song, index, isLibrary = false) {
  const card = document.createElement("div");
  card.className = "song-card";

  const img = document.createElement("img");
  img.className = "song-thumb";
  img.src = song.thumbnail;
  img.alt = song.title;
  img.loading = "lazy";

  const info = document.createElement("div");
  info.className = "song-info";

  const title = document.createElement("h4");
  title.textContent = song.title;

  const artist = document.createElement("p");
  artist.textContent = song.author;

  const play = document.createElement("button");
  play.textContent = "▶ Play";

  play.onclick = () => {
    queue = isLibrary ? [...library] : [...songs];
    currentIndex = index;
    playSong(index);
  };

  const add = document.createElement("button");

  add.textContent = isLibrary ? "Remove" : "＋ Add";

  add.onclick = () => {
    if (isLibrary) {
      library.splice(index, 1);
    } else {
      if (library.some(s => s.id === song.id)) {
        statusText.textContent = "Song already added.";
        return;
      }

      library.push(song);
    }

    saveLibrary();
    renderLibrary();
  };

  info.append(title, artist);
  card.append(img, info, play, add);

  return card;
}

function renderSongs() {
  songGrid.innerHTML = "";

  songs.forEach((song, index) => {
    songGrid.appendChild(
      createSongCard(song, index, false)
    );
  });
}

function renderLibrary() {
  libraryGrid.innerHTML = "";

  library.forEach((song, index) => {
    libraryGrid.appendChild(
      createSongCard(song, index, true)
    );
  });
}

// ==========================================
// SAVE LIBRARY
// ==========================================

function saveLibrary() {
  localStorage.setItem(
    "stMusicLibrary",
    JSON.stringify(library)
  );
}

// ==========================================
// PLAY SONG
// ==========================================

function playSong(index) {
  if (!playerReady || !player) {
    statusText.textContent = "Player loading... Please wait.";
    return;
  }

  if (!queue.length || index < 0 || index >= queue.length) {
    return;
  }

  currentIndex = index;

  const song = queue[currentIndex];

  player.loadVideoById(song.id);

  nowPlaying.textContent = "Now Playing: " + song.title;
  statusText.textContent = "Playing: " + song.title;

  playPauseBtn.textContent = "Pause";
}

// ==========================================
// NEXT SONG
// ==========================================

function nextSong() {
  if (!queue.length) return;

  if (shuffleMode && queue.length > 1) {
    let randomIndex;

    do {
      randomIndex = Math.floor(Math.random() * queue.length);
    } while (randomIndex === currentIndex);

    playSong(randomIndex);
    return;
  }

  if (currentIndex < queue.length - 1) {
    playSong(currentIndex + 1);
  } else if (repeatMode === 1) {
    playSong(0);
  } else {
    statusText.textContent = "Playlist completed.";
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

playAllBtn.addEventListener("click", () => {
  if (!songs.length) {
    statusText.textContent = "First search songs.";
    return;
  }

  queue = [...songs];
  playSong(0);
});

// ==========================================
// ADD ALL
// ==========================================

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

  statusText.textContent =
    `${added} songs added to your library.`;
});

// ==========================================
// PLAYER CONTROLS
// ==========================================

nextBtn.addEventListener("click", nextSong);
prevBtn.addEventListener("click", previousSong);

playPauseBtn.addEventListener("click", () => {
  if (!playerReady || !player) return;

  const state = player.getPlayerState();

  if (state === YT.PlayerState.PLAYING) {
    player.pauseVideo();
    playPauseBtn.textContent = "Play";
  } else {
    player.playVideo();
    playPauseBtn.textContent = "Pause";
  }
});

// ==========================================
// SHUFFLE
// ==========================================

shuffleBtn.addEventListener("click", () => {
  shuffleMode = !shuffleMode;

  shuffleBtn.textContent = shuffleMode
    ? "Shuffle ON"
    : "Shuffle OFF";
});

// ==========================================
// REPEAT
// ==========================================

repeatBtn.addEventListener("click", () => {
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

searchBtn.addEventListener("click", searchSongs);

queryInput.addEventListener("keydown", event => {
  if (event.key === "Enter") {
    searchSongs();
  }
});

// ==========================================
// REFRESH
// ==========================================

refreshBtn.addEventListener("click", searchSongs);

// ==========================================
// VOICE SEARCH - TELUGU + HINDI + ENGLISH
// ==========================================

function setupVoiceSearch() {
  if (!voiceBtn || !queryInput) {
    console.log("Voice button or search input not found.");
    return;
  }

  const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    voiceBtn.disabled = true;
    voiceBtn.textContent = "Voice Not Supported";

    statusText.textContent =
      "Voice Typing కోసం Android Chromeలో ప్రయత్నించండి.";

    return;
  }

  const recognition = new SpeechRecognition();

  recognition.lang = "te-IN";
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  let listening = false;

  voiceBtn.addEventListener("click", () => {
    if (listening) return;

    try {
      recognition.start();
    } catch (error) {
      console.log("Voice start error:", error);

      statusText.textContent =
        "Microphone ప్రారంభం కాలేదు. మళ్ళీ ప్రయత్నించండి.";
    }
  });

  recognition.onstart = () => {
    listening = true;

    voiceBtn.textContent = "🎙️ Listening...";
    voiceBtn.classList.add("listening");

    statusText.textContent =
      "మాట్లాడండి... మీ పాట పేరు వింటున్నాను.";
  };

  recognition.onresult = event => {
    const voiceText =
      event.results[0][0].transcript.trim();

    if (!voiceText) return;

    queryInput.value = voiceText;

    statusText.textContent =
      "మీరు చెప్పిన పాట: " + voiceText;

    // Automatically search after speaking
    searchSongs();
  };

  recognition.onerror = event => {
    console.log("Voice recognition error:", event.error);

    if (event.error === "not-allowed" ||
        event.error === "service-not-allowed") {
      statusText.textContent =
        "Microphone Permission Allow చేయండి.";
    } else if (event.error === "no-speech") {
      statusText.textContent =
        "మీ మాట వినిపించలేదు. మళ్ళీ మాట్లాడండి.";
    } else {
      statusText.textContent =
        "Voice Search Error: " + event.error;
    }
  };

  recognition.onend = () => {
    listening = false;

    voiceBtn.textContent = "🎤 Voice";
    voiceBtn.classList.remove("listening");
  };
}

// ==========================================
// INITIALIZE
// ==========================================

renderLibrary();
loadYouTubeAPI();
setupVoiceSearch();

console.log("ST Music Loaded Successfully!");
