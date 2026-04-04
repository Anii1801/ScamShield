import { useState } from "react"
import axios from "axios"
import "./App.css"

const SAMPLE_MESSAGES = [
  "Your SBI account will be blocked in 2 hours. Verify OTP at bit.ly/sbi-verify immediately.",
  "Congratulations! You won Rs 50,000 KBC lottery. Send Aadhaar to claim your prize now.",
  "Aapka bank account band hone wala hai. Abhi OTP share karein warna paisa jayega.",
  "Your Zomato order is on the way. Delivery in 25 minutes. Thank you for ordering!",
  "TRAI will disconnect your mobile in 2 hours due to illegal activity. Call officer now.",
  "Your package is held at customs. Pay Rs 450 customs duty at fedex-india.xyz to release.",
]

const CATEGORY_COLORS = {
  "Banking / UPI Fraud": { bg: "#fff5f5", color: "#791F1F", border: "#f7c1c1" },
  "Lottery / Prize Scam": { bg: "#fffbeb", color: "#633806", border: "#FAC775" },
  "Job / Income Scam": { bg: "#f0f7ff", color: "#0C447C", border: "#B5D4F4" },
  "Loan Fraud": { bg: "#fdf4ff", color: "#4a1060", border: "#d9a8f0" },
  "Utility / SIM Scam": { bg: "#fff5f5", color: "#791F1F", border: "#f7c1c1" },
  "Govt Impersonation": { bg: "#fff5f5", color: "#791F1F", border: "#f7c1c1" },
  "Fake Delivery Scam": { bg: "#fffbeb", color: "#633806", border: "#FAC775" },
  "Hindi Language Scam": { bg: "#fff0f6", color: "#72243E", border: "#F4C0D1" },
  "Unknown": { bg: "#f5f4f0", color: "#444", border: "#ddd" },
}

