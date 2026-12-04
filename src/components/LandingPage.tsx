import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  MessageSquare,
  Mic,
  Volume2,
} from "lucide-react";
import type { AppRoute } from "./Navbar.tsx";
import { PWAInstallButton } from "./PWAInstallButton.tsx";

interface LandingPageProps {
  onNavigate: (route: AppRoute) => void;
}

const SAMPLE_LANGUAGES = [
  {
    name: "Tamil",
    nativeNote:
      '"I" உடன் வினைச்சொல்லின் அடிப்படை வடிவத்தை (come, like) பயன்படுத்த வேண்டும்; "likes to learning" என்பதற்குப் பதிலாக "like learning" எனப் பயன்படுத்தவும்.',
  },
  {
    name: "Hindi",
    nativeNote:
      '"I" के साथ क्रिया का मूल रूप (come, like) लगता है, और "like" के बाद सीधे क्रिया का -ing रूप (learning) प्रयोग करें।',
  },
  {
    name: "Telugu",
    nativeNote:
      '"I" తో క్రియ యొక్క మూల రూపం (come, like) ఉపయోగించాలి మరియు "likes to learning" బదులు "like learning" అనాలి.',
  },
  {
    name: "Malayalam",
    nativeNote:
      '"I" എന്നതിനൊപ്പം ക്രിയയുടെ മൂലരൂപം (come, like) ഉപയോഗിക്കുക; "likes to learning" എന്നതിന് പകരം "like learning" എന്ന് പറയുക.',
  },
  {
    name: "Kannada",
    nativeNote:
      '"I" ಜೊತೆ ಕ್ರಿಯಾಪದದ ಮೂಲ ರೂಪವನ್ನು (come, like) ಬಳಸಿ ಮತ್ತು "likes to learning" ಬದಲು "like learning" ಎಂದು ಹೇಳಿ.',
  },
] as const;

const CURRICULUM_LEVELS = [
  {
    num: "01",
    title: "Self-Introduction",
    summary:
      "Meet classmates, join campus clubs, and introduce yourself to professors.",
  },
  {
    num: "02",
    title: "Daily Conversation",
    summary:
      "Order at cafes, ask for directions in a new city, and shop with ease.",
  },
  {
    num: "03",
    title: "Academic Communication",
    summary:
      "Coordinate group projects, visit office hours, and speak in seminar Q&As.",
  },
  {
    num: "04",
    title: "Workplace Communication",
    summary:
      "Deliver daily standups, plan leave with managers, and answer client queries.",
  },
  {
    num: "05",
    title: "Interview Practice",
    summary:
      "Present your background, explain tough projects, and handle behavioral questions.",
  },
];

