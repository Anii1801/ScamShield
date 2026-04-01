import pandas as pd
import numpy as np
import pickle
import re
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.ensemble import RandomForestClassifier, VotingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.svm import LinearSVC
from sklearn.calibration import CalibratedClassifierCV
from sklearn.model_selection import train_test_split
from sklearn.metrics import classification_report

print("Loading datasets...")

# ─── DATASET 1: UCI SMS Spam ───
try:
    url = "https://raw.githubusercontent.com/justmarkham/pycon-2016-tutorial/master/data/sms.tsv"
    df1 = pd.read_csv(url, sep='\t', header=None, names=['label','text'])
    df1['label'] = df1['label'].map({'ham': 0, 'spam': 1})
    print(f"UCI SMS: {len(df1)} messages")
except:
    df1 = pd.DataFrame(columns=['label','text'])
    print("UCI dataset unavailable")

# ─── DATASET 2: Enron phishing ───
try:
    url2 = "https://raw.githubusercontent.com/MWiechmann/enron_spam_data/master/enron_spam_data.csv"
    df2 = pd.read_csv(url2, usecols=['Subject','Spam/Ham'])
    df2 = df2.rename(columns={'Subject':'text','Spam/Ham':'label'})
    df2['label'] = df2['label'].map({'ham': 0, 'spam': 1})
    df2 = df2.dropna().head(3000)
    print(f"Enron: {len(df2)} messages")
except:
    df2 = pd.DataFrame(columns=['label','text'])
    print("Enron dataset unavailable")

