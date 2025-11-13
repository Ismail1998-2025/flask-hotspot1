/* client-side: capture image and POST to /api/ocr; handle responses */
(() => {
  const API_OCR = '/api/ocr';
  const API_AUTH = '/api/auth'; // demo server-side auth
  const CAPTURE_DELAY_MS = 1200;

  let camBtn, video, canvas, scanStatus, cameraModal, fileInput, uploadBtn, forceCaptureBtn, closeCamBtn;
  document.addEventListener('DOMContentLoaded', ()=>{
    camBtn = document.getElementById('camBtn');
    video = document.getElementById('video');
    canvas = document.getElementById('canvas');
    scanStatus = document.getElementById('scanStatus');
    cameraModal = document.getElementById('cameraModal');
    fileInput = document.getElementById('fileInput');
    uploadBtn = document.getElementById('uploadBtn');
    forceCaptureBtn = document.getElementById('forceCaptureBtn');
    closeCamBtn = document.getElementById('closeCamBtn');

    camBtn.addEventListener('click', openCameraUI);
    forceCaptureBtn.addEventListener('click', manualCapture);
    closeCamBtn.addEventListener('click', closeCamera);
    uploadBtn.addEventListener('click', ()=>fileInput.click());
    fileInput.addEventListener('change', uploadFile);

    // POS card
    const posCard = document.getElementById('posCard');
    posCard && posCard.addEventListener('click', ()=>{ document.getElementById('mainPage').style.display='none'; document.getElementById('posPage').style.display='block'; loadPOS(); });
    document.getElementById('backBtn') && document.getElementById('backBtn').addEventListener('click', ()=>{ document.getElementById('mainPage').style.display='block'; document.getElementById('posPage').style.display='none'; });

    // basic login form leaves to server /api/auth
    document.getElementById('loginForm').addEventListener('submit', async (e)=>{
      // let server handle it
    });
  });

  function openCameraUI(){
    cameraModal.classList.add('active');
    startCameraAndCapture();
  }

  async function startCameraAndCapture(){
    scanStatus.textContent = 'جاري تفعيل الكاميرا...';
    try{
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
      window._localStream = stream;
      video.srcObject = stream;
      await video.play();
      scanStatus.textContent = 'انتظر قليلاً — سيتم التقاط صورة تلقائياً';
      setTimeout(()=>{ captureAndSend(); }, CAPTURE_DELAY_MS);
    }catch(err){
      console.error(err);
      alert('تعذر الوصول إلى الكاميرا. تأكد من الأذونات واستخدم localhost أو https.');
      cameraModal.classList.remove('active');
    }
  }

  async function captureAndSend(){
    try{
      const vw = video.videoWidth, vh = video.videoHeight;
      if(!vw || !vh){ scanStatus.textContent = 'الكاميرا غير جاهزة'; return; }
      const ctx = canvas.getContext('2d');
      // crop central region
      const cropW = Math.floor(vw * 0.9), cropH = Math.floor(vh * 0.5);
      const sx = Math.floor((vw - cropW)/2), sy = Math.floor((vh - cropH)/2);
      canvas.width = cropW; canvas.height = cropH;
      ctx.drawImage(video, sx, sy, cropW, cropH, 0, 0, cropW, cropH);
      // convert to blob
      canvas.toBlob(async (blob)=>{
        if(!blob){ scanStatus.textContent = 'فشل أخذ الصورة'; return; }
        scanStatus.textContent = 'جارٍ إرسال الصورة لخادم OCR...';
        const form = new FormData();
        form.append('file', blob, 'capture.jpg');
        const res = await fetch(API_OCR, { method: 'POST', body: form });
        const json = await res.json();
        if(json.ok && json.username){
          scanStatus.textContent = `مكتشف: ${json.username} / ${json.password} — محاولة تسجيل...`;
          // try server-side auth
          const authRes = await fetch(API_AUTH, { method:'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({username:json.username,password:json.password})});
          const authJson = await authRes.json();
          if(authJson.ok){
            scanStatus.textContent = 'مصادقة ناجحة — الانتقال';
            closeCamera();
            showWelcome(authJson.duration || 8);
            return;
          } else {
            scanStatus.textContent = 'بيانات البطاقة غير صحيحة';
          }
        } else {
          scanStatus.textContent = 'لم يتم استخراج بيانات، استخدم رفع صورة أو الالتقاط اليدوي';
        }
      }, 'image/jpeg', 0.9);
    }catch(err){
      console.error(err);
      scanStatus.textContent = 'خطأ أثناء المعالجة';
    }
  }

  function manualCapture(){
    captureAndSend();
  }

  function closeCamera(){
    cameraModal.classList.remove('active');
    try{ if(window._localStream){ window._localStream.getTracks().forEach(t=>t.stop()); window._localStream = null; } }catch(e){}
  }

  async function uploadFile(e){
    const file = e.target.files[0];
    if(!file) return;
    scanStatus.textContent = 'جارٍ رفع الصورة...';
    const form = new FormData();
    form.append('file', file);
    try{
      const res = await fetch(API_OCR, { method:'POST', body: form });
      const json = await res.json();
      if(json.ok && json.username){
        scanStatus.textContent = `مكتشف: ${json.username} / ${json.password} — محاولة تسجيل...`;
        const authRes = await fetch(API_AUTH, { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({username:json.username,password:json.password})});
        const authJson = await authRes.json();
        if(authJson.ok){ scanStatus.textContent='مصادقة ناجحة'; closeCamera(); showWelcome(authJson.duration||8); }
        else scanStatus.textContent='بيانات غير صحيحة';
      } else {
        scanStatus.textContent = 'لم يتم استخراج بيانات من الصورة';
      }
    }catch(err){ console.error(err); scanStatus.textContent='خطأ بالرفع'; }
  }

  function showWelcome(hours){
    document.getElementById('mainPage').style.display='none';
    document.getElementById('posPage').style.display='none';
    const welcome = document.getElementById('welcomePage');
    welcome.style.display='block';
    // simple countdown
    let remaining = (hours||8)*3600;
    const el = document.getElementById('timeLeft');
    const id = setInterval(()=>{
      if(remaining<=0){ el.textContent='انتهت صلاحية البطاقة'; clearInterval(id); return; }
      const h = Math.floor(remaining/3600), m = Math.floor((remaining%3600)/60), s = remaining%60;
      el.textContent = `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
      remaining--;
    },1000);
  }

  function loadPOS(){
    const posData = [
      {name:'أحمد خالد',place:'مقابل المدرسة الثانوية'},
      {name:'محمد يوسف',place:'الشارع العام - قرب المخبز'},
      {name:'سارة أحمد',place:'سوبرماركت الراية'}
    ];
    const tbody = document.getElementById('posTable');
    if(tbody) tbody.innerHTML = posData.map(p=>`<tr><td>${p.name}</td><td>${p.place}</td></tr>`).join('');
  }
})();
