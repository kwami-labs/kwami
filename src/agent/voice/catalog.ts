import type { LLMProvider, RealtimeProvider, STTProvider, TTSProvider, VoicePipelineConfig } from './types.js'

export interface VoiceProviderOption<T extends string> {
  provider: T
  label: string
  icon: string
}

export interface VoiceModelOption {
  model: string
  name: string
}

export interface VoiceOption {
  id: string
  name: string
  category?: string
}

export interface LanguageOption {
  value: string
  label: string
}

export interface VoicePipelineUiPreset {
  id: string
  label: string
  icon: string
  title: string
  config: Pick<VoicePipelineConfig, 'stt' | 'llm' | 'tts'>
}

export const VOICE_STT_PROVIDERS: VoiceProviderOption<STTProvider>[] = [
  { provider: 'deepgram', label: 'Deepgram', icon: 'simple-icons:deepgram' },
  { provider: 'openai', label: 'OpenAI Whisper', icon: 'simple-icons:openai' },
  { provider: 'assemblyai', label: 'AssemblyAI', icon: 'ph:waveform-duotone' },
  { provider: 'google', label: 'Google Cloud', icon: 'simple-icons:googlecloud' },
  { provider: 'elevenlabs', label: 'ElevenLabs', icon: 'ph:speaker-high-duotone' },
]

export const VOICE_LLM_PROVIDERS: VoiceProviderOption<LLMProvider>[] = [
  { provider: 'openai', label: 'OpenAI', icon: 'simple-icons:openai' },
  { provider: 'gemini', label: 'Google Gemini', icon: 'simple-icons:googlegemini' },
  { provider: 'anthropic', label: 'Anthropic Claude', icon: 'simple-icons:anthropic' },
  { provider: 'groq', label: 'Groq', icon: 'ph:lightning-duotone' },
  { provider: 'deepseek', label: 'DeepSeek', icon: 'ph:brain-duotone' },
  { provider: 'mistral', label: 'Mistral AI', icon: 'ph:wind-duotone' },
  { provider: 'cerebras', label: 'Cerebras', icon: 'ph:cpu-duotone' },
  { provider: 'ollama', label: 'Ollama (Local)', icon: 'ph:house-duotone' },
]

export const VOICE_TTS_PROVIDERS: VoiceProviderOption<TTSProvider>[] = [
  { provider: 'cartesia', label: 'Cartesia', icon: 'ph:speaker-high-duotone' },
  { provider: 'elevenlabs', label: 'ElevenLabs', icon: 'ph:waveform-duotone' },
  { provider: 'deepgram', label: 'Deepgram Aura', icon: 'simple-icons:deepgram' },
  { provider: 'google', label: 'Google Cloud', icon: 'simple-icons:googlecloud' },
]

export const VOICE_REALTIME_PROVIDERS: VoiceProviderOption<RealtimeProvider>[] = [
  { provider: 'openai', label: 'OpenAI Realtime', icon: 'simple-icons:openai' },
  { provider: 'gemini', label: 'Google Gemini Live', icon: 'simple-icons:googlegemini' },
]

export const VOICE_STT_MODELS: Partial<Record<STTProvider, VoiceModelOption[]>> = {
  deepgram: [
    { model: 'nova-3', name: 'Nova 3 (Latest)' },
    { model: 'nova-2', name: 'Nova 2' },
    { model: 'nova-2-conversationalai', name: 'Nova 2 Conversational' },
    { model: 'nova-2-phonecall', name: 'Nova 2 Phone Call' },
    { model: 'nova-2-meeting', name: 'Nova 2 Meeting' },
    { model: 'enhanced', name: 'Enhanced' },
    { model: 'base', name: 'Base' },
  ],
  openai: [
    { model: 'gpt-transcribe', name: 'GPT Transcribe' },
  ],
  assemblyai: [
    { model: 'best', name: 'Best (Recommended)' },
    { model: 'nano', name: 'Nano (Fast)' },
    { model: 'conformer-2', name: 'Conformer 2' },
  ],
  google: [
    { model: 'chirp', name: 'Chirp (Universal)' },
    { model: 'chirp-2', name: 'Chirp 2' },
    { model: 'telephony', name: 'Telephony' },
    { model: 'command_and_search', name: 'Command & Search' },
  ],
  elevenlabs: [{ model: 'scribe_v1', name: 'Scribe v1' }],
}