# ─── DATASET 3: Massive Indian scam dataset ───
indian_data = [

    # ── BANKING SCAMS (English) ──
    ("Your SBI account will be blocked in 2 hours. Verify OTP at bit.ly/sbi now", 1),
    ("HDFC Bank: Your account is suspended. Call 9876543210 immediately", 1),
    ("Dear customer your ICICI debit card is blocked. Update KYC at icici-kyc.xyz", 1),
    ("Axis Bank Alert: Suspicious transaction Rs 24,000. Call us to block it now", 1),
    ("Your bank account has been compromised. Share OTP received on your mobile", 1),
    ("RBI has frozen your account due to suspicious activity. Call officer now", 1),
    ("Your net banking password will expire tonight. Click here to renew immediately", 1),
    ("PNB: Your ATM card is blocked. Provide card number and PIN to reactivate", 1),
    ("Bank of Baroda: Urgent KYC verification required. Account closes in 24 hours", 1),
    ("Kotak Bank: Your account access restricted. Update Aadhaar at kotak-kyc.com", 1),
    ("YES Bank: Unauthorized access detected. Verify identity at yesbank-secure.xyz", 1),
    ("Canara Bank: Your FD matured. Claim Rs 1,25,000 by sharing account details", 1),
    ("IndusInd Bank: Card transaction declined due to KYC issue. Update now", 1),
    ("IDBI Bank: Your account will be deactivated. Complete video KYC urgently", 1),
    ("Federal Bank: Suspicious login attempt. Verify OTP to secure your account", 1),

    # ── UPI/PAYMENT SCAMS ──
    ("You have received Rs 10,000 on UPI. Click link to accept the payment now", 1),
    ("Paytm KYC expired. Account blocked. Update at paytm-kyc-update.com", 1),
    ("PhonePe: Your UPI ID deactivated. Verify now or lose your money", 1),
    ("Google Pay reward Rs 500 unclaimed. Enter PIN to receive your cashback", 1),
    ("Send Rs 1 to verify your UPI and receive Rs 5000 instantly", 1),
    ("Your UPI transaction failed. Rs 8,500 held. Call to release your money", 1),
    ("BHIM UPI: Security upgrade required. Share UPI PIN to complete upgrade", 1),
    ("Amazon Pay: Your wallet blocked. Verify KYC at amazonpay-kyc.net", 1),
    ("Mobikwik: Unclaimed cashback Rs 2,300. Verify account to receive", 1),
    ("FreeCharge: Your account will be closed. Transfer balance before midnight", 1),
    ("UPI payment of Rs 15,000 received. Collect by clicking this secure link", 1),
    ("Your UPI request for Rs 50,000 is pending approval. Click to accept now", 1),

    # ── JOB/INCOME SCAMS ──
    ("Job offer! Work from home Rs 50,000/month. Pay Rs 500 registration fee", 1),
    ("Amazon hiring work from home. Earn Rs 800 per hour. WhatsApp to apply", 1),
    ("Government job vacancy. Apply now. Pay Rs 300 application fee at this link", 1),
    ("Part time job earn 20000 daily liking YouTube videos. Register fee Rs 200", 1),
    ("Data entry job from home. Rs 1500 per hour. Pay security deposit Rs 1000", 1),
    ("Flipkart hiring home delivery partners. Earn Rs 40,000/month. Apply now", 1),
    ("Work from home packing job. Rs 25,000 weekly. Pay kit charges Rs 800", 1),
    ("Online survey job. Earn Rs 500 per survey. Registration fee Rs 299 only", 1),
    ("Swiggy delivery partner earn Rs 60,000 monthly. Pay joining fee Rs 1,500", 1),
    ("MNC company hiring freshers. Rs 45,000 salary. Pay training fee Rs 2,000", 1),
    ("YouTube video likes job. Earn Rs 200 per like. Register for Rs 500 now", 1),
    ("Telegram channel job. Daily earning Rs 5,000. Pay activation fee Rs 300", 1),

    # ── LOAN SCAMS ──
    ("Loan approved Rs 5 lakh instantly. Low interest. Pay Rs 2000 processing fee", 1),
    ("Your loan application approved. Send Aadhaar and PAN to receive funds today", 1),
    ("Pre-approved personal loan Rs 3 lakh at 0% interest. Pay stamp duty now", 1),
    ("NBFC loan offer: Rs 10 lakh in 10 minutes. Pay insurance premium first", 1),
    ("Business loan approved Rs 25 lakh. Submit GST and pay processing Rs 5,000", 1),
    ("Gold loan at home. Rs 50,000 instantly. Share gold details to get offer", 1),
    ("Education loan approved. Pay one-time fee Rs 1,500 to release Rs 2 lakh", 1),
    ("RBI approved loan app. Rs 1 lakh in 5 minutes. Download and register now", 1),

    # ── OTP/AADHAAR SCAMS ──
    ("Your Aadhaar linked to illegal activity. Call CBI officer immediately", 1),
    ("UIDAI: Your Aadhaar deactivated in 24 hours. Verify mobile number now", 1),
    ("Income tax: Rs 15,420 refund pending. Submit bank details to claim", 1),
    ("Your PAN card blocked due to suspicious transactions. Update KYC urgently", 1),
    ("Aadhaar OTP for verification is 847291. Share with agent to complete", 1),
    ("UIDAI: Link Aadhaar with voter ID before deadline to avoid deactivation", 1),
    ("Your Aadhaar used to open fraudulent account. Call cyber crime helpline", 1),
    ("PAN Aadhaar link deadline extended. Pay Rs 1000 penalty to link now", 1),

    # ── ELECTRICITY/UTILITY SCAMS ──
    ("Your electricity disconnected tonight at 9pm. Pay Rs 2,340 via UPI now", 1),
    ("BSNL: Your SIM deactivated in 24 hours. Verify by clicking this link", 1),
    ("Jio: Your number will be blocked. Complete KYC verification immediately", 1),
    ("Gas connection terminated. Pay pending bill Rs 1,200 to avoid cutoff", 1),
    ("MSEB: Pay overdue amount Rs 890 within 2 hours or supply disconnected", 1),
    ("BESCOM electricity bill overdue. Pay Rs 3,450 before 6pm to avoid cut", 1),
    ("TATA Power: Smart meter upgrade required. Pay Rs 500 installation charge", 1),
    ("Airtel: Your broadband disconnected. Pay Rs 1,299 to restore service", 1),
    ("Vi: Your SIM expires tonight. Recharge Rs 299 at vi-recharge.xyz now", 1),
    ("MTNL: Your landline disconnected. Pay dues at mtnl-payment.net urgently", 1),

    # ── LOTTERY/PRIZE SCAMS ──
    ("Congratulations! You won Rs 25 lakh KBC lottery. Send Aadhaar to claim", 1),
    ("Lucky draw winner! Claim iPhone 15 by paying Rs 500 delivery charges", 1),
    ("Flipkart mega prize Rs 1 lakh. Verify identity to claim your reward", 1),
    ("Amazon Great Sale winner! Smart TV won. Pay Rs 299 shipping to receive", 1),
    ("BPCL lucky draw: Your mobile number won Rs 35 lakh. Call to claim today", 1),
    ("Reliance Jio 10th anniversary: You won Rs 8,500. Claim before midnight", 1),
    ("WhatsApp lucky draw: iPhone 14 won! Share with 5 contacts to claim prize", 1),
    ("Kaun Banega Crorepati: Your number selected. Win Rs 50 lakh tonight", 1),
    ("Myntra fashion lottery: Rs 75,000 gift voucher won! Claim at myntra-win.com", 1),
    ("IRCTC lucky traveler: Free train tickets for 1 year. Claim your prize now", 1),

    # ── FAKE DELIVERY SCAMS ──
    ("Your package held at customs. Pay Rs 450 customs duty at fedex-india.xyz", 1),
    ("Amazon delivery failed. Schedule redelivery at amazon-redeliver.net", 1),
    ("Post office: Package undelivered. Pay Rs 25 fee at indiapost-pay.com", 1),
    ("DHL: Shipment held. Pay Rs 800 customs at dhl-clearance.xyz to release", 1),
    ("Meesho order stuck at warehouse. Pay Rs 99 GST charge to release parcel", 1),
    ("Snapdeal delivery exception. Pay Rs 149 redelivery fee to get your order", 1),
    ("Blue Dart: Package seized. Illegal content suspected. Call officer now", 1),
    ("Delhivery: Your parcel damaged. Claim insurance by sharing bank details", 1),

    # ── INSURANCE/INVESTMENT SCAMS ──
    ("LIC policy bonus Rs 45,000 unclaimed. Submit bank details to receive", 1),
    ("Your mutual fund investment doubled. Withdraw pay 10% tax to release", 1),
    ("EPFO: Your PF Rs 1,85,000 ready for withdrawal. Verify Aadhaar to claim", 1),
    ("Car insurance expired. Renew now at 50% discount. Offer ends midnight", 1),
    ("Stock tip: Buy XYZ shares now! Guaranteed 300% return in 30 days", 1),
    ("Crypto investment: Rs 5000 becomes Rs 50000 in 7 days guaranteed return", 1),
    ("NPS pension amount Rs 3,45,000 unclaimed. Submit details to receive now", 1),
    ("PLI policy matured. Claim Rs 2,50,000 by submitting Aadhaar and PAN", 1),

    # ── GOVT IMPERSONATION SCAMS ──
    ("This is automated message from Income Tax Dept. Rs 8,900 penalty due", 1),
    ("TRAI will disconnect your mobile in 2 hours due to illegal activity", 1),
    ("Your digital arrest warrant issued. Stay on call with cyber crime officer", 1),
    ("Parcel seized at Mumbai airport containing drugs in your name. Call CBI", 1),
    ("ED has initiated money laundering case against your Aadhaar number", 1),
    ("Supreme Court summons issued against your PAN. Contact lawyer urgently", 1),
    ("Passport renewal: Pay Rs 500 expedite fee at passport-india.xyz now", 1),
    ("Driving license expired. Renew online at rto-renewal.net before Friday", 1),
    ("PM Kisan yojana: Rs 6,000 installment pending. Update bank account now", 1),
    ("Ayushman Bharat card expired. Renew at pmjay-renewal.com to keep benefits", 1),

    # ── HINDI SCAM MESSAGES ──
    ("Aapka SBI bank account band hone wala hai. Abhi OTP share karein", 1),
    ("Congratulations aapne 50000 rupaye jeete hain. Claim karne ke liye call karein", 1),
    ("Aapka bijli connection aaj raat kat jayega. Turant bhugtan karein", 1),
    ("Aapke naam par loan fraud hua hai. CBI officer se baat karein turant", 1),
    ("Free recharge pane ke liye apna OTP share karein hamare agent ke saath", 1),
    ("Sarkari yojana mein aapko 5000 rupaye milenge. Abhi registration karein", 1),
    ("Aapka Aadhaar card illegal activity mein use hua. Abhi call karein", 1),
    ("KBC lottery mein aapne 25 lakh jeete. Claim karne ke liye ye form bharo", 1),
    ("Aapki job confirm ho gayi hai. Training fee Rs 2000 abhi jama karein", 1),
    ("Aapka UPI account band hoga. Abhi verify karein is link par click karke", 1),
    ("Paytm wallet band hone wala hai. KYC update karein turant is number par", 1),
    ("Aapke ghar bijli bill pending hai Rs 3400. Aaj raat tak pay karein", 1),
    ("Aapka phone number CBI case mein shamil hai. Turant hamare officer se baat karein", 1),
    ("Hamari company mein part time kaam karein. Roz 2000 rupaye kamayein ghar baithe", 1),
    ("Aapka PF amount Rs 85000 withdraw ke liye ready hai. Aadhaar verify karein", 1),
    ("WhatsApp band ho jayega kal se. 10 logon ko forward karein bachne ke liye", 1),
    ("Aapki FD mature ho gayi hai. Rs 1,25,000 claim karne ke liye call karein", 1),
    ("Police complaint aapke khilaf darj hui hai. Settlement ke liye Rs 5000 bhejein", 1),
    ("Aapka sim card kal se band hoga. KYC ke liye is number par call karein", 1),
    ("Beti Bachao yojana mein aapki beti ka naam select hua. Rs 50,000 milenge", 1),

    # ── SAFE MESSAGES (English) ──
    ("Your OTP for login is 392847. Valid 10 minutes. Do not share with anyone", 0),
    ("Hi! Are you free for dinner tonight at 7pm? Let me know", 0),
    ("Your order has been shipped. Expected delivery Tuesday between 2-6pm", 0),
    ("Meeting rescheduled to 3pm tomorrow. Please confirm your attendance", 0),
    ("Thank you for your payment. Receipt attached for your records", 0),
    ("Doctor appointment reminder: Tomorrow 11am at City Hospital Room 204", 0),
    ("Bus ticket Delhi to Agra confirmed. PNR 4829301. Departure 6am platform 3", 0),
    ("IRCTC: Train 12301 running 20 mins late. Current location Kanpur station", 0),
    ("Happy Birthday! Wishing you a wonderful year ahead with love", 0),
    ("EMI of Rs 3500 auto-debited on 5th March as per your instruction", 0),
    ("Salary credited Rs 45000 on 1st March. Check your account statement", 0),
    ("Zomato: Your order is out for delivery. Arriving in 25 minutes", 0),
    ("Paytm: Rs 200 received from Rahul Kumar. Available balance Rs 1,450", 0),
    ("School fee reminder: Please pay Rs 4500 by 15th of this month", 0),
    ("Flight AI-202 departs 06:30 from Delhi. Web check-in open till midnight", 0),
    ("Swiggy order delivered. Rate your experience and help us improve", 0),
    ("Your Flipkart order delivered tomorrow between 10am to 2pm", 0),
    ("Library book due date reminder: Please return by this Friday", 0),
    ("Cricket match today at 6pm. Don't forget to bring your kit", 0),
    ("Your password changed successfully. If not you please contact support", 0),
    ("Monthly statement for February attached. Total spent Rs 12,450", 0),
    ("Ola ride completed. Total Rs 180. Hope you had a great experience", 0),
    ("Your blood test results ready. Please collect from lab tomorrow", 0),
    ("Reminder: Vehicle insurance renewal due next month. Please renew on time", 0),
    ("New message from your teacher: Assignment due Friday. Check portal", 0),
    ("Water bill of Rs 340 generated for March. Due date 25th March", 0),
    ("Your fixed deposit of Rs 50000 matured. Auto-renewed for 1 year at 7%", 0),
    ("Voter ID card dispatch status: In transit. Expected delivery in 3 days", 0),
    ("College exam timetable released. Check your college portal for details", 0),
    ("Gym membership expires next week. Renew to continue your fitness journey", 0),
    ("Your Aadhaar update request has been successfully submitted. Thank you", 0),
    ("Amazon order #405-123 delivered. Leave a review to help other customers", 0),
    ("Your PAN card application status: Under process. Expected in 15 days", 0),
    ("Bank statement for March 2024 is ready. Download from net banking portal", 0),
    ("Congratulations on completing 5 years with our company! Here is your bonus", 0),
    ("Your mutual fund SIP of Rs 5000 debited successfully for March installment", 0),
    ("Train ticket PNR 2345678 confirmed. Coach B4 Seat 32. Bon voyage!", 0),
    ("Your health insurance claim of Rs 45,000 has been approved and processed", 0),
    ("Reminder: Parent teacher meeting this Saturday at 10am in school auditorium", 0),
    ("Your electricity bill of Rs 1,240 for March has been paid successfully", 0),
    ("Google: New sign-in to your account from Chrome on Windows. Was this you?", 0),

    # ── SAFE MESSAGES (Hindi) ──
    ("Kal school mein function hai. Bacche ko safed kapde mein bhejein please", 0),
    ("Aapka order deliver ho gaya hai. Kripya feedback dein hamare app mein", 0),
    ("Meeting kal subah 10 baje hai. Sab log time par aayein please", 0),
    ("Aapki salary 1 tarikh ko credit ho jayegi. Bank statement check karein", 0),
    ("Bhai kal cricket match hai. Ground par 4 baje pahunch jaana", 0),
    ("Aapka doctor appointment kal subah 11 baje hai City Hospital mein", 0),
    ("Train 2 ghante late hai. Platform number baad mein bataya jayega", 0),
    ("Happy anniversary! Bhagwan aap dono ko khush rakhe hamesha", 0),
    ("Ghar ka kiraya is mahine 5 tarikh tak de dena please landlord ne kaha", 0),
    ("Aapka Aadhaar successfully update ho gaya hai. Koi OTP share na karein", 0),
]

