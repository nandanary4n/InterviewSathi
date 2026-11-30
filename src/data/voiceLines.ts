import type { Language } from '../types';

export type VoiceLineId =
  | 'greeting'
  | 'process_explain'
  | 'process_explain_unclear'
  | 'ask_name'
  | 'ask_role'
  | 'track_clarify'
  | 'confirm_setup'
  | 'ask_what_to_change'
  | 'interview_start'
  | 'ack_1'
  | 'ack_2'
  | 'ack_3'
  | 'ack_4'
  | 'encourage_dont_know'
  | 'skip_ack'
  | 'followup_elaborate'
  | 'followup_challenge'
  | 'interview_complete'
  | 'voice_preview';

export interface VoiceLineEntry {
  id: VoiceLineId;
  en: string;
  hinglish: string;
  hi: string;
}

/**
 * Natural, conversational spoken voice lines for Interview Saathi.
 * Rules enforced across every entry:
 * - Max two short sentences
 * - Warm, human Indian interviewer tone with natural fillers
 * - No user name inside fixed lines (works identically with pre-recorded audio)
 * - Numbers written as words
 * - No symbols, dashes, slashes, brackets, markdown, or emojis
 */
export const VOICE_LINES: Record<VoiceLineId, VoiceLineEntry> = {
  greeting: {
    id: 'greeting',
    en: 'Hello, I am Interview Saathi, your practice partner. Okay, would you like to talk in English, Hindi, or Hinglish?',
    hinglish: 'Namaste, main Interview Saathi hoon, aapki practice partner. Chaliye, aap English, Hindi ya Hinglish mein baat karna chahenge?',
    hi: 'नमस्ते, मैं इंटरव्यू साथी हूँ, आपकी प्रैक्टिस पार्टनर। चलिए, आप इंग्लिश, हिंदी या हिंग्लिश में बात करना चाहेंगे?',
  },
  process_explain: {
    id: 'process_explain',
    en: 'Right, first I will ask two quick things about you. Then we will do five easy mock questions with quiet tips if you pause.',
    hinglish: 'Achha, pehle main aapke baare mein do chhoti baatein poochungi. Phir hum paanch sawaalon ka aasaan mock interview karenge, aur atakne par hint bhi milega.',
    hi: 'अच्छा, पहले मैं आपके बारे में दो छोटी बातें पूछूंगी। फिर हम पांच सवालों का आसान मॉक इंटरव्यू करेंगे, और अटकने पर सुझाव भी मिलेगा।',
  },
  process_explain_unclear: {
    id: 'process_explain_unclear',
    en: 'Okay, let us chat in Hinglish then. First two quick things about you, and then five friendly mock questions.',
    hinglish: 'Achha, koi baat nahi, chaliye Hinglish mein baat karte hain. Pehle do chhoti baatein, phir paanch sawaalon ka aasaan mock interview hoga.',
    hi: 'अच्छा, कोई बात नहीं, चलिए हिंग्लिश में बात करते हैं। पहले दो छोटी बातें, और फिर पांच सवालों का आसान मॉक इंटरव्यू होगा।',
  },
  ask_name: {
    id: 'ask_name',
    en: 'Okay, what is your good name?',
    hinglish: 'Toh bataiye, aapka naam kya hai?',
    hi: 'तो बताइए, आपका नाम क्या है?',
  },
  ask_role: {
    id: 'ask_role',
    en: 'Nice to meet you. Which job role are you preparing for, and are you a fresher or experienced?',
    hinglish: 'Achha, aapse milkar bahut khushi hui. Aap kis job role ke liye practice karna chahte hain, aur kya aap fresher hain ya experienced?',
    hi: 'अच्छा, आपसे मिलकर बहुत खुशी हुई। आप किस नौकरी के लिए प्रैक्टिस करना चाहते हैं, और क्या आप फ्रेशर हैं या अनुभवी?',
  },
  track_clarify: {
    id: 'track_clarify',
    en: 'Right, just to be sure, is this a technical role or a non technical role?',
    hinglish: 'Achha, bas confirm kar loon, yeh technical role hai ya non technical?',
    hi: 'अच्छा, बस पक्का कर लूँ, यह टेक्निकल रोल है या नॉन टेक्निकल?',
  },
  confirm_setup: {
    id: 'confirm_setup',
    en: 'Okay, your setup looks ready on screen. Shall we start the interview now?',
    hinglish: 'Chaliye, screen par aapki details set ho gayi hain. Toh interview shuru karein?',
    hi: 'चलिए, स्क्रीन पर आपकी जानकारी सेट हो गई है। तो इंटरव्यू शुरू करें?',
  },
  ask_what_to_change: {
    id: 'ask_what_to_change',
    en: 'No problem at all. Just tap any detail on screen to edit it, or tell me what to change.',
    hinglish: 'Achha, koi baat nahi. Screen par kisi bhi detail ko tap karke badal lijiye, ya mujhe bata dijiye.',
    hi: 'अच्छा, कोई बात नहीं। स्क्रीन पर किसी भी जानकारी को टैप करके बदल लें, या मुझे बता दें।',
  },
  interview_start: {
    id: 'interview_start',
    en: 'Alright, take a deep breath and relax. Let us begin with your first question.',
    hinglish: 'Chaliye, aaram se boliye aur bilkul tension mat lijiye. Pehle sawaal se shuru karte hain.',
    hi: 'चलिए, आराम से बोलिए और बिल्कुल चिंता मत कीजिए। पहले सवाल से शुरू करते हैं।',
  },
  ack_1: {
    id: 'ack_1',
    en: 'Right, that makes good sense.',
    hinglish: 'Achha, yeh baat kaafi clear thi.',
    hi: 'अच्छा, यह बात काफी साफ थी।',
  },
  ack_2: {
    id: 'ack_2',
    en: 'Okay, thank you for sharing that.',
    hinglish: 'Bahut badhiya, achha bataya aapne.',
    hi: 'बहुत बढ़िया, अच्छा बताया आपने।',
  },
  ack_3: {
    id: 'ack_3',
    en: 'Nice, I really liked how you explained that.',
    hinglish: 'Theek hai, samajh gayi.',
    hi: 'ठीक है, समझ गई।',
  },
  ack_4: {
    id: 'ack_4',
    en: 'Got it, that sounded very clear.',
    hinglish: 'Chaliye, badhiya point tha.',
    hi: 'चलिए, बढ़िया बात कही।',
  },
  encourage_dont_know: {
    id: 'encourage_dont_know',
    en: 'Okay, that is completely fine. In a real interview, calmly share what you know and show you are eager to learn.',
    hinglish: 'Achha, koi baat nahi, bilkul chinta mat kijiye. Real interview mein jo pata ho woh aaram se bataiye aur seekhne ka josh dikhaiye.',
    hi: 'अच्छा, कोई बात नहीं, बिल्कुल चिंता मत कीजिए। असली इंटरव्यू में जो पता हो वह आराम से बताएं और सीखने की इच्छा दिखाएं।',
  },
  skip_ack: {
    id: 'skip_ack',
    en: 'No worries at all. Let us move on to the next question.',
    hinglish: 'Koi baat nahi. Chaliye agle sawaal par chalte hain.',
    hi: 'कोई बात नहीं। चलिए अगले सवाल पर चलते हैं।',
  },
  followup_elaborate: {
    id: 'followup_elaborate',
    en: 'Right, could you explain that a little more with a quick example?',
    hinglish: 'Achha, kya aap iske baare mein thoda aur bata sakte hain ek chhote example ke saath?',
    hi: 'अच्छा, क्या आप इसके बारे में थोड़ा और बता सकते हैं एक छोटे उदाहरण के साथ?',
  },
  followup_challenge: {
    id: 'followup_challenge',
    en: 'Okay, what was the biggest challenge there, and how did you handle it?',
    hinglish: 'Achha, wahan sabse bada challenge kya tha, aur aapne use kaise handle kiya?',
    hi: 'अच्छा, वहां सबसे बड़ी चुनौती क्या थी, और आपने उसे कैसे संभाला?',
  },
  interview_complete: {
    id: 'interview_complete',
    en: 'Well done, that wraps up our practice interview. Let us check your feedback report together.',
    hinglish: 'Shabaash, aapka mock interview poora ho gaya. Chaliye ab aapki feedback report dekhte hain.',
    hi: 'शाबाश, आपका मॉक इंटरव्यू पूरा हो गया। चलिए अब आपकी फीडबैक रिपोर्ट देखते हैं।',
  },
  voice_preview: {
    id: 'voice_preview',
    en: 'Hello, I am Saathi, your interview partner. Let us make your next interview feel relaxed and natural.',
    hinglish: 'Namaste, main Saathi hoon, aapki interview partner. Chaliye milkar aapke interview ki aasaan practice karte hain.',
    hi: 'नमस्ते, मैं साथी हूँ, आपकी इंटरव्यू पार्टनर। चलिए मिलकर आपके इंटरव्यू की आसान प्रैक्टिस करते हैं।',
  },
};

export const ACK_VOICE_IDS: readonly VoiceLineId[] = ['ack_1', 'ack_2', 'ack_3', 'ack_4'];

export function getVoiceLine(id: VoiceLineId, lang: Language): string {
  return VOICE_LINES[id][lang];
}

export function getAllVoiceLineEntries(): Array<{ id: VoiceLineId; lang: Language; text: string }> {
  const langs: Language[] = ['en', 'hinglish', 'hi'];
  const items: Array<{ id: VoiceLineId; lang: Language; text: string }> = [];
  for (const entry of Object.values(VOICE_LINES)) {
    for (const lang of langs) {
      items.push({ id: entry.id, lang, text: entry[lang] });
    }
  }
  return items;
}
