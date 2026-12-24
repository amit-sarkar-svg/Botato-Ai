import {
  FiMessageCircle,
  FiCompass,
  FiCode,
  FiFileText,
  FiLayers,
  FiImage,
} from 'react-icons/fi'

export const agents = [
  {
    id: 'chat',
    name: 'General assistant',
    Icon: FiMessageCircle,
    color: 'violet',
    description: 'Reasoning, writing and everyday questions',
  },
  {
    id: 'search',
    name: 'Research',
    Icon: FiCompass,
    color: 'mint',
    description: 'Web research and discovery',
  },
  {
    id: 'coding',
    name: 'Code',
    Icon: FiCode,
    color: 'blue',
    description: 'Programming and code review',
  },
  {
    id: 'ppt',
    name: 'Presentation',
    Icon: FiLayers,
    color: 'peach',
    description: 'Slide decks and presentations',
  },
  {
    id: 'image',
    name: 'Image',
    Icon: FiImage,
    color: 'pink',
    description: 'Visual ideas and image generation',
  },
  {
    id: 'pdf',
    name: 'Document',
    Icon: FiFileText,
    color: 'mint',
    description: 'Documents and PDFs',
  },
]
export const suggestions = [
  {
    title: 'Explore a topic',
    text: 'Break down a complex idea',
    prompt:
      'Explain how multi-agent AI systems coordinate, using a practical example.',
    agent: agents[1],
  },
  {
    title: 'Plan a project',
    text: 'Turn an idea into a roadmap',
    prompt:
      'Help me plan a new project. Start by asking about my goal and timeline.',
    agent: agents[3],
  },
  {
    title: 'Draft a brief',
    text: 'Give your thoughts structure',
    prompt:
      'Help me write a clear project brief. Ask me for the audience and desired outcome.',
    agent: agents[5],
  },
]
export function readLocal(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback
  } catch {
    return fallback
  }
}
export function writeLocal(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* Storage may be disabled. */
  }
}