export function LandingPage({ onNavigate }: LandingPageProps) {
  const [selectedLangIdx, setSelectedLangIdx] = useState(0);
  const [imgError, setImgError] = useState(false);

  const activeSample = SAMPLE_LANGUAGES[selectedLangIdx];

  return (
    <div className="bg-[#F4F6FA] text-slate-900">
      {/* Spacious Hero Split */}
      <section className="mx-auto max-w-7xl px-5 pt-10 pb-16 sm:px-8 lg:px-10 lg:pt-16 lg:pb-24">
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-sm font-medium text-blue-700">
              Conversational English &middot; Real-Time Voice Recognition
            </p>
            <h1 className="mt-4 font-display text-4xl font-bold tracking-tight text-slate-900 sm:text-5xl [text-wrap:balance]">
              Speak English with real confidence.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600">
              Practice realistic dialogues from campus introductions to job
              interviews. Speak naturally into your phone or laptop microphone
              for live speech recognition, hear crisp pronunciation, and receive
              instant grammar explanations in your native script.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <button
                type="button"
                onClick={() => onNavigate({ name: "auth", mode: "register" })}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-blue-700 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              >
                <span>Start Free Practice</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate({ name: "auth", mode: "login" })}
                className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              >
                Sign In
              </button>
              <PWAInstallButton variant="outline" />
            </div>

            <div className="mt-10 grid grid-cols-3 gap-6 border-t border-slate-200 pt-7">
              <div>
                <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                  5
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  Progressive Levels
                </p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                  15
                </p>
                <p className="mt-1 text-xs text-slate-600">Guided Scenarios</p>
              </div>
              <div>
                <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                  6
                </p>
                <p className="mt-1 text-xs text-slate-600">Native Scripts</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[340px] overflow-hidden rounded-3xl border border-slate-200 bg-slate-200">
              {!imgError ? (
                <img
                  src="/src/assets/images/hero_cobalt_studio_1796394487013.jpg"
                  alt="Learners practicing confident English conversation in a bright modern glass atrium"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full min-h-[340px] flex-col items-center justify-center bg-slate-100 p-8 text-center">
                  <MessageSquare className="h-10 w-10 text-blue-700" />
                  <p className="mt-3 font-display text-lg font-semibold text-slate-900">
                    Realistic Conversational English Practice
                  </p>
                </div>
              )}
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-slate-950/85 p-7 text-white">
                <p className="text-xs font-medium text-blue-200">
                  Live Voice &amp; Bilingual Feedback
                </p>
                <p className="mt-1.5 text-sm font-medium leading-relaxed text-white">
                  Practice anywhere on desktop or mobile and review clear
                  corrections in your own language.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Feedback Showcase */}
      <section
        id="voice-features"
        className="border-t border-slate-200 bg-white py-16 lg:py-24"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-5">
              <p className="text-sm font-medium text-blue-700">
                Real-Time Voice &amp; Instant Feedback
              </p>
              <h2 className="mt-3 font-display text-3xl font-bold tracking-tight text-slate-900 [text-wrap:balance]">
                See every spoken sentence refined in real time.
              </h2>
              <p className="mt-4 text-base leading-relaxed text-slate-600">
                Choose between live microphone dictation that streams your spoken
                words straight into the dialogue, or hands-free live voice calls
                with an adaptive AI conversation partner.
              </p>

              <div className="mt-8 space-y-6">
                <div className="flex items-start gap-4">
                  <Mic
                    className="mt-0.5 h-5 w-5 shrink-0 text-blue-700"
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Live Speech Recognition
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600">
                      Real-time 16kHz audio streaming transcribes your speech
                      word by word as you practice.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <Volume2
                    className="mt-0.5 h-5 w-5 shrink-0 text-blue-700"
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Natural Pronunciation Playback
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600">
                      Listen to both your AI partner&apos;s replies and your
                      corrected sentences spoken clearly aloud.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-4">
                  <CheckCircle2
                    className="mt-0.5 h-5 w-5 shrink-0 text-blue-700"
                    aria-hidden="true"
                  />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-900">
                      Native-Script Explanations
                    </h3>
                    <p className="mt-1 text-sm leading-relaxed text-slate-600">
                      Understand why a correction works with explanations in
                      Tamil, Hindi, Telugu, Malayalam, Kannada, or English.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="rounded-2xl border border-slate-200 bg-[#F4F6FA] p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
                  <div className="text-xs text-slate-600">
                    <span>Level 01</span>
                    <span className="mx-2" aria-hidden="true">
                      &middot;
                    </span>
                    <span>Meeting a New Classmate</span>
                  </div>
                  <div
                    role="tablist"
                    aria-label="Preview native explanation language"
                    className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-200/80 p-1"
                  >
                    {SAMPLE_LANGUAGES.map((lang, idx) => (
                      <button
                        key={lang.name}
                        type="button"
                        role="tab"
                        aria-selected={selectedLangIdx === idx}
                        onClick={() => setSelectedLangIdx(idx)}
                        className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          selectedLangIdx === idx
                            ? "border border-slate-200 bg-white text-slate-900"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        {lang.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-6 space-y-5">
                  <div className="max-w-lg rounded-2xl border border-slate-200 bg-white p-5">
                    <p className="text-xs font-medium text-slate-500">
                      Rahul &middot; AI Partner
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
                      Hi there! I think we are in the same class. My name is
                      Rahul. Where are you from and what do you enjoy studying?
                    </p>
                  </div>

                  <div className="ml-auto max-w-lg space-y-3">
                    <div className="rounded-2xl bg-blue-700 p-5 text-white">
                      <p className="text-xs font-medium text-blue-100">
                        You &middot; Spoken via Voice
                      </p>
                      <p className="mt-1.5 text-sm leading-relaxed">
                        I comes from Chennai and I likes to learning computer
                        science.
                      </p>
                    </div>

                    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-slate-800">
                      <p className="text-xs font-semibold text-amber-900">
                        Language Feedback &middot; Grammar
                      </p>
                      <p className="mt-2.5 leading-relaxed">
                        <span className="font-semibold">Corrected: </span>
                        &ldquo;I come from Chennai and I like learning computer
                        science.&rdquo;
                      </p>
                      <p className="mt-2 leading-relaxed text-slate-700">
                        <span className="font-semibold">Why: </span>
                        Use the base verb form (come, like) with &ldquo;I&rdquo;,
                        and follow &ldquo;like&rdquo; with an -ing verb
                        (learning).
                      </p>
                      <p className="mt-2 leading-relaxed text-slate-800">
                        <span className="font-semibold">
                          In {activeSample.name}:{" "}
                        </span>
                        {activeSample.nativeNote}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="border-t border-slate-200 bg-[#F4F6FA] py-16 lg:py-24"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-blue-700">Simple Journey</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900">
              How SPEAKUP Works
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: "01. Set Your Profile",
                desc: "Choose your native language, academic or work background, and English goal.",
              },
              {
                step: "02. Pick a Scenario",
                desc: "Select a real-world roleplay scenario inside your unlocked curriculum level.",
              },
              {
                step: "03. Speak or Type Live",
                desc: "Use real-time microphone recognition or live voice call with your AI partner.",
              },
              {
                step: "04. Learn & Level Up",
                desc: "Review grammar notes in your native script and unlock all five fluency tiers.",
              },
            ].map((item) => (
              <div
                key={item.step}
                className="rounded-2xl border border-slate-200 bg-white p-7"
              >
                <h3 className="font-display text-base font-semibold text-slate-900">
                  {item.step}
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Curriculum Overview */}
      <section
        id="curriculum"
        className="border-t border-slate-200 bg-white py-16 lg:py-24"
      >
        <div className="mx-auto max-w-7xl px-5 sm:px-8 lg:px-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-medium text-blue-700">
                Structured Path
              </p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-slate-900">
                Five Levels of Conversational Fluency
              </h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate({ name: "auth", mode: "register" })}
              className="min-h-[44px] rounded-xl bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Create Account
            </button>
          </div>

          <div className="mt-10 divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-[#F4F6FA]">
            {CURRICULUM_LEVELS.map((lvl) => (
              <div
                key={lvl.num}
                className="flex flex-col gap-2 px-6 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-8"
              >
                <div className="flex items-baseline gap-4">
                  <span className="font-mono text-sm font-semibold text-blue-700 tabular-nums">
                    Level {lvl.num}
                  </span>
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    {lvl.title}
                  </h3>
                </div>
                <p className="text-sm text-slate-600 sm:max-w-md sm:text-right">
                  {lvl.summary}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-[#F4F6FA] py-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-5 text-xs text-slate-500 sm:px-8 lg:px-10">
          <span>SPEAKUP &middot; Conversational English Practice Platform</span>
          <span>
            5 Levels &middot; 15 Scenarios &middot; Installable Mobile App
          </span>
        </div>
      </footer>
    </div>
  );
}
