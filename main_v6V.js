/*************************************************
 * VanBerto e a Missão Internet Segura
 * Professora: Vanda Várzea
 *
 * Melhorias incluídas:
 * - “Sabias que…?” entre níveis (datas contextualizadas, PT-PT)
 *   Nível 1: onde e quando surgiu a Internet
 * - Ganhar vidas com ❤️ (máx. 5) apenas nos níveis 5, 8, 11, 13, 15
 * - +5 níveis (total 15)
 * - Dificuldade a aumentar com o nível (sobretudo a partir do 10)
 *
 * Correções incluídas:
 * - Malware com collider (evita atravessar plataformas)
 * - Plataformas sem colisão lateral (reduz “colar” na quina)
 * - Respawn: reset de toque + snap ao chão/plataforma
 *************************************************/

window.addEventListener("DOMContentLoaded", () => {
  // ===== DOM =====
  const startOverlay = document.getElementById("startOverlay");
  const howOverlay   = document.getElementById("howOverlay");
  const quizOverlay  = document.getElementById("quizOverlay");

  const btnStart     = document.getElementById("btnStart");
  const btnHow       = document.getElementById("btnHow");
  const btnCloseHow  = document.getElementById("btnCloseHow");
  const btnMute      = document.getElementById("btnMute");
  const btnPause     = document.getElementById("btnPause");
  const btnRestart   = document.getElementById("btnRestartLevel");

  const historyOverlay = document.getElementById("historyOverlay");

  const gameOverOverlay = document.getElementById("gameOverOverlay");
  const btnRetry        = document.getElementById("btnRetry");
  const btnExit         = document.getElementById("btnExit");

  const winOverlay      = document.getElementById("winOverlay");
  const confettiEl     = document.getElementById("confetti");


  function startConfetti(durationMs = 4500){
    if (!confettiEl) return;
    confettiEl.classList.remove("hidden");
    confettiEl.innerHTML = "";
    const emojis = ["🎉","✨","⭐","🎊","💫"];
    const count = 80;
    const vw = Math.max(320, window.innerWidth || 800);
    for (let i=0;i<count;i++){
      const s = document.createElement("span");
      s.textContent = emojis[i % emojis.length];
      const left = Math.random()*vw;
      const delay = Math.random()*0.8;
      const dur = 3.2 + Math.random()*2.0;
      s.style.left = left + "px";
      s.style.animationDuration = dur + "s";
      s.style.animationDelay = delay + "s";
      s.style.opacity = (0.8 + Math.random()*0.2).toFixed(2);
      confettiEl.appendChild(s);
    }
    setTimeout(stopConfetti, durationMs);
  }

  function stopConfetti(){
    if (!confettiEl) return;
    confettiEl.classList.add("hidden");
    confettiEl.innerHTML = "";
  }


  function showGameOver(){
    try { sceneRef.physics.pause(); } catch {}
    awaitingQuiz = true;
    touch.left = touch.right = touch.jump = false;
    try { player.setVelocity(0,0); } catch {}
    if (!muted) SFX.gameOver();
    gameOverOverlay.classList.remove("hidden");
  }

  function showWin(){
    try { sceneRef.physics.pause(); } catch {}
    awaitingQuiz = true;
    touch.left = touch.right = touch.jump = false;
    try { player.setVelocity(0,0); } catch {}

    // estatísticas simples
    const pct = quizStats.total ? Math.round((quizStats.correct / quizStats.total) * 100) : 0;
    if (winStats) winStats.innerHTML = `<strong>Pontos:</strong> ${score} &nbsp; | &nbsp; <strong>Acertos:</strong> ${pct}%`;
    if (winMsg) winMsg.textContent = "Parabéns! Queres jogar outra vez?";

    if (!muted) SFX.finalWin();
    startConfetti(5200);
    robotDance(sceneRef, () => winOverlay.classList.remove("hidden"));
  }


  const winStats        = document.getElementById("winStats");
  const winMsg          = document.getElementById("winMsg");
  const btnWinRestart   = document.getElementById("btnWinRestart");

  const historyText    = document.getElementById("historyText");
  const historySubtitle = document.getElementById("historySubtitle");
  const btnHistory     = document.getElementById("btnHistory");

  const quizQuestion = document.getElementById("quizQuestion");
  const quizAnswers  = document.getElementById("quizAnswers");
  const quizFeedback = document.getElementById("quizFeedback");
  const btnCloseQuiz = document.getElementById("btnCloseQuiz");

  // ===== Áudio (suave) =====
  let audioCtx = null;
  let muted = false;
  let highContrast = false;

  function ensureAudio() {
    if (muted) return;
    if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (audioCtx.state === "suspended") audioCtx.resume();
  }

  function beep({ freq = 440, dur = 0.08, type = "square", vol = 0.06, slideTo = null }) {
    if (muted) return;
    if (!audioCtx) return;

    const t0 = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);

    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  const SFX = {
    jump()  { beep({ freq: 520, dur: 0.08, type: "square",   vol: 0.06, slideTo: 660 }); },
    coin()  { beep({ freq: 900, dur: 0.06, type: "square",   vol: 0.055, slideTo: 1400 }); },
    hit()   { beep({ freq: 220, dur: 0.10, type: "sawtooth", vol: 0.055, slideTo: 160 }); setTimeout(() => beep({ freq: 140, dur: 0.14, type: "square", vol: 0.05, slideTo: 110 }), 120); },
    door()  { beep({ freq: 660, dur: 0.10, type: "triangle", vol: 0.055, slideTo: 990 }); },
    power() { beep({ freq: 330, dur: 0.10, type: "square",   vol: 0.055, slideTo: 880 }); },
    life()  { beep({ freq: 740, dur: 0.07, type: "triangle", vol: 0.055, slideTo: 1040 }); },
    win()   {
      beep({ freq: 523, dur: 0.07, type: "square", vol: 0.055, slideTo: 659 });
      setTimeout(() => beep({ freq: 659, dur: 0.07, type: "square", vol: 0.055, slideTo: 784 }), 90);
      setTimeout(() => beep({ freq: 784, dur: 0.10, type: "square", vol: 0.055, slideTo: 1046 }), 180);
    },
    gameOver() {
      // melodia curta “game over”
      const notes = [330, 262, 196];
      notes.forEach((n, i) => setTimeout(() => beep({ freq: n, dur: 0.18, type: "square", vol: 0.055, slideTo: n * 0.75 }), i * 220));
    },
    finalWin() {
      const notes = [523, 659, 784, 1046, 988, 784, 1046, 1318];
      notes.forEach((n, i) => setTimeout(() => beep({ freq: n, dur: i < 3 ? 0.08 : 0.10, type: "square", vol: 0.055, slideTo: n * 1.12 }), i * 95));
      setTimeout(() => beep({ freq: 1568, dur: 0.14, type: "triangle", vol: 0.055, slideTo: 1760 }), notes.length * 95 + 80);
    }
  };

  // ===== Guardar / carregar progresso =====
  const SAVE_KEY = "vanberto_save_v3";
  function saveGame() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({ muted, highContrast, currentLevel, score, lives }));
    } catch {}
  }
  function loadGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const d = JSON.parse(raw);
      if (typeof d.muted === "boolean") muted = d.muted;
      if (typeof d.highContrast === "boolean") highContrast = d.highContrast;
      document.body.classList.toggle("high-contrast", !!highContrast);
      // Mantemos apenas a preferência do som; o jogo começa sempre no Nível 1 com 0 pontos.
      
      return true;
    } catch {
      return false;
    }
  }


  // ===== Feedback visual (texto flutuante grande) =====
  const ITEM_FLOAT_COLORS = {
    shield: "#2563eb", // azul forte (proteção)
    heart:  "#16a34a", // verde vivo (vida)
    lock:   "#eab308", // amarelo
    eye:    "#a855f7", // roxo
    brain:  "#f97316"  // laranja
  };

  const PRAISE_MESSAGES = [
    "⭐ Excelente!",
    "🎉 Boa escolha!",
    "🔐 Estás a proteger os teus dados!",
    "👏 Muito bem!",
    "💪 Continua assim!"
  ];

  function pickPraise() {
    return PRAISE_MESSAGES[Math.floor(Math.random() * PRAISE_MESSAGES.length)];
  }

  function showFloat(scene, x, y, msg, color = "#0f172a") {
    const t = scene.add.text(x, y, msg, {
      fontSize: "26px",
      fontStyle: "900",
      color,
      stroke: "#ffffff",
      strokeThickness: 6
    }).setOrigin(0.5).setDepth(999);

    scene.tweens.add({
      targets: t,
      y: y - 42,
      alpha: 0,
      duration: 600,
      ease: "Sine.easeOut",
      onComplete: () => t.destroy()
    });
  }

  // ===== Estatísticas do quiz (medalhas) =====
  const quizStats = { total: 0, correct: 0, everWrong: false };
  const lastQuizPick = {}; // compatibilidade (já não é a principal)
  const usedQuizByLevel = {}; // { [levelIdx]: Set<number> }

  function resetQuizStats() {
    quizStats.total = 0;
    quizStats.correct = 0;
    quizStats.everWrong = false;
  }

  function pickQuizForLevel(levelIdx, theme) {
    const pool = (theme && QUIZ_BY_THEME[theme]) ? QUIZ_BY_THEME[theme] : null;
    if (!pool || pool.length === 0) {
      return { q: "Deves pedir ajuda quando algo parece estranho?", a: [{ t: "Sim.", ok: true }, { t: "Não.", ok: false }] };
    }

    if (!usedQuizByLevel[levelIdx]) usedQuizByLevel[levelIdx] = new Set();
    const used = usedQuizByLevel[levelIdx];

    // Se já usamos todas as perguntas deste tema (neste nível), reinicia o ciclo
    if (used.size >= pool.length) used.clear();

    // Escolhe uma pergunta ainda não usada
    let pick = Math.floor(Math.random() * pool.length);
    let guard = 0;
    while (used.has(pick) && guard < 50) {
      pick = Math.floor(Math.random() * pool.length);
      guard++;
    }
    used.add(pick);

    return pool[pick];
  }

  // ===== “Sabias que…?” (15 dicas) =====
    const HISTORY = [
    { title: "🛰️ Onde nasceu a Internet", text: "A Internet começou nos EUA, no final dos anos 60, com uma rede chamada ARPANET." },
    { title: "🪖 Uma necessidade militar", text: "Na altura havia tensão entre países. A ARPANET ajudava a comunicar e a enviar ficheiros de forma mais segura, para evitar espiões e falhas." },
    { title: "🛡️ Rede resistente", text: "A ideia era que a rede continuasse a funcionar mesmo que uma parte avariasse. Por isso tinha vários caminhos." },
    { title: "📦 Mensagens em pacotes", text: "A informação viajava em pequenos 'pacotes' que podiam seguir por caminhos diferentes e depois juntavam-se no destino." },
    { title: "📧 O primeiro e-mail", text: "Em 1971 surgiu o e-mail. Foi uma das primeiras formas populares de comunicar online." },
    { title: "🌍 A rede cresce", text: "Nos anos 80, mais universidades e países ligaram-se. A Internet começou a espalhar-se pelo mundo." },
    { title: "🌐 A Web (sites) aparece", text: "Em 1989/1991, Tim Berners-Lee criou a Web: sites e links para navegar mais facilmente." },
    { title: "🔎 Motores de busca", text: "Nos anos 90, os motores de busca ajudaram a encontrar informação rapidamente na Web." },
    { title: "🏠 Internet em casa", text: "Com o tempo, a Internet chegou às casas e tornou-se parte do dia a dia." },
    { title: "📱 Internet no bolso", text: "Hoje usamos a Internet no telemóvel em qualquer lugar: em casa, na escola ou na rua." },
    { title: "👥 Redes sociais", text: "As redes sociais aproximam pessoas, mas é importante pensar antes de publicar e proteger a privacidade." },
    { title: "🔐 Palavras-passe fortes", text: "Palavras-passe fortes protegem contas. Nunca partilhes a tua e usa combinações difíceis." },
    { title: "🕵️ Phishing", text: "Algumas mensagens tentam enganar-te para roubar dados. Se pedirem urgência ou códigos, desconfia." },
    { title: "📶 Wi-Fi público", text: "Em redes abertas, evita logins importantes e confirma se o site tem https." },
    { title: "🏁 Regra final", text: "Pensa antes de clicar. Se algo parece estranho, pára e pede ajuda a um adulto." }
  ];

