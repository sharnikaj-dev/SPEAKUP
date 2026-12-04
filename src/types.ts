export type NativeLanguage =
  | "Tamil"
  | "Hindi"
  | "Telugu"
  | "Malayalam"
  | "Kannada"
  | "Other";

export type LearnerBackground =
  | "School student"
  | "College student"
  | "Job seeker"
  | "Working professional";

export type LearningGoal =
  | "Daily conversation"
  | "Academic communication"
  | "Workplace communication"
  | "Interview preparation";

export interface User {
  id: number;
  name: string;
  email: string;
  role: "user" | "admin";
}

export interface Profile {
  name?: string;
  email?: string;
  native_language: NativeLanguage;
  background: LearnerBackground;
  goal: LearningGoal;
  current_level_id: number | null;
  level_number?: number;
  level_title?: string;
}

export interface LevelSummary {
  id: number;
  level_number: number;
  title: string;
  description: string;
  status: "locked" | "unlocked" | "completed";
  scenario_count: number;
  completed_scenarios: number;
}

export interface DashboardStats {
  total_sessions: number;
  total_turns: number;
  voice_turns: number;
  total_mistakes: number;
}

export interface DashboardData {
  profile: Profile;
  levels: LevelSummary[];
  totalLevels: number;
  completedLevels: number;
  completionPercentage: number;
  stats: DashboardStats;
}

export interface Scenario {
  id: number;
  level_id: number;
  title: string;
  description: string;
  ai_role_prompt: string;
  opening_message: string;
  active_conversation_id: number | null;
  completed_count: number;
}

export interface ChatMessage {
  message_id: number;
  conversation_id: number;
  sender: "user" | "ai";
  content: string;
  input_mode: "text" | "voice";
  created_at: string;
  feedback_id: number | null;
  corrected_sentence: string | null;
  explanation: string | null;
  native_explanation: string | null;
  mistake_type: string | null;
  has_mistake: boolean;
}

export interface ConversationDetail {
  id: number;
  user_id: number;
  scenario_id: number;
  status: "active" | "completed";
  started_at: string;
  completed_at: string | null;
  scenario_title: string;
  scenario_desc: string;
  ai_role_prompt: string;
  level_id: number;
  level_number: number;
  level_title: string;
  native_language: NativeLanguage;
}

export interface MistakeRecord {
  id: number;
  conversation_id: number;
  mistake_type: "grammar" | "vocabulary" | "sentence" | "fluency";
  original_text: string;
  corrected_text: string;
  explanation: string;
  native_explanation: string;
  created_at: string;
  scenario_title: string;
  level_number: number;
}
