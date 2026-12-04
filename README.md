<<<<<<< HEAD
<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/2dace5fa-c8dc-4e0b-a6f0-65a0cec3281d

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`
=======
# SPEAKUP - Conversational English Practice Platform

A college mini project providing an interactive, AI-driven conversational English-practice platform. Learners practice dialogues in realistic scenarios, receive instant grammar corrections and native-language explanations, and track progress across levels.

---

## Tech Stack
- **Frontend**: HTML5, Vanilla CSS, Vanilla JavaScript, Jinja2 Templates (No React / Tailwind / UI Frameworks).
- **Backend**: Python 3 + Flask (modular architecture using Blueprints).
- **AI Integration**: Google Gen AI SDK (`google-genai`) with structured JSON schema responses.
- **Database**: MySQL with `mysql-connector-python` using parameterized queries (No ORM).
- **Security**: Password hashing via `werkzeug.security` (`pbkdf2:sha256`), session management via Flask sessions.
- **Configuration**: `python-dotenv` reading from `.env`.

---

## Project Structure
```text
speakup/
├── app.py                     # Application factory and entry point
├── config.py                  # Loads environment variables from .env
├── db.py                      # MySQL database connection helper
├── init_db.py                 # Executes schema.sql and seed.sql to setup DB
├── requirements.txt           # Python dependencies (Flask, google-genai, etc.)
├── .env.example               # Template for environment variables
├── .gitignore                 # Git exclusion rules (.env, venv, pycache)
├── schema.sql                 # Full MySQL database schema (all 9 tables)
├── seed.sql                   # 5 Levels & 15 Scenarios (safe to rerun)
├── services/
│   ├── __init__.py
│   └── ai_feedback.py         # Google Gemini AI dialogue & feedback service
├── routes/
│   ├── __init__.py
│   ├── auth.py                # Register, login, logout & route decorators
│   ├── main.py                # Home, Dashboard, and Level scenario views
│   ├── profile.py             # Profile setup & edit blueprint (/profile)
│   └── chat.py                # Scenario chat & message exchange blueprint (/chat)
├── templates/
│   ├── base.html              # Base layout with navbar, alerts, footer
│   ├── index.html             # Public landing page with live mock chat
│   ├── register.html          # User registration page with strength meter
│   ├── login.html             # User login page with floating labels
│   ├── profile_setup.html     # Learner profile onboarding wizard
│   ├── profile_edit.html      # Learner profile settings
│   ├── dashboard.html         # Curriculum journey roadmap & progress ring
│   ├── level.html             # Level scenarios and AI partner previews
│   ├── chat.html              # Interactive real-time scenario chat interface
│   ├── 404.html               # Custom 404 error page
│   └── 500.html               # Custom 500 error page
├── static/
│   ├── css/
│   │   └── style.css          # Responsive calm teal/blue design system
│   └── js/
│       ├── main.js            # Global UI helpers and auto-dismiss alerts
│       └── chat.js            # Real-time chat client, DOM builders & auto-scroll
└── README.md                  # Project documentation & setup instructions
```

---

## Setup Instructions (Windows)

### Prerequisites
- Python 3.8+ installed and added to `PATH`.
- MySQL Server (e.g., MySQL Community Server, XAMPP, or WAMP) running on your machine.
- A free Google Gemini API Key from [Google AI Studio](https://aistudio.google.com/).

---

### Step 1: Open Terminal / PowerShell in the Project Directory
```powershell
cd "c:\Users\user\OneDrive\Dokumen\miniproject -2\speakup"
```

---

### Step 2: Create and Activate a Python Virtual Environment
```powershell
python -m venv venv
venv\Scripts\activate
```

---

### Step 3: Install Required Dependencies
Install the latest dependencies (including `google-genai` and `pydantic`):
```powershell
pip install -r requirements.txt
```

---

### Step 4: Configure Environment Variables
Copy `.env.example` to create `.env` if you haven't already:
```powershell
copy .env.example .env
```
Open `.env` in Notepad and configure your credentials:
```ini
# Flask secret key
SECRET_KEY=speakup_dev_secret_key_change_me_in_production

# MySQL Database Configuration
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_actual_mysql_password
DB_NAME=speakup

# Google Gemini AI Configuration
# Get your free key at https://aistudio.google.com/
GEMINI_API_KEY=your_actual_gemini_api_key_here

# Gemini Model identifier
GEMINI_MODEL=gemini-2.5-flash
```

---

### Step 5: Run Database Initialization (If Not Already Done)
Ensure MySQL is running, then populate the tables, levels, and scenarios:
```powershell
python init_db.py
```

---

### Step 6: Start the Application
```powershell
python app.py
```
Open your browser at `http://127.0.0.1:5000`.

---

## Step 3 Verification & Testing Checklist

1. **Access Level 1 and Open Scenario**:
   - Log in and navigate to `/dashboard`.
   - Click **View Scenarios &rarr;** on Level 1 (*Self-Introduction*).
   - On the scenario card (e.g. *Meeting a New Classmate*), click **Start Practice &rarr;**.
   - **Verification**: You are redirected to `/chat/<conversation_id>`. The chat interface displays the scenario title, level pill, learner native language pill, and the AI partner's opening line:
     *“Hi there! I think we are in the same class. My name is Rahul. What is your name?”*

2. **Send a Correct English Sentence (No Mistake)**:
   - In the text box, type a grammatically correct sentence, for example:
     `Hello Rahul, my name is Alex. Nice to meet you!`
   - Press **Enter** (or click **Send**).
   - **Verification**:
     - The input and send button disable while the AI is responding, and an animated typing indicator appears.
     - Your message appears on the right in a teal bubble.
     - Below your bubble, a green feedback card appears: **✓ Looks good! Great job.**
     - The AI partner's reply appears on the left, continuing the conversation with a follow-up question.

3. **Send an English Sentence with a Grammar Mistake**:
   - Type a sentence containing an intentional error, for example:
     `I comes from Chennai and I likes to learning computer science.`
   - Press **Enter**.
   - **Verification**:
     - The AI responds in-character on the left.
     - Under your message on the right, a yellow/amber **Language Feedback** card appears showing:
       - **Corrected**: *“I come from Chennai and I like learning computer science.”*
       - **Why**: Explains subject-verb agreement (e.g. using base form with *I*).
       - **In [Your Native Language]**: The explanation translated into your selected native language in its native script (e.g. Tamil in தமிழ், Hindi in हिन्दी).

4. **Persistence Verification (Page Refresh)**:
   - Refresh the browser page (`F5` or `Ctrl+R`).
   - **Verification**: All messages and feedback cards remain intact, loaded directly from the MySQL database in chronological order.

5. **Database Records Verification (phpMyAdmin / MySQL Client)**:
   - Open phpMyAdmin or your MySQL CLI (`USE speakup;`).
   - Run the following queries:
     ```sql
     -- Check conversation session
     SELECT * FROM conversations ORDER BY id DESC LIMIT 1;

     -- Check saved dialogue messages
     SELECT * FROM messages ORDER BY id DESC LIMIT 5;

     -- Check pedagogical feedback rows
     SELECT * FROM feedback ORDER BY id DESC LIMIT 5;

     -- Check stored mistakes
     SELECT * FROM mistakes ORDER BY id DESC LIMIT 5;
     ```
   - **Verification**:
     - `messages`: Contains both `user` and `ai` records.
     - `feedback`: Contains rows referencing user message IDs with `corrected_sentence`, `explanation`, and `native_explanation`.
     - `mistakes`: Contains a row logging `mistake_type`, `original_text`, and `corrected_text` for the message that had an error.
>>>>>>> origin/main
