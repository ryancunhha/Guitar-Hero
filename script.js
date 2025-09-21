const video = document.getElementById("videoclipe");
const game = document.querySelector("#game section");
const scoreDisplay = document.querySelector(".Score span");

let NOTE_SPEED = 3.2;
const NORMAL_SPEED = 3;
const FAST_SPEED = 2;
let targetSpeed = NORMAL_SPEED;

const TOLERANCE = 30;
let score = 0;
let combo = 0;
let lastSpawnTime = 0;
const MIN_NOTE_GAP = 0.35; 

const colors = ["green", "red", "yellow", "blue"];

const keyMap = {
    d: "green",
    f: "red",
    j: "yellow",
    k: "blue",
    ArrowLeft: "green",
    ArrowDown: "red",
    ArrowUp: "yellow",
    ArrowRight: "blue"
};
const keyStates = {}; 

const positions = {
    green: { start: 83.5, end: 65.1 },
    red: { start: 92.2, end: 85.1 },
    yellow: { start: 98, end: 103.5 },
    blue: { start: 104.2, end: 121.2 }
};

const missSound = new Audio("erro.mp3");

function spawnNote(color) {
    const now = video.currentTime;
    if (now - lastSpawnTime < MIN_NOTE_GAP) return; 
    lastSpawnTime = now;

    const nota = document.createElement("div")
    nota.classList.add("nota")
    nota.dataset.color = color
    game.appendChild(nota)

    const { start: startLeft, end: endLeft } = positions[color]
    const startTop = 10
    const endTop = 86
    const spawnTime = video.currentTime

    function animate() {
        const progress = Math.min((video.currentTime - spawnTime) / NOTE_SPEED, 1)
        nota.style.top = startTop + progress * (endTop - startTop) + "%"

        const gameWidth = game.offsetWidth
        const startX = (startLeft / 100) * gameWidth
        const endX = (endLeft / 100) * gameWidth
        nota.style.left = startX + progress * (endX - startX) + "px"

        if (progress < 1) {
            requestAnimationFrame(animate)
        } else {
            nota.remove() 
        }
    }

    requestAnimationFrame(animate)
}

function missFeedback(color) {
    combo = 0;
    targetSpeed = NORMAL_SPEED; 

    const btn = document.querySelector(`.controles button[data-color="${color}"]`);
    if (btn) {
        btn.classList.add("miss");
        setTimeout(() => btn.classList.remove("miss"), 120);
    }

    const linha = document.querySelector(".linha");
    linha.classList.add("erro");

    const container = document.getElementById("game");
    container.classList.add("shake");

    setTimeout(() => {
        container.classList.remove("shake");
        linha.classList.remove("erro");
    }, 100);

    missSound.currentTime = 0;
    missSound.play();

    score = Math.max(0, score - 50);
    scoreDisplay.textContent = score;
}

function hitNote(nota, dist = 0) {
    if (!nota) return;

    nota.remove();

    let points = 100;
    if (dist > 20) points = 50;
    if (dist > 40) points = 25;
    score += points;
    scoreDisplay.textContent = score;

    if (combo >= 5) {
        targetSpeed = FAST_SPEED;
    }

    const btn = document.querySelector(`.controles button[data-color="${nota.dataset.color}"]`);
    if (btn) {
        btn.classList.add("flash");
        setTimeout(() => btn.classList.remove("flash"), 150);
    }

    const hitLine = document.querySelector(".linha");
    hitLine.classList.add("hit");
    setTimeout(() => hitLine.classList.remove("hit"), 80);
}

function checkHit(color) {
    const notas = Array.from(document.querySelectorAll(`.nota[data-color="${color}"]`));
    if (!notas.length) {
        missFeedback(color);
        return;
    }

    const hitLine = document.querySelector(".linha");
    const hitY = (hitLine.getBoundingClientRect().top + hitLine.getBoundingClientRect().bottom) / 2;

    let melhor = { nota: null, dist: Infinity };
    notas.forEach(nota => {
        const notaY = (nota.getBoundingClientRect().top + nota.getBoundingClientRect().bottom) / 2;
        const dist = Math.abs(notaY - hitY);
        if (dist < melhor.dist) melhor = { nota, dist };
    });

    if (melhor.nota && melhor.dist <= TOLERANCE) {
        hitNote(melhor.nota, melhor.dist);
    } else {
        missFeedback(color);
    }
}

document.addEventListener("keydown", e => {
    const color = keyMap[e.key];
    if (!color || keyStates[color]) return;

    keyStates[color] = true;
    checkHit(color);

    const btn = document.querySelector(`.controles button[data-color="${color}"]`);
    if (btn) btn.classList.add("active");
});

document.addEventListener("keyup", e => {
    const color = keyMap[e.key];
    if (!color) return;

    keyStates[color] = false;
    const btn = document.querySelector(`.controles button[data-color="${color}"]`);
    if (btn) btn.classList.remove("active");
});

function getRandomInt(min, max) {
    return Math.floor(Math.random() * (max - min) + min)
}

const audioCtx = new (window.AudioContext || window.webkitAudioContext)()
let analyser, source
const dataArray = new Uint8Array(512)
const COOLDOWN = 0.50
const THRESHOLD = getRandomInt(0, 200)

function setupAudio() {
    if (source) source.disconnect()
    source = audioCtx.createMediaElementSource(video)
    analyser = audioCtx.createAnalyser()
    analyser.fftSize = 512
    source.connect(analyser)
    analyser.connect(audioCtx.destination)
    detectBeat()
}

function detectBeat() {
    analyser.getByteFrequencyData(dataArray)
    const lowFreq = dataArray.slice(0, 30)
    const avg = lowFreq.reduce((a, b) => a + b, 0) / lowFreq.length

    if (avg > THRESHOLD && video.currentTime - lastSpawnTime > MIN_NOTE_GAP) {
        const color = colors[Math.floor(Math.random() * colors.length)]
        spawnNote(color)
        lastSpawnTime = video.currentTime
    }

    requestAnimationFrame(detectBeat)
}

function updateSpeed() {
    NOTE_SPEED += (targetSpeed - NOTE_SPEED) * 0.01;
    requestAnimationFrame(updateSpeed);
}

updateSpeed();

document.querySelector('input[type="file"]').addEventListener("change", e => {
    const file = e.target.files[0];
    if (!file) return;

    video.src = URL.createObjectURL(file);
    video.load();
    video.play();
    audioCtx.resume().then(setupAudio);

    game.style.opacity = "1";
});
