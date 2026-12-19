import { createContext, useContext, useState, useEffect } from 'react';

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [language, setLanguage] = useState(() => {
    try {
      return localStorage.getItem('artora-language') === 'ar' ? 'ar' : 'en';
    } catch {
      return 'en';
    }
  });

  const isArabic = language === 'ar';

  useEffect(() => {
    try {
      localStorage.setItem('artora-language', language);
    } catch {
      // Keep language for the current session
    }

    document.documentElement.lang = language;
    document.documentElement.dir = isArabic ? 'rtl' : 'ltr';
  }, [language, isArabic]);

  function toggleLanguage() {
    setLanguage((prev) => (prev === 'en' ? 'ar' : 'en'));
  }

  function t(english, arabic) {
    return isArabic ? arabic : english;
  }

  return (
    <LanguageContext.Provider
      value={{
        language,
        isArabic,
        toggleLanguage,
        t,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);

  if (!context) {
    throw new Error('useLanguage must be used inside LanguageProvider');
  }

  return context;
}