let pausedByTeacher = false;

  function showHistory(levelIndex, onDone) {
    const entry = HISTORY[levelIndex] || HISTORY[0] || null;
    if (!entry) { onDone?.(); return; }

    awaitingStory = true;
    historyText.textContent = entry.text;
    if (historySubtitle) historySubtitle.innerHTML = `<strong>${entry.title}</strong>`;
    historyOverlay.classList.remove("hidden");
    if (sceneRef) sceneRef.physics.pause();

    btnHistory.onclick = () => {
      historyOverlay.classList.add("hidden");
      awaitingStory = false;

      // primeiro avança o jogo/nível
      onDone?.();

      // depois retoma a física (se não estiver em pausa do professor e o ecrã inicial estiver fechado)
      if (sceneRef && !pausedByTeacher && startOverlay.classList.contains("hidden")) {
        sceneRef.physics.resume();
      }
    };
  }

  // ===== UI =====
  btnMute.onclick = () => {
    muted = !muted;
    btnMute.textContent = muted ? "🔇 Som: OFF" : "🔊 Som: ON";
    if (!muted) ensureAudio();
    if (!muted) SFX.coin();
    saveGame();
  };

  // Game Over
  if (btnRetry){
    btnRetry.onclick = () => {
      gameOverOverlay.classList.add("hidden");
      lives = 3;
      score = 0;
      resetQuizStats();
      Object.keys(usedQuizByLevel).forEach(k => usedQuizByLevel[k].clear?.());
      currentLevel = 0;
      loadLevel(sceneRef, 0);
      sceneRef.physics.resume();
    };
  }
  if (btnExit){
    btnExit.onclick = () => {
      gameOverOverlay.classList.add("hidden");
      try { sceneRef.physics.pause(); } catch {}
      startOverlay.classList.remove("hidden");
    };
  }

  // Vitória
  if (btnWinRestart){
    btnWinRestart.onclick = () => {
      winOverlay.classList.add("hidden");
      stopConfetti();
      lives = 3;
      score = 0;
      resetQuizStats();
      Object.keys(usedQuizByLevel).forEach(k => usedQuizByLevel[k].clear?.());
      currentLevel = 0;
      loadLevel(sceneRef, 0);
      try { sceneRef.physics.pause(); } catch {}
      startOverlay.classList.remove("hidden");
    };
  }



  btnHow.onclick = () => howOverlay.classList.remove("hidden");
  btnCloseHow.onclick = () => howOverlay.classList.add("hidden");

