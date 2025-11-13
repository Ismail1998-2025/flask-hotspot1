from flask import Flask, request, jsonify, send_from_directory, render_template_string
from werkzeug.utils import secure_filename
import os
import io
from PIL import Image, ImageFilter, ImageOps
import pytesseract

# Config
UPLOAD_FOLDER = 'uploads'
ALLOWED_EXT = set(['png','jpg','jpeg','bmp'])
VALID_USERS = {'admin':'1234','demo':'demo'}

app = Flask(__name__, static_folder='static', static_url_path='/static')
app.config['UPLOAD_FOLDER'] = UPLOAD_FOLDER
os.makedirs(UPLOAD_FOLDER, exist_ok=True)

# Serve main page
@app.route('/')
def index():
    return send_from_directory('.', 'index.html')

# OCR endpoint
@app.route('/api/ocr', methods=['POST'])
def ocr():
    if 'file' not in request.files:
        return jsonify({'ok':False, 'error':'no_file'})
    f = request.files['file']
    filename = secure_filename(f.filename or 'capture.jpg')
    ext = filename.rsplit('.',1)[-1].lower() if '.' in filename else 'jpg'
    if ext not in ALLOWED_EXT:
        # accept anyway but try to open
        pass
    data = f.read()
    try:
        img = Image.open(io.BytesIO(data)).convert('RGB')
    except Exception as e:
        return jsonify({'ok':False, 'error':'invalid_image','detail':str(e)})
    # Preprocess: resize, convert to grayscale, enhance contrast
    img = img.resize((int(img.width*1.2), int(img.height*1.2)))
    img = ImageOps.grayscale(img)
    img = img.filter(ImageFilter.SHARPEN)
    # try thresholding
    try:
        import numpy as np
        arr = np.array(img)
        # adaptive-ish threshold
        mean = arr.mean()
        arr = ((arr > mean*0.9) * 255).astype('uint8')
        img = Image.fromarray(arr)
    except Exception:
        pass

    # OCR
    try:
        text = pytesseract.image_to_string(img, lang='eng+ara')
        text = text.strip()
    except Exception as e:
        return jsonify({'ok':False, 'error':'ocr_failed','detail':str(e)})
    # parse credentials
    username = None
    password = None
    lines = [l.strip() for l in text.splitlines() if l.strip()]
    if len(lines) >= 2:
        username = lines[0].split()[-1] if ':' in lines[0] else lines[0].split()[0]
        password = lines[1].split()[-1] if ':' in lines[1] else lines[1].split()[0]
    else:
        # try regex patterns
        import re
        m_user = re.search(r'(?:username|user|اسم\s*المستخدم)[:\s]*([A-Za-z0-9_\-]+)', text, re.I)
        m_pass = re.search(r'(?:password|pass|كلمة\s*المرور)[:\s]*([A-Za-z0-9_\-]+)', text, re.I)
        if m_user: username = m_user.group(1)
        if m_pass: password = m_pass.group(1)
        if not username or not password:
            parts = text.replace('\n',' ').split()
            if len(parts) >= 2:
                username, password = parts[0], parts[1]
    if username and password:
        return jsonify({'ok':True, 'username':username, 'password':password, 'text': text})
    return jsonify({'ok':False, 'error':'no_credentials', 'text': text})

# simple auth endpoint for demo (would be /login in mikrotik)
@app.route('/api/auth', methods=['POST'])
def auth():
    data = request.get_json() or {}
    u = data.get('username','').strip()
    p = data.get('password','').strip()
    if u in VALID_USERS and VALID_USERS[u] == p:
        # duration hours default 8
        return jsonify({'ok':True, 'message':'تم التحقق','duration':8})
    return jsonify({'ok':False, 'message':'بيانات غير صحيحة'}), 401

if __name__ == '__main__':
    # note: pytesseract requires tesseract installed on host system.
    app.run(host='0.0.0.0', port=5000, debug=True)