export const VOICE_LLM_MODELS: Partial<Record<LLMProvider, VoiceModelOption[]>> = {
  openai: [
    { model: 'gpt-6-luna', name: 'GPT-6 Luna' },
    { model: 'gpt-5.2', name: 'GPT-5.2' },
  ],
  gemini: [
    { model: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash Lite' },
    { model: 'gemini-3.6-flash', name: 'Gemini 3.6 Flash' },
    { model: 'gemini-3.1-pro-preview', name: 'Gemini 3.1 Pro' },
  ],
  anthropic: [
    { model: 'claude-haiku-5-5', name: 'Claude Haiku 5.5' },
    { model: 'claude-sonnet-5-5', name: 'Claude Sonnet 5.5' },
    { model: 'claude-opus-5-5', name: 'Claude Opus 5.5' },
  ],
}

export const VOICE_TTS_MODELS: Partial<Record<TTSProvider, VoiceModelOption[]>> = {
  cartesia: [
    { model: 'sonic-3.5', name: 'Sonic 3.5' },
    { model: 'sonic-3', name: 'Sonic 3' },
    { model: 'sonic-2', name: 'Sonic 2' },
    { model: 'sonic-english', name: 'Sonic English' },
    { model: 'sonic-multilingual', name: 'Sonic Multilingual' },
  ],
  elevenlabs: [
    { model: 'eleven_turbo_v2_5', name: 'Turbo v2.5' },
    { model: 'eleven_turbo_v2', name: 'Turbo v2' },
    { model: 'eleven_multilingual_v2', name: 'Multilingual v2' },
    { model: 'eleven_monolingual_v1', name: 'Monolingual v1' },
    { model: 'eleven_flash_v2_5', name: 'Flash v2.5' },
    { model: 'eleven_flash_v2', name: 'Flash v2' },
  ],
  deepgram: [
    { model: 'aura-asteria-en', name: 'Aura Asteria' },
    { model: 'aura-luna-en', name: 'Aura Luna' },
    { model: 'aura-stella-en', name: 'Aura Stella' },
    { model: 'aura-athena-en', name: 'Aura Athena' },
  ],
  google: [
    { model: 'en-US-Studio-O', name: 'Studio O (Female)' },
    { model: 'en-US-Studio-Q', name: 'Studio Q (Male)' },
  ],
}

export const VOICE_REALTIME_MODELS: Partial<Record<RealtimeProvider, VoiceModelOption[]>> = {
  openai: [
    { model: 'gpt-realtime-2.1', name: 'GPT Realtime 2.1' },
    { model: 'gpt-realtime-2.1-mini', name: 'GPT Realtime 2.1 Mini' },
  ],
  gemini: [
    { model: 'gemini-3.8-live', name: 'Gemini 3.8 Live' },
    { model: 'gemini-3.1-flash-live-preview', name: 'Gemini 3.1 Flash Live' },
  ],
}

export const VOICE_FALLBACK_STT_LANGUAGES: LanguageOption[] = [
  { value: 'en', label: 'English' },
  { value: 'en-US', label: 'English (US)' },
  { value: 'en-GB', label: 'English (UK)' },
  { value: 'es', label: 'Spanish' },
  { value: 'fr', label: 'French' },
  { value: 'de', label: 'German' },
  { value: 'it', label: 'Italian' },
  { value: 'pt', label: 'Portuguese' },
  { value: 'ja', label: 'Japanese' },
  { value: 'ko', label: 'Korean' },
  { value: 'zh', label: 'Chinese (Mandarin)' },
  { value: 'hi', label: 'Hindi' },
  { value: 'ar', label: 'Arabic' },
  { value: 'ru', label: 'Russian' },
  { value: 'multi', label: 'Multi-language' },
]

export interface ElevenVoice {
  id: string
  name: string
  gender: 'female' | 'male'
  language: string
  description: string
}

/**
 * Eleven's voices, as LEX (lexdictum.es) speaks: native Castilian voices from ElevenLabs' Voice
 * Library, each with a two-year notice before its owner can withdraw it. The library needs a
 * paid ElevenLabs plan; on the free one the API refuses them.
 */
export const ELEVEN_VOICES: ElevenVoice[] = [
  { id: '7ilYbYb99yBZGMUUKSaf', name: 'Alex', gender: 'male', language: 'es-ES', description: 'Neutral, clear and calm' },
  { id: 'ERYLdjEaddaiN9sDjaMX', name: 'Gabriela', gender: 'female', language: 'es-ES', description: 'Bright and professional' },
  { id: 'ZCh4e9eZSUf41K4cmCEL', name: 'Emilio', gender: 'male', language: 'es-ES', description: 'Warm, firm and convincing' },
  { id: 'KHCvMklQZZo0O30ERnVn', name: 'Sara', gender: 'female', language: 'es-ES', description: 'Kind and full of nuance' },
  { id: '5IDdqnXnlsZ1FCxoOFYg', name: 'Jesús', gender: 'male', language: 'es-ES', description: 'Deep, firm and reassuring' },
  { id: 'SDVJaMLoJa7wc3s2sn7d', name: 'Lydia', gender: 'female', language: 'es-ES', description: 'Warm, energetic and confident' },
  { id: 'y6WtESLj18d0diFRruBs', name: 'David', gender: 'male', language: 'es-ES', description: 'Young, clear, calm and elegant' },
  { id: '1eHrpOW5l98cxiSRjbzJ', name: 'Raquel', gender: 'female', language: 'es-ES', description: 'Young, bright and cheerful' },
  { id: '43h7ymOnaaYdWr3dRbsS', name: 'Jaime', gender: 'male', language: 'es-ES', description: 'Confident, clear and warm' },
  { id: 'RgXx32WYOGrd7gFNifSf', name: 'Eva', gender: 'female', language: 'es-ES', description: 'Warm, soft and convincing' },
  { id: '5egO01tkUjEzu7xSSE8M', name: 'Carmelo', gender: 'male', language: 'es-ES', description: 'Mature, deep and unhurried' },
  { id: '9oWKy782oltLmeuOUdq7', name: 'Alegría', gender: 'female', language: 'es-ES', description: 'Older, diplomatic and confident' },
]

export const VOICE_FALLBACK_TTS_VOICES: Partial<Record<TTSProvider, VoiceOption[]>> = {
  cartesia: [
    { id: '79a125e8-cd45-4c13-8a67-188112f4dd22', name: 'British Lady (Sophia)', category: 'Female EN' },
    { id: 'c2ac25f9-ecc4-4f56-9095-651354df60c0', name: 'California Girl', category: 'Female EN' },
  ],
  elevenlabs: [
    { id: '21m00Tcm4TlvDq8ikWAM', name: 'Rachel', category: 'Female' },
    { id: 'pNInz6obpgDQGcFmaJgB', name: 'Adam', category: 'Male' },
    ...ELEVEN_VOICES.map(({ id, name, gender }) => ({ id, name, category: gender === 'female' ? 'Female ES' : 'Male ES' })),
  ],
  deepgram: [
    { id: 'asteria', name: 'Asteria', category: 'Female' },
    { id: 'zeus', name: 'Zeus', category: 'Male' },
  ],
  google: [
    { id: 'en-US-Studio-O', name: 'Studio O (Female)', category: 'Female' },
    { id: 'en-US-Studio-Q', name: 'Studio Q (Male)', category: 'Male' },
  ],
}

export const VOICE_FALLBACK_REALTIME_VOICES: Partial<Record<RealtimeProvider, VoiceOption[]>> = {
  openai: [
    { id: 'alloy', name: 'Alloy' },
    { id: 'ash', name: 'Ash' },
    { id: 'ballad', name: 'Ballad' },
    { id: 'coral', name: 'Coral' },
    { id: 'echo', name: 'Echo' },
    { id: 'sage', name: 'Sage' },
    { id: 'shimmer', name: 'Shimmer' },
    { id: 'verse', name: 'Verse' },
  ],
  gemini: [
    { id: 'Puck', name: 'Puck' },
    { id: 'Charon', name: 'Charon' },
    { id: 'Kore', name: 'Kore' },
    { id: 'Fenrir', name: 'Fenrir' },
    { id: 'Aoede', name: 'Aoede' },
  ],
}

export const VOICE_UI_PRESETS: VoicePipelineUiPreset[] = [
  {
    id: 'fast',
    label: 'Fast',
    icon: 'ph:rocket-duotone',
    title: 'Optimized for lowest latency',
    config: {
      stt: { provider: 'deepgram', model: 'nova-3', language: 'en' },
      llm: { provider: 'groq', model: 'openai/gpt-oss-20b', temperature: 0.7, maxTokens: 512 },
      tts: { provider: 'cartesia', model: 'sonic-3', voice: '79a125e8-cd45-4c13-8a67-188112f4dd22', speed: 1.0 },
    },
  },
  {
    id: 'balanced',
    label: 'Balanced',
    icon: 'ph:scales-duotone',
    title: 'Good balance of speed and quality',
    config: {
      stt: { provider: 'deepgram', model: 'nova-2', language: 'en' },
      llm: { provider: 'openai', model: 'gpt-6-luna', temperature: 0.7, maxTokens: 1024 },
      tts: { provider: 'cartesia', model: 'sonic-3', voice: '79a125e8-cd45-4c13-8a67-188112f4dd22', speed: 1.0 },
    },
  },
  {
    id: 'quality',
    label: 'Quality',
    icon: 'ph:star-duotone',
    title: 'Best possible quality',
    config: {
      stt: { provider: 'deepgram', model: 'nova-3', language: 'en' },
      llm: { provider: 'openai', model: 'gpt-5.2', temperature: 0.7, maxTokens: 2048 },
      tts: { provider: 'cartesia', model: 'sonic-3.5', voice: '79a125e8-cd45-4c13-8a67-188112f4dd22', speed: 1.0 },
    },
  },
]
