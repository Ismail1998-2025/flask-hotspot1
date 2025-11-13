Hotspot OCR + Flask (local)
===========================

What this package contains:
- index.html, static/style.css, static/script.js, static/01.png
- app.py (Flask server handling OCR + simple auth)
- requirements.txt

How it works:
- The client page can open the camera and take a photo (auto or manual).
- The photo is POSTed to /api/ocr where server-side pytesseract (and preprocessing) reads the text.
- Parsed username/password returned to client; client may then call /api/auth (demo) to validate.
- This allows accurate OCR with server-side tools (no external internet required).

Important prerequisites:
- You MUST install the Tesseract OCR engine on the host system.
  - On Debian/Ubuntu: sudo apt-get update && sudo apt-get install -y tesseract-ocr libtesseract-dev
  - On macOS (Homebrew): brew install tesseract
- Python dependencies:
  - pip install -r requirements.txt

Run:
1) python3 -m venv venv
2) source venv/bin/activate   (on Windows: venv\Scripts\activate)
3) pip install -r requirements.txt
4) python app.py
5) Open browser on a device in same LAN: http://<HOST_IP>:5000/
   e.g. http://192.168.1.10:5000/

Notes:
- For production inside MikroTik hotspot, copy the static files into the router's hotspot directory and
  run this Flask server on a local host reachable from clients (or integrate with router webserver).
- This demo uses a simple in-memory VALID_USERS dict (admin/1234, demo/demo).
- If OCR fails for Arabic text, try printing credentials in English or numeric-only password for reliability.