df3 = pd.DataFrame(indian_data, columns=['text', 'label'])
print(f"Indian dataset: {len(df3)} messages")

# ─── COMBINE ───
all_dfs = [df for df in [df1, df2, df3] if len(df) > 0]
df = pd.concat(all_dfs, ignore_index=True)
df = df.dropna(subset=['text', 'label'])
df['text'] = df['text'].astype(str)
df['label'] = df['label'].astype(int)

print(f"\nTotal: {len(df)} messages")
print(f"Scam: {df['label'].sum()} | Safe: {(df['label']==0).sum()}")

# ─── SMART PREPROCESSING ───
def clean_text(text):
    text = str(text).lower()
    text = re.sub(r'http\S+',          ' SUSPICIOUSLINK ', text)
    text = re.sub(r'bit\.ly\S*',       ' SHORTLINK ',      text)
    text = re.sub(r'[a-z0-9\-]+\.(xyz|top|click|net|com/[a-z])', ' SCAMDOMAIN ', text)
    text = re.sub(r'\b[6-9]\d{9}\b',   ' PHONENUMBER ',   text)
    text = re.sub(r'rs\.?\s*\d+',      ' MONEYAMOUNT ',   text)
    text = re.sub(r'\b\d{4,6}\b',      ' OTP ',           text)
    text = re.sub(r'turant|abhi|band hone', ' URGENCY ',  text)
    text = re.sub(r'jeete|milenge|claim', ' PRIZE ',       text)
    return text