export default function App() {
  const [contentSize, setContentSize] = useState("normal")
  const [text, setText] = useState("")
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)
  const [history, setHistory] = useState([])
  const [tab, setTab] = useState("scanner")

  // Call checker state
  const [phone, setPhone] = useState("")
  const [callResult, setCallResult] = useState(null)
  const [callLoading, setCallLoading] = useState(false)

  // OCR state
  const [ocrPreview, setOcrPreview] = useState(null)
  const [ocrResult, setOcrResult] = useState(null)
  const [ocrLoading, setOcrLoading] = useState(false)

  const [incomingCall, setIncomingCall] = useState(false)
  const [simNumber, setSimNumber] = useState("1407654321")
  const [callSimResult, setCallSimResult] = useState(null)
  const [callSimLoading, setCallSimLoading] = useState(false)

  const [urlInput, setUrlInput] = useState("")
  const [urlResult, setUrlResult] = useState(null)
  const [urlLoading, setUrlLoading] = useState(false)

  async function scanMessage() {
    if (!text.trim()) return
    setLoading(true)
    setResult(null)
    try {
      const res = await axios.post("https://scamshield-zkiw.onrender.com/predict", { text })
      setResult(res.data)
      setHistory(prev => [
        { text, ...res.data, time: new Date().toLocaleTimeString() },
        ...prev.slice(0, 19)
      ])
    } catch {
      setResult({ error: "Cannot connect to backend. Is Flask running on port 5000?" })
    }
    setLoading(false)
  }

  async function checkNumber() {
    if (!phone.trim()) return
    setCallLoading(true)
    setCallResult(null)
    try {
      const res = await axios.post("https://scamshield-zkiw.onrender.com/check-number", { number: phone })
      setCallResult(res.data)
    } catch {
      setCallResult({ error: "Cannot connect to backend." })
    }
    setCallLoading(false)
  }

  async function scanImage(e) {
    const file = e.target.files[0]
    if (!file) return

    const reader = new FileReader()
    reader.onload = async (ev) => {
      const base64 = ev.target.result
      setOcrPreview(base64)
      setOcrResult(null)
      setOcrLoading(true)

      try {
        const res = await axios.post("https://scamshield-zkiw.onrender.com/scan-image", { image: base64 })
        setOcrResult(res.data)
        if (res.data.prediction) {
          setHistory(prev => [
            { text: res.data.extracted_text, ...res.data, time: new Date().toLocaleTimeString() },
            ...prev.slice(0, 19)
          ])
        }
      } catch {
        setOcrResult({ error: "Could not process image. Make sure Flask is running." })
      }
      setOcrLoading(false)
    }
    reader.readAsDataURL(file)
  }

  async function exportPDF() {
    const { jsPDF } = await import("jspdf")
    const doc = new jsPDF()

    // Header
    doc.setFillColor(26, 26, 24)
    doc.rect(0, 0, 210, 30, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFontSize(20)
    doc.setFont("helvetica", "bold")
    doc.text("ScamShield AI - Scan Report", 14, 18)

    // Date
    doc.setFontSize(9)
    doc.setFont("helvetica", "normal")
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 26)

    // Stats box
    doc.setFillColor(245, 244, 240)
    doc.rect(10, 38, 190, 28, 'F')
    doc.setTextColor(26, 26, 24)
    doc.setFontSize(11)
    doc.setFont("helvetica", "bold")
    doc.text(`Total Scans: ${totalScans}`, 20, 50)
    doc.text(`Scams Caught: ${scamsCaught}`, 80, 50)
    doc.text(`Safe Messages: ${safeCount}`, 140, 50)
    doc.setFontSize(10)
    doc.text(`Detection Rate: ${detectionRate}%`, 20, 62)

    // Section title
    doc.setFontSize(13)
    doc.setFont("helvetica", "bold")
    doc.setTextColor(26, 26, 24)
    doc.text("Scan History", 14, 82)

    // Divider
    doc.setDrawColor(200, 200, 200)
    doc.line(14, 85, 196, 85)

    let y = 94

    history.forEach((h, i) => {
      if (y > 260) {
        doc.addPage()
        y = 20
      }

      // Row background
      const isScam = h.prediction === "scam"
      doc.setFillColor(isScam ? 255 : 244, isScam ? 245 : 251, isScam ? 245 : 235)
      doc.rect(10, y - 6, 190, 22, 'F')

      // Badge
      doc.setFillColor(isScam ? 226 : 99, isScam ? 75 : 153, isScam ? 74 : 34)
      doc.rect(14, y - 3, isScam ? 22 : 18, 8, 'F')
      doc.setTextColor(255, 255, 255)
      doc.setFontSize(8)
      doc.setFont("helvetica", "bold")
      doc.text(isScam ? "SCAM" : "SAFE", 16, y + 3)

      // Score
      doc.setTextColor(isScam ? 163 : 59, isScam ? 45 : 107, isScam ? 45 : 17)
      doc.setFontSize(9)
      doc.text(`${h.probability}% risk`, 42, y + 3)

      // Time
      doc.setTextColor(150, 150, 150)
      doc.text(h.time || "", 170, y + 3)

      // Message text
      doc.setTextColor(80, 80, 80)
      doc.setFont("helvetica", "normal")
      doc.setFontSize(8)
      const shortText = (h.text || "").slice(0, 90) + (h.text?.length > 90 ? "..." : "")
      doc.text(shortText, 14, y + 13)

      // Category
      if (h.category && isScam) {
        doc.setTextColor(120, 120, 120)
        doc.setFontSize(7)
        doc.text(`Category: ${h.category}`, 14, y + 19)
      }

      y += 28
    })

    if (history.length === 0) {
      doc.setTextColor(150, 150, 150)
      doc.setFontSize(11)
      doc.text("No scans recorded yet.", 14, y)
    }

    // Footer
    doc.setFillColor(26, 26, 24)
    doc.rect(0, 282, 210, 15, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFontSize(8)
    doc.text("ScamShield AI · Protecting India from digital fraud · Report to cybercrime.gov.in", 14, 291)

    doc.save(`ScamShield-Report-${new Date().toLocaleDateString()}.pdf`)
  }

  function simulateCall() {
    setIncomingCall(true)
    setCallSimResult(null)
  }

  async function analyzeSimCall() {
    setIncomingCall(false)
    setCallSimLoading(true)
    try {
      const res = await axios.post("https://scamshield-zkiw.onrender.com/check-number", { number: simNumber })
      setCallSimResult(res.data)
    } catch {
      setCallSimResult({ error: "Cannot connect to backend." })
    }
    setCallSimLoading(false)
  }

  async function analyzeUrl() {
  if (!urlInput.trim()) return
  setUrlLoading(true)
  setUrlResult(null)
  try {
    const res = await axios.post("https://scamshield-zkiw.onrender.com/analyze-url", { url: urlInput })
    setUrlResult(res.data)
  } catch {
    setUrlResult({ error: "Cannot connect to backend." })
  }
  setUrlLoading(false)
}

  const totalScans = history.length
  const scamsCaught = history.filter(h => h.prediction === "scam").length
  const safeCount = totalScans - scamsCaught
  const detectionRate = totalScans ? Math.round((scamsCaught / totalScans) * 100) : 0

  const categoryCounts = history.reduce((acc, h) => {
    if (h.prediction === "scam" && h.category) {
      acc[h.category] = (acc[h.category] || 0) + 1
    }
    return acc
  }, {})

  return (
    <div className="app">
      {/* Sidebar */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="brand-icon">🛡️</div>
          <div>
            <div className="brand-name">ScamShield</div>
            <div className="brand-sub">AI Detector v2</div>
          </div>
        </div>
        <nav>
          {[
            { id: "scanner", label: "Message Scanner", emoji: "💬" },
            { id: "screenshot", label: "Screenshot Scan", emoji: "📷" },
            { id: "call", label: "Call Checker", emoji: "📞" },
            { id: "simulator", label: "Call Simulator", emoji: "🎭" },
            { id: "urlcheck", label: "URL Checker", emoji: "🔗" },
            { id: "history", label: "Scan History", emoji: "🕓" },
            { id: "dashboard", label: "Dashboard", emoji: "📊" },
          ].map(item => (
            <div
              key={item.id}
              className={`nav-item ${tab === item.id ? "active" : ""}`}
              onClick={() => setTab(item.id)}
            >
              <span className="nav-emoji">{item.emoji}</span>
              {item.label}
              {item.id === "scanner" && scamsCaught > 0 && (
                <span className="nav-badge">{scamsCaught}</span>
              )}
            </div>
          ))}
        </nav>
        <div className="sidebar-footer">
          <div className="footer-stat">
            <span>Scans</span><strong>{totalScans}</strong>
          </div>
          <div className="footer-stat">
            <span>Caught</span><strong style={{ color: "#E24B4A" }}>{scamsCaught}</strong>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="main">
        <header className="topbar">
          <div className="topbar-left">
            <div className="topbar-title">
              {tab === "scanner" && "💬 Message Scanner"}
              {tab === "call" && "📞 Call Checker"}
              {tab === "history" && "🕓 Scan History"}
              {tab === "dashboard" && "📊 Dashboard"}
              {tab === "screenshot" && "📷 Screenshot Scanner"}
              {tab === "screenshot" && "Upload any scam screenshot to analyze"}
              {tab === "simulator" && "🎭 Call Simulator"}
              {tab === "urlcheck" && "🔗 URL Checker"}
            </div>
            <div className="topbar-sub">
              {tab === "scanner" && "Paste any SMS, WhatsApp or email"}
              {tab === "call" && "Check if a phone number is suspicious"}
              {tab === "history" && `${totalScans} scans this session`}
              {tab === "dashboard" && "Your detection stats"}
            </div>
          </div>
          <div className="topbar-right">
            <div className="resize-btns">
              <button className={`resize-btn ${contentSize === "compact" ? "active" : ""}`} onClick={() => setContentSize("compact")} title="Compact">▣</button>
              <button className={`resize-btn ${contentSize === "normal" ? "active" : ""}`} onClick={() => setContentSize("normal")} title="Normal">⊞</button>
              <button className={`resize-btn ${contentSize === "wide" ? "active" : ""}`} onClick={() => setContentSize("wide")} title="Wide">⛶</button>
            </div>
            <span className="badge-live">● AI Powered</span>
          </div>
        </header>

        <div className={`content ${contentSize}`}>

          {/* ── MESSAGE SCANNER TAB ── */}
          {tab === "scanner" && (
            <>
              <div className="card">
                <div className="card-label">Enter message to analyze</div>
                <textarea
                  className="input-area"
                  placeholder="Paste SMS, WhatsApp message, or email here... (English or Hindi)"
                  value={text}
                  onChange={e => setText(e.target.value)}
                />
                <div className="sample-label">Try a sample:</div>
                <div className="sample-row">
                  {SAMPLE_MESSAGES.map((msg, i) => (
                    <button key={i} className="sample-btn" onClick={() => { setText(msg); setResult(null) }}>
                      {i < 3 ? "🚨" : i === 3 ? "✅" : "🚨"} Sample {i + 1}
                    </button>
                  ))}
                </div>
                <div className="btn-row">
                  <button className="btn primary" onClick={scanMessage} disabled={loading || !text.trim()}>
                    {loading ? <span className="spinner-text">Scanning...</span> : "🔍 Scan Message"}
                  </button>
                  <button className="btn" onClick={() => { setText(""); setResult(null) }}>Clear</button>
                </div>
              </div>

              {loading && (
                <div className="loading-card">
                  <div className="loading-bar"><div className="loading-fill" /></div>
                  <div className="loading-text">AI is analyzing your message...</div>
                </div>
              )}

              {result && !result.error && (
                <div className={`result-card ${result.prediction} animate-in`}>
                  <div className="result-header">
                    <div>
                      <div className="result-title">
                        {result.prediction === "scam" ? "🚨 Scam Detected" : "✅ Message Looks Safe"}
                      </div>
                      {result.category && result.prediction === "scam" && (
                        <div className="result-category"
                          style={{
                            background: CATEGORY_COLORS[result.category]?.bg,
                            color: CATEGORY_COLORS[result.category]?.color,
                            border: `1px solid ${CATEGORY_COLORS[result.category]?.border}`
                          }}>
                          {result.category}
                        </div>
                      )}
                    </div>
                    <div className={`score-circle ${result.prediction}`}>
                      <div className="score-num">{result.probability}%</div>
                      <div className="score-label">risk</div>
                    </div>
                  </div>

                  <div className="result-body">
                    {/* Risk meter */}
                    <div className="meter-wrap">
                      <div className="meter-labels"><span>Safe</span><span>Dangerous</span></div>
                      <div className="meter-track">
                        <div className={`meter-fill ${result.prediction}`}
                          style={{ width: `${result.probability}%` }} />
                        <div className="meter-marker" style={{ left: `${result.probability}%` }} />
                      </div>
                    </div>

                    {/* Flags */}
                    {result.flags?.length > 0 && (
                      <div>
                        <div className="section-label">⚠️ Why it was flagged ({result.flags.length} signals):</div>
                        <div className="tag-row">
                          {result.flags.map((f, i) => (
                            <span key={i} className={`tag ${result.prediction === "scam" ? "danger" : "safe"}`}>
                              {f}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Advice box */}
                    <div className={`advice ${result.prediction}`}>
                      {result.prediction === "scam" ? (
                        <>
                          <strong>⛔ What to do:</strong>
                          <ul className="advice-list">
                            <li>Do NOT click any links in this message</li>
                            <li>Do NOT share OTP, PIN or bank details</li>
                            <li>Do NOT call back any number in this message</li>
                            <li>Block and report the sender</li>
                            <li>Report to cybercrime.gov.in or call 1930</li>
                          </ul>
                        </>
                      ) : (
                        "✅ This message appears genuine. Always stay cautious with unknown senders and never share OTPs."
                      )}
                    </div>
                  </div>
                </div>
              )}

              {result?.error && (
                <div className="error-card">⚠️ {result.error}</div>
              )}
            </>
          )}

          {/* ── CALL CHECKER TAB ── */}
          {tab === "call" && (
            <>
              <div className="card">
                <div className="card-label">Enter a phone number to check</div>
                <div className="phone-input-row">
                  <span className="phone-prefix">+91</span>
                  <input
                    className="phone-input"
                    type="tel"
                    placeholder="Enter 10-digit mobile number"
                    value={phone}
                    onChange={e => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    maxLength={10}
                  />
                </div>
                <div className="sample-row" style={{ marginTop: 12 }}>
                  {["9876543210", "1407654321", "Private", "08001234567"].map((n, i) => (
                    <button key={i} className="sample-btn" onClick={() => { setPhone(n); setCallResult(null) }}>
                      Sample {i + 1}
                    </button>
                  ))}
                </div>
                <div className="btn-row">
                  <button className="btn primary" onClick={checkNumber} disabled={callLoading || !phone.trim()}>
                    {callLoading ? "Checking..." : "📞 Check Number"}
                  </button>
                  <button className="btn" onClick={() => { setPhone(""); setCallResult(null) }}>Clear</button>
                </div>
              </div>

              {callResult && !callResult.error && (
                <div className={`result-card ${callResult.risk_score > 65 ? "scam" : callResult.risk_score > 40 ? "warn" : "safe"} animate-in`}>
                  <div className="result-header">
                    <div>
                      <div className="result-title">
                        {callResult.risk_score > 65 ? "🚨 High Risk Number" :
                          callResult.risk_score > 40 ? "⚠️ Medium Risk Number" : "✅ Low Risk Number"}
                      </div>
                      <div className="result-number">+91 {callResult.number}</div>
                    </div>
                    <div className={`score-circle ${callResult.risk_score > 65 ? "scam" : callResult.risk_score > 40 ? "warn" : "safe"}`}>
                      <div className="score-num">{callResult.risk_score}%</div>
                      <div className="score-label">risk</div>
                    </div>
                  </div>
                  <div className="result-body">
                    <div className="meter-wrap">
                      <div className="meter-labels"><span>Safe</span><span>Dangerous</span></div>
                      <div className="meter-track">
                        <div className={`meter-fill ${callResult.risk_score > 65 ? "scam" : callResult.risk_score > 40 ? "warn" : "safe"}`}
                          style={{ width: `${callResult.risk_score}%` }} />
                      </div>
                    </div>
                    <div className="tag-row">
                      {callResult.flags?.map((f, i) => (
                        <span key={i} className={`tag ${callResult.risk_score > 65 ? "danger" : "warn-tag"}`}>{f}</span>
                      ))}
                    </div>
                    <div className={`advice ${callResult.risk_score > 65 ? "scam" : "safe"}`}>
                      {callResult.advice}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* ── CALL SIMULATOR TAB ── */}
          {tab === "simulator" && (
            <>
              <div className="card">
                <div className="card-label">Simulate an incoming scam call — great for live demos</div>

                <div className="sim-setup">
                  <div className="sim-label">Fake caller number:</div>
                  <div className="sim-presets">
                    {[
                      { num: "1407654321", label: "Fake Bank" },
                      { num: "9876543210", label: "Unknown" },
                      { num: "08001234567", label: "Toll Free" },
                      { num: "Private", label: "Hidden Number" },
                    ].map((p, i) => (
                      <button
                        key={i}
                        className={`preset-btn ${simNumber === p.num ? "active" : ""}`}
                        onClick={() => { setSimNumber(p.num); setCallSimResult(null) }}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <div className="phone-input-row" style={{ marginTop: 12 }}>
                    <span className="phone-prefix">📞</span>
                    <input
                      className="phone-input"
                      placeholder="Or type any number"
                      value={simNumber}
                      onChange={e => setSimNumber(e.target.value)}
                    />
                  </div>
                </div>

                <div className="btn-row" style={{ marginTop: 16 }}>
                  <button className="btn primary" onClick={simulateCall}>
                    📲 Simulate Incoming Call
                  </button>
                </div>
              </div>

              {/* Incoming call popup */}
              {incomingCall && (
                <div className="call-overlay animate-in">
                  <div className="call-popup">
                    <div className="call-phone-icon">📱</div>
                    <div className="call-status">Incoming Call</div>
                    <div className="call-number">{simNumber}</div>
                    <div className="call-unknown">Unknown Caller</div>
                    <div className="call-wave">
                      <span /><span /><span /><span /><span />
                    </div>
                    <div className="call-actions">
                      <button className="call-btn decline" onClick={() => setIncomingCall(false)}>
                        ✕ Decline
                      </button>
                      <button className="call-btn analyze" onClick={analyzeSimCall}>
                        🛡️ Analyze
                      </button>
                    </div>
                    <div className="call-tip">Tap Analyze to check if this is a scam</div>
                  </div>
                </div>
              )}

              {callSimLoading && (
                <div className="loading-card">
                  <div className="loading-bar"><div className="loading-fill" /></div>
                  <div className="loading-text">Analyzing caller identity...</div>
                </div>
              )}

              {callSimResult && !callSimResult.error && (
                <div className={`result-card ${callSimResult.risk_score > 65 ? "scam" : callSimResult.risk_score > 40 ? "warn" : "safe"} animate-in`}>
                  <div className="result-header">
                    <div>
                      <div className="result-title">
                        {callSimResult.risk_score > 65 ? "🚨 Scam Call Detected!" :
                          callSimResult.risk_score > 40 ? "⚠️ Suspicious Caller" : "✅ Appears Legitimate"}
                      </div>
                      <div className="result-number">📞 {callSimResult.number}</div>
                    </div>
                    <div className={`score-circle ${callSimResult.risk_score > 65 ? "scam" : callSimResult.risk_score > 40 ? "warn" : "safe"}`}>
                      <div className="score-num">{callSimResult.risk_score}%</div>
                      <div className="score-label">risk</div>
                    </div>
                  </div>
                  <div className="result-body">
                    <div className="meter-wrap">
                      <div className="meter-labels"><span>Safe</span><span>Dangerous</span></div>
                      <div className="meter-track">
                        <div
                          className={`meter-fill ${callSimResult.risk_score > 65 ? "scam" : callSimResult.risk_score > 40 ? "warn" : "safe"}`}
                          style={{ width: `${callSimResult.risk_score}%` }}
                        />
                      </div>
                    </div>
                    <div className="tag-row">
                      {callSimResult.flags?.map((f, i) => (
                        <span key={i} className={`tag ${callSimResult.risk_score > 65 ? "danger" : "warn-tag"}`}>{f}</span>
                      ))}
                    </div>
                    <div className={`advice ${callSimResult.risk_score > 65 ? "scam" : "safe"}`}>
                      {callSimResult.risk_score > 65
                        ? "⛔ Do NOT answer. This matches known scam call patterns. Block this number immediately."
                        : callSimResult.advice}
                    </div>
                  </div>
                </div>
              )}
            </>
          )}

          {/* ── SCREENSHOT TAB ── */}
          {tab === "screenshot" && (
            <>
              <div className="card">
                <div className="card-label">Upload a screenshot of a suspicious message</div>

                <label className="upload-zone">
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: "none" }}
                    onChange={scanImage}
                  />
                  {ocrPreview ? (
                    <img src={ocrPreview} alt="preview" className="upload-preview" />
                  ) : (
                    <div className="upload-placeholder">
                      <div className="upload-icon">📷</div>
                      <div className="upload-text">Click to upload screenshot</div>
                      <div className="upload-sub">Supports JPG, PNG, WebP · English & Hindi</div>
                    </div>
                  )}
                </label>

                {ocrPreview && (
                  <div className="btn-row" style={{ marginTop: 12 }}>
                    <label className="btn primary" style={{ cursor: "pointer" }}>
                      <input type="file" accept="image/*" style={{ display: "none" }} onChange={scanImage} />
                      📷 Upload Different Image
                    </label>
                    <button className="btn" onClick={() => { setOcrPreview(null); setOcrResult(null) }}>
                      Clear
                    </button>
                  </div>
                )}
              </div>

              {ocrLoading && (
                <div className="loading-card">
                  <div className="loading-bar"><div className="loading-fill" /></div>
                  <div className="loading-text">Reading text from image with OCR...</div>
                </div>
              )}

              {ocrResult && !ocrResult.error && (
                <>
                  {ocrResult.extracted_text && (
                    <div className="card">
                      <div className="card-label">📝 Text extracted from image:</div>
                      <div className="extracted-text">{ocrResult.extracted_text}</div>
                    </div>
                  )}

                  <div className={`result-card ${ocrResult.prediction} animate-in`}>
                    <div className="result-header">
                      <div>
                        <div className="result-title">
                          {ocrResult.prediction === "scam" ? "🚨 Scam Detected in Screenshot" : "✅ Screenshot Looks Safe"}
                        </div>
                        {ocrResult.category && ocrResult.prediction === "scam" && (
                          <div className="result-category"
                            style={{
                              background: CATEGORY_COLORS[ocrResult.category]?.bg,
                              color: CATEGORY_COLORS[ocrResult.category]?.color,
                              border: `1px solid ${CATEGORY_COLORS[ocrResult.category]?.border}`
                            }}>
                            {ocrResult.category}
                          </div>
                        )}
                      </div>
                      <div className={`score-circle ${ocrResult.prediction}`}>
                        <div className="score-num">{ocrResult.probability}%</div>
                        <div className="score-label">risk</div>
                      </div>
                    </div>
                    <div className="result-body">
                      <div className="meter-wrap">
                        <div className="meter-labels"><span>Safe</span><span>Dangerous</span></div>
                        <div className="meter-track">
                          <div className={`meter-fill ${ocrResult.prediction}`}
                            style={{ width: `${ocrResult.probability}%` }} />
                        </div>
                      </div>
                      {ocrResult.flags?.length > 0 && (
                        <div>
                          <div className="section-label">⚠️ Signals detected ({ocrResult.flags.length}):</div>
                          <div className="tag-row">
                            {ocrResult.flags.map((f, i) => (
                              <span key={i} className={`tag ${ocrResult.prediction === "scam" ? "danger" : "safe"}`}>{f}</span>
                            ))}
                          </div>
                        </div>
                      )}
                      <div className={`advice ${ocrResult.prediction}`}>
                        {ocrResult.prediction === "scam"
                          ? "⛔ This screenshot contains scam content. Do not act on this message."
                          : "✅ No scam patterns found in this screenshot."}
                      </div>
                    </div>
                  </div>
                </>
              )}

              {ocrResult?.error && (
                <div className="error-card">⚠️ {ocrResult.error}</div>
              )}
            </>
          )}

          {/* ── HISTORY TAB ── */}
          {tab === "history" && (
            <div className="card">
              <div className="card-label">
                {totalScans} scans · {scamsCaught} scams · {safeCount} safe
              </div>
              {history.length === 0 ? (
                <div className="empty">No scans yet. Go to Message Scanner to start.</div>
              ) : (
                <div className="history-list">
                  {history.map((h, i) => (
                    <div key={i} className={`history-item ${h.prediction}`}>
                      <div className="history-top">
                        <span className={`history-badge ${h.prediction}`}>
                          {h.prediction === "scam" ? "🚨 Scam" : "✅ Safe"}
                        </span>
                        {h.category && h.prediction === "scam" && (
                          <span className="history-category">{h.category}</span>
                        )}
                        <span className="history-time">{h.time}</span>
                        <span className="history-score">{h.probability}%</span>
                      </div>
                      <div className="history-text">
                        {h.text.slice(0, 120)}{h.text.length > 120 ? "…" : ""}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── URL CHECKER TAB ── */}
{tab === "urlcheck" && (
  <>
    <div className="card">
      <div className="card-label">Paste any suspicious link to analyze</div>
      <input
        className="url-input"
        placeholder="https://sbi-verify-kyc.xyz/login"
        value={urlInput}
        onChange={e => setUrlInput(e.target.value)}
      />
      <div className="sample-label">Try these suspicious URLs:</div>
      <div className="sample-row">
        {[
          "http://sbi-kyc-verify.xyz/login",
          "https://bit.ly/hdfc-secure",
          "http://192.168.1.1/paytm/login",
          "https://amazon-lucky-winner.tk/claim",
        ].map((url, i) => (
          <button key={i} className="sample-btn"
            onClick={() => { setUrlInput(url); setUrlResult(null) }}>
            Sample {i + 1}
          </button>
        ))}
      </div>
      <div className="btn-row">
        <button className="btn primary"
          onClick={analyzeUrl}
          disabled={urlLoading || !urlInput.trim()}>
          {urlLoading ? "Analyzing..." : "🔗 Analyze URL"}
        </button>
        <button className="btn" onClick={() => { setUrlInput(""); setUrlResult(null) }}>
          Clear
        </button>
      </div>
    </div>

    {urlLoading && (
      <div className="loading-card">
        <div className="loading-bar"><div className="loading-fill" /></div>
        <div className="loading-text">Analyzing URL for phishing patterns...</div>
      </div>
    )}

    {urlResult && !urlResult.error && (
      <div className={`result-card ${urlResult.prediction} animate-in`}>
        <div className="result-header">
          <div>
            <div className="result-title">
              {urlResult.risk_score > 65 ? "🚨 Dangerous URL" :
               urlResult.risk_score > 35 ? "⚠️ Suspicious URL" : "✅ URL Looks Safe"}
            </div>
            <div className="result-number" style={{wordBreak:"break-all", fontSize:11, marginTop:6}}>
              {urlResult.url}
            </div>
          </div>
          <div className={`score-circle ${urlResult.prediction}`}>
            <div className="score-num">{urlResult.risk_score}%</div>
            <div className="score-label">risk</div>
          </div>
        </div>
        <div className="result-body">
          <div className="meter-wrap">
            <div className="meter-labels"><span>Safe</span><span>Dangerous</span></div>
            <div className="meter-track">
              <div className={`meter-fill ${urlResult.prediction}`}
                style={{ width: `${urlResult.risk_score}%` }} />
            </div>
          </div>
          <div>
            <div className="section-label">⚠️ Issues found:</div>
            <div className="tag-row">
              {urlResult.flags?.map((f, i) => (
                <span key={i} className={`tag ${urlResult.prediction === "scam" ? "danger" : "warn-tag"}`}>
                  {f}
                </span>
              ))}
            </div>
          </div>
          <div className={`advice ${urlResult.prediction}`}>
            {urlResult.advice}
          </div>
        </div>
      </div>
    )}

    {urlResult?.error && (
      <div className="error-card">⚠️ {urlResult.error}</div>
    )}
  </>
)}

          {/* ── DASHBOARD TAB ── */}
          {tab === "dashboard" && (
            <>
              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button className="btn primary" onClick={exportPDF} disabled={history.length === 0}>
                  📄 Export PDF Report
                </button>
              </div>
              <div className="stats-grid">
                {[
                  { num: totalScans, label: "Total scans", color: "#1a1a18" },
                  { num: scamsCaught, label: "Scams caught", color: "#E24B4A" },
                  { num: safeCount, label: "Safe messages", color: "#639922" },
                  { num: detectionRate + "%", label: "Detection rate", color: "#378ADD" },
                ].map((s, i) => (
                  <div key={i} className="stat-card">
                    <div className="stat-num" style={{ color: s.color }}>{s.num}</div>
                    <div className="stat-label">{s.label}</div>
                  </div>
                ))}
              </div>

              {Object.keys(categoryCounts).length > 0 && (
                <div className="card">
                  <div className="card-label">Scam types detected</div>
                  <div className="category-list">
                    {Object.entries(categoryCounts)
                      .sort((a, b) => b[1] - a[1])
                      .map(([cat, count]) => (
                        <div key={cat} className="category-row">
                          <div className="category-name">{cat}</div>
                          <div className="category-bar-wrap">
                            <div className="category-bar"
                              style={{
                                width: `${(count / scamsCaught) * 100}%`,
                                background: CATEGORY_COLORS[cat]?.color || "#E24B4A"
                              }} />
                          </div>
                          <div className="category-count">{count}</div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              <div className="card">
                <div className="card-label">How ScamShield works</div>
                <div className="how-list">
                  {[
                    ["💬", "Paste any suspicious message in English or Hindi"],
                    ["🧠", "Ensemble AI (3 models voting) scores the message"],
                    ["🔍", "10 pattern detectors check for scam signals"],
                    ["📊", "Risk score + category + explanation shown instantly"],
                    ["📞", "Call checker flags suspicious phone numbers"],
                  ].map(([emoji, text], i) => (
                    <div key={i} className="how-item">
                      <span className="how-emoji">{emoji}</span>
                      <span>{text}</span>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

        </div>
      </main>
    </div>
  )
}