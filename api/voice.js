<!-- 大马吉通 AI 语音小精灵组件（可直接放在 ai.html 的 </body> 前） -->
<style>
  #dj-voice-fab {
    position: fixed;
    right: 20px;
    bottom: 92px;
    z-index: 9998;
    width: 58px;
    height: 58px;
    border-radius: 50%;
    border: none;
    background: linear-gradient(135deg, #ff512f, #dd2476);
    color: #fff;
    font-size: 24px;
    box-shadow: 0 8px 24px rgba(221, 36, 118, 0.42);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: transform 0.2s;
  }
  #dj-voice-fab:hover { transform: scale(1.07); }
  #dj-voice-modal {
    position: fixed;
    inset: 0;
    z-index: 9999;
    background: rgba(15, 18, 28, 0.92);
    backdrop-filter: blur(10px);
    display: none;
    flex-direction: column;
    align-items: center;
    justify-content: space-between;
    padding: 36px 24px 44px;
    color: #fff;
    text-align: center;
  }
  #dj-voice-modal.active { display: flex; }
  .dj-orb {
    width: 132px;
    height: 132px;
    border-radius: 50%;
    background: radial-gradient(circle at 30% 30%, #ff8a00, #e52e71);
    box-shadow: 0 0 40px rgba(229, 46, 113, 0.65);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 46px;
    margin: 20px auto;
    transition: transform 0.25s;
  }
  .dj-orb.listening { animation: djPulse 1.2s infinite ease-in-out; }
  @keyframes djPulse {
    0%, 100% { transform: scale(1); box-shadow: 0 0 35px rgba(255, 138, 0, 0.7); }
    50% { transform: scale(1.12); box-shadow: 0 0 65px rgba(229, 46, 113, 0.95); }
  }
  .dj-voice-btn {
    padding: 14px 32px;
    border-radius: 999px;
    border: none;
    font-size: 16px;
    font-weight: 600;
    cursor: pointer;
  }
</style>

<button id="dj-voice-fab" title="大马吉通 AI 语音小精灵">🎙️</button>

<div id="dj-voice-modal">
  <div style="width:100%;max-width:460px;display:flex;justify-content:space-between;align-items:center;">
    <span style="font-weight:700;font-size:17px;">✨ 大马吉通 AI 语音小精灵</span>
    <button id="dj-voice-close" style="background:rgba(255,255,255,0.15);border:none;color:#fff;width:34px;height:34px;border-radius:50%;font-size:18px;cursor:pointer;">✕</button>
  </div>

  <div style="max-width:460px;">
    <div id="dj-orb" class="dj-orb">吉</div>
    <div id="dj-voice-status" style="font-size:18px;font-weight:600;margin-bottom:10px;">点击下方按钮开始说话</div>
    <div id="dj-voice-sub" style="font-size:14px;color:rgba(255,255,255,0.75);line-height:1.6;min-height:66px;">
      支持中文 / English / Bahasa Melayu 混说<br>试试问：“槟城哪里有 24 小时麦当劳？”或“打开出行导航”
    </div>
  </div>

  <div style="display:flex;gap:14px;align-items:center;">
    <button id="dj-rec-toggle" class="dj-voice-btn" style="background:#ff512f;color:#fff;">🎤 开始说话</button>
    <label style="font-size:13px;color:rgba(255,255,255,0.85);display:flex;align-items:center;gap:6px;cursor:pointer;">
      <input type="checkbox" id="dj-auto-loop" checked> 自动连续对话
    </label>
  </div>
</div>

<script>
(function () {
  const fab = document.getElementById('dj-voice-fab');
  const modal = document.getElementById('dj-voice-modal');
  const closeBtn = document.getElementById('dj-voice-close');
  const orb = document.getElementById('dj-orb');
  const statusEl = document.getElementById('dj-voice-status');
  const subEl = document.getElementById('dj-voice-sub');
  const toggleBtn = document.getElementById('dj-rec-toggle');
  const autoLoopEl = document.getElementById('dj-auto-loop');

  let mediaRecorder = null;
  let audioChunks = [];
  let isRecording = false;
  let currentAudio = null;
  let voiceHistory = [];
  let silenceTimer = null;

  function stopAudioPlayback() {
    if (currentAudio) {
      currentAudio.pause();
      currentAudio = null;
    }
  }

  async function startRecording() {
    if (isRecording) return;
    stopAudioPlayback();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4';
      mediaRecorder = new MediaRecorder(stream, { mimeType });
      audioChunks = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) audioChunks.push(e.data);
      };

      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        isRecording = false;
        orb.classList.remove('listening');
        toggleBtn.textContent = '🎤 继续说话';
        toggleBtn.style.background = '#ff512f';

        if (audioChunks.length === 0) return;
        statusEl.textContent = '小精灵正在思考...';

        const blob = new Blob(audioChunks, { type: mimeType });
        const reader = new FileReader();
        reader.onloadend = async () => {
          const base64 = String(reader.result || '').split(',')[1] || '';
          try {
            const res = await fetch('/api/voice', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ audioBase64: base64, mimeType, history: voiceHistory, tts: true })
            });
            const data = await res.json();

            if (data.error) {
              statusEl.textContent = '语音识别遇到一点问题';
              subEl.textContent = data.error;
              return;
            }

            if (data.transcript) {
              voiceHistory.push({ role: 'user', content: data.transcript });
            }
            if (data.reply) {
              voiceHistory.push({ role: 'assistant', content: data.reply });
              statusEl.textContent = data.transcript ? `你：“${data.transcript}”` : '小精灵回复';
              subEl.textContent = data.reply;
            }

            if (data.audioBase64) {
              currentAudio = new Audio('data:audio/mp3;base64,' + data.audioBase64);
              currentAudio.onended = () => {
                if (data.navigateTo) {
                  window.location.href = data.navigateTo;
                  return;
                }
                if (autoLoopEl.checked && modal.classList.contains('active')) {
                  startRecording();
                }
              };
              await currentAudio.play();
            } else if (data.navigateTo) {
              setTimeout(() => { window.location.href = data.navigateTo; }, 1200);
            }
          } catch (err) {
            statusEl.textContent = '网络开小差了';
            subEl.textContent = '请点击下方按钮重试';
          }
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorder.start();
      isRecording = true;
      orb.classList.add('listening');
      statusEl.textContent = '正在聆听中...（说完点发送）';
      toggleBtn.textContent = '⏹️ 说完了，发送';
      toggleBtn.style.background = '#10b981';

      // Max 15s single utterance safeguard
      clearTimeout(silenceTimer);
      silenceTimer = setTimeout(() => {
        if (isRecording) stopRecording();
      }, 15000);
    } catch (e) {
      statusEl.textContent = '无法打开麦克风';
      subEl.textContent = '请在浏览器地址栏允许麦克风权限后再试';
    }
  }

  function stopRecording() {
    clearTimeout(silenceTimer);
    if (mediaRecorder && isRecording) {
      mediaRecorder.stop();
    }
  }

  fab.addEventListener('click', () => {
    modal.classList.add('active');
    startRecording();
  });

  closeBtn.addEventListener('click', () => {
    stopRecording();
    stopAudioPlayback();
    modal.classList.remove('active');
  });

  toggleBtn.addEventListener('click', () => {
    if (isRecording) stopRecording();
    else startRecording();
  });
})();
</script>
