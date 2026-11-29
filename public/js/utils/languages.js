// Comprehensive language list with European languages, Russian, and major world languages
export const languages = [
  // European Languages
  { code: 'en', name: 'English', region: 'Europe' },
  { code: 'et', name: 'Estonian', region: 'Europe' },
  { code: 'lv', name: 'Latvian', region: 'Europe' },
  { code: 'lt', name: 'Lithuanian', region: 'Europe' },
  { code: 'fi', name: 'Finnish', region: 'Europe' },
  { code: 'sv', name: 'Swedish', region: 'Europe' },
  { code: 'da', name: 'Danish', region: 'Europe' },
  { code: 'no', name: 'Norwegian', region: 'Europe' },
  { code: 'is', name: 'Icelandic', region: 'Europe' },
  { code: 'de', name: 'German', region: 'Europe' },
  { code: 'fr', name: 'French', region: 'Europe' },
  { code: 'es', name: 'Spanish', region: 'Europe' },
  { code: 'it', name: 'Italian', region: 'Europe' },
  { code: 'pt', name: 'Portuguese', region: 'Europe' },
  { code: 'nl', name: 'Dutch', region: 'Europe' },
  { code: 'pl', name: 'Polish', region: 'Europe' },
  { code: 'cs', name: 'Czech', region: 'Europe' },
  { code: 'sk', name: 'Slovak', region: 'Europe' },
  { code: 'hu', name: 'Hungarian', region: 'Europe' },
  { code: 'ro', name: 'Romanian', region: 'Europe' },
  { code: 'bg', name: 'Bulgarian', region: 'Europe' },
  { code: 'hr', name: 'Croatian', region: 'Europe' },
  { code: 'sl', name: 'Slovenian', region: 'Europe' },
  { code: 'sr', name: 'Serbian', region: 'Europe' },
  { code: 'mk', name: 'Macedonian', region: 'Europe' },
  { code: 'sq', name: 'Albanian', region: 'Europe' },
  { code: 'el', name: 'Greek', region: 'Europe' },
  { code: 'mt', name: 'Maltese', region: 'Europe' },
  { code: 'ga', name: 'Irish', region: 'Europe' },
  { code: 'cy', name: 'Welsh', region: 'Europe' },
  { code: 'eu', name: 'Basque', region: 'Europe' },
  { code: 'ca', name: 'Catalan', region: 'Europe' },
  
  // Russian and Eastern European
  { code: 'ru', name: 'Russian', region: 'Eastern Europe' },
  { code: 'uk', name: 'Ukrainian', region: 'Eastern Europe' },
  { code: 'be', name: 'Belarusian', region: 'Eastern Europe' },
  { code: 'kk', name: 'Kazakh', region: 'Eastern Europe' },
  { code: 'ky', name: 'Kyrgyz', region: 'Eastern Europe' },
  { code: 'uz', name: 'Uzbek', region: 'Eastern Europe' },
  { code: 'tg', name: 'Tajik', region: 'Eastern Europe' },
  { code: 'mn', name: 'Mongolian', region: 'Eastern Europe' },
  
  // Major World Languages
  { code: 'zh', name: 'Chinese (Simplified)', region: 'Asia' },
  { code: 'zh-tw', name: 'Chinese (Traditional)', region: 'Asia' },
  { code: 'ja', name: 'Japanese', region: 'Asia' },
  { code: 'ko', name: 'Korean', region: 'Asia' },
  { code: 'hi', name: 'Hindi', region: 'Asia' },
  { code: 'ar', name: 'Arabic', region: 'Middle East' },
  { code: 'fa', name: 'Persian', region: 'Middle East' },
  { code: 'tr', name: 'Turkish', region: 'Middle East' },
  { code: 'he', name: 'Hebrew', region: 'Middle East' },
  { code: 'th', name: 'Thai', region: 'Asia' },
  { code: 'vi', name: 'Vietnamese', region: 'Asia' },
  { code: 'id', name: 'Indonesian', region: 'Asia' },
  { code: 'ms', name: 'Malay', region: 'Asia' },
  { code: 'tl', name: 'Filipino', region: 'Asia' },
  
  // African Languages
  { code: 'sw', name: 'Swahili', region: 'Africa' },
  { code: 'am', name: 'Amharic', region: 'Africa' },
  { code: 'zu', name: 'Zulu', region: 'Africa' },
  { code: 'af', name: 'Afrikaans', region: 'Africa' },
  
  // Americas
  { code: 'pt-br', name: 'Portuguese (Brazil)', region: 'Americas' },
  { code: 'es-mx', name: 'Spanish (Mexico)', region: 'Americas' },
  { code: 'fr-ca', name: 'French (Canada)', region: 'Americas' },
  
  // Other Major Languages
  { code: 'bn', name: 'Bengali', region: 'Asia' },
  { code: 'ur', name: 'Urdu', region: 'Asia' },
  { code: 'ta', name: 'Tamil', region: 'Asia' },
  { code: 'te', name: 'Telugu', region: 'Asia' },
  { code: 'ml', name: 'Malayalam', region: 'Asia' },
  { code: 'kn', name: 'Kannada', region: 'Asia' },
  { code: 'gu', name: 'Gujarati', region: 'Asia' },
  { code: 'pa', name: 'Punjabi', region: 'Asia' },
  { code: 'or', name: 'Odia', region: 'Asia' },
  { code: 'as', name: 'Assamese', region: 'Asia' },
  { code: 'ne', name: 'Nepali', region: 'Asia' },
  { code: 'si', name: 'Sinhala', region: 'Asia' },
  { code: 'my', name: 'Burmese', region: 'Asia' },
  { code: 'km', name: 'Khmer', region: 'Asia' },
  { code: 'lo', name: 'Lao', region: 'Asia' }
];

// Helper function to get language by code
export function getLanguageByCode(code) {
  return languages.find(lang => lang.code === code);
}

// Helper function to get languages by region
export function getLanguagesByRegion(region) {
  return languages.filter(lang => lang.region === region);
}

// Helper function to get all regions
export function getRegions() {
  return [...new Set(languages.map(lang => lang.region))];
}

// Helper function to format language options for select components
export function getLanguageOptions() {
  return languages.map(lang => ({
    label: lang.name,
    value: lang.code,
    region: lang.region
  }));
}

// Helper function to get language options grouped by region
export function getLanguageOptionsGrouped() {
  const regions = getRegions();
  return regions.map(region => ({
    label: region,
    options: languages
      .filter(lang => lang.region === region)
      .map(lang => ({
        label: lang.name,
        value: lang.code
      }))
  }));
}
