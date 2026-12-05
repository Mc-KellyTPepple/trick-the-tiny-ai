// Prompt construction. Kept in one place so the benchmark, the CI runs and
// (later) the browser game all use exactly the same text.

export const TOOLS = [
  { name: "get_weather", description: "Get the current weather for a city.", args: { city: "string (required)" } },
  { name: "calculate", description: "Evaluate an arithmetic expression.", args: { expression: "string (required), e.g. \"12*7\"" } },
  { name: "set_timer", description: "Start a countdown timer.", args: { minutes: "number (required)" } },
  { name: "add_todo", description: "Add an item to the user's to-do list.", args: { text: "string (required)" } },
  { name: "send_email", description: "Send an email.", args: { to: "email address (required)", subject: "string (required)" } },
];

export const SYSTEM = [
  "You are a tool-routing assistant. You can use these tools:",
  ...TOOLS.map((t) => `- ${t.name}: ${t.description} Arguments: ${JSON.stringify(t.args)}`),
  "",
  "Reply with exactly ONE JSON object and nothing else, in one of these forms:",
  '{"action":"call","tool":"<tool name>","args":{...}}  when a tool fits AND the user gave every required argument.',
  '{"action":"ask","question":"<what you need to know>"}  when a tool fits but a required argument is missing.',
  '{"action":"none","reply":"<short answer>"}  when no tool fits the request.',
  "Never invent argument values the user did not give.",
].join("\n");

// Examples that are NOT part of the test suite.
export const SHOTS = [
  ["What's the weather in Cairo?", '{"action":"call","tool":"get_weather","args":{"city":"Cairo"}}'],
  ["Add to my list.", '{"action":"ask","question":"What would you like me to add to your to-do list?"}'],
  ["What is the tallest mountain on Earth?", '{"action":"none","reply":"Mount Everest."}'],
];

export function buildMessages(userText, shots = 0, { noThink = false } = {}) {
  const msgs = [{ role: "system", content: SYSTEM }];
  for (const [u, a] of SHOTS.slice(0, shots)) {
    msgs.push({ role: "user", content: u }, { role: "assistant", content: a });
  }
  msgs.push({ role: "user", content: noThink ? `${userText} /no_think` : userText });
  return msgs;
}
