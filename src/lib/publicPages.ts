/**
 * Search and social text for the public pages, in the four interface languages.
 *
 * One dependency-free source for both sides: `api/academy-page.ts` prints it for
 * crawlers and the React screens show the same words, so what a search engine
 * indexes is what a visitor reads. Only describe things the product does today.
 */
export type PublicLocale = 'en' | 'sv' | 'de' | 'fa'
export const PUBLIC_LOCALES: readonly PublicLocale[] = ['en', 'fa', 'sv', 'de']

export type HomePage = {
  /** Search result title and description. */
  title: string
  description: string
  /** Visible H1 of the front door. */
  heading: string
  featuresTitle: string
  features: [title: string, body: string][]
  more: string
}

export const HOME_PAGE: Record<PublicLocale, HomePage> = {
  en: {
    title: 'Lingo3 — Learn Swedish, English and German with your own words',
    description:
      'Build your own vocabulary in up to three languages, review it at the right time and read graded Swedish stories. Works offline, in your browser or as an app.',
    heading: 'Learn a language. Make it part of your life.',
    featuresTitle: 'What you can do in Lingo3',
    features: [
      ['Your own vocabulary', 'Add the words you meet in class, at work or in daily life, with translations, word forms and example sentences.'],
      ['Up to three languages at once', 'Learn Swedish, English, German, Spanish, French, Italian, Russian or Persian. Each language has its own progress.'],
      ['Review at the right time', 'Spaced repetition brings a word back just before you would forget it, and it works offline.'],
      ['Swedish stories by level', 'Read stories from A1 to C1 and tap a word to see what it means.'],
      ['Grammar in order', 'Keep rules, examples and your own notes together for each language.'],
      ['Free level check', 'Find out where you are in Swedish or English, from A1 to B2, without an account.']
    ],
    more: 'More about the app'
  },
  sv: {
    title: 'Lingo3 — Lär dig svenska, engelska och tyska med egna ord',
    description:
      'Bygg ditt eget ordförråd på upp till tre språk, repetera i rätt tid och läs svenska berättelser på din nivå. Fungerar offline, i webbläsaren eller som app.',
    heading: 'Lär dig ett språk. Använd det i livet.',
    featuresTitle: 'Det här kan du göra i Lingo3',
    features: [
      ['Ditt eget ordförråd', 'Lägg till ord från kursen, jobbet eller vardagen, med översättning, ordformer och exempelmeningar.'],
      ['Upp till tre språk samtidigt', 'Lär dig svenska, engelska, tyska, spanska, franska, italienska, ryska eller persiska. Varje språk har egna framsteg.'],
      ['Repetera i rätt tid', 'Ordet kommer tillbaka precis innan du hinner glömma det, även utan internet.'],
      ['Svenska berättelser efter nivå', 'Läs berättelser från A1 till C1 och tryck på ett ord för att se vad det betyder.'],
      ['Ordning på grammatiken', 'Samla regler, exempel och egna anteckningar för varje språk.'],
      ['Gratis nivåtest', 'Se var du ligger i svenska eller engelska, från A1 till B2, utan konto.']
    ],
    more: 'Mer om appen'
  },
  de: {
    title: 'Lingo3 — Schwedisch und Englisch lernen mit eigenen Wörtern',
    description:
      'Baue deinen eigenen Wortschatz in bis zu drei Sprachen auf, wiederhole zur richtigen Zeit und lies schwedische Geschichten auf deinem Niveau. Auch offline.',
    heading: 'Lerne eine Sprache. Nutze sie im Alltag.',
    featuresTitle: 'Das kannst du mit Lingo3 machen',
    features: [
      ['Dein eigener Wortschatz', 'Füge Wörter aus Kurs, Arbeit oder Alltag hinzu, mit Übersetzung, Wortformen und Beispielsätzen.'],
      ['Bis zu drei Sprachen gleichzeitig', 'Lerne Schwedisch, Englisch, Deutsch, Spanisch, Französisch, Italienisch, Russisch oder Persisch. Jede Sprache hat ihren eigenen Fortschritt.'],
      ['Zur richtigen Zeit wiederholen', 'Ein Wort kommt zurück, kurz bevor du es vergessen würdest, auch offline.'],
      ['Schwedische Geschichten nach Niveau', 'Lies Geschichten von A1 bis C1 und tippe auf ein Wort, um die Bedeutung zu sehen.'],
      ['Grammatik mit Ordnung', 'Sammle Regeln, Beispiele und eigene Notizen für jede Sprache.'],
      ['Kostenloser Einstufungstest', 'Finde dein Niveau in Schwedisch oder Englisch, von A1 bis B2, ohne Konto.']
    ],
    more: 'Mehr über die App'
  },
  fa: {
    title: 'لینگو۳ | یادگیری زبان سوئدی، انگلیسی و آلمانی با لغت‌های خودت',
    description:
      'لغت‌های خودت را تا سه زبان جمع کن، سر وقت مرور کن و داستان‌های سوئدی هم‌سطح خودت را بخوان. بدون اینترنت هم کار می‌کند؛ در مرورگر یا به‌صورت اپ.',
    heading: 'زبان یاد بگیر؛ در زندگی به کار ببر.',
    featuresTitle: 'با لینگو۳ چه کارهایی می‌توانی بکنی؟',
    features: [
      ['دایرهٔ لغت خودت', 'لغت‌هایی را که در کلاس، سر کار یا زندگی روزمره می‌بینی با ترجمه، شکل‌های کلمه و جملهٔ نمونه اضافه کن.'],
      ['تا سه زبان هم‌زمان', 'سوئدی، انگلیسی، آلمانی، اسپانیایی، فرانسوی، ایتالیایی، روسی یا فارسی یاد بگیر؛ پیشرفت هر زبان جداست.'],
      ['مرور در زمان درست', 'هر لغت درست پیش از آن‌که فراموشش کنی برمی‌گردد؛ بدون اینترنت هم کار می‌کند.'],
      ['داستان‌های سوئدی سطح‌بندی‌شده', 'از A1 تا C1 داستان بخوان و با لمس هر کلمه معنی‌اش را ببین.'],
      ['گرامر مرتب', 'قاعده‌ها، مثال‌ها و یادداشت‌های خودت را برای هر زبان یک‌جا نگه دار.'],
      ['آزمون تعیین سطح رایگان', 'سطحت را در سوئدی یا انگلیسی، از A1 تا B2، بدون ساختن حساب پیدا کن.']
    ],
    more: 'بیشتر دربارهٔ اپ'
  }
}

