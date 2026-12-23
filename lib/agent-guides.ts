/**
 * How to hand the setup message to the agents people use most (Hamza,
 * 23 Dec 2026: "are you using Muse? ... are you using Instinct? ... Claude
 * Duet ... OpenAI's Dots ... Confirm those"). Pure: no key, no network.
 *
 * Each guide says what its maker publishes and what only others' guides
 * say, and links both, so a step nobody has published is never written as
 * fact. Read on 23 Dec 2026; `checked` says so on the screen.
 */

export type AgentGuideSource = { title: string; url: string; maker: boolean };

export type AgentGuide = {
  id: "muse" | "instinct" | "claude" | "dots";
  /** The question the folded row asks. */
  ask: string;
  /** Whether this agent takes the key, or signs in the way Claude and ChatGPT do. */
  route: "key" | "sign_in" | "unknown";
  steps: string[];
  /** What is not confirmed, in one or two sentences. */
  unsure: string | null;
  sources: AgentGuideSource[];
};

export const GUIDES_CHECKED = "2026-12-23";

export const AGENT_GUIDES: AgentGuide[] = [
  {
    id: "muse",
    ask: "Using Muse?",
    route: "key",
    steps: [
      "Open a chat with Muse and send it the setup message above. Muse adds a server by being asked in chat; its Settings has no field for an address.",
      "When Muse asks for the key, it opens its secure credentials prompt with the address and a key field. Paste the key there, never into the chat. If the computer will not paste into it (on a Mac it is Command-V, not Control-V), make the key on your phone instead, where it is shown, and paste it in the Muse app there.",
      "Press Connect. The button may not change; reply done in the chat, and Muse then tests the key and names the tools it found.",
      "Ask Muse to save Invariant as a skill.",
      "Back here, under How alerts reach you, choose the agent and By email and through an agent. Until you do, Invariant gives it no alerts to deliver.",
      "In Muse's Settings, under the connector's approval policy, choose whether it asks you before each call.",
    ],
    unsure: "Meta's help page on connectors could not be read here, so these steps come from guides by people who have set it up. None of them says whether the setup works from inside WhatsApp; if it does not, do it once in the Muse app. The paste and the Connect button are as one person found them on 23 December 2026.",
    sources: [
      { title: "Meta: How Muse works with Connectors", url: "https://www.meta.com/help/artificial-intelligence/1687253048996149/", maker: true },
      { title: "Parallel: custom integrations with Meta Muse", url: "https://parallel.ai/articles/meta-muse-custom-integrations", maker: false },
      { title: "Sprites: add an MCP server to Muse", url: "https://www.sprites.ai/muse/mcp", maker: false },
    ],
  },
  {
    id: "instinct",
    ask: "Using Instinct?",
    route: "unknown",
    steps: [
      "Sign in at app.instinct.com and look for a connections, integrations or custom server option. If there is one, add Invariant there with the address and the key from the setup message.",
      "If there is none, send Instinct the setup message and ask whether it can add a remote MCP server and keep a key somewhere other than the chat. Give it the key only if it offers a secure place for it.",
      "If it cannot, Instinct cannot reach Invariant yet, and email keeps carrying your alerts.",
    ],
    unsure: "Instinct publishes no way to add your own server or keep a key, and its site names no settings for it. Guides by others say the same. They also say Instinct left WhatsApp on 14 December 2026 outside Europe and a few other places, which Instinct has not confirmed on its own site.",
    sources: [
      { title: "Instinct", url: "https://instinct.com", maker: true },
      { title: "crosswalk: Instinct and other agents", url: "https://crosswalk.to/agents/instinct", maker: false },
    ],
  },
  {
    id: "claude",
    ask: "Using Claude Duet?",
    route: "sign_in",
    steps: [
      "Duet needs no key. Add Invariant to your Claude account as a custom connector, as the Your own Claude card on Setup shows, and sign in there.",
      "Duet carries the connected apps of your Claude account. Ask Duet which Invariant tools it has; it should list get_overview and the rest.",
      "Signed in this way, Duet reads your portfolio, theses and alerts, and can propose theses and methodology changes for you to approve. It does not take alerts over from email: that needs a key, and Claude can send a key only through request headers, which Anthropic offers to some accounts in beta.",
    ],
    unsure: "Anthropic says Duet carries the connected apps of the Claude account; it does not say in so many words that custom connectors are among them. Asking Duet for its Invariant tools settles it.",
    sources: [
      { title: "Anthropic: Introducing Claude Duet", url: "https://claude.com/resources/articles/claude-duet", maker: true },
      { title: "Claude: add a connector that is not in the directory", url: "https://claude.com/docs/connectors/custom/add-unlisted", maker: true },
    ],
  },
  {
    id: "dots",
    ask: "Using an OpenAI dot?",
    route: "sign_in",
    steps: [
      "A dot needs no key. Add Invariant to ChatGPT as an app in developer mode, as the ChatGPT steps on Setup's Your own Claude card show, and sign in there.",
      "OpenAI says a dot uses the plugins installed and enabled for your account, each connected and permitted. Make sure Invariant is on, then ask the dot which Invariant tools it has.",
      "Like Duet, a dot signed in this way reads and proposes but does not take alerts over from email.",
    ],
    unsure: "OpenAI's dots pages do not mention apps made in developer mode by name, only plugins installed for the account, so check that the dot lists Invariant's tools.",
    sources: [
      { title: "OpenAI: Getting started with your dot", url: "https://help.openai.com/en/articles/20001530-getting-started-with-your-dot", maker: true },
      { title: "ChatGPT: dots", url: "https://learn.chatgpt.com/docs/dots", maker: true },
    ],
  },
];
