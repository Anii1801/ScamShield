from flask import Flask, request, jsonify
from flask_cors import CORS
import pickle
import re
import base64
import pytesseract
from PIL import Image
import io

pytesseract.pytesseract.tesseract_cmd = r'C:\Program Files\Tesseract-OCR\tesseract.exe'

app = Flask(__name__)
CORS(app)

model = pickle.load(open('model.pkl', 'rb'))
vectorizer = pickle.load(open('vectorizer.pkl', 'rb'))

SCAM_PATTERNS = {
    "Urgency detected":        r'\b(urgent|immediately|now|tonight|2 hours|24 hours|blocked|deactivated|suspended|disconnect)\b',
    "OTP / credential ask":    r'\b(otp|password|pin|credentials|bank details|share|verify)\b',
    "Suspicious link":         r'(bit\.ly|tinyurl|\.xyz|\.top|\.click|http[s]?://(?!irctc|sbi\.co\.in|hdfc|icici)[^\s]+)',
    "Prize / lottery scam":    r'\b(won|winner|congratulations|prize|lottery|lucky|claim|reward)\b',
    "Bank impersonation":      r'\b(sbi|hdfc|icici|axis|pnb|paytm|upi|fastag|kyc|rbi|uidai)\b',
    "Threat / fear tactic":    r'\b(arrested|case registered|cbi|police|cyber crime|legal action|warrant)\b',
    "Fee / payment fraud":     r'\b(pay|fee|processing|charge|deposit|registration fee|delivery charge)\b',
    "Govt impersonation":      r'\b(aadhaar|pan card|income tax|epfo|trai|bsnl|lic|government)\b',
    "Hindi scam detected":     r'(band hone|turant karein|rupaye jeete|yojana|OTP share|agent ke saath)',
    "Phone number in message": r'\b[6-9]\d{9}\b',
}

def clean_text(text):
    text = str(text).lower()
    text = re.sub(r'http\S+',          ' SUSPICIOUSLINK ', text)
    text = re.sub(r'bit\.ly\S*',       ' SHORTLINK ',      text)
    text = re.sub(r'\d{10}',           ' PHONENUMBER ',    text)
    text = re.sub(r'rs\.?\s*\d+',      ' MONEYAMOUNT ',    text)
    text = re.sub(r'\d{4,6}',          ' OTP ',            text)
    return text

def get_category(text):
    if re.search(r'bank|upi|otp|kyc|atm|paytm', text, re.I):
        return "Banking / UPI Fraud"
    elif re.search(r'lottery|prize|won|lucky|congratulations', text, re.I):
        return "Lottery / Prize Scam"
    elif re.search(r'job|work from home|earn|salary|hiring', text, re.I):
        return "Job / Income Scam"
    elif re.search(r'loan|emi|interest|credit', text, re.I):
        return "Loan Fraud"
    elif re.search(r'electricity|bsnl|jio|sim|connection|disconnect', text, re.I):
        return "Utility / SIM Scam"
    elif re.search(r'aadhaar|pan|income tax|cbi|police|trai', text, re.I):
        return "Govt Impersonation"
    elif re.search(r'delivery|parcel|customs|courier|package', text, re.I):
        return "Fake Delivery Scam"
    elif re.search(r'band hone|turant|rupaye|yojana|sarkari', text, re.I):
        return "Hindi Language Scam"
    return "Unknown"

def run_detection(text):
    cleaned = clean_text(text)
    vec = vectorizer.transform([cleaned])
    prob = model.predict_proba(vec)[0][1]

    flags = []
    hard_hits = 0
    for label, pattern in SCAM_PATTERNS.items():
        if re.search(pattern, text, re.IGNORECASE):
            flags.append(label)
            hard_hits += 1

    if hard_hits >= 3:
        prob = min(prob + 0.15, 0.99)
    elif hard_hits >= 2:
        prob = min(prob + 0.08, 0.99)
    elif hard_hits == 0 and prob < 0.7:
        prob = max(prob - 0.05, 0.01)

    return {
        "prediction": "scam" if prob > 0.5 else "safe",
        "probability": round(float(prob) * 100, 1),
        "flags": flags,
        "category": get_category(text),
        "hard_hits": hard_hits
    }


# ─── ROUTES ───

@app.route('/predict', methods=['POST'])
def predict():
    data = request.json
    text = data.get('text', '')
    if not text.strip():
        return jsonify({"error": "No text provided"}), 400
    return jsonify(run_detection(text))


