// Every text of the interface. The first language is the default.
export const TEXTS = {
  en: {
    timer: 'Timer', focus: 'Focus', short: 'Break', long: 'Long break',
    start: 'Start', pause: 'Pause', resume: 'Resume', reset: 'Reset', skip: 'Skip',
    cycle: '{0} of {1}', nextFocus: 'Next: focus', cycleDone: 'Cycle complete',
    ended: '{0} is over. Next: {1}.',
    settings: 'Settings', closeSettings: 'Close settings', mini: 'Mini window', leaveMini: 'Back to the normal window',
    sounds: 'Sounds', times: 'Times', language: 'Language',
    rain: 'Rain', waves: 'Ocean waves', fire: 'Fireplace', piano: 'Piano', jazz: 'Calm jazz', lofi: 'Lo-fi', ambient: 'Calm electronic',
    background: 'Background', plain: 'Plain', rose: 'Pink', violet: 'Violet', ocean: 'Ocean', forest: 'Forest', sunset: 'Sunset', cafe: 'Dog café',
    volume: 'Volume: {0}', less: '{0}: less', more: '{0}: more',
    cycles: 'Sessions to long break', minutes: 'min',
    autoStart: 'Start the next phase without waiting', muteBreaks: 'Mute sounds during breaks',
    updates: 'Updates', checkUpdates: 'Check for updates', releases: 'See what is new',
    updateChecking: 'Checking for updates…', updateLatest: 'You have the latest version.', updateAvailable: 'Zuvo {0} is available.',
    updateRestart: 'Zuvo closes to update and opens again.', updateNow: 'Update', updateLater: 'Later',
    updateDownloading: 'Downloading: {0}%', updateFailed: 'The update failed. Try again, or download it from the releases page.',
    updateCheckFailed: 'Could not check for updates. Check your connection and try again.',
    note: 'The new time applies the next time this phase starts.',
  },
  pt: {
    timer: 'Temporizador', focus: 'Foco', short: 'Pausa', long: 'Pausa longa',
    start: 'Começar', pause: 'Pausar', resume: 'Continuar', reset: 'Repor', skip: 'Saltar',
    cycle: '{0} de {1}', nextFocus: 'A seguir: foco', cycleDone: 'Ciclo completo',
    ended: '{0}: terminou. A seguir: {1}.',
    settings: 'Definições', closeSettings: 'Fechar as definições', mini: 'Mini janela', leaveMini: 'Voltar à janela normal',
    sounds: 'Áudios', times: 'Tempos', language: 'Idioma',
    rain: 'Chuva', waves: 'Ondas do mar', fire: 'Lareira', piano: 'Piano', jazz: 'Jazz calmo', lofi: 'Lo-fi', ambient: 'Eletrónica calma',
    background: 'Fundo', plain: 'Simples', rose: 'Rosa', violet: 'Violeta', ocean: 'Oceano', forest: 'Floresta', sunset: 'Pôr do sol', cafe: 'Café de cães',
    volume: 'Volume: {0}', less: '{0}: menos', more: '{0}: mais',
    cycles: 'Focos até à pausa longa', minutes: 'min',
    autoStart: 'Começar a fase seguinte sem esperar', muteBreaks: 'Silenciar os áudios nas pausas',
    updates: 'Atualizações', checkUpdates: 'Procurar atualizações', releases: 'Ver as novidades',
    updateChecking: 'A procurar atualizações…', updateLatest: 'Tens a versão mais recente.', updateAvailable: 'A Zuvo {0} está disponível.',
    updateRestart: 'A Zuvo fecha para atualizar e volta a abrir.', updateNow: 'Atualizar', updateLater: 'Mais tarde',
    updateDownloading: 'A descarregar: {0}%', updateFailed: 'A atualização falhou. Tenta outra vez ou descarrega-a da página das versões.',
    updateCheckFailed: 'Não foi possível procurar atualizações. Verifica a ligação e tenta outra vez.',
    note: 'O novo tempo conta a partir da próxima vez que esta fase começar.',
  },
}
export const LANGUAGES = { en: 'English', pt: 'Português' }
export const HTML_LANG = { en: 'en', pt: 'pt-PT' }

export const cleanLanguage = code => Object.hasOwn(TEXTS, code ?? '') ? code : 'en'

export function translate(language, key, ...values) {
  return TEXTS[language][key].replace(/\{(\d)\}/g, (_, i) => values[i])
}