// 🌗 Alto contraste (sem botões no mobile): tecla H (guarda preferência)
window.addEventListener("keydown", (e) => {
  if (e.key && e.key.toLowerCase() === "h") {
    highContrast = !highContrast;
    document.body.classList.toggle("high-contrast", highContrast);
    saveGame();
    if (tipText) tipText.setText(highContrast ? "🌗 Alto contraste: ON" : "🌗 Alto contraste: OFF");
  }
});


  btnStart.onclick = () => {
    ensureAudio();
    SFX.coin();

    // ✅ Começar sempre do início
    currentLevel = 0;
    score = 0;
    lives = 3;
    quizStats.total = 0;
    quizStats.correct = 0;
    quizStats.everWrong = false;

    // Atualizar HUD já (para não ficar com valores antigos)
    if (scoreText) scoreText.setText(`⭐ Pontos: ${score}`);
    if (lifeText)  lifeText.setText(`❤️ Vidas: ${lives}`);

    // Se existia gravação antiga, limpamos (evita voltar com pontos/nível antigos)
    try { localStorage.removeItem(SAVE_KEY); } catch {}

    startOverlay.classList.add("hidden");

    // Carrega mesmo o nível 1 e mostra o “Sabias que…?” inicial
    if (sceneRef) {
      loadLevel(sceneRef, 0);
      showHistory(0, () => {});
      saveGame();
    }
  };


  function robotDance(scene, done){
    if (!player || !scene) { done?.(); return; }
    const t1 = scene.tweens.add({ targets: player, angle: { from: -12, to: 12 }, duration: 130, yoyo: true, repeat: 22 });
    const t2 = scene.tweens.add({ targets: player, y: player.y - 10, duration: 220, yoyo: true, repeat: 10 });
    scene.time.delayedCall(4200, () => {
      try { t1.stop(); t2.stop(); } catch {}
      player.setAngle(0);
      done?.();
    });
  }

  // ===== Temas =====
  const THEMES = [
    { skyTop: 0x93c5fd, skyBot: 0xe0f2fe, ground: 0x0b1220, accent: 0x38bdf8, door: 0x16a34a, malware: 0xef4444 },
    { skyTop: 0xfde68a, skyBot: 0xffedd5, ground: 0x111827, accent: 0xf97316, door: 0x2563eb, malware: 0xdc2626 },
    { skyTop: 0xa7f3d0, skyBot: 0xecfeff, ground: 0x0b1220, accent: 0x14b8a6, door: 0x0ea5e9, malware: 0xbe123c },
    { skyTop: 0xe9d5ff, skyBot: 0xf5f3ff, ground: 0x111827, accent: 0xa855f7, door: 0x16a34a, malware: 0xf97316 },
    { skyTop: 0xfecaca, skyBot: 0xfff7ed, ground: 0x0b1220, accent: 0xfb7185, door: 0x22c55e, malware: 0x7c3aed },
    { skyTop: 0xbfdbfe, skyBot: 0xeff6ff, ground: 0x111827, accent: 0x60a5fa, door: 0x84cc16, malware: 0xef4444 },
    { skyTop: 0x99f6e4, skyBot: 0xf0fdfa, ground: 0x0b1220, accent: 0x06b6d4, door: 0xf59e0b, malware: 0xb91c1c },
    { skyTop: 0xfbcfe8, skyBot: 0xfff1f2, ground: 0x111827, accent: 0xec4899, door: 0x0ea5e9, malware: 0x991b1b },
    { skyTop: 0xd9f99d, skyBot: 0xf7fee7, ground: 0x0b1220, accent: 0x22c55e, door: 0x7c3aed, malware: 0xdc2626 },
    { skyTop: 0xc7d2fe, skyBot: 0xeff6ff, ground: 0x111827, accent: 0x6366f1, door: 0xf97316, malware: 0xef4444 }
  ];

  // ===== Perguntas =====
  // ===== Dicas rápidas (aparecem quando a resposta está errada) =====
  const QUIZ_TIPS = {
    internet: "A tua palavra-passe é privada. Não a partilhes com ninguém.",
    passwords: "Usa palavras-passe difíceis e diferentes em cada conta.",
    links: "Se um link parecer estranho, não cliques. Confirma com um adulto.",
    dados: "Nome, morada e foto são dados pessoais. Não partilhes online.",
    comportamento: "Se alguém for mau contigo online, bloqueia e pede ajuda.",
    downloads: "Faz downloads só de sites confiáveis e com ajuda de um adulto.",
    privacidade: "Perfis privados protegem as tuas informações.",
    simbolos: "O cadeado 🔒 ajuda, mas mesmo assim deves ter cuidado com o que partilhas.",
    mensagens: "Mensagens estranhas podem ser enganos. Não respondas e pede ajuda.",
    cidadania: "Antes de publicar, pensa: é seguro e respeitoso?",
    wifi: "Em Wi‑Fi público evita dados sensíveis e confirma se é https/🔒.",
    updates: "Atualizações corrigem falhas e melhoram a segurança.",
    rgpd: "Dados pessoais são informações que identificam uma pessoa. Protege-os.",
    deepfakes: "Vídeos e imagens podem ser falsos. Confirma fontes e pede ajuda.",
    final: "Pensa antes de clicar e pede ajuda quando algo parece estranho."
  };

  const QUIZ_BY_THEME = {
    internet: [
      { q: "O que deves fazer antes de criar uma conta num site novo?", a: [{ t: "Pedir ajuda a um adulto e ler com atenção.", ok: true }, { t: "Carregar em aceitar tudo sem olhar.", ok: false }] },
      { q: "Se alguém te pedir a palavra-passe num jogo online, deves…", a: [{ t: "Dizer não e contar a um adulto.", ok: true }, { t: "Enviar para ganhar vantagens.", ok: false }] },
      { q: "Na Internet, as pessoas são sempre quem dizem ser?", a: [{ t: "Nem sempre. Devemos ter cuidado.", ok: true }, { t: "Sim, é impossível mentir.", ok: false }] },
      { q: "Qual é a melhor regra para usar a Internet em segurança?", a: [{ t: "Pensa antes de clicar e pede ajuda se tiveres dúvidas.", ok: true }, { t: "Clica rápido para não perderes nada.", ok: false }] },
    ],
    passwords: [
      { q: "Uma palavra‑passe forte costuma ter…", a: [{ t: "Letras, números e símbolos.", ok: true }, { t: "Só o teu nome.", ok: false }] },
      { q: "Qual destas palavras‑passe é melhor?", a: [{ t: "S0l!Az0r3s#9", ok: true }, { t: "1234", ok: false }] },
      { q: "Se usares a mesma palavra‑passe em tudo, o risco é…", a: [{ t: "Se uma conta for roubada, as outras também podem.", ok: true }, { t: "Não há risco nenhum.", ok: false }] },
      { q: "Deves escrever a palavra‑passe num papel visível?", a: [{ t: "Não. Guarda-a num sítio seguro com ajuda de um adulto.", ok: true }, { t: "Sim, assim toda a gente vê.", ok: false }] },
    ],
    links: [
      { q: "Antes de clicar num link, deves…", a: [{ t: "Verificar se parece verdadeiro e pedir ajuda se for estranho.", ok: true }, { t: "Clicar logo.", ok: false }] },
      { q: "Um link pode levar-te para…", a: [{ t: "Um site falso para roubar dados.", ok: true }, { t: "Sempre um site seguro.", ok: false }] },
      { q: "Se uma mensagem diz 'É URGENTE! clica já!', deves…", a: [{ t: "Parar, desconfiar e confirmar com um adulto.", ok: true }, { t: "Clicar depressa.", ok: false }] },
      { q: "Qual é um sinal de site mais seguro?", a: [{ t: "https e/ou cadeado 🔒 (mas mesmo assim com cuidado).", ok: true }, { t: "Qualquer site é igual.", ok: false }] },
    ],
    dados: [
      { q: "Qual destes é um dado pessoal?", a: [{ t: "Morada.", ok: true }, { t: "Cor favorita.", ok: false }] },
      { q: "Pediram-te uma foto e a escola onde estudas. Deves…", a: [{ t: "Não partilhar e pedir ajuda.", ok: true }, { t: "Enviar para fazer amigos.", ok: false }] },
      { q: "Os dados pessoais servem para…", a: [{ t: "Identificar uma pessoa.", ok: true }, { t: "Escolher jogos.", ok: false }] },
      { q: "Um desconhecido pede o teu número. O melhor é…", a: [{ t: "Não dar e falar com um adulto.", ok: true }, { t: "Dar para ser simpático.", ok: false }] },
    ],
    comportamento: [
      { q: "Se alguém te gozar ou ofender online, deves…", a: [{ t: "Bloquear, guardar prova e pedir ajuda.", ok: true }, { t: "Responder com insultos.", ok: false }] },
      { q: "Partilhar uma foto de um colega sem pedir pode…", a: [{ t: "Ser desrespeitoso e causar problemas.", ok: true }, { t: "Ser sempre divertido.", ok: false }] },
      { q: "A melhor forma de seres um bom cidadão digital é…", a: [{ t: "Respeitar os outros e pensar antes de publicar.", ok: true }, { t: "Dizer tudo o que te apetece.", ok: false }] },
      { q: "Se vires bullying online, podes…", a: [{ t: "Ajudar pedindo ajuda a um adulto e não alimentar a discussão.", ok: true }, { t: "Rir e partilhar.", ok: false }] },
    ],
    downloads: [
      { q: "Antes de descarregar um jogo/aplicação, deves…", a: [{ t: "Confirmar se é um site/loja confiável com um adulto.", ok: true }, { t: "Descarregar de qualquer anúncio.", ok: false }] },
      { q: "Um download pode trazer…", a: [{ t: "Vírus/malware.", ok: true }, { t: "Só coisas boas.", ok: false }] },
      { q: "Se aparecer 'Instala já para ganhar prémio', deves…", a: [{ t: "Desconfiar e fechar.", ok: true }, { t: "Instalar imediatamente.", ok: false }] },
      { q: "Qual é uma boa regra?", a: [{ t: "Só instalar com permissão e de fontes confiáveis.", ok: true }, { t: "Instalar tudo para testar.", ok: false }] },
    ],
    privacidade: [
      { q: "Um perfil privado serve para…", a: [{ t: "Limitar quem vê as tuas coisas.", ok: true }, { t: "Mostrar tudo a toda a gente.", ok: false }] },
      { q: "Quem deve ver as tuas fotos pessoais?", a: [{ t: "Pessoas de confiança (família/amigos) com regras.", ok: true }, { t: "Qualquer pessoa.", ok: false }] },
      { q: "Se uma app pede acesso a tudo (câmara, microfone, contactos)…", a: [{ t: "Deves pensar e pedir ajuda antes de aceitar.", ok: true }, { t: "Aceitar sempre.", ok: false }] },
      { q: "Partilhar a tua localização em tempo real é…", a: [{ t: "Arriscado. Só com cuidado e com um adulto.", ok: true }, { t: "Sempre seguro.", ok: false }] },
    ],
    simbolos: [
      { q: "O cadeado 🔒 no site quer dizer que…", a: [{ t: "A ligação é mais segura (https).", ok: true }, { t: "O site é sempre perfeito.", ok: false }] },
      { q: "Mesmo com 🔒, deves…", a: [{ t: "Continuar a pensar no que partilhas.", ok: true }, { t: "Partilhar dados sem medo.", ok: false }] },
      { q: "Se o site não tem https, o melhor é…", a: [{ t: "Ter cuidado e evitar dados pessoais.", ok: true }, { t: "Pôr a palavra‑passe na mesma.", ok: false }] },
      { q: "Um sinal de alerta num site é…", a: [{ t: "Muitos pop‑ups e pedidos estranhos.", ok: true }, { t: "Texto normal e claro.", ok: false }] },
    ],
    mensagens: [
      { q: "Recebeste uma mensagem de um desconhecido. Deves…", a: [{ t: "Não responder e pedir ajuda.", ok: true }, { t: "Responder para ser educado.", ok: false }] },
      { q: "Se te pedirem códigos (SMS/2FA) por mensagem, isso pode ser…", a: [{ t: "Tentativa de roubo de conta.", ok: true }, { t: "Uma coisa normal.", ok: false }] },
      { q: "Uma mensagem a pedir dinheiro em teu nome pode ser…", a: [{ t: "Burla/conta roubada.", ok: true }, { t: "Sempre verdadeira.", ok: false }] },
      { q: "A melhor regra para mensagens estranhas é…", a: [{ t: "Parar, não clicar e pedir ajuda.", ok: true }, { t: "Clicar para ver.", ok: false }] },
    ],
    cidadania: [
      { q: "Antes de publicar, deves pensar…", a: [{ t: "Se é seguro, verdadeiro e respeitoso.", ok: true }, { t: "Se vai dar likes.", ok: false }] },
      { q: "Se partilhas uma notícia, o melhor é…", a: [{ t: "Confirmar se é verdadeira.", ok: true }, { t: "Partilhar logo.", ok: false }] },
      { q: "Um comentário respeitoso é…", a: [{ t: "Educado mesmo quando discordas.", ok: true }, { t: "Ofensivo para ganhar.", ok: false }] },
      { q: "Se fizeres um erro online, podes…", a: [{ t: "Apagar, pedir desculpa e aprender.", ok: true }, { t: "Continuar a gozar.", ok: false }] },
    ],
    wifi: [
      { q: "Num Wi‑Fi público, o melhor é…", a: [{ t: "Evitar palavras‑passe e dados sensíveis.", ok: true }, { t: "Fazer compras e pôr cartões.", ok: false }] },
      { q: "Se o Wi‑Fi chama-se 'FREE WIFI!!!', deves…", a: [{ t: "Desconfiar e pedir ajuda.", ok: true }, { t: "Ligar sempre.", ok: false }] },
      { q: "Quando usas Wi‑Fi público, procura…", a: [{ t: "Sites https/🔒 e cuidado extra.", ok: true }, { t: "Qualquer coisa serve.", ok: false }] },
      { q: "Se a ligação falha e pede para instalar algo…", a: [{ t: "Não instalar e pedir ajuda.", ok: true }, { t: "Instalar para funcionar.", ok: false }] },
    ],
    updates: [
      { q: "Atualizações servem para…", a: [{ t: "Corrigir falhas e melhorar segurança.", ok: true }, { t: "Estragar o telemóvel.", ok: false }] },
      { q: "Quando aparece 'Atualizar', deves…", a: [{ t: "Atualizar com ajuda de um adulto.", ok: true }, { t: "Ignorar sempre.", ok: false }] },
      { q: "Apps desatualizadas podem…", a: [{ t: "Ter falhas que os maus aproveitam.", ok: true }, { t: "Ser sempre seguras.", ok: false }] },
      { q: "Uma boa rotina é…", a: [{ t: "Atualizar e reiniciar quando preciso.", ok: true }, { t: "Nunca mexer.", ok: false }] },
    ],
    rgpd: [
      { q: "RGPD tem a ver com…", a: [{ t: "Proteção de dados pessoais.", ok: true }, { t: "Jogos de computador.", ok: false }] },
      { q: "Um dado pessoal é…", a: [{ t: "Algo que identifica uma pessoa.", ok: true }, { t: "Uma cor preferida.", ok: false }] },
      { q: "Se um site pede dados sem necessidade, deves…", a: [{ t: "Dar só o mínimo e pedir ajuda.", ok: true }, { t: "Dar tudo para entrar.", ok: false }] },
      { q: "Tens direito a…", a: [{ t: "Privacidade e proteção dos teus dados.", ok: true }, { t: "Que publiquem tudo sobre ti.", ok: false }] },
    ],
    deepfakes: [
      { q: "Um vídeo pode ser falso (deepfake). O melhor é…", a: [{ t: "Confirmar fontes e pedir ajuda.", ok: true }, { t: "Acreditar sempre.", ok: false }] },
      { q: "Se vês uma imagem muito estranha de alguém conhecido, podes…", a: [{ t: "Duvidar e verificar antes de partilhar.", ok: true }, { t: "Partilhar logo.", ok: false }] },
      { q: "Deepfakes podem ser usados para…", a: [{ t: "Enganar as pessoas.", ok: true }, { t: "Só fazer piadas.", ok: false }] },
      { q: "A regra de ouro é…", a: [{ t: "Verificar antes de acreditar/partilhar.", ok: true }, { t: "Partilhar para ser o primeiro.", ok: false }] },
    ],
    final: [
      { q: "Qual é a melhor regra final?", a: [{ t: "Pensa antes de clicar e pede ajuda.", ok: true }, { t: "Clica em tudo.", ok: false }] },
      { q: "Se algo te deixa desconfortável online, deves…", a: [{ t: "Parar e falar com um adulto.", ok: true }, { t: "Continuar para não parecer fraco.", ok: false }] },
      { q: "Um bom cidadão digital é alguém que…", a: [{ t: "Protege dados e respeita os outros.", ok: true }, { t: "Partilha tudo.", ok: false }] },
      { q: "Para manter a conta segura, deves…", a: [{ t: "Usar palavras‑passe fortes e não partilhar códigos.", ok: true }, { t: "Usar 1234 e dizer a amigos.", ok: false }] },
    ],
  };

  // ===== Levels (15) =====
  // ❤️ só nos níveis: 5, 8, 11, 13, 15
  const LEVELS = [
    {
      name: "Nível 1 — Internet Segura",
      theme: 0, quizTheme: "internet", worldW: 2600,
      spawn: { x: 120, y: 460 }, doorX: 2100,
      platforms: [
        { x: 450,  y: 520, w: 900, h: 40 },
        { x: 1040, y: 450, w: 300, h: 26 },
        { x: 1380, y: 380, w: 270, h: 26 },
        { x: 1700, y: 310, w: 240, h: 26 },
        { x: 2050, y: 520, w: 900, h: 40 }
      ],
      items: [
        { x: 1040, y: 400, kind: "shield" },
        { x: 1380, y: 330, kind: "lock" },
        { x: 1700, y: 260, kind: "eye" }
      ],
      malwares: [
        { x: 1240, y: 480, vx: 130 },
        { x: 1960, y: 480, vx: -150 }
      ]
    },
    {
      name: "Nível 2 — Palavras-passe Fortes",
      theme: 1, quizTheme: "passwords", worldW: 2800,
      spawn: { x: 120, y: 460 }, doorX: 2350,
      platforms: [
        { x: 520,  y: 520, w: 980, h: 40 },
        { x: 900,  y: 450, w: 240, h: 26 },
        { x: 1180, y: 380, w: 240, h: 26 },
        { x: 1460, y: 310, w: 240, h: 26 },
        { x: 1740, y: 380, w: 240, h: 26 },
        { x: 2020, y: 450, w: 240, h: 26 },
        { x: 2380, y: 520, w: 980, h: 40 }
      ],
      items: [
        { x: 900,  y: 400, kind: "brain" },
        { x: 1460, y: 260, kind: "shield" },
        { x: 2020, y: 400, kind: "lock" }
      ],
      malwares: [
        { x: 1320, y: 480, vx: 170 },
        { x: 2140, y: 480, vx: -190 }
      ]
    },
    {
      name: "Nível 3 — Links e Sites Seguros",
      theme: 2, quizTheme: "links", worldW: 2900,
      spawn: { x: 120, y: 460 }, doorX: 2500,
      platforms: [
        { x: 520,  y: 520, w: 1040, h: 40 },
        { x: 840,  y: 460, w: 240, h: 26 },
        { x: 1180, y: 390, w: 240, h: 26 },
        { x: 1520, y: 320, w: 240, h: 26 },
        { x: 1860, y: 390, w: 240, h: 26 },
        { x: 2200, y: 460, w: 240, h: 26 },
        { x: 2480, y: 520, w: 1040, h: 40 }
      ],
      items: [
        { x: 840,  y: 410, kind: "eye" },
        { x: 1520, y: 270, kind: "lock" },
        { x: 1860, y: 340, kind: "shield" },
        { x: 2200, y: 410, kind: "brain" }
      ],
      malwares: [
        { x: 1040, y: 480, vx: 210 },
        { x: 1980, y: 480, vx: -210 }
      ],
      extraMid: true
    },
    {
      name: "Nível 4 — Dados Pessoais",
      theme: 3, quizTheme: "dados", worldW: 3000,
      spawn: { x: 120, y: 460 }, doorX: 2660,
      platforms: [
        { x: 260,  y: 520, w: 520, h: 40 },
        { x: 720,  y: 480, w: 220, h: 26 },
        { x: 1020, y: 420, w: 240, h: 26 },
        { x: 1340, y: 360, w: 240, h: 26 },
        { x: 1660, y: 420, w: 240, h: 26 },
        { x: 1980, y: 480, w: 220, h: 26 },
        { x: 2440, y: 520, w: 920, h: 40 }
      ],
      items: [
        { x: 720,  y: 430, kind: "lock" },
        { x: 1340, y: 310, kind: "shield" },
        { x: 1980, y: 430, kind: "eye" }
      ],
      malwares: [
        { x: 520,  y: 480, vx: 150 },
        { x: 1580, y: 480, vx: -170 },
        { x: 2540, y: 480, vx: -140 }
      ],
      extraMid: true
    },
    {
      name: "Nível 5 — Comportamento Online",
      theme: 4, quizTheme: "comportamento", worldW: 2800,
      spawn: { x: 120, y: 460 }, doorX: 2400,
      platforms: [
        { x: 520,  y: 520, w: 1040, h: 40 },
        { x: 980,  y: 430, w: 220, h: 26 },
        { x: 1240, y: 350, w: 220, h: 26 },
        { x: 1500, y: 430, w: 220, h: 26 },
        { x: 1760, y: 350, w: 220, h: 26 },
        { x: 2020, y: 430, w: 220, h: 26 },
        { x: 2340, y: 520, w: 1040, h: 40 }
      ],
      items: [
        { x: 980,  y: 380, kind: "brain" },
        { x: 1240, y: 300, kind: "lock" },
        { x: 1760, y: 300, kind: "shield" },
        { x: 2020, y: 380, kind: "eye" },
        { x: 560,  y: 470, kind: "heart" }
      ],
      malwares: [
        { x: 1120, y: 480, vx: 220 },
        { x: 1880, y: 480, vx: -220 }
      ],
      extraMid: true
    },
    {
      name: "Nível 6 — Downloads Seguros",
      theme: 5, quizTheme: "downloads", worldW: 3200,
      spawn: { x: 120, y: 460 }, doorX: 2860,
      platforms: [
        { x: 520,  y: 520, w: 1040, h: 40 },
        { x: 940,  y: 420, w: 220, h: 26 },
        { x: 1220, y: 320, w: 220, h: 26 },
        { x: 1560, y: 420, w: 220, h: 26 },
        { x: 1880, y: 320, w: 220, h: 26 },
        { x: 2220, y: 420, w: 220, h: 26 },
        { x: 2580, y: 520, w: 1200, h: 40 }
      ],
      items: [
        { x: 940,  y: 370, kind: "lock" },
        { x: 1220, y: 270, kind: "eye" },
        { x: 1880, y: 270, kind: "brain" },
        { x: 2220, y: 370, kind: "shield" }
      ],
      malwares: [
        { x: 700,  y: 480, vx: 180 },
        { x: 1720, y: 480, vx: -200 },
        { x: 2700, y: 480, vx: -170 }
      ],
      extraMid: true
    },
    {
      name: "Nível 7 — Perfis e Privacidade",
      theme: 6, quizTheme: "privacidade", worldW: 3000,
      spawn: { x: 120, y: 460 }, doorX: 2620,
      platforms: [
        { x: 320,  y: 520, w: 640, h: 40 },
        { x: 980,  y: 460, w: 260, h: 26 },
        { x: 1380, y: 380, w: 260, h: 26 },
        { x: 1780, y: 460, w: 260, h: 26 },
        { x: 2200, y: 380, w: 260, h: 26 },
        { x: 2520, y: 520, w: 960, h: 40 }
      ],
      items: [
        { x: 980,  y: 410, kind: "shield" },
        { x: 1380, y: 330, kind: "eye" },
        { x: 2200, y: 330, kind: "lock" }
      ],
      malwares: [
        { x: 500,  y: 480, vx: 190 },
        { x: 1600, y: 480, vx: -220 },
        { x: 2480, y: 480, vx: -210 }
      ],
      extraMid: true
    },
    {
      name: "Nível 8 — Símbolos de Segurança",
      theme: 7, quizTheme: "simbolos", worldW: 3200,
      spawn: { x: 120, y: 460 }, doorX: 2900,
      platforms: [
        { x: 560,  y: 520, w: 1120, h: 40 },
        { x: 1000, y: 450, w: 260, h: 26 },
        { x: 1320, y: 450, w: 260, h: 26 },
        { x: 1640, y: 380, w: 260, h: 26 },
        { x: 1960, y: 380, w: 260, h: 26 },
        { x: 2300, y: 450, w: 260, h: 26 },
        { x: 2620, y: 450, w: 260, h: 26 },
        { x: 2780, y: 520, w: 920, h: 40 }
      ],
      items: [
        { x: 1000, y: 400, kind: "brain" },
        { x: 1640, y: 330, kind: "lock" },
        { x: 2300, y: 400, kind: "eye" },
        { x: 2620, y: 400, kind: "shield" },
        { x: 720,  y: 470, kind: "heart" }
      ],
      malwares: [
        { x: 820,  y: 480, vx: 210 },
        { x: 1820, y: 480, vx: -210 },
        { x: 2520, y: 480, vx: 220 }
      ],
      extraMid: true
    },
    {
      name: "Nível 9 — Mensagens Suspeitas",
      theme: 8, quizTheme: "mensagens", worldW: 3000,
      spawn: { x: 120, y: 460 }, doorX: 2700,
      platforms: [
        { x: 420,  y: 520, w: 840, h: 40 },
        { x: 980,  y: 420, w: 240, h: 26 },
        { x: 1280, y: 330, w: 240, h: 26 },
        { x: 1580, y: 260, w: 240, h: 26 },
        { x: 1880, y: 330, w: 240, h: 26 },
        { x: 2180, y: 420, w: 240, h: 26 },
        { x: 2540, y: 520, w: 920, h: 40 }
      ],
      items: [
        { x: 980,  y: 370, kind: "eye" },
        { x: 1580, y: 210, kind: "shield" },
        { x: 2180, y: 370, kind: "lock" }
      ],
      malwares: [
        { x: 620,  y: 480, vx: 190 },
        { x: 1460, y: 480, vx: -210 },
        { x: 2380, y: 480, vx: 200 }
      ],
      extraMid: true
    },
    {
      name: "Nível 10 — Cidadania Digital!",
      theme: 9, quizTheme: "cidadania", worldW: 3200,
      spawn: { x: 120, y: 460 }, doorX: 2920,
      platforms: [
        { x: 420,  y: 520, w: 840, h: 40 },
        { x: 900,  y: 450, w: 240, h: 26 },
        { x: 1240, y: 360, w: 240, h: 26 },
        { x: 1580, y: 270, w: 240, h: 26 },
        { x: 1920, y: 360, w: 240, h: 26 },
        { x: 2260, y: 450, w: 240, h: 26 },
        { x: 2600, y: 520, w: 1120, h: 40 }
      ],
      items: [
        { x: 900,  y: 400, kind: "brain" },
        { x: 1240, y: 310, kind: "eye" },
        { x: 1580, y: 220, kind: "lock" },
        { x: 1920, y: 310, kind: "shield" },
        { x: 2260, y: 400, kind: "brain" }
      ],
      malwares: [
        { x: 560,  y: 480, vx: 210 },
        { x: 1360, y: 480, vx: -230 },
        { x: 2040, y: 480, vx: 230 },
        { x: 2800, y: 480, vx: -220 }
      ],
      extraMid: true
    },

    // --- +5 níveis (mais difíceis, sobretudo após o 10) ---
    {
      name: "Nível 11 — Wi-Fi Público",
      theme: 0, quizTheme: "wifi", worldW: 3000,
      spawn: { x: 120, y: 460 }, doorX: 2700,
      platforms: [
        { x: 420,  y: 520, w: 840, h: 40 },
        { x: 980,  y: 460, w: 220, h: 26 },
        { x: 1280, y: 400, w: 210, h: 26 },
        { x: 1580, y: 340, w: 190, h: 26 },
        { x: 1860, y: 400, w: 210, h: 26 },
        { x: 2140, y: 460, w: 220, h: 26 },
        { x: 2520, y: 520, w: 960, h: 40 }
      ],
      items: [
        { x: 980,  y: 410, kind: "lock" },
        { x: 1580, y: 290, kind: "eye" },
        { x: 2140, y: 410, kind: "shield" },
        { x: 560,  y: 470, kind: "heart" }
      ],
      malwares: [
        { x: 700,  y: 480, vx: 220 },
        { x: 1460, y: 480, vx: -235 },
        { x: 2380, y: 480, vx: 235 }
      ],
      extraMid: true
    },
    {
      name: "Nível 12 — Atualizações e Segurança",
      theme: 1, quizTheme: "updates", worldW: 3200,
      spawn: { x: 120, y: 460 }, doorX: 2920,
      platforms: [
        { x: 520,  y: 520, w: 1040, h: 40 },
        { x: 940,  y: 440, w: 190, h: 26 },
        { x: 1220, y: 360, w: 190, h: 26 },
        { x: 1500, y: 440, w: 190, h: 26 },
        { x: 1780, y: 360, w: 190, h: 26 },
        { x: 2060, y: 440, w: 190, h: 26 },
        { x: 2500, y: 520, w: 1200, h: 40 }
      ],
      items: [
        { x: 940,  y: 390, kind: "brain" },
        { x: 1220, y: 310, kind: "lock" },
        { x: 1780, y: 310, kind: "eye" },
        { x: 2060, y: 390, kind: "shield" }
      ],
      malwares: [
        { x: 720,  y: 480, vx: 235 },
        { x: 1640, y: 480, vx: -250 },
        { x: 2780, y: 480, vx: -245 }
      ],
      extraMid: true
    },
    {
      name: "Nível 13 — Dados e RGPD",
      theme: 2, quizTheme: "rgpd", worldW: 3200,
      spawn: { x: 120, y: 460 }, doorX: 2900,
      platforms: [
        { x: 360,  y: 520, w: 720, h: 40 },
        { x: 980,  y: 470, w: 210, h: 26 },
        { x: 1280, y: 420, w: 200, h: 26 },
        { x: 1580, y: 370, w: 190, h: 26 },
        { x: 1880, y: 320, w: 190, h: 26 },
        { x: 2180, y: 370, w: 190, h: 26 },
        { x: 2480, y: 420, w: 200, h: 26 },
        { x: 2780, y: 520, w: 920, h: 40 }
      ],
      items: [
        { x: 980,  y: 420, kind: "lock" },
        { x: 1580, y: 320, kind: "eye" },
        { x: 1880, y: 270, kind: "brain" },
        { x: 2480, y: 370, kind: "shield" },
        { x: 560,  y: 470, kind: "heart" }
      ],
      malwares: [
        { x: 600,  y: 480, vx: 245 },
        { x: 1400, y: 480, vx: -260 },
        { x: 2240, y: 480, vx: 260 }
      ],
      extraMid: true
    },
    {
      name: "Nível 14 — Deepfakes e Verificação",
      theme: 3, quizTheme: "deepfakes", worldW: 3400,
      spawn: { x: 120, y: 460 }, doorX: 3120,
      platforms: [
        { x: 520,  y: 520, w: 1040, h: 40 },
        { x: 1040, y: 440, w: 170, h: 26 },
        { x: 1320, y: 360, w: 170, h: 26 },
        { x: 1600, y: 280, w: 170, h: 26 },
        { x: 1880, y: 360, w: 170, h: 26 },
        { x: 2160, y: 440, w: 170, h: 26 },
        { x: 2440, y: 360, w: 170, h: 26 },
        { x: 2720, y: 440, w: 170, h: 26 },
        { x: 3000, y: 520, w: 1200, h: 40 }
      ],
      items: [
        { x: 1040, y: 390, kind: "eye" },
        { x: 1600, y: 230, kind: "lock" },
        { x: 2440, y: 310, kind: "brain" },
        { x: 2720, y: 390, kind: "shield" }
      ],
      malwares: [
        { x: 820,  y: 480, vx: 260 },
        { x: 1720, y: 480, vx: -270 },
        { x: 2600, y: 480, vx: 270 },
        { x: 3180, y: 480, vx: -260 }
      ],
      extraMid: true
    },
    {
      name: "Nível 15 — Missão Final!",
      theme: 4, quizTheme: "final", worldW: 3600,
      spawn: { x: 120, y: 460 }, doorX: 3320,
      platforms: [
        { x: 520,  y: 520, w: 1040, h: 40 },
        { x: 980,  y: 450, w: 190, h: 26 },
        { x: 1260, y: 380, w: 180, h: 26 },
        { x: 1540, y: 310, w: 180, h: 26 },
        { x: 1820, y: 380, w: 180, h: 26 },
        { x: 2100, y: 450, w: 180, h: 26 },
        { x: 2380, y: 380, w: 180, h: 26 },
        { x: 2660, y: 310, w: 180, h: 26 },
        { x: 2940, y: 450, w: 190, h: 26 },
        { x: 3220, y: 520, w: 1200, h: 40 }
      ],
      items: [
        { x: 980,  y: 400, kind: "brain" },
        { x: 1540, y: 260, kind: "eye" },
        { x: 2100, y: 400, kind: "lock" },
        { x: 2660, y: 260, kind: "shield" },
        { x: 560,  y: 470, kind: "heart" }
      ],
      malwares: [
        { x: 740,  y: 480, vx: 275 },
        { x: 1440, y: 480, vx: -285 },
        { x: 2120, y: 480, vx: 285 },
        { x: 2840, y: 480, vx: -280 },
        { x: 3360, y: 480, vx: -275 }
      ],
      extraMid: true
    }
  ];

  // ===== Phaser =====
  let sceneRef = null;
  let currentLevel = 0;

  let bgGraphics = null;
  let clouds = [];
  let groundStrip = null;

  let player, platforms, itemsGroup, malwareGroup, door;
  let cursors, keySpace;

  let hudText, scoreText, lifeText, tipText;
  let progressBg, progressFill;
  let score = 0;
  let lives = 3;
  const MAX_LIVES = 5;

  let touch = { left:false, right:false, jump:false };
  let awaitingQuiz = false;
  let awaitingStory = false;

  let powered = false;
  let poweredTimer = null;
  let invuln = false;

  const GRAVITY = 1100;

  const config = {
    type: Phaser.AUTO,
    
    resolution: window.devicePixelRatio || 1,
width: 960,
    height: 540,
    parent: "game",
    backgroundColor: "#87ceeb",
    physics: {
      default: "arcade",
      arcade: {
        gravity: { y: GRAVITY },
        debug: false,
        overlapBias: 12,
        tileBias: 32
      }
    },
    scale: { mode: Phaser.Scale.ENVELOP, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: { create, update }
  };

  const game = new Phaser.Game(config);

  window.__vanbertoGame = game;

  function create() {
    sceneRef = this;

    cursors = this.input.keyboard.createCursorKeys();
    keySpace = this.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE);

    this.physics.world.setBounds(0, 0, 2600, 540);
    this.cameras.main.setBounds(0, 0, 2600, 540);

    makeTextures(this);
    initBackground(this);

    hudText = this.add.text(14, 12, "", { fontSize: "18px", fontStyle: "900", color: "#0f172a" }).setScrollFactor(0);
    scoreText = this.add.text(14, 36, "", { fontSize: "16px", fontStyle: "900", color: "#0f172a" }).setScrollFactor(0);
    lifeText = this.add.text(14, 58, "", { fontSize: "16px", fontStyle: "900", color: "#0f172a" }).setScrollFactor(0);
    tipText  = this.add.text(14, 80, "", { fontSize: "14px", fontStyle: "800", color: "#0f172a" }).setScrollFactor(0);

    platforms    = this.physics.add.staticGroup();
    itemsGroup   = this.physics.add.group({ allowGravity: false });
    malwareGroup = this.physics.add.group();

    player = this.physics.add.sprite(120, 460, "vanberto_open");
    player.setCollideWorldBounds(true);
    player.setScale(1.0);

    // hitbox mais segura
    player.body.setSize(44, 48);
    player.body.setOffset(26, 40);

    this.physics.add.collider(player, platforms);
    this.physics.add.overlap(player, itemsGroup, onCollectItem, null, this);
    this.physics.add.collider(malwareGroup, platforms);

    // ✅ colisão real com malware
    this.physics.add.collider(player, malwareGroup, onHitMalware, null, this);

    this.cameras.main.startFollow(player, true, 0.08, 0.08);
    this.cameras.main.setDeadzone(140, 90);

    createTouchInput(this);

    loadGame();
    btnMute.textContent = muted ? "🔇 Som: OFF" : "🔊 Som: ON";

    loadLevel(this, currentLevel || 0);
    scheduleBlink(this);

    // Controlo do professor
    if (btnPause && btnRestart) {
      btnPause.onclick = () => {
        if (!sceneRef) return;
        pausedByTeacher = !pausedByTeacher;

        if (pausedByTeacher) {
          sceneRef.physics.pause();
          btnPause.textContent = "▶ Continuar";
        } else {
          if (!awaitingQuiz && startOverlay.classList.contains("hidden") && historyOverlay.classList.contains("hidden")) {
            sceneRef.physics.resume();
          }
          btnPause.textContent = "⏸ Pausa";
        }
      };

      btnRestart.onclick = () => {
        if (!sceneRef) return;

        pausedByTeacher = false;
        btnPause.textContent = "⏸ Pausa";

        quizOverlay.classList.add("hidden");
        btnCloseQuiz.classList.add("hidden");
        awaitingQuiz = false;

        historyOverlay.classList.add("hidden");

        touch.left = touch.right = touch.jump = false;

        sceneRef.physics.resume();
        loadLevel(sceneRef, currentLevel);
        saveGame();
      };
    }
  }

  function update() {
    if (awaitingQuiz || !startOverlay.classList.contains("hidden") || !historyOverlay.classList.contains("hidden")) {
      player.setVelocityX(0);
      applyVanBertoTexture(sceneRef);
      return;
    }

    const speed = powered ? 320 : 280;

    const leftDown  = cursors.left.isDown  || touch.left;
    const rightDown = cursors.right.isDown || touch.right;
    const jumpDown  = cursors.up.isDown || keySpace.isDown || touch.jump;

    if (leftDown && !rightDown) {
      player.setVelocityX(-speed);
      player.setFlipX(true);
      player.setAngle(-2);
      player.setScale(powered ? 1.18 : 1.0);
    } else if (rightDown && !leftDown) {
      player.setVelocityX(speed);
      player.setFlipX(false);
      player.setAngle(2);
      player.setScale(powered ? 1.18 : 1.0);
    } else {
      player.setVelocityX(0);
      player.setAngle(0);
      player.setScale(powered ? 1.18 : 1.0);
    }

    if (jumpDown && player.body.blocked.down) {
      player.setVelocityY(powered ? -680 : -650);
      ensureAudio();
      SFX.jump();
      touch.jump = false;

      sceneRef.tweens.add({
        targets: player,
        scaleY: (powered ? 1.25 : 1.10),
        scaleX: (powered ? 1.10 : 0.95),
        duration: 120,
        yoyo: true
      });
    }

    applyVanBertoTexture(sceneRef);

    malwareGroup.getChildren().forEach(m => {
      if (m.body.blocked.left)  m.setVelocityX(Math.abs(m.body.velocity.x));
      if (m.body.blocked.right) m.setVelocityX(-Math.abs(m.body.velocity.x));
      m.rotation += 0.02;
    });
  }

  // ===== Dificuldade =====
  function difficultyFactor(levelIdx) {
    // cresce sempre; a partir do 10 cresce mais
    let f = 1 + (levelIdx * 0.035);
    if (levelIdx >= 10) f += 0.18 + (levelIdx - 10) * 0.04;
    return Math.min(2.2, f);
  }

  // ===== Carregar nível =====
  function loadLevel(scene, idx) {
    currentLevel = idx;
    const L = LEVELS[currentLevel];

    scene.physics.world.setBounds(0, 0, L.worldW, 540);
    scene.cameras.main.setBounds(0, 0, L.worldW, 540);

    platforms.clear(true, true);
    itemsGroup.clear(true, true);
    malwareGroup.clear(true, true);
    if (door) door.destroy();

    awaitingQuiz = false;
    invuln = false;
    clearPower(scene);

    updateHUD(L);
    applyBackground(scene, L.theme % THEMES.length, L.worldW);

    const theme = THEMES[L.theme % THEMES.length] || THEMES[0];

    // plataformas
    L.platforms.forEach(p => {
      const plat = platforms.create(p.x, p.y, "platform");
      plat.displayWidth  = p.w;
      plat.displayHeight = p.h;
      plat.refreshBody();
      plat.setTint(theme.accent);

      // ✅ evita “colar” na quina
      if (plat.body) {
        plat.body.checkCollision.left = false;
        plat.body.checkCollision.right = false;
      }
    });

    // porta
    door = scene.physics.add.staticSprite(L.doorX, 430, "door");
    door.setTint(theme.door);
    scene.physics.add.overlap(player, door, () => tryOpenDoor(scene), null, scene);

    scene.tweens.add({
      targets: door,
      alpha: { from: 1, to: 0.75 },
      duration: 700,
      yoyo: true,
      repeat: -1
    });

    // itens
    L.items.forEach(it => {
      const key = ({
        shield:"icon_shield",
        lock:"icon_lock",
        eye:"icon_eye",
        brain:"icon_brain",
        heart:"icon_heart"
      })[it.kind] || "icon_shield";

      const obj = itemsGroup.create(it.x, it.y, key);
      obj.setDepth(2);

      scene.tweens.add({
        targets: obj,
        y: obj.y - 7,
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: "Sine.easeInOut"
      });

      obj.setData("kind", it.kind);
    });

    // malwares (com dificuldade)
    const df = difficultyFactor(currentLevel);
    L.malwares.forEach(m => {
      const bad = malwareGroup.create(m.x, (m.y ?? 480), (["malware","malware_bug","malware_spike"][Math.floor(Math.random()*3)]));
      bad.setCollideWorldBounds(true);
      bad.setBounce(1);
      bad.setVelocityX(Math.round(m.vx * df));
      bad.body.setSize(52, 52, true);
      bad.setDepth(2);
      bad.setTint(0xff3b3b);
      bad.setAlpha(0.98);
      // pulsar mais visível
      scene.tweens.add({ targets: bad, scaleX: { from: 1.06, to: 1.20 }, scaleY: { from: 1.00, to: 1.14 }, duration: 420, yoyo: true, repeat: -1 });
    });

    // malware extra no meio (quase sempre) + EXTRA a partir do 10
    if (L.platforms.length >= 5) {
      const mid = L.platforms[Math.floor(L.platforms.length / 2)];
      spawnExtraMalware(scene, mid.x, mid.y - 60, (currentLevel % 2 === 0) ? 170 : -170, df, theme);

      if (currentLevel >= 10) {
        const q = L.platforms[Math.floor(L.platforms.length / 4)];
        spawnExtraMalware(scene, q.x, q.y - 60, (currentLevel % 2 === 0) ? -185 : 185, df, theme);
      }
      if (currentLevel >= 12) {
        const t = L.platforms[Math.floor(L.platforms.length * 0.75)];
        spawnExtraMalware(scene, t.x, t.y - 60, (currentLevel % 2 === 0) ? 200 : -200, df, theme);
      }
    }

    // spawn
    player.setPosition(L.spawn.x, L.spawn.y);
    player.setVelocity(0, 0);

    touch.left = touch.right = touch.jump = false;
    snapPlayerToGround();

    // dica curta de objetivo + nota de dificuldade após o 10
    if (currentLevel >= 10) tipText.setText("⚠️ A partir daqui fica mais difícil. Vai com calma!");
    else tipText.setText("🎯 Objetivo: apanha ícones e chega à 🚪 porta");

    scene.cameras.main.flash(220, 255, 255, 255);
    ensureAudio();
    SFX.door();
    saveGame();
  }

  function spawnExtraMalware(scene, x, y, vx, df, theme) {
    const extra = malwareGroup.create(x, y, (["malware","malware_bug","malware_spike"][Math.floor(Math.random()*3)]));
    extra.setCollideWorldBounds(true);
    extra.setBounce(1);
    extra.setVelocityX(Math.round(vx * df));
    extra.body.setSize(52, 52, true);
    extra.setDepth(2);
    extra.setTint(0xff3b3b);
    extra.setAlpha(0.98);
    scene.tweens.add({ targets: extra, scaleX: { from: 1.06, to: 1.20 }, scaleY: { from: 1.00, to: 1.14 }, duration: 420, yoyo: true, repeat: -1 });
  }

  function updateHUD(L) {
    hudText.setText(`🤖 ${L.name}   (${currentLevel + 1}/${LEVELS.length})`);
    scoreText.setText(`⭐ Pontos: ${score}`);
    lifeText.setText(`❤️ Vidas: ${lives}`);

    // progresso visual
    if (progressFill) {
      const pct = (currentLevel + 1) / LEVELS.length;
      progressFill.width = Math.max(6, Math.round(220 * pct));
    }
  }

  // ===== Snap ao chão/plataforma =====
  function snapPlayerToGround() {
    if (!player || !player.body || !platforms) return;

    player.body.updateFromGameObject();
    const pb = player.body;

    let best = null;
    let bestTop = Infinity;

    platforms.getChildren().forEach(p => {
      if (!p.body) return;

      const overlapsX = pb.right > p.body.left && pb.left < p.body.right;
      if (!overlapsX) return;

      const top = p.body.top;
      if (top >= pb.bottom - 2 && top < bestTop) {
        bestTop = top;
        best = p;
      }
    });

    if (best) {
      const desiredBottom = best.body.top - 1;
      const dy = pb.bottom - desiredBottom;
      player.setVelocity(0, 0);
      player.y -= dy;
      player.body.updateFromGameObject();
    }
  }

  // ===== Porta + Pergunta =====
  function tryOpenDoor(scene) {
    if (awaitingQuiz) return;

    awaitingQuiz = true;
    snapPlayerToGround();
    scene.physics.pause();

    ensureAudio();
    SFX.door();

    const L = LEVELS[currentLevel];
    let quizToAsk = null;

    // ✅ Perguntas relacionadas com o tema do nível e sem repetição “igual/parecida”
    quizToAsk = pickQuizForLevel(currentLevel, L.quizTheme);

    lastQuizTheme = L.quizTheme || null;

    showQuiz(quizToAsk, (ok) => {
      if (ok) {
        ensureAudio();
        SFX.win();
        nextLevel(scene);
      } else {
        scene.physics.resume();
        awaitingQuiz = false;
      }
    });
  }

  function nextLevel(scene) {
    const next = currentLevel + 1;

    quizOverlay.classList.add("hidden");
    btnCloseQuiz.classList.add("hidden");

    scene.physics.resume();
    awaitingQuiz = true; // bloqueia nova pergunta até carregar o próximo nível

    if (next >= LEVELS.length) {
      showWin();
      return;
    }

    // ⭐ bónus por completar o nível
    score += 100;
    if (scoreText) scoreText.setText(`⭐ Pontos: ${score}`);
    if (scene && player) {
      showFloat(scene, player.x, player.y - 80, "+100 ⭐", "#facc15");
      const p = scene.add.particles(0, 0, "spark", {
        x: player.x,
        y: player.y - 10,
        speed: { min: 80, max: 220 },
        lifespan: 420,
        quantity: 20,
        scale: { start: 1.1, end: 0 },
        gravityY: 520
      });
      scene.time.delayedCall(280, () => p.destroy());
    }

    showHistory(next, () => loadLevel(scene, next));
    saveGame();
  }

  function showQuiz(quiz, done) {
    quizOverlay.classList.remove("hidden");
    quizQuestion.textContent = quiz.q + " ❓";
    quizAnswers.innerHTML = "";
    quizFeedback.textContent = "";
    quizFeedback.style.color = "#0f172a";
    btnCloseQuiz.classList.add("hidden");

    const shuffled = [...quiz.a];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    shuffled.forEach(ans => {
      const b = document.createElement("button");
      b.className = "btn";
      b.textContent = ans.t;

      b.onclick = () => {
        ensureAudio();

        // stats (para medalhas)
        quizStats.total += 1;

        if (ans.ok) {
          quizStats.correct += 1;
          quizFeedback.textContent = "✅ Muito bem! Porta aberta!";
          quizFeedback.style.color = "#166534";
          // reforço positivo também no jogo (visual)
          if (sceneRef && player) {
            showFloat(sceneRef, player.x, player.y - 90, pickPraise(), "#0ea5e9");
          }
          SFX.coin();
          setTimeout(() => { quizOverlay.classList.add("hidden"); done(true); }, 520);
        } else {
          quizStats.everWrong = true;
          const tip = QUIZ_TIPS[lastQuizTheme] || "Pede ajuda quando algo parece estranho.";
          quizFeedback.textContent = "❌ Quase! " + tip;
          quizFeedback.style.color = "#991b1b";
          SFX.hit();
          // dá tempo para ler (e pede ação do aluno)
          btnCloseQuiz.classList.remove("hidden");
          btnCloseQuiz.textContent = "Continuar";
          btnCloseQuiz.onclick = () => {
            quizOverlay.classList.add("hidden");
            btnCloseQuiz.classList.add("hidden");
            done(false);
          };
        }
      };

      quizAnswers.appendChild(b);
    });
  }

  // ===== Itens / Malware =====
  function onCollectItem(playerObj, itemObj) {
    const kind = itemObj.getData("kind");
    itemObj.destroy();

    score += 10;
    scoreText.setText(`⭐ Pontos: ${score}`);

    // feedback visual grande (ajuda crianças a perceber)
    showFloat(sceneRef, playerObj.x, playerObj.y - 64, "+10 ⭐", "#facc15");

    if (Math.random() < 0.35) {
      showFloat(sceneRef, playerObj.x, playerObj.y - 92, pickPraise(), "#0ea5e9");
    }

    ensureAudio();
    SFX.coin();

    const p = sceneRef.add.particles(0, 0, "spark", {
      x: playerObj.x,
      y: playerObj.y,
      speed: { min: 50, max: 160 },
      lifespan: 360,
      quantity: 12,
      scale: { start: 0.8, end: 0 },
      gravityY: 380
    });
    sceneRef.time.delayedCall(260, () => p.destroy());

    if (kind === "shield") {
      givePower(sceneRef);
      showFloat(sceneRef, playerObj.x, playerObj.y - 92, "🛡️ SUPER!", ITEM_FLOAT_COLORS.shield);
      tipText.setText("🛡️ SUPER MODO: estás maior e protegido!");
    }

    if (kind === "heart") {
      if (lives < MAX_LIVES) {
        lives += 1;
        lifeText.setText(`❤️ Vidas: ${lives}`);
        ensureAudio();
        SFX.life();
        showFloat(sceneRef, playerObj.x, playerObj.y - 92, "❤️ +1 VIDA!", ITEM_FLOAT_COLORS.heart);
        tipText.setText("❤️ Ganhaste uma vida!");
      } else {
        showFloat(sceneRef, playerObj.x, playerObj.y - 92, "❤️ MÁXIMO!", ITEM_FLOAT_COLORS.heart);
        tipText.setText("❤️ Já tens o máximo de vidas!");
      }
    }

    saveGame();
  }

    function onHitMalware() {
    if (invuln) return;

    ensureAudio();

    // se tiver proteção, consome-a
    if (powered) {
      clearPower(sceneRef);
      setInvuln(sceneRef, 800);
      tipText.setText("🛡️ Proteção usada! Continua com cuidado.");
      return;
    }

    lives -= 1;
    lifeText.setText(`❤️ Vidas: ${lives}`);
    sceneRef.cameras.main.shake(120, 0.006);
    setInvuln(sceneRef, 1200);
    if (!muted) SFX.hit();

    if (lives <= 0) {
      saveGame();
      showGameOver();
      return;
    }

    // respawn
    const L = LEVELS[currentLevel];
    touch.left = touch.right = touch.jump = false;
    player.setVelocity(0, 0);
    player.setPosition(L.spawn.x, L.spawn.y);
    snapPlayerToGround();

    saveGame();
  }

  function setInvuln(scene, ms) {
    invuln = true;
    const tw = scene.tweens.add({
      targets: player,
      alpha: { from: 1, to: 0.35 },
      duration: 80,
      yoyo: true,
      repeat: Math.floor(ms / 160)
    });
    scene.time.delayedCall(ms, () => {
      invuln = false;
      player.setAlpha(1);
      tw.stop();
    });
  }

  function givePower(scene) {
    powered = true;
    ensureAudio();
    SFX.power();

    player.setTint(0xffffff);
    // crescimento mais evidente (melhor para identificar o “escudo”)
    scene.tweens.add({ targets: player, scaleX: 1.35, scaleY: 1.35, duration: 140, yoyo: true, repeat: 1 });

    if (poweredTimer) poweredTimer.remove(false);
    // ligeiramente mais curto a partir do 10 (aumenta dificuldade)
    const base = (currentLevel >= 10) ? 5200 : 7000;

    poweredTimer = scene.time.delayedCall(base, () => {
      clearPower(scene);
      tipText.setText("🧠 Lembra-te: pensa antes de clicar!");
    });
  }

  function clearPower(scene) {
    powered = false;
    if (poweredTimer) poweredTimer.remove(false);
    poweredTimer = null;
    player.clearTint();
  }

  // ===== Touch =====
  function createTouchInput(scene) {
    let downAt = 0;
    const TAP_MS = 190;

    scene.input.on("pointerdown", (p) => {
      ensureAudio();
      downAt = scene.time.now;
      touch.left = p.x < scene.scale.width / 2;
      touch.right = !touch.left;
    });

    scene.input.on("pointerup", () => {
      const held = scene.time.now - downAt;
      touch.left = false;
      touch.right = false;
      if (held <= TAP_MS) touch.jump = true;
    });

    scene.input.on("pointerout", () => {
      touch.left = false;
      touch.right = false;
      touch.jump = false;
    });
  }

  // ===== VanBerto's animação =====
  function scheduleBlink(scene) {
    const blinkOnce = () => {
      if (!player) return;
      player.setTexture("vanberto_blink");
      scene.time.delayedCall(120, () => { if (player) applyVanBertoTexture(scene); });
      const next = 2200 + Math.floor(Math.random() * 2600);
      scene.time.delayedCall(next, blinkOnce);
    };
    scene.time.delayedCall(1800, blinkOnce);
  }

  function applyVanBertoTexture(scene) {
    if (!player || !player.body) return;

    if (awaitingQuiz || !startOverlay.classList.contains("hidden") || !historyOverlay.classList.contains("hidden")) {
      if (player.texture.key !== "vanberto_open") player.setTexture("vanberto_open");
      return;
    }

    const onGround = !!player.body.blocked.down;
    const moving = Math.abs(player.body.velocity.x) > 5;

    if (onGround && moving) {
      const step = Math.floor(scene.time.now / 140) % 2;
      const tex = step === 0 ? "vanberto_walk1" : "vanberto_walk2";
      if (player.texture.key !== tex) player.setTexture(tex);
    } else {
      if (player.texture.key !== "vanberto_open") player.setTexture("vanberto_open");
    }
  }

  // ===== Texturas e fundo =====
  function makeTextures(scene) {
    if (!scene.textures.exists("platform")) {
      const g = scene.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0x0f172a, 1);
      g.fillRoundedRect(0, 0, 240, 26, 10);
      g.lineStyle(3, 0x38bdf8, 0.9);
      g.strokeRoundedRect(2, 2, 236, 22, 10);
      g.generateTexture("platform", 240, 26);
      g.destroy();
    }

    if (!scene.textures.exists("door")) {
      const g = scene.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0x16a34a, 1);
      g.fillRoundedRect(0, 0, 64, 118, 12);
      g.lineStyle(4, 0x0f172a, 1);
      g.strokeRoundedRect(2, 2, 60, 114, 12);

      g.fillStyle(0x9a3412, 1);
      g.fillRoundedRect(18, 34, 28, 54, 7);

      g.fillStyle(0xfbbf24, 1);
      g.fillCircle(48, 62, 4);

      g.generateTexture("door", 64, 118);
      g.destroy();
    }

    if (!scene.textures.exists("malware")) {
      const g = scene.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0xff3b3b, 1);
      g.fillCircle(30, 30, 24);
      // contorno branco para maior contraste em fundos escuros
      g.lineStyle(8, 0xffffff, 1);
      g.strokeCircle(30, 30, 24);
      // contorno escuro por cima (define melhor a forma)
      g.lineStyle(3, 0x0f172a, 1);
      g.strokeCircle(30, 30, 24);

      g.fillStyle(0x0f172a, 1);
      g.fillCircle(22, 26, 3);
      g.fillCircle(38, 26, 3);
      g.fillRect(20, 38, 20, 4);

      g.fillStyle(0x0f172a, 0.9);
      g.fillTriangle(30, 6, 24, 14, 36, 14);

      g.generateTexture("malware", 60, 60);
      g.destroy();
    }

    
    if (!scene.textures.exists("malware_bug")) {
      const g = scene.make.graphics({ x: 0, y: 0, add: false });
      // corpo (retângulo arredondado) + “pernas”
      g.fillStyle(0xff3b3b, 1);
      g.fillRoundedRect(10, 14, 40, 34, 10);

      // contorno branco forte
      g.lineStyle(6, 0xffffff, 1);
      g.strokeRoundedRect(10, 14, 40, 34, 10);
      // contorno escuro fino
      g.lineStyle(3, 0x0f172a, 1);
      g.strokeRoundedRect(10, 14, 40, 34, 10);

      // olhos
      g.fillStyle(0x0f172a, 1);
      g.fillCircle(24, 28, 3);
      g.fillCircle(36, 28, 3);

      // pernas (6 linhas)
      g.lineStyle(4, 0x0f172a, 1);
      for (let i = 0; i < 3; i++) {
        const y = 22 + i * 10;
        g.lineBetween(10, y, 2, y - 2);
        g.lineBetween(50, y, 58, y - 2);
      }

      // antenas
      g.lineBetween(24, 14, 18, 6);
      g.lineBetween(36, 14, 42, 6);
      g.fillCircle(18, 6, 2);
      g.fillCircle(42, 6, 2);

      g.generateTexture("malware_bug", 60, 60);
      g.destroy();
    }

    if (!scene.textures.exists("malware_spike")) {
      const g = scene.make.graphics({ x: 0, y: 0, add: false });

      // estrela com picos (mais “perigoso”)
      g.fillStyle(0xff3b3b, 1);
      const cx = 30, cy = 30;
      const r1 = 24, r2 = 12;
      const pts = [];
      for (let i = 0; i < 16; i++) {
        const ang = (Math.PI * 2 * i) / 16;
        const r = (i % 2 === 0) ? r1 : r2;
        pts.push({ x: cx + Math.cos(ang) * r, y: cy + Math.sin(ang) * r });
      }
      g.beginPath();
      g.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
      g.closePath();
      g.fillPath();

      // contorno branco + escuro
      g.lineStyle(7, 0xffffff, 1);
      g.strokePath();
      g.lineStyle(3, 0x0f172a, 1);
      g.strokePath();

      // cara simples
      g.fillStyle(0x0f172a, 1);
      g.fillCircle(22, 28, 3);
      g.fillCircle(38, 28, 3);
      g.fillRect(20, 40, 20, 4);

      g.generateTexture("malware_spike", 60, 60);
      g.destroy();
    }