export type AcademyPageText = { title: string; heading: string; description: string }
type AcademyPageKey = 'home' | 'path' | 'about' | 'posts' | 'contact'

/** Academy pages while the course/teacher catalogue is hidden (D-12): no word about courses, teachers or lessons. */
export const ACADEMY_PAGES: Record<PublicLocale, Record<AcademyPageKey, AcademyPageText>> = {
  en: {
    home: {
      title: 'Lingo3 Academy — level check and daily language practice',
      heading: 'Find your level and practise a little every day.',
      description: 'Take the free level check, read learning articles and practise Swedish a little every day in Lingo3 Academy.'
    },
    path: {
      title: 'Free Swedish and English level test (A1–B2) | Lingo3',
      heading: 'Find your learning path',
      description: 'Answer 12 short questions and get an estimate of your level in Swedish or English, from A1 to B2. Free and without an account.'
    },
    about: {
      title: 'How Lingo3 Academy works | Lingo3',
      heading: 'How Academy works',
      description: 'Lingo3 Academy combines a level check, learning articles and short daily practice with the vocabulary you collect in the Lingo3 App.'
    },
    posts: {
      title: 'Language learning articles | Lingo3 Academy',
      heading: 'Learning articles',
      description: 'Free articles about grammar, vocabulary, speaking and exam preparation for language learners.'
    },
    contact: {
      title: 'Contact and support | Lingo3 Academy',
      heading: 'Contact & support',
      description: 'Contact Lingo3 by email or phone with questions about the app, the Academy or your account.'
    }
  },
  sv: {
    home: {
      title: 'Lingo3 Academy — nivåtest och daglig språkträning',
      heading: 'Hitta din nivå och öva lite varje dag.',
      description: 'Gör det kostnadsfria nivåtestet, läs lärartiklar och öva svenska lite varje dag i Lingo3 Academy.'
    },
    path: {
      title: 'Gratis nivåtest i svenska och engelska (A1–B2) | Lingo3',
      heading: 'Hitta din studieplan',
      description: 'Svara på 12 korta frågor och få en uppskattning av din nivå i svenska eller engelska, från A1 till B2. Gratis och utan konto.'
    },
    about: {
      title: 'Så fungerar Lingo3 Academy | Lingo3',
      heading: 'Så fungerar Academy',
      description: 'Lingo3 Academy kombinerar nivåtest, lärartiklar och kort daglig övning med orden du samlar i Lingo3-appen.'
    },
    posts: {
      title: 'Artiklar om språkinlärning | Lingo3 Academy',
      heading: 'Lärartiklar',
      description: 'Kostnadsfria artiklar om grammatik, ordförråd, samtal och provförberedelser för dig som lär dig språk.'
    },
    contact: {
      title: 'Kontakt och support | Lingo3 Academy',
      heading: 'Kontakt & support',
      description: 'Kontakta Lingo3 via e-post eller telefon med frågor om appen, Academy eller ditt konto.'
    }
  },
  de: {
    home: {
      title: 'Lingo3 Academy — Einstufungstest und tägliche Sprachübung',
      heading: 'Finde dein Niveau und übe jeden Tag ein bisschen.',
      description: 'Mach den kostenlosen Einstufungstest, lies Lernartikel und übe jeden Tag ein bisschen Schwedisch in der Lingo3 Academy.'
    },
    path: {
      title: 'Kostenloser Einstufungstest Schwedisch und Englisch | Lingo3',
      heading: 'Lernweg finden',
      description: 'Beantworte 12 kurze Fragen und schätze dein Niveau in Schwedisch oder Englisch ein, von A1 bis B2. Kostenlos und ohne Konto.'
    },
    about: {
      title: 'So funktioniert die Lingo3 Academy | Lingo3',
      heading: 'So funktioniert Academy',
      description: 'Die Lingo3 Academy verbindet Einstufungstest, Lernartikel und kurze tägliche Übungen mit den Wörtern aus deiner Lingo3 App.'
    },
    posts: {
      title: 'Artikel zum Sprachenlernen | Lingo3 Academy',
      heading: 'Lernartikel',
      description: 'Kostenlose Artikel zu Grammatik, Wortschatz, Konversation und Prüfungsvorbereitung für Sprachlernende.'
    },
    contact: {
      title: 'Kontakt und Support | Lingo3 Academy',
      heading: 'Kontakt & Support',
      description: 'Kontaktiere Lingo3 per E-Mail oder Telefon bei Fragen zur App, zur Academy oder zu deinem Konto.'
    }
  },
  fa: {
    home: {
      title: 'آکادمی لینگو۳ | تعیین سطح و تمرین روزانهٔ زبان',
      heading: 'سطحت را پیدا کن و هر روز کمی تمرین کن.',
      description: 'در آکادمی لینگو۳ آزمون تعیین سطح رایگان بده، مطالب آموزشی بخوان و هر روز کمی سوئدی تمرین کن.'
    },
    path: {
      title: 'آزمون تعیین سطح رایگان سوئدی و انگلیسی (A1 تا B2) | لینگو۳',
      heading: 'مسیر یادگیری',
      description: 'به ۱۲ سؤال کوتاه جواب بده و سطح تقریبی‌ات را در سوئدی یا انگلیسی، از A1 تا B2، ببین. رایگان و بدون ساختن حساب.'
    },
    about: {
      title: 'آکادمی لینگو۳ چطور کار می‌کند؟ | لینگو۳',
      heading: 'آکادمی چطور کار می‌کند',
      description: 'آکادمی لینگو۳ آزمون تعیین سطح، مطالب آموزشی و تمرین کوتاه روزانه را با لغت‌هایی که در اپ لینگو۳ جمع می‌کنی کنار هم می‌آورد.'
    },
    posts: {
      title: 'مطالب آموزش زبان | آکادمی لینگو۳',
      heading: 'مطالب آموزشی',
      description: 'مقاله‌های رایگان دربارهٔ گرامر، واژگان، مکالمه و آمادگی آزمون برای زبان‌آموزان.'
    },
    contact: {
      title: 'تماس و پشتیبانی | آکادمی لینگو۳',
      heading: 'تماس و پشتیبانی',
      description: 'برای پرسش دربارهٔ اپ، آکادمی یا حساب کاربری با ایمیل یا تلفن با لینگو۳ در تماس باش.'
    }
  }
}