df['clean'] = df['text'].apply(clean_text)

X_train, X_test, y_train, y_test = train_test_split(
    df['clean'], df['label'],
    test_size=0.2, random_state=42, stratify=df['label']
)

# ─── VECTORIZER ───
vectorizer = TfidfVectorizer(
    ngram_range=(1, 3),
    max_features=15000,
    sublinear_tf=True,
    min_df=1,
    analyzer='word'
)
X_train_vec = vectorizer.fit_transform(X_train)
X_test_vec  = vectorizer.transform(X_test)

# ─── ENSEMBLE MODEL ───
lr  = LogisticRegression(max_iter=1000, C=5, class_weight='balanced')
rf  = RandomForestClassifier(n_estimators=200, class_weight='balanced', random_state=42)
svc = CalibratedClassifierCV(LinearSVC(max_iter=2000, class_weight='balanced'))

ensemble = VotingClassifier(
    estimators=[('lr', lr), ('rf', rf), ('svc', svc)],
    voting='soft'
)

print("\nTraining ensemble model...")
ensemble.fit(X_train_vec, y_train)

y_pred = ensemble.predict(X_test_vec)
print("\n── Model Performance ──")
print(classification_report(y_test, y_pred, target_names=['Safe', 'Scam']))

pickle.dump(ensemble,   open('model.pkl',      'wb'))
pickle.dump(vectorizer, open('vectorizer.pkl', 'wb'))
print("Model saved!")