@app.route('/scan-image', methods=['POST'])
def scan_image():
    try:
        data = request.json
        image_data = data.get('image', '')

        if ',' in image_data:
            image_data = image_data.split(',')[1]

        img_bytes = base64.b64decode(image_data)
        img = Image.open(io.BytesIO(img_bytes))

        text = pytesseract.image_to_string(img, lang='eng+hin')
        text = text.strip()

        if not text:
            return jsonify({"error": "No text found in image. Try a clearer screenshot."}), 400

        result = run_detection(text)
        result["extracted_text"] = text
        return jsonify(result)

    except Exception as e:
        return jsonify({"error": f"Image processing failed: {str(e)}"}), 500


@app.route('/check-number', methods=['POST'])
def check_number():
    data = request.json
    number = str(data.get('number', '')).strip().replace(' ', '').replace('-', '')

    risk_score = 30
    flags = []

    if len(number) < 8:
        risk_score += 40
        flags.append("Unusually short number")

    if number.startswith('+') and not number.startswith('+91'):
        risk_score += 35
        flags.append("Foreign number claiming Indian identity")

    if re.match(r'^(\+?91)?140', number):
        risk_score += 50
        flags.append("Telemarketing / bulk SMS prefix")

    if re.match(r'^(\+?91)?160', number):
        risk_score += 30
        flags.append("Service call prefix")

    if number.lower() in ['private', 'unknown', 'withheld', '']:
        risk_score = 75
        flags.append("Hidden / private number")

    risk_score = min(risk_score, 99)
    level = "High Risk" if risk_score > 65 else "Medium Risk" if risk_score > 40 else "Low Risk"

    return jsonify({
        "number": number,
        "risk_score": risk_score,
        "risk_level": level,
        "flags": flags if flags else ["No specific risk patterns detected"],
        "advice": "Do not share OTP or personal details" if risk_score > 65 else "Stay cautious with unknown callers"
    })


@app.route('/analyze-url', methods=['POST'])
def analyze_url():
    data = request.json
    url = data.get('url', '').strip()

    if not url:
        return jsonify({"error": "No URL provided"}), 400

    risk_score = 0
    flags = []

    if re.search(r'\.(xyz|top|click|tk|ml|ga|cf|gq|pw|cc|su)$', url, re.I):
        risk_score += 40
        flags.append("Suspicious domain extension")

    if re.search(r'(bit\.ly|tinyurl|t\.co|goo\.gl|ow\.ly|short\.io|rb\.gy)', url, re.I):
        risk_score += 35
        flags.append("URL shortener detected")

    if re.search(r'https?://\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}', url):
        risk_score += 50
        flags.append("IP address used instead of domain")

    if re.search(r'(sbi|hdfc|icici|paytm|amazon|flipkart|google|microsoft).*(\.xyz|\.top|\.net|\.cc|-secure|-verify|-kyc|-login)', url, re.I):
        risk_score += 55
        flags.append("Brand name in suspicious domain")

    parts = re.sub(r'https?://', '', url).split('/')[0].split('.')
    if len(parts) > 4:
        risk_score += 25
        flags.append("Too many subdomains")

    if re.search(r'(verify|secure|login|update|kyc|otp|account|confirm|validate|authenticate)', url, re.I):
        risk_score += 20
        flags.append("Phishing keywords in URL")

    domain = re.sub(r'https?://', '', url).split('/')[0]
    if domain.count('-') >= 3:
        risk_score += 20
        flags.append("Excessive hyphens in domain")

    if url.startswith('http://'):
        risk_score += 15
        flags.append("Not using secure HTTPS")

    if len(url) > 100:
        risk_score += 10
        flags.append("Unusually long URL")

    risk_score = min(risk_score, 99)
    prediction = "scam" if risk_score > 50 else "safe"
    level = "High Risk" if risk_score > 65 else "Medium Risk" if risk_score > 35 else "Low Risk"

    return jsonify({
        "url": url,
        "risk_score": risk_score,
        "risk_level": level,
        "prediction": prediction,
        "flags": flags if flags else ["No suspicious patterns found"],
        "advice": "Do not visit this URL" if risk_score > 65 else
                  "Proceed with caution" if risk_score > 35 else
                  "URL appears safe"
    })


@app.route('/health', methods=['GET'])
def health():
    return jsonify({"status": "ok", "model": "ensemble-v2"})


if __name__ == '__main__':
    app.run(debug=True, port=5000)