if (!scene.textures.exists("spark")) {
      const g = scene.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0xffffff, 1);
      g.fillCircle(6, 6, 6);
      g.generateTexture("spark", 12, 12);
      g.destroy();
    }

    makeIconTexture(scene, "icon_shield", 0x60a5fa, "🛡️");
    makeIconTexture(scene, "icon_lock",   0xfbbf24, "🔒");
    makeIconTexture(scene, "icon_eye",    0xa7f3d0, "👁️");
    makeIconTexture(scene, "icon_brain",  0xe9d5ff, "💡");
    makeIconTexture(scene, "icon_heart",  0xfb7185, "❤️");

    makeVanBertoTexture(scene, "vanberto_open", false, -1);
    makeVanBertoTexture(scene, "vanberto_blink", true, -1);
    makeVanBertoTexture(scene, "vanberto_walk1", false, 0);
    makeVanBertoTexture(scene, "vanberto_walk2", false, 1);
  }

  function makeIconTexture(scene, key, colorHex, emoji) {
    if (scene.textures.exists(key)) return;

    const w = 52, h = 52;
    const tex = scene.textures.createCanvas(key, w, h);
    const ctx = tex.getContext();

    ctx.clearRect(0, 0, w, h);

    ctx.beginPath();
    ctx.arc(w/2, h/2, 22, 0, Math.PI * 2);
    ctx.fillStyle = "#" + colorHex.toString(16).padStart(6, "0");
    ctx.fill();

    ctx.lineWidth = 4;
    ctx.strokeStyle = "#0f172a";
    ctx.stroke();

    ctx.font = "28px Apple Color Emoji, Segoe UI Emoji, Noto Color Emoji, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(emoji, w/2, h/2 + 1);

    tex.refresh();
  }

  function makeVanBertoTexture(scene, key, blink, step) {
    if (scene.textures.exists(key)) return;

    const w = 96, h = 96;
    const tex = scene.textures.createCanvas(key, w, h);
    const ctx = tex.getContext();
    ctx.clearRect(0, 0, w, h);

    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    ctx.arc(48, 52, 40, 0, Math.PI * 2);
    ctx.fillStyle = "#93c5fd";
    ctx.fill();
    ctx.globalAlpha = 1;

    const bodyGrad = ctx.createLinearGradient(0, 38, 0, 88);
    bodyGrad.addColorStop(0, "#e5f2ff");
    bodyGrad.addColorStop(1, "#bfdbfe");

    const headGrad = ctx.createLinearGradient(0, 10, 0, 44);
    headGrad.addColorStop(0, "#e5f2ff");
    headGrad.addColorStop(1, "#bfdbfe");

    roundRect(ctx, 26, 10, 44, 34, 18);
    ctx.fillStyle = headGrad;
    ctx.fill();

    const visorGrad = ctx.createLinearGradient(30, 16, 66, 34);
    visorGrad.addColorStop(0, "#22d3ee");
    visorGrad.addColorStop(1, "#38bdf8");

    roundRect(ctx, 32, 18, 32, 18, 10);
    ctx.fillStyle = visorGrad;
    ctx.fill();

    if (blink) {
      ctx.globalAlpha = 0.85;
      roundRect(ctx, 32, 18, 32, 18, 10);
      ctx.fillStyle = "#e5f2ff";
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    ctx.fillStyle = "#0f172a";
    if (!blink) {
      circle(ctx, 41, 27, 3);
      circle(ctx, 55, 27, 3);
    } else {
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#0f172a";
      line(ctx, 38, 27, 44, 27);
      line(ctx, 52, 27, 58, 27);
    }

    ctx.lineWidth = 4;
    ctx.strokeStyle = "#38bdf8";
    ctx.beginPath();
    ctx.moveTo(48, 10);
    ctx.lineTo(48, 3);
    ctx.stroke();
    circleFilled(ctx, 48, 3, 5, "#38bdf8");

    roundRect(ctx, 22, 40, 52, 40, 20);
    ctx.fillStyle = bodyGrad;
    ctx.fill();

    circleFilled(ctx, 48, 62, 8, "#9ca3af");

    roundRect(ctx, 14, 48, 8, 24, 6);
    ctx.fillStyle = "#e5e7eb";
    ctx.fill();
    roundRect(ctx, 74, 48, 8, 24, 6);
    ctx.fill();

    const baseY = 74;
    const stepAmt = 3;
    let leftY = baseY;
    let rightY = baseY;

    if (step === 0) { leftY = baseY - stepAmt; rightY = baseY + stepAmt; }
    else if (step === 1) { leftY = baseY + stepAmt; rightY = baseY - stepAmt; }

    roundRect(ctx, 30, leftY, 14, 10, 4);
    ctx.fillStyle = "#1f2937";
    ctx.fill();
    roundRect(ctx, 52, rightY, 14, 10, 4);
    ctx.fill();

    ctx.lineWidth = 3;
    ctx.strokeStyle = "#0f172a";
    roundRect(ctx, 26, 10, 44, 34, 18);
    ctx.stroke();
    roundRect(ctx, 22, 40, 52, 40, 20);
    ctx.stroke();

    tex.refresh();
  }

  function initBackground(scene) {
    bgGraphics = scene.add.graphics().setDepth(-50);
    groundStrip = scene.add.graphics().setDepth(-10);

    clouds = [];
    for (let i = 0; i < 18; i++) clouds.push(scene.add.graphics().setDepth(-40));

    applyBackground(scene, 0, 2600);
  }

  function applyBackground(scene, themeIndex, worldW) {
    const T = THEMES[themeIndex] || THEMES[0];

    bgGraphics.clear();
    bgGraphics.fillGradientStyle(T.skyTop, T.skyTop, T.skyBot, T.skyBot, 1);
    bgGraphics.fillRect(0, 0, worldW, 540);

    const cloudSpacing = Math.max(140, Math.floor(worldW / (clouds.length + 1)));
    clouds.forEach((g, i) => {
      g.clear();
      const x = 120 + i * cloudSpacing;
      const y = 70 + (i % 4) * 30;

      g.fillStyle(0xffffff, 0.62);
      g.fillCircle(x, y, 22);
      g.fillCircle(x + 24, y + 6, 18);
      g.fillCircle(x - 24, y + 8, 18);
    });

    groundStrip.clear();
    groundStrip.fillStyle(T.ground, 0.14);
    groundStrip.fillRect(0, 510, worldW, 30);
  }

  // ===== Helpers canvas =====
  function roundRect(ctx, x, y, w, h, r) {
    const rr = Math.min(r, w/2, h/2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.arcTo(x + w, y, x + w, y + h, rr);
    ctx.arcTo(x + w, y + h, x, y + h, rr);
    ctx.arcTo(x, y + h, x, y, rr);
    ctx.arcTo(x, y, x + w, y, rr);
    ctx.closePath();
  }
  function circle(ctx, x, y, r) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  function circleFilled(ctx, x, y, r, color) {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }
  function line(ctx, x1, y1, x2, y2) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
});


// Atualizar escala ao mudar o tamanho/orientação
window.addEventListener("resize", () => {
  try {
    if (window.__vanbertoGame?.scale) window.__vanbertoGame.scale.refresh();
  } catch {}
});
