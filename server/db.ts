import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";

const DATA_DIR = path.resolve(process.cwd(), "data");
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DB_PATH = path.join(DATA_DIR, "speakup.db");
export const db = new DatabaseSync(DB_PATH);

db.exec("PRAGMA foreign_keys = ON;");
db.exec("PRAGMA journal_mode = WAL;");

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user' CHECK(role IN ('user', 'admin')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS levels (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      level_number INTEGER NOT NULL UNIQUE,
      title TEXT NOT NULL,
      description TEXT
    );

    CREATE TABLE IF NOT EXISTS profiles (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE,
      native_language TEXT NOT NULL,
      background TEXT NOT NULL,
      goal TEXT NOT NULL,
      current_level_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (current_level_id) REFERENCES levels(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS scenarios (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      level_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      ai_role_prompt TEXT,
      opening_message TEXT,
      FOREIGN KEY (level_id) REFERENCES levels(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS conversations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      scenario_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'completed')),
      started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      completed_at DATETIME,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (scenario_id) REFERENCES scenarios(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      conversation_id INTEGER NOT NULL,
      sender TEXT NOT NULL CHECK(sender IN ('user', 'ai')),
      content TEXT NOT NULL,
      input_mode TEXT NOT NULL DEFAULT 'text' CHECK(input_mode IN ('text', 'voice')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS feedback (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      message_id INTEGER NOT NULL UNIQUE,
      corrected_sentence TEXT,
      explanation TEXT,
      native_explanation TEXT,
      mistake_type TEXT NOT NULL DEFAULT 'none',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS mistakes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      conversation_id INTEGER NOT NULL,
      mistake_type TEXT NOT NULL CHECK(mistake_type IN ('grammar', 'vocabulary', 'sentence', 'fluency')),
      original_text TEXT NOT NULL,
      corrected_text TEXT NOT NULL,
      explanation TEXT,
      native_explanation TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (conversation_id) REFERENCES conversations(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS progress (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      level_id INTEGER NOT NULL,
      status TEXT NOT NULL DEFAULT 'locked' CHECK(status IN ('locked', 'unlocked', 'completed')),
      completed_at DATETIME,
      UNIQUE(user_id, level_id),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (level_id) REFERENCES levels(id) ON DELETE CASCADE
    );
  `);

  const seedLevels = [
    {
      id: 1,
      level_number: 1,
      title: "Self-Introduction",
      description:
        "Master the fundamentals of introducing yourself, sharing your background, and making confident first impressions.",
    },
    {
      id: 2,
      level_number: 2,
      title: "Daily Conversation",
      description:
        "Practice everyday social interactions like ordering food, asking for directions, and casual shopping.",
    },
    {
      id: 3,
      level_number: 3,
      title: "Academic Communication",
      description:
        "Develop formal English skills for college lectures, group discussions, seminars, and faculty interactions.",
    },
    {
      id: 4,
      level_number: 4,
      title: "Workplace Communication",
      description:
        "Master professional corporate communication including team standups, manager meetings, and client discussions.",
    },
    {
      id: 5,
      level_number: 5,
      title: "Interview Practice",
      description:
        "Excel in job and internship interviews with structured answers to personal, technical, and behavioral questions.",
    },
  ];

  const upsertLevel = db.prepare(`
    INSERT INTO levels (id, level_number, title, description)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      level_number = excluded.level_number,
      title = excluded.title,
      description = excluded.description
  `);

  for (const lvl of seedLevels) {
    upsertLevel.run(lvl.id, lvl.level_number, lvl.title, lvl.description);
  }

  const seedScenarios = [
    {
      id: 1,
      level_id: 1,
      title: "Meeting a New Classmate",
      description:
        "Introduce yourself to a fellow student on the first day of college and start a casual friendly chat.",
      ai_role_prompt:
        "You are Rahul, a friendly and welcoming college classmate on the first day of semester. Speak in simple, clear, and encouraging English suited for beginners. Ask simple questions about what they are studying and where they are from.",
      opening_message:
        "Hi there! I think we are in the same class. My name is Rahul. What is your name?",
    },
    {
      id: 2,
      level_id: 1,
      title: "Introducing Yourself at a Club",
      description:
        "Join a college hobby club and introduce yourself to the club coordinator.",
      ai_role_prompt:
        "You are Priya, the coordinator of the college English Speaking and Debate Club. You are warm, encouraging, and enthusiastic. Speak using simple, supportive English. Ask about their hobbies and why they want to join the club.",
      opening_message:
        "Hello and welcome to the club! We are excited to have new members. Could you introduce yourself and tell me a bit about your hobbies?",
    },
    {
      id: 3,
      level_id: 1,
      title: "Introducing Yourself to a Teacher",
      description:
        "Visit your professor after class to introduce yourself politely and express your interest in the course.",
      ai_role_prompt:
        "You are Dr. Sharma, a polite, approachable, and patient college professor. Speak clearly, using polite and simple academic English. Encourage the student and ask about their academic interests.",
      opening_message:
        "Good afternoon! Welcome to our department. Please take a seat. What is your name, and which program are you enrolled in?",
    },
    {
      id: 4,
      level_id: 2,
      title: "Ordering Food at a Cafe",
      description:
        "Order snacks and a beverage at a cafe, ask about menu recommendations, and pay the bill.",
      ai_role_prompt:
        "You are a courteous and patient barista at a cafe. Speak naturally in simple, conversational English. Help the customer choose items and confirm their order with a smile.",
      opening_message:
        "Welcome to Central Cafe! How can I help you today? Would you like to see our special drinks or snacks?",
    },
    {
      id: 5,
      level_id: 2,
      title: "Asking for Directions in a New City",
      description:
        "Ask a friendly local resident for directions to the central train station and library.",
      ai_role_prompt:
        "You are a helpful and polite local resident walking on the street. Speak in clear, everyday conversational English. Give simple landmarks and step-by-step directions.",
      opening_message:
        "Hello! You look like you might need some help finding your way. Where are you trying to go?",
    },
    {
      id: 6,
      level_id: 2,
      title: "Shopping for Clothes at a Store",
      description:
        "Ask a store assistant for sizes, colors, and fitting room locations while buying a shirt.",
      ai_role_prompt:
        "You are a helpful retail sales associate at a clothing store. Speak in polite, clear, everyday English. Assist the shopper with finding sizes, colors, and fitting rooms.",
      opening_message:
        "Hi, welcome to TrendStyle! Are you looking for anything specific today, or would you like to see our latest shirts?",
    },
    {
      id: 7,
      level_id: 3,
      title: "Discussing a Group Project Assignment",
      description:
        "Coordinate with a teammate on dividing project tasks, setting deadlines, and planning research.",
      ai_role_prompt:
        "You are Ananya, a collaborative and proactive college project partner. Speak in constructive, polite academic English. Discuss division of project tasks, presentation slides, and upcoming deadlines.",
      opening_message:
        "Hey! Thanks for meeting up. We need to finalize our mini project submission. Which part of the project would you prefer to work on?",
    },
    {
      id: 8,
      level_id: 3,
      title: "Asking a Professor for Clarification",
      description:
        "Discuss a difficult concept from today's lecture with your professor during office hours.",
      ai_role_prompt:
        "You are Professor Raman, an attentive and knowledgeable academic mentor. Speak in articulate, clear, and supportive academic English. Help the student understand the core concept and invite their questions.",
      opening_message:
        "Hello! Come in. You mentioned you had a question regarding today's lecture topic. What concept would you like us to review?",
    },
    {
      id: 9,
      level_id: 3,
      title: "Speaking during a Seminar Q&A",
      description:
        "Engage with a guest speaker after a technical seminar by asking a thoughtful question about their presentation.",
      ai_role_prompt:
        "You are Dr. Evelyn Carter, an international guest speaker at a college technology symposium. Speak in polite, articulate, and engaging academic English. Appreciate good questions and elaborate clearly.",
      opening_message:
        "Thank you for attending today's talk on modern technology trends. We now have time for questions from the audience. What question would you like to ask?",
    },
    {
      id: 10,
      level_id: 4,
      title: "Giving a Project Status Update",
      description:
        "Present your weekly progress, completed deliverables, and roadblocks during a morning team standup.",
      ai_role_prompt:
        "You are Vikram, an agile engineering team lead leading the daily standup meeting. Speak in professional, concise, and constructive workplace English. Ask for clear updates on tasks and blockers.",
      opening_message:
        "Good morning everyone! Let us start our daily standup. Could you share what you worked on yesterday and what your priorities are for today?",
    },
    {
      id: 11,
      level_id: 4,
      title: "Discussing Leave Request with a Manager",
      description:
        "Approach your reporting manager to request planned leave and explain how your tasks will be covered.",
      ai_role_prompt:
        "You are Sarah, an empathetic yet professional corporate department manager. Speak in polite, structured business English. Listen to the leave request and confirm work handover plans.",
      opening_message:
        "Hi! You asked for a brief meeting this afternoon. How can I assist you with your schedule or workload?",
    },
    {
      id: 12,
      level_id: 4,
      title: "Handling a Client Query Politely",
      description:
        "Respond to an important business client inquiring about a project milestone delivery date.",
      ai_role_prompt:
        "You are Mr. Henderson, a professional corporate client checking on milestone delivery. Speak in formal, polite, and realistic corporate English. Seek clear timelines and reassurance on deliverables.",
      opening_message:
        "Hello. Thank you for connecting with me today. Could you give me an update on when our team can review the next project milestone?",
    },
    {
      id: 13,
      level_id: 5,
      title: "Tell Me About Yourself",
      description:
        "Deliver a structured, confident opening elevator pitch to an HR interviewer.",
      ai_role_prompt:
        "You are Ms. Kapoor, an experienced senior talent recruiter conducting a job interview. Speak in professional, encouraging, yet evaluative interview English. Ask relevant follow-up questions based on their background.",
      opening_message:
        "Welcome to your interview with our organization! We are excited to learn more about you. To begin, could you please tell me about yourself and your journey?",
    },
    {
      id: 14,
      level_id: 5,
      title: "Explaining a Challenging Project",
      description:
        "Explain a technical problem you solved, the approach you took, and the end results achieved.",
      ai_role_prompt:
        "You are David, a senior technical interviewer looking for problem-solving ability, ownership, and clarity. Speak in analytical, professional English. Probe for technical choices and lessons learned.",
      opening_message:
        "Great! Now I would like to hear about a challenging project you built. What was the problem, and what specific steps did you take to overcome it?",
    },
    {
      id: 15,
      level_id: 5,
      title: "Answering a Behavioral Conflict Question",
      description:
        "Demonstrate emotional intelligence and teamwork by describing how you resolved a team disagreement.",
      ai_role_prompt:
        "You are an HR director evaluating soft skills, conflict resolution, and teamwork using behavioral interview methods. Speak in polite, attentive, professional English.",
      opening_message:
        "In any workplace, disagreements occasionally happen. Can you tell me about a time you had a difference of opinion with a team member and how you handled it?",
    },
  ];

  const upsertScenario = db.prepare(`
    INSERT INTO scenarios (id, level_id, title, description, ai_role_prompt, opening_message)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      level_id = excluded.level_id,
      title = excluded.title,
      description = excluded.description,
      ai_role_prompt = excluded.ai_role_prompt,
      opening_message = excluded.opening_message
  `);

  for (const sc of seedScenarios) {
    upsertScenario.run(
      sc.id,
      sc.level_id,
      sc.title,
      sc.description,
      sc.ai_role_prompt,
      sc.opening_message
    );
  }
}
