const OBJECTIONS = [
  {
    objection: "The price seems high",
    response: "Which comparison would help you most? I can review recent verified sales with you.",
    principle: "Validate, then educate with data"
  },
  {
    objection: "I want to think about it",
    response: "Absolutely, this is an important decision. What specific aspects would you like more information about? I'm here to help you gather everything you need.",
    principle: "Uncover the real concern"
  },
  {
    objection: "Can we negotiate on price?",
    response: "I appreciate your interest in finding the right value. Let me discuss your offer with the seller and understand their flexibility. What price point would make this work for you?",
    principle: "Be the bridge, not the barrier"
  },
  {
    objection: "I need to talk to my spouse/partner",
    response: "Of course, that's completely understandable. Would it be helpful to schedule a time when you're both available? I'm happy to answer any questions together.",
    principle: "Facilitate the decision process"
  }
];

// 7-Star Showing Protocol
const SHOWING_PROTOCOL = [
  { step: "Pre-Arrival", items: ["Confirm appointment 24 hours prior", "Confirm preferences the client shared", "Prepare property highlight sheet", "Ensure property is pristine"] },
  { step: "Arrival", items: ["Greet warmly but professionally", "Offer refreshment", "Set expectations for the tour", "Ask about specific interests"] },
  { step: "Tour", items: ["Lead with best features", "Allow silence for absorption", "Point out unique details", "Share verified property and location facts"] },
  { step: "Discussion", items: ["Ask open-ended questions", "Listen more than you speak", "Address concerns directly", "Provide comparative market data"] },
  { step: "Follow-Up", items: ["Confirm permission before following up", "Provide requested information", "Schedule next steps", "Agree on a follow-up schedule"] }
];

// Quiz Data
const QUIZ = [
  {
    q: "When showing a luxury property, what should you prioritize?",
    a: ["Talking about all features quickly", "Allowing silence for the client to absorb", "Focusing only on price"],
    correct: 1,
    explain: "Give every client space to think. Silence shows confidence and respect."
  },
  {
    q: "How should you handle a price objection?",
    a: ["Immediately offer to reduce price", "Validate concern and provide data", "Ignore and change subject"],
    correct: 1,
    explain: "Validation + education builds trust. Always have comparable data ready."
  },
  {
    q: "What's the best approach for privacy-conscious clients?",
    a: ["Share their interest with other agents", "Maintain strict confidentiality", "Post about them on social media"],
    correct: 1,
    explain: "Privacy is paramount. Discretion builds long-term relationships with clients."
  },
  {
    q: "When a client requests a prompt reply, when should you follow up?",
    a: ["Within 2 hours", "Next week", "Only if they contact you"],
    correct: 0,
    explain: "Prompt follow-up (within 2 hours) shows professionalism and keeps momentum."
  }
];

const scripts = [
  ['First conversation', 'Thank you for sharing your interest in [criteria]. Which details would help you decide whether to schedule a visit?'],
  ['After a showing', 'Thank you for taking the time to view [property]. You asked about [question]. Here is what I verified with [source]. What would you like to explore next?'],
  ['Private opportunity', 'You asked for updates about [criteria]. May I send the details the owner has authorized me to share?']
];

export const training = { protocol: SHOWING_PROTOCOL, objections: OBJECTIONS, quiz: QUIZ, scripts };
