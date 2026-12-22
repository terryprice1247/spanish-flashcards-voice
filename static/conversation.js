(() => {
  'use strict';
  // Stable IDs keep self-ratings attached to the same question across shuffles.
  const rows = [
    ['Café','¿Vas a comer aquí o para llevar?','Are you eating here or taking it to go?','Para llevar, por favor.','To go, please.'],
    ['Café','¿Qué quieres tomar?','What would you like to drink?','Quiero un café negro sin leche.','I want a black coffee without milk.'],
    ['Café','¿Quieres algo de comer?','Do you want something to eat?','Sí, quiero huevos y salchichas.','Yes, I want eggs and sausage.'],
    ['Café','¿Algo más?','Anything else?','No, gracias. Eso es todo.','No, thank you. That is all.'],
    ['Café','¿Es tu primera vez aquí?','Is this your first time here?','Sí, es mi primera vez.','Yes, it is my first time.'],
    ['Restaurant','¿Qué le gustaría comer?','What would you like to eat?','Me gustaría comer pollo.','I would like to eat chicken.'],
    ['Restaurant','¿Quiere salsa picante?','Would you like spicy salsa?','No, gracias. No me gusta la comida picante.','No, thank you. I do not like spicy food.'],
    ['Restaurant','¿Le traigo algo de beber?','Shall I bring you something to drink?','Sí, agua, por favor.','Yes, water, please.'],
    ['Restaurant','¿Todo bien con la comida?','Is everything okay with the food?','Sí, está muy rica. Gracias.','Yes, it is delicious. Thank you.'],
    ['Restaurant','¿Le traigo la cuenta?','Shall I bring you the check?','Sí, la cuenta, por favor.','Yes, the check, please.'],
    ['Restaurant','¿Va a pagar con tarjeta?','Are you going to pay by card?','Sí, voy a pagar con tarjeta.','Yes, I am going to pay by card.'],
    ['Travel','¿De dónde eres?','Where are you from?','Soy de Estados Unidos.','I am from the United States.'],
    ['Travel','¿Por qué estás en México?','Why are you in Mexico?','Estoy de vacaciones. Quiero conocer México.','I am on vacation. I want to get to know Mexico.'],
    ['Travel','¿Cuánto tiempo vas a estar aquí?','How long are you going to be here?','Voy a estar aquí una semana.','I am going to be here for a week.'],
    ['Travel','¿Hablas español?','Do you speak Spanish?','Un poco. Todavía estoy aprendiendo español.','A little. I am still learning Spanish.'],
    ['Travel','¿Necesitas ayuda?','Do you need help?','Sí, ¿cómo llego al hotel?','Yes, how do I get to the hotel?'],
    ['Travel','¿Entendiste lo que dije?','Did you understand what I said?','No entendí. ¿Puede repetirlo más despacio?','I did not understand. Could you repeat it more slowly?'],
    ['Travel','¿Sabes dónde está el baño?','Do you know where the restroom is?','No, no estoy seguro.','No, I am not sure.'],
    ['Work & routine','¿A qué hora vas a trabajar?','What time are you going to work?','Voy a trabajar a las seis de la tarde.','I am going to work at six in the evening.'],
    ['Work & routine','¿Qué haces antes de trabajar?','What do you do before work?','Antes de trabajar, salto la cuerda y corro.','Before work, I jump rope and run.'],
    ['Work & routine','¿Adónde vas después de trabajar?','Where are you going after work?','Voy a casa.','I am going home.'],
    ['Work & routine','¿Ya comiste?','Have you eaten yet?','No, todavía no he comido.','No, I have not eaten yet.'],
    ['Work & routine','¿Qué hiciste ayer?','What did you do yesterday?','Ayer trabajé y estudié español.','Yesterday I worked and studied Spanish.'],
    ['Social','¿Tienes planes esta noche?','Do you have plans tonight?','Sí, voy a bailar esta noche.','Yes, I am going to dance tonight.'],
    ['Social','¿Vas solo o con amigos?','Are you going alone or with friends?','Voy solo.','I am going alone.'],
    ['Social','¿Qué tipo de música te gusta?','What kind of music do you like?','Me gustan el rap y el rock.','I like rap and rock.'],
    ['Social','¿Quieres ir a un concierto conmigo?','Do you want to go to a concert with me?','¡Sí! ¿A qué hora es?','Yes! What time is it?'],
    ['Social','¿Quieres cenar conmigo antes del concierto?','Do you want to have dinner with me before the concert?','¡Sí! Me encantaría.','Yes! I would love to.'],
    ['Social','¿Qué vas a hacer mañana?','What are you going to do tomorrow?','Voy a estudiar español y descansar.','I am going to study Spanish and rest.'],
    ['Social','¿Te gusta bailar?','Do you like dancing?','Sí, me gusta mucho bailar.','Yes, I really like dancing.']
  ];
  const deck = rows.map(([category, question, english, reply, replyEnglish], i) =>
    ({id: 'conv-' + (i + 1), category, question, english, reply, replyEnglish}));
  const el = id => document.getElementById(id);
  const panel = el('conversationPanel');
  if (!panel) return;
  const voiceEnabled = panel.dataset.voiceEnabled === 'true';
  const category = el('convCategory');
  const buttons = ['convPlay','convSlow','convSpeakAnswer'].map(el);
  const key = 'spanish_conversation_ratings_v1';
  let ratings = {};
  try { const saved = JSON.parse(localStorage.getItem(key) || '{}'); if (saved && typeof saved === 'object' && !Array.isArray(saved)) ratings = saved; } catch {}
  let cards = [], index = 0;
  let generation = 0, activeAudio = null, activeURL = null, controller = null;
  const audioCache = new Map(); // one generated clip per distinct phrase for this page session
  const status = text => { el('convStatus').textContent = text; };
  const current = () => cards[index];
  const voiceButtons = enabled => buttons.forEach(button => { button.disabled = !voiceEnabled || !enabled; });
  function stopAudio() {
    generation++;
    if (controller) controller.abort();
    controller = null;
    if (activeAudio) { activeAudio.pause(); activeAudio.removeAttribute('src'); activeAudio.load(); }
    activeAudio = null;
    if (activeURL) URL.revokeObjectURL(activeURL);
    activeURL = null;
    voiceButtons(true);
  }
  async function speak(text, slow = false) {
    if (!voiceEnabled) return;
    stopAudio();
    const token = generation;
    status('Preparing audio…');
    voiceButtons(false);
    try {
      let blob = audioCache.get(text);
      if (!blob) {
        controller = new AbortController();
        const res = await fetch('/api/speak?' + new URLSearchParams({text, lang:'es', speed:'normal'}), {signal:controller.signal});
        if (!res.ok) throw new Error('Voice request failed. Try again.');
        blob = await res.blob();
        if (token !== generation) return;
        audioCache.set(text, blob);
        if (audioCache.size > 70) audioCache.delete(audioCache.keys().next().value);
      }
      if (token !== generation) return;
      controller = null;
      activeURL = URL.createObjectURL(blob);
      const audio = activeAudio = new Audio(activeURL);
      audio.playbackRate = slow ? 0.75 : 1;
      const finish = message => { if (token === generation) { stopAudio(); status(message); } };
      audio.onended = () => finish('Audio finished. Try answering out loud.');
      audio.onerror = () => finish('Audio playback failed. Try again.');
      await audio.play();
      if (token === generation) status(slow ? 'Playing slowly…' : 'Playing…');
    } catch (err) {
      if (token === generation) { stopAudio(); status(err.message || 'Audio could not play. Tap play again.'); }
    }
  }
  function toggle(button, target, show, hideText, showText) {
    target.hidden = !show;
    button.setAttribute('aria-expanded', String(show));
    button.textContent = show ? hideText : showText;
  }
  const spanish = el('convSpanish'), english = el('convEnglish'), answer = el('convAnswer');
  const spBtn = el('convRevealSpanish'), enBtn = el('convRevealEnglish'), ansBtn = el('convRevealAnswer');
  function resetReveals() {
    toggle(spBtn, spanish, false, 'Hide Spanish', 'Reveal Spanish');
    toggle(enBtn, english, false, 'Hide English', 'Reveal English');
    toggle(ansBtn, answer, false, 'Hide response', 'Reveal a possible response');
  }
  function showProgress() {
    const listened = cards.filter(card => ratings[card.id]?.listen === 'got').length;
    const replied = cards.filter(card => ratings[card.id]?.reply === 'got').length;
    el('convProgress').textContent = 'Understood unaided: ' + listened + '/' + cards.length + ' · Answered unaided: ' + replied + '/' + cards.length;
  }
  function render() {
    stopAudio();
    resetReveals();
    const card = current();
    el('convSituation').textContent = card.category;
    el('convCount').textContent = (index + 1) + ' / ' + cards.length;
    spanish.textContent = card.question;
    english.textContent = card.english;
    el('convAnswerSpanish').textContent = card.reply;
    el('convAnswerEnglish').textContent = card.replyEnglish;
    el('convListenRating').value = ratings[card.id]?.listen || '';
    el('convReplyRating').value = ratings[card.id]?.reply || '';
    el('convPrev').disabled = index === 0;
    el('convNext').textContent = index === cards.length - 1 ? 'New round ↻' : 'Next question ▶';
    showProgress();
    status(voiceEnabled ? 'Press play when ready.' : 'Audio is unavailable until the ElevenLabs key is configured.');
  }
  function shuffle(list) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
    return list;
  }
  function newRound() {
    const last = current()?.id;
    cards = shuffle(deck.filter(item => category.value === 'All' || item.category === category.value));
    if (cards.length > 1 && cards[0].id === last) [cards[0], cards[1]] = [cards[1], cards[0]];
    index = 0;
    render();
  }
  for (const name of new Set(deck.map(card => card.category))) {
    category.add(new Option(name, name));
  }
  category.addEventListener('change', newRound);
  el('convShuffle').addEventListener('click', newRound);
  el('convNext').addEventListener('click', () => { if (index === cards.length - 1) newRound(); else { index++; render(); } });
  el('convPrev').addEventListener('click', () => { if (index > 0) { index--; render(); } });
  el('convPlay').addEventListener('click', () => speak(current().question));
  el('convSlow').addEventListener('click', () => speak(current().question, true));
  el('convSpeakAnswer').addEventListener('click', () => speak(current().reply));
  spBtn.addEventListener('click', () => toggle(spBtn, spanish, spanish.hidden, 'Hide Spanish', 'Reveal Spanish'));
  enBtn.addEventListener('click', () => toggle(enBtn, english, english.hidden, 'Hide English', 'Reveal English'));
  ansBtn.addEventListener('click', () => toggle(ansBtn, answer, answer.hidden, 'Hide response', 'Reveal a possible response'));
  for (const [id, field] of [['convListenRating','listen'],['convReplyRating','reply']]) {
    el(id).addEventListener('change', event => {
      const card = current();
      ratings[card.id] = {...ratings[card.id], [field]: event.target.value};
      try { localStorage.setItem(key, JSON.stringify(ratings)); } catch { status('Progress could not be saved on this device.'); }
      showProgress();
    });
  }
  document.querySelectorAll('.tab-btn').forEach(button => {
    button.addEventListener('click', () => { if (button.dataset.tab !== 'conversationPanel') { stopAudio(); status(voiceEnabled ? 'Press play when ready.' : 'Audio unavailable.'); } });
  });
  window.addEventListener('pagehide', stopAudio);
  newRound();
})();
