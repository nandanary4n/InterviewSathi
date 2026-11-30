import type { Question } from '../types';

export const QUESTION_BANK: Question[] = [
  // =====================================================
  // COMMON QUESTIONS (C1 - C6)
  // =====================================================
  {
    id: 'C1',
    track: 'common',
    text: 'Tell me about yourself.',
    tags: ['intro'],
    keywords: ['name', 'studied', 'degree', 'college', 'skills', 'project', 'experience', 'goal', 'interested'],
    followUp: 'What are you most proud of so far?',
    hint: 'Who you are → what you studied → one skill or project → your goal.',
    sampleAnswer:
      "I'm Riya, a BCA graduate from Indore. I enjoy solving problems and recently built a small attendance app with my team. I'm looking for a role where I can learn and grow.",
  },
  {
    id: 'C2',
    track: 'common',
    text: 'Why do you want this role?',
    tags: ['motivation', 'career'],
    keywords: ['interest', 'skills', 'learn', 'grow', 'company', 'passion', 'enjoy'],
    followUp: 'What do you know about the work in this role?',
    hint: 'Connect your interest + one skill + what you want to learn.',
    sampleAnswer:
      'I enjoy working with people and solving problems, and this role lets me use my communication skills while learning how a real business works.',
  },
  {
    id: 'C3',
    track: 'common',
    text: 'What are your strengths, and one weakness?',
    tags: ['self', 'strength', 'weakness'],
    keywords: ['strength', 'weakness', 'improve', 'example', 'working on'],
    followUp: 'How are you working on that weakness?',
    hint: 'One strength with an example, and a real weakness you are improving.',
    sampleAnswer:
      'My strength is staying calm under pressure, like during our final project deadline. My weakness is public speaking, so I practise presenting every week.',
  },
  {
    id: 'C4',
    track: 'common',
    text: 'Tell me about a time you faced a challenge and how you handled it.',
    tags: ['challenge', 'project', 'teamwork', 'mistake'],
    keywords: ['situation', 'problem', 'action', 'result', 'learned', 'solved'],
    followUp: 'What would you do differently next time?',
    hint: 'Use STAR: Situation, Task, Action, Result.',
    sampleAnswer:
      'In my final-year project our database crashed a week before submission. I restored the backup, rewrote the queries, and we submitted on time. I learned to back up daily.',
  },
  {
    id: 'C5',
    track: 'common',
    text: 'Where do you see yourself in three years?',
    tags: ['career', 'growth', 'goal'],
    keywords: ['learn', 'grow', 'skills', 'responsibility', 'lead', 'expert'],
    followUp: 'What skills will you build to get there?',
    hint: 'Show ambition linked to this job.',
    sampleAnswer:
      'I see myself as a skilled professional in this field, handling bigger responsibilities and guiding new team members.',
  },
  {
    id: 'C6',
    track: 'common',
    text: 'Do you have any questions for us?',
    tags: ['closing'],
    keywords: ['team', 'learn', 'training', 'role', 'growth', 'expect'],
    followUp: 'What would you like to know about the team?',
    hint: 'Always ask one question — about the team, training, or expectations.',
    sampleAnswer: 'What does success look like in the first three months in this role?',
  },

  // =====================================================
  // TECH QUESTIONS (T1 - T13)
  // =====================================================
  {
    id: 'T1',
    track: 'tech',
    text: 'Explain one project you built. What was your role in it?',
    tags: ['project', 'teamwork', 'web', 'python', 'ml'],
    keywords: ['built', 'project', 'role', 'problem', 'used', 'technology', 'result', 'team'],
    followUp: 'What was the hardest technical part?',
    hint: 'Problem → what you built → your role → tech used → result.',
    sampleAnswer:
      'I built a library management web app using React and Node. I handled the backend APIs and database. It reduced manual entry for our college library.',
  },
  {
    id: 'T2',
    track: 'tech',
    text: 'What is object-oriented programming? Explain its four pillars.',
    tags: ['oop', 'java', 'python', 'programming'],
    keywords: ['class', 'object', 'encapsulation', 'inheritance', 'polymorphism', 'abstraction'],
    followUp: 'Can you give a real-life example of inheritance?',
    hint: 'Start with class and object, then name the four pillars.',
    sampleAnswer:
      'OOP organizes code into classes and objects. Its four pillars are encapsulation, abstraction, inheritance and polymorphism.',
  },
  {
    id: 'T3',
    track: 'tech',
    text: 'What is the difference between SQL and NoSQL databases?',
    tags: ['sql', 'database', 'data', 'backend'],
    keywords: ['table', 'schema', 'relational', 'rows', 'document', 'flexible', 'scalable', 'joins'],
    followUp: 'When would you choose NoSQL?',
    hint: 'Compare structure, schema, and when to use each.',
    sampleAnswer:
      'SQL databases store data in tables with a fixed schema and support joins. NoSQL databases are flexible, like documents, and scale easily for large or changing data.',
  },
  {
    id: 'T4',
    track: 'tech',
    text: 'What happens when you type a website address in the browser and press Enter?',
    tags: ['web', 'networking', 'frontend', 'backend'],
    keywords: ['dns', 'ip', 'server', 'request', 'http', 'https', 'response', 'render'],
    followUp: 'What is the role of DNS here?',
    hint: 'DNS → server → request → response → page shows.',
    sampleAnswer:
      "The browser finds the server's IP through DNS, sends an HTTP request, the server sends back a response, and the browser renders the page.",
  },
  {
    id: 'T5',
    track: 'tech',
    text: 'What is the difference between a process and a thread?',
    tags: ['os', 'programming', 'java'],
    keywords: ['memory', 'process', 'thread', 'independent', 'shared', 'lightweight', 'context'],
    followUp: 'Why are threads faster to create?',
    hint: 'Process = separate memory; threads share memory inside a process.',
    sampleAnswer:
      'A process is an independent program with its own memory. Threads run inside a process and share its memory, so they are lighter.',
  },
  {
    id: 'T6',
    track: 'tech',
    text: 'What is an API? Give an example.',
    tags: ['api', 'web', 'backend', 'project'],
    keywords: ['request', 'response', 'endpoint', 'json', 'client', 'server', 'data'],
    followUp: 'How did you use an API in a project?',
    hint: 'Define it simply, then give one real example.',
    sampleAnswer:
      'An API lets two software systems talk. For example, a weather app sends a request to a weather API and gets JSON data back.',
  },
  {
    id: 'T7',
    track: 'tech',
    text: 'How would you find and fix a bug that happens only sometimes?',
    tags: ['debugging', 'testing', 'programming'],
    keywords: ['logs', 'reproduce', 'debug', 'test', 'isolate', 'steps'],
    followUp: 'Which debugging tools have you used?',
    hint: 'Reproduce → check logs → isolate → fix → test.',
    sampleAnswer:
      "I would try to reproduce it, add logs, narrow down the cause step by step, fix it, and add a test so it doesn't come back.",
  },
  {
    id: 'T8',
    track: 'tech',
    text: 'What is time complexity? What is the time complexity of binary search?',
    tags: ['dsa', 'algorithms', 'programming'],
    keywords: ['input', 'big o', 'growth', 'log n', 'sorted', 'half'],
    followUp: 'Why must the array be sorted?',
    hint: 'Growth with input size; binary search is O(log n).',
    sampleAnswer:
      'Time complexity shows how running time grows with input size. Binary search is O(log n) because it halves a sorted list each step.',
  },
  {
    id: 'T9',
    track: 'tech',
    text: 'What is Git and why do teams use it?',
    tags: ['git', 'teamwork', 'tools'],
    keywords: ['version control', 'commit', 'branch', 'merge', 'history', 'collaborate'],
    followUp: 'What is a merge conflict?',
    hint: 'Version control + teamwork + branches.',
    sampleAnswer:
      'Git is a version control system. Teams use it to track changes, work on branches in parallel, and merge their work safely.',
  },
  {
    id: 'T10',
    track: 'tech',
    text: 'Explain machine learning in simple words, with a real example.',
    tags: ['ml', 'ai', 'data', 'python'],
    keywords: ['data', 'pattern', 'train', 'model', 'predict', 'learn'],
    followUp: 'What is the difference between training and testing data?',
    hint: 'Learns patterns from data to predict — give an everyday example.',
    sampleAnswer:
      'Machine learning lets computers learn patterns from data and make predictions, like spam filters learning which emails are spam.',
  },
  {
    id: 'T11',
    track: 'tech',
    text: 'What is React, and why do developers use components?',
    tags: ['react', 'web', 'frontend', 'javascript'],
    keywords: ['library', 'component', 'reusable', 'ui', 'state', 'props', 'virtual dom'],
    followUp: 'What is the difference between state and props?',
    hint: 'React = UI library; components = reusable building blocks.',
    sampleAnswer:
      'React is a JavaScript library for building user interfaces. Components are reusable pieces of UI that manage their own state, which keeps code organized.',
  },
  {
    id: 'T12',
    track: 'tech',
    text: 'Why is Python popular? Name a few things you have done with it.',
    tags: ['python', 'programming', 'data', 'ml'],
    keywords: ['simple', 'readable', 'libraries', 'pandas', 'automation', 'data', 'script'],
    followUp: 'What is the difference between a list and a tuple?',
    hint: 'Simple syntax + huge libraries + your own example.',
    sampleAnswer:
      'Python is simple to read and has powerful libraries like pandas and scikit-learn. I used it for data cleaning and a small prediction project.',
  },
  {
    id: 'T13',
    track: 'tech',
    text: 'How would you analyse sales data to find why sales dropped last month?',
    tags: ['data', 'sql', 'analysis', 'excel'],
    keywords: ['data', 'compare', 'trend', 'filter', 'region', 'product', 'chart', 'cause'],
    followUp: 'Which tool would you use — Excel, SQL or Python?',
    hint: 'Compare periods → break down by product/region → find the cause → visualize.',
    sampleAnswer:
      'I would compare this month with last month, break sales down by product and region, find where the drop happened, and show it in a simple chart.',
  },

  // =====================================================
  // NON-TECH QUESTIONS (N1 - N12)
  // =====================================================
  {
    id: 'N1',
    track: 'nontech',
    text: 'A customer says your product is too expensive. How do you respond?',
    tags: ['sales', 'customer', 'negotiation'],
    keywords: ['value', 'benefit', 'listen', 'understand', 'offer', 'compare', 'quality'],
    followUp: 'What if they still say no?',
    hint: 'Listen first, then explain value, not just price.',
    sampleAnswer:
      'I would understand their need, explain the benefits and long-term value, and if possible suggest a plan that fits their budget.',
  },
  {
    id: 'N2',
    track: 'nontech',
    text: 'A customer is angry about a late delivery. What will you say?',
    tags: ['customer', 'support', 'complaint', 'delivery'],
    keywords: ['sorry', 'apologize', 'listen', 'understand', 'solution', 'update', 'follow up'],
    followUp: "How would you make sure it doesn't happen again?",
    hint: 'Apologize → listen → give a clear solution and timeline.',
    sampleAnswer:
      "I'd apologize sincerely, listen fully, check the order status, give a clear delivery update, and follow up until it reaches them.",
  },
  {
    id: 'N3',
    track: 'nontech',
    text: 'Sell me this pen.',
    tags: ['sales', 'persuasion'],
    keywords: ['need', 'ask', 'benefit', 'feature', 'use', 'buy'],
    followUp: 'What question would you ask the customer first?',
    hint: 'Ask about their need first, then sell the benefit.',
    sampleAnswer:
      "May I ask when you last needed a pen urgently? This pen writes smoothly, never leaks, and fits in your pocket, so you're always ready.",
  },
  {
    id: 'N4',
    track: 'nontech',
    text: 'How do you handle a sales target that feels too hard?',
    tags: ['sales', 'target', 'pressure'],
    keywords: ['plan', 'daily', 'break', 'track', 'effort', 'follow up'],
    followUp: 'Tell me about a target you achieved.',
    hint: 'Break the big target into small daily goals.',
    sampleAnswer:
      "I break the target into daily goals, track my progress, focus on the best leads, and ask seniors for tips when I'm behind.",
  },
  {
    id: 'N5',
    track: 'nontech',
    text: 'Tell me about a time you worked in a team. What was your role?',
    tags: ['teamwork', 'college', 'project'],
    keywords: ['team', 'role', 'helped', 'together', 'result', 'responsibility'],
    followUp: 'Was there any disagreement? How was it solved?',
    hint: 'Say clearly what YOU did and the result.',
    sampleAnswer:
      'In a college fest our team managed registrations. I handled the help desk and we registered over 300 participants smoothly.',
  },
  {
    id: 'N6',
    track: 'nontech',
    text: 'How would you explain a new product to someone who is not comfortable with technology?',
    tags: ['customer', 'communication', 'support'],
    keywords: ['simple', 'example', 'step', 'patience', 'language', 'show'],
    followUp: 'How would you check that they understood?',
    hint: "Simple words, one step at a time, show don't tell.",
    sampleAnswer:
      "I'd use simple words in their language, show one step at a time, give a daily-life example, and let them try it themselves.",
  },
  {
    id: 'N7',
    track: 'nontech',
    text: 'What would you do if you made a mistake that affected a customer?',
    tags: ['mistake', 'customer', 'responsibility'],
    keywords: ['accept', 'inform', 'fix', 'sorry', 'learn', 'responsibility'],
    followUp: 'How would you inform your manager?',
    hint: 'Own it → inform → fix → learn.',
    sampleAnswer:
      "I would accept the mistake, inform my manager, apologize to the customer, fix it quickly, and make sure it doesn't happen again.",
  },
  {
    id: 'N8',
    track: 'nontech',
    text: 'How do you manage your time when you have many tasks?',
    tags: ['time', 'pressure', 'operations'],
    keywords: ['priority', 'list', 'plan', 'urgent', 'deadline', 'schedule'],
    followUp: 'What do you do when two tasks are urgent?',
    hint: 'List, priorities, deadlines.',
    sampleAnswer:
      'I make a list every morning, sort tasks by urgency and importance, and finish the most important ones first.',
  },
  {
    id: 'N9',
    track: 'nontech',
    text: 'Why should we hire you?',
    tags: ['self', 'motivation'],
    keywords: ['skill', 'experience', 'hardworking', 'example', 'value', 'learn'],
    followUp: 'What makes you different from other candidates?',
    hint: 'Two strengths + proof + how they help the company.',
    sampleAnswer:
      'I communicate clearly, learn fast, and stay calm with customers, as I did during my internship, so I can contribute quickly.',
  },
  {
    id: 'N10',
    track: 'nontech',
    text: 'How would you help a customer who speaks a different language than you?',
    tags: ['customer', 'communication', 'language'],
    keywords: ['patience', 'simple', 'words', 'help', 'translate', 'gesture', 'colleague'],
    followUp: 'Which languages are you comfortable in?',
    hint: 'Patience, simple words, find help if needed.',
    sampleAnswer:
      "I'd stay patient, use simple words and gestures, and if needed ask a colleague who speaks their language.",
  },
  {
    id: 'N11',
    track: 'nontech',
    text: 'A bank customer wants to open an account but has no documents with them. What will you do?',
    tags: ['bank', 'banking', 'customer', 'process'],
    keywords: ['documents', 'explain', 'list', 'kyc', 'visit', 'help', 'alternative'],
    followUp: 'How would you explain KYC in simple words?',
    hint: 'Stay polite, explain required documents clearly, give next steps.',
    sampleAnswer:
      "I'd politely explain the KYC documents needed, give them a written list, tell them the timings, and help them complete it quickly on the next visit.",
  },
  {
    id: 'N12',
    track: 'nontech',
    text: "A customer in your store can't find what they want. How do you help?",
    tags: ['retail', 'store', 'customer', 'sales'],
    keywords: ['ask', 'need', 'show', 'alternative', 'suggest', 'help'],
    followUp: 'What if that item is out of stock?',
    hint: 'Ask the need → show options → suggest an alternative.',
    sampleAnswer:
      "I'd ask what they need, take them to the right section, show a couple of options, and if it's out of stock, suggest a similar product or take their number.",
  },
];

export function getQuestionById(id: string): Question | undefined {
  return QUESTION_BANK.find((q) => q.id === id);
}
