/*
  MANUAL GITHUB SONG UPLOAD:
  1. Upload your MP3 into the repository's songs/ folder.
  2. Add one object below with its exact filename.
  3. Commit changes. GitHub Pages will publish the update.
  Use only audio you own or have permission to distribute.
*/

const songs = [
  { title: "Gondi Traditional Song", artist: "Add singer name", language: "Gondi", file: "songs/gondi-song.mp3", symbol: "◈" },
  { title: "Koya Traditional Song", artist: "Add singer name", language: "Koya", file: "songs/koya-song.mp3", symbol: "✳" },
  { title: "Lambadi Folk Song", artist: "Add singer name", language: "Lambadi", file: "songs/lambadi-song.mp3", symbol: "✺" },
  { title: "Savara Folk Song", artist: "Add singer name", language: "Savara", file: "songs/savara-song.mp3", symbol: "⌁" },
  { title: "Chenchu Folk Song", artist: "Add singer name", language: "Chenchu", file: "songs/chenchu-song.mp3", symbol: "❋" },
  { title: "Kolami Folk Song", artist: "Add singer name", language: "Kolami", file: "songs/kolami-song.mp3", symbol: "◇" },
  { title: "Kui Folk Song", artist: "Add singer name", language: "Kui", file: "songs/kui-song.mp3", symbol: "✧" }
